/**
 * Tests for caliber CLI validation tool
 * Uses node:test framework for better ESM compatibility
 */

import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

function runCli(args) {
  const result = spawnSync('node', ['src/caliber/cli.js', ...args], {
    cwd: projectRoot,
    encoding: 'utf-8'
  });
  return {
    stdout: result.stdout,
    stderr: result.stderr,
    status: result.status
  };
}

// Simple test runner without describe blocks
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`✗ ${name}`);
    console.log(`  Error: ${err.message}`);
    failed++;
  }
}

function expect(actual) {
  return {
    toBe(expected) {
      if (actual !== expected) {
        throw new Error(`Expected ${expected} but got ${actual}`);
      }
    },
    toContain(expected) {
      if (!actual.includes(expected)) {
        throw new Error(`Expected "${actual}" to contain "${expected}"`);
      }
    }
  };
}

// Tests
console.log('\n=== Caliber CLI Validation Tool Tests ===\n');

test('--help displays help message', () => {
  const result = runCli(['--help']);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Caliber Difference Detection CLI Validation Tool');
  expect(result.stdout).toContain('--followup');
  expect(result.stdout).toContain('--emr');
  expect(result.stdout).toContain('--batch');
});

test('should validate followup vs emr and detect diagnosis omission', () => {
  const followup = JSON.stringify({
    patient_id: "P001",
    diagnosis: [{"code": "J18.9", "name": "肺炎"}],
    medications: [],
    alerts: []
  });
  const emr = JSON.stringify({
    patient_id: "P001",
    diagnosis: [
      {"code": "J18.9", "name": "肺炎"},
      {"code": "E11.9", "name": "2型糖尿病"}
    ],
    medications: [],
    alerts: []
  });
  const expected = JSON.stringify([{
    field: "diagnosis",
    diff_type: "omission",
    severity: "medium"
  }]);

  const result = runCli(['--followup', followup, '--emr', emr, '--expected', expected]);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Detection Rate: 100.00%');
  expect(result.stdout).toContain('Missed Rate: 0.00%');
});

test('should detect medication dosage mismatch', () => {
  const followup = JSON.stringify({
    patient_id: "P002",
    diagnosis: [],
    medications: [{"name": "二甲双胍", "dosage": "500mg", "frequency": "bid"}],
    alerts: []
  });
  const emr = JSON.stringify({
    patient_id: "P002",
    diagnosis: [],
    medications: [{"name": "二甲双胍", "dosage": "850mg", "frequency": "bid"}],
    alerts: []
  });
  const expected = JSON.stringify([{
    field: "medication_dosage",
    diff_type: "value_mismatch",
    severity: "high"
  }]);

  const result = runCli(['--followup', followup, '--emr', emr, '--expected', expected]);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Detection Rate: 100.00%');
});

test('should detect missing alerts', () => {
  const followup = JSON.stringify({
    patient_id: "P003",
    diagnosis: [],
    medications: [],
    alerts: ["青霉素过敏"]
  });
  const emr = JSON.stringify({
    patient_id: "P003",
    diagnosis: [],
    medications: [],
    alerts: ["青霉素过敏", "头孢过敏"]
  });
  const expected = JSON.stringify([{
    field: "alerts",
    diff_type: "omission",
    severity: "high"
  }]);

  const result = runCli(['--followup', followup, '--emr', emr, '--expected', expected]);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Detection Rate: 100.00%');
});

test('should show verbose output', () => {
  const followup = JSON.stringify({
    patient_id: "P006",
    diagnosis: [{"code": "J18.9", "name": "肺炎"}],
    medications: [],
    alerts: []
  });
  const emr = JSON.stringify({
    patient_id: "P006",
    diagnosis: [],
    medications: [],
    alerts: []
  });
  const expected = JSON.stringify([]);

  const result = runCli(['--followup', followup, '--emr', emr, '--expected', expected, '--verbose']);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('--- Input ---');
  expect(result.stdout).toContain('--- Detected ---');
});

test('should error on invalid JSON', () => {
  const result = runCli(['--followup', 'not-valid-json', '--emr', '{}', '--expected', '[]']);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Error');
});

test('should error when missing required arguments', () => {
  const result = runCli(['--followup', '{}']);
  expect(result.status).toBe(1);
});

test('should handle empty expected differences', () => {
  const followup = JSON.stringify({
    patient_id: "P008",
    diagnosis: [],
    medications: [],
    alerts: []
  });
  const emr = JSON.stringify({
    patient_id: "P008",
    diagnosis: [],
    medications: [],
    alerts: []
  });
  const expected = JSON.stringify([]);

  const result = runCli(['--followup', followup, '--emr', emr, '--expected', expected]);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Detection Rate: 0.00%');
});

test('should accept file paths for JSON input', () => {
  const followupPath = path.join(projectRoot, 'test_output', 'cli_test_followup.json');
  const emrPath = path.join(projectRoot, 'test_output', 'cli_test_emr.json');
  const expectedPath = path.join(projectRoot, 'test_output', 'cli_test_expected.json');

  fs.mkdirSync(path.dirname(followupPath), { recursive: true });
  fs.writeFileSync(followupPath, JSON.stringify({
    patient_id: "P007",
    diagnosis: [],
    medications: [],
    alerts: []
  }));
  fs.writeFileSync(emrPath, JSON.stringify({
    patient_id: "P007",
    diagnosis: [{"code": "E11.9", "name": "2型糖尿病"}],
    medications: [],
    alerts: []
  }));
  fs.writeFileSync(expectedPath, JSON.stringify([{
    field: "diagnosis",
    diff_type: "omission"
  }]));

  const result = runCli(['--followup', followupPath, '--emr', emrPath, '--expected', expectedPath]);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Detection Rate: 100.00%');

  // Cleanup
  fs.unlinkSync(followupPath);
  fs.unlinkSync(emrPath);
  fs.unlinkSync(expectedPath);
});

// Summary
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);