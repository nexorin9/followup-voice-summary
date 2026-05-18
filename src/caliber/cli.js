/**
 * Caliber Difference Detection CLI Validation Tool
 * Validates caliber detection engine accuracy against expected results.
 *
 * Usage:
 *   node cli.js --followup <json> --emr <json> --expected <json>
 *   node cli.js --batch <csv>
 *   node cli.js --help
 */

import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { parseArgs } from 'util';
import { fileURLToPath } from 'url';

const HELP = `
Caliber Difference Detection CLI Validation Tool
=================================================

Usage:
  node cli.js --followup <json> --emr <json> --expected <json>
  node cli.js --batch <csv>
  node cli.js --help

Options:
  --followup <json>    Follow-up summary JSON string or file path
  --emr <json>         EMR summary JSON string or file path
  --expected <json>    Expected differences JSON string or file path
  --batch <csv>        Batch validation CSV file
  --output <dir>       Output directory for reports (default: ./validation_output)
  --verbose            Enable verbose output
  --help               Show this help message

Batch CSV Format:
  followup_path,emr_path,expected_path
  /path/to/followup1.json,/path/to/emr1.json,/path/to/expected1.json
  ...

Output Metrics:
  - Detection Rate: How many expected differences were found
  - False Positive Rate: How many found differences were not expected
  - Missed Rate: How many expected differences were not found
  - Classification Accuracy: How many differences were correctly classified
`.trim();

/**
 * Parse JSON from string or file path
 */
function parseJsonInput(input) {
  if (!input) return null;

  // Try parsing as direct JSON string
  try {
    return JSON.parse(input);
  } catch {
    // Try reading as file path
    try {
      const filePath = path.resolve(input);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(content);
      }
    } catch {
      // File read failed
    }
  }
  return null;
}

/**
 * Call Python caliber detection module
 */
function detectCaliberDiffs(followup, emr) {
  const script = `
import sys
sys.path.insert(0, 'src')
from caliber import detect

result = detect(
    ${JSON.stringify(followup)},
    ${JSON.stringify(emr)}
)
print(__import__('json').dumps(result, ensure_ascii=False))
`;

  const result = spawnSync('python', ['-c', script], {
    encoding: 'utf-8',
    cwd: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
  });

  if (result.status !== 0) {
    throw new Error(`Python error: ${result.stderr}`);
  }

  return JSON.parse(result.stdout.trim());
}

/**
 * Compare detected differences with expected
 */
function compareDiffs(detected, expected) {
  const results = {
    total: expected.length,
    detected: 0,
    missed: [],
    falsePositives: [],
    correctClassification: 0,
    incorrectClassification: []
  };

  const detectedFields = new Set();

  // Check each expected diff
  for (const exp of expected) {
    const match = detected.find(d =>
      d.field === exp.field && d.diff_type === exp.diff_type
    );

    if (match) {
      results.detected++;
      detectedFields.add(`${match.field}|${match.diff_type}`);

      // Check classification accuracy
      if (exp.severity && match.severity === exp.severity) {
        results.correctClassification++;
      } else if (!exp.severity) {
        results.correctClassification++;
      } else {
        results.incorrectClassification.push({
          expected: exp,
          got: match
        });
      }
    } else {
      results.missed.push(exp);
    }
  }

  // Check for false positives
  for (const det of detected) {
    const key = `${det.field}|${det.diff_type}`;
    if (!detectedFields.has(key)) {
      const match = expected.find(e =>
        e.field === det.field && e.diff_type === det.diff_type
      );
      if (!match) {
        results.falsePositives.push(det);
      }
    }
  }

  return results;
}

/**
 * Calculate metrics from comparison results
 */
function calculateMetrics(results) {
  const detectionRate = results.total > 0
    ? (results.detected / results.total * 100).toFixed(2)
    : '0.00';

  const falsePositiveRate = results.detected > 0
    ? (results.falsePositives.length / results.detected * 100).toFixed(2)
    : '0.00';

  const missedRate = results.total > 0
    ? (results.missed.length / results.total * 100).toFixed(2)
    : '0.00';

  const classificationAccuracy = results.detected > 0
    ? (results.correctClassification / results.detected * 100).toFixed(2)
    : '0.00';

  return {
    detectionRate: `${detectionRate}%`,
    falsePositiveRate: `${falsePositiveRate}%`,
    missedRate: `${missedRate}%`,
    classificationAccuracy: `${classificationAccuracy}%`,
    details: results
  };
}

/**
 * Validate single entry
 */
function validateSingle(followup, emr, expected, verbose = false) {
  if (verbose) {
    console.log('\n--- Input ---');
    console.log('Follow-up:', JSON.stringify(followup, null, 2));
    console.log('EMR:', JSON.stringify(emr, null, 2));
    console.log('Expected:', JSON.stringify(expected, null, 2));
  }

  const detected = detectCaliberDiffs(followup, emr);
  if (verbose) {
    console.log('\n--- Detected ---');
    console.log(JSON.stringify(detected, null, 2));
  }

  const comparison = compareDiffs(detected, expected);
  const metrics = calculateMetrics(comparison);

  console.log('\n=== Validation Results ===');
  console.log(`Detection Rate: ${metrics.detectionRate}`);
  console.log(`False Positive Rate: ${metrics.falsePositiveRate}`);
  console.log(`Missed Rate: ${metrics.missedRate}`);
  console.log(`Classification Accuracy: ${metrics.classificationAccuracy}`);

  if (metrics.details.missed.length > 0) {
    console.log('\n--- Missed Differences ---');
    metrics.details.missed.forEach((m, i) => {
      console.log(`  ${i + 1}. [${m.field}] ${m.diff_type}: ${m.description || m.note || ''}`);
    });
  }

  if (metrics.details.falsePositives.length > 0) {
    console.log('\n--- False Positives ---');
    metrics.details.falsePositives.forEach((fp, i) => {
      console.log(`  ${i + 1}. [${fp.field}] ${fp.diff_type}: ${fp.description || fp.note || ''}`);
    });
  }

  return metrics;
}

/**
 * Parse batch CSV file
 */
function parseBatchCsv(csvPath) {
  const content = fs.readFileSync(path.resolve(csvPath), 'utf-8');
  const lines = content.trim().split('\n');

  if (lines.length < 2) {
    throw new Error('CSV must have header and at least one data row');
  }

  const header = lines[0].split(',').map(h => h.trim());
  const entries = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());
    const entry = {};
    header.forEach((h, idx) => {
      entry[h] = values[idx] || '';
    });
    entries.push(entry);
  }

  return entries;
}

/**
 * Run batch validation
 */
function runBatchValidation(csvPath, outputDir, verbose = false) {
  const entries = parseBatchCsv(csvPath);
  const results = [];

  console.log(`\n=== Batch Validation: ${entries.length} entries ===\n`);

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    console.log(`[${i + 1}/${entries.length}] ${entry.followup_path} ...`);

    try {
      const followup = parseJsonInput(entry.followup_path);
      const emr = parseJsonInput(entry.emr_path);
      const expected = parseJsonInput(entry.expected_path);

      if (!followup || !emr || !expected) {
        throw new Error('Invalid JSON in one of the input files');
      }

      const detected = detectCaliberDiffs(followup, emr);
      const comparison = compareDiffs(detected, expected);
      const metrics = calculateMetrics(comparison);

      results.push({
        entry: i + 1,
        success: true,
        metrics
      });

      if (verbose) {
        console.log(`  Detection: ${metrics.detectionRate}, FP: ${metrics.falsePositiveRate}`);
      }
    } catch (err) {
      results.push({
        entry: i + 1,
        success: false,
        error: err.message
      });
      console.log(`  ERROR: ${err.message}`);
    }
  }

  // Summary
  const successful = results.filter(r => r.success);
  const avgDetectionRate = successful.length > 0
    ? (successful.reduce((sum, r) => sum + parseFloat(r.metrics.detectionRate), 0) / successful.length).toFixed(2)
    : '0.00';

  const avgFalsePositiveRate = successful.length > 0
    ? (successful.reduce((sum, r) => sum + parseFloat(r.metrics.falsePositiveRate), 0) / successful.length).toFixed(2)
    : '0.00';

  console.log('\n=== Batch Summary ===');
  console.log(`Total Entries: ${entries.length}`);
  console.log(`Successful: ${successful.length}`);
  console.log(`Failed: ${results.length - successful.length}`);
  console.log(`Average Detection Rate: ${avgDetectionRate}%`);
  console.log(`Average False Positive Rate: ${avgFalsePositiveRate}%`);

  // Save detailed report
  fs.mkdirSync(outputDir, { recursive: true });
  const reportPath = path.join(outputDir, `batch_validation_${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    summary: {
      total: entries.length,
      successful: successful.length,
      failed: results.length - successful.length,
      avgDetectionRate: `${avgDetectionRate}%`,
      avgFalsePositiveRate: `${avgFalsePositiveRate}%`
    },
    results
  }, null, 2));
  console.log(`\nDetailed report saved to: ${reportPath}`);

  return results;
}

// Main entry point
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help')) {
    console.log(HELP);
    process.exit(0);
  }

  const { values } = parseArgs({
    options: {
      followup: { type: 'string' },
      emr: { type: 'string' },
      expected: { type: 'string' },
      batch: { type: 'string' },
      output: { type: 'string', default: './validation_output' },
      verbose: { type: 'boolean', default: false }
    },
    allowPositionals: true
  });

  try {
    if (values.batch) {
      // Batch validation
      runBatchValidation(values.batch, values.output, values.verbose);
    } else if (values.followup && values.emr && values.expected) {
      // Single validation
      const followup = parseJsonInput(values.followup);
      const emr = parseJsonInput(values.emr);
      const expected = parseJsonInput(values.expected);

      if (!followup) throw new Error('Invalid follow-up JSON');
      if (!emr) throw new Error('Invalid EMR JSON');
      if (!expected) throw new Error('Invalid expected JSON');

      validateSingle(followup, emr, expected, values.verbose);
    } else {
      console.error('Error: Provide either --batch or all of --followup, --emr, --expected');
      console.error('Run --help for usage information');
      process.exit(1);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();