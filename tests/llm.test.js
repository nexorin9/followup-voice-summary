/**
 * Tests for LLM structured extraction module.
 * Validates extraction prompt, fallback mechanism, and field completeness.
 */

import { describe, it, expect } from '@jest/globals';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const srcLlmPath = path.join(projectRoot, 'src', 'llm');

// Helper to run Python code via temp file to avoid shell escaping issues
async function runPython(code) {
    const tempFile = path.join(projectRoot, '_test_temp.py');
    const fullCode = `import sys
sys.path.insert(0, r'${srcLlmPath}')
${code}
`;
    fs.writeFileSync(tempFile, fullCode, 'utf-8');

    return new Promise((resolve) => {
        const proc = spawn('python', [tempFile], {
            cwd: projectRoot,
            shell: true,
            windowsHide: true
        });

        let stdout = '';
        let stderr = '';

        proc.stdout.on('data', (data) => { stdout += data.toString(); });
        proc.stderr.on('data', (data) => { stderr += data.toString(); });

        proc.on('close', (code) => {
            try { fs.unlinkSync(tempFile); } catch (e) { /* ignore */ }
            resolve({ code, stdout, stderr });
        });
    });
}

describe('LLM Extraction Module', () => {
    describe('extractPrompt.py', () => {
        it('should contain all required extraction fields', () => {
            const promptPath = path.join(srcLlmPath, 'extractPrompt.py');
            const content = fs.readFileSync(promptPath, 'utf-8');

            const requiredFields = [
                'patient_id',
                'date',
                'chief_complaint',
                'content_summary',
                'next_plan',
                'alerts'
            ];

            for (const field of requiredFields) {
                expect(content).toContain(field);
            }
        });
    });

    describe('llmExtractor.py', () => {
        it('should provide get_mock_extraction_result with complete fields', async () => {
            const result = await runPython(`
from llmExtractor import get_mock_extraction_result
result = get_mock_extraction_result()
required_fields = ['patient_id', 'date', 'chief_complaint', 'content_summary', 'next_plan', 'alerts']
missing = [f for f in required_fields if f not in result]
if missing:
    print('MISSING_FIELDS:', ','.join(missing))
    sys.exit(1)
if len(result.get('content_summary', '')) < 50:
    print('CONTENT_SUMMARY_TOO_SHORT')
    sys.exit(1)
print('ALL_FIELDS_OK')
`);

            if (result.code !== 0) {
                console.error('stdout:', result.stdout, 'stderr:', result.stderr);
            }
            expect(result.code).toBe(0);
            expect(result.stdout.trim()).toContain('ALL_FIELDS_OK');
        });

        it('should have at least 5 required fields present', async () => {
            const result = await runPython(`
from llmExtractor import get_mock_extraction_result
result = get_mock_extraction_result()
required_fields = ['patient_id', 'date', 'chief_complaint', 'content_summary', 'next_plan', 'alerts']
present = sum(1 for f in required_fields if f in result and result[f] is not None)
print(f'FIELD_COUNT:{present}/{len(required_fields)}')
if present >= 5:
    print('OK')
else:
    print('FAIL')
    sys.exit(1)
`);

            expect(result.code).toBe(0);
            expect(result.stdout.trim()).toContain('OK');
        });
    });

    describe('fallbackExtractor.py', () => {
        it('should extract chief complaint from mock transcript', async () => {
            const result = await runPython(`
from fallbackExtractor import extract
mock_transcript = "患者诉咳嗽三天发热一天昨天量的38度5吃了阿莫西林没什么效果"
result = extract(mock_transcript, None)
chief = result.get("chief_complaint", "")
print(f'CHIEF:{chief[:100]}')
if chief and len(chief) > 5:
    print('OK')
else:
    print('FAIL')
    sys.exit(1)
`);

            console.error('Test output:', result.stdout.trim());
            expect(result.code).toBe(0);
        });

        it('should extract date and alerts from transcript', async () => {
            const result = await runPython(`
from fallbackExtractor import extract
mock_transcript = "今天随访患者血压偏高平时吃降压药建议三天后复诊"
result = extract(mock_transcript, None)
date = result.get("date", "")
alerts = result.get("alerts", [])
print(f'DATE:{date}')
print(f'ALERTS:{alerts}')
if date and len(alerts) > 0:
    print('OK')
else:
    print('FAIL')
    sys.exit(1)
`);

            console.error('Test output:', result.stdout.trim());
            expect(result.code).toBe(0);
        });
    });
});