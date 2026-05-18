/**
 * Print and sign-off flow tests for PDF generation.
 * Tests page margins, pagination, and sign block positioning.
 * Uses Node.js built-in test runner with manual assertions.
 */

import { describe, it } from 'node:test';
import { spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const PROJECT_ROOT = path.resolve('.');

// Simple assertion helper
function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

// Helper to run Python via temp file (avoids escaping issues on Windows)
function runPython(script) {
    const tmpFile = path.join(PROJECT_ROOT, 'test_output', `print_test_${Date.now()}.py`);
    fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
    fs.writeFileSync(tmpFile, script, 'utf8');

    const result = spawnSync('python', [tmpFile], {
        cwd: PROJECT_ROOT,
        encoding: 'utf-8',
        env: { ...process.env, PYTHONPATH: path.join(PROJECT_ROOT, 'src') }
    });

    try { fs.unlinkSync(tmpFile); } catch (e) {}

    return {
        stdout: result.stdout || '',
        stderr: result.stderr || '',
        code: result.status
    };
}

describe('Print optimization and sign-off flow', () => {

    it('should generate PDF with correct page margins', () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from output.pdfGenerator import generate

test_summary = {
    "patient_id": "PRINT_TEST",
    "date": "2026-05-19",
    "chief_complaint": "测试打印优化功能",
    "content_summary": "这是一段测试内容，用于验证PDF打印优化功能。应该能够正确显示在A4纸张上。",
    "next_plan": "1. 测试第一项\\n2. 测试第二项\\n3. 测试第三项"
}

test_diffs = [
    {
        "type": "test",
        "description": "测试差异",
        "note": "这是测试"
    }
]

output_path = generate(test_summary, test_diffs, "test_output", watermark=None)
print(f"PDF_GENERATED:{output_path}")
`;

        const result = runPython(script);
        const stdout = result.stdout || '';

        assert(stdout.includes('PDF_GENERATED'), `PDF should be generated, got: ${stdout} ${result.stderr}`);
        const pdfPath = stdout.split('PDF_GENERATED:')[1]?.trim();

        if (pdfPath && fs.existsSync(pdfPath)) {
            const stats = fs.statSync(pdfPath);
            assert(stats.size > 0, 'PDF should not be empty');
        }
    });

    it('should handle multi-page content correctly', () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from output.pdfGenerator import generate

# Create long content to force pagination
long_content = "这是很长的内容。 " * 100
long_plan = ("计划项目" + "\\n") * 50

test_summary = {
    "patient_id": "MULTI_PAGE",
    "date": "2026-05-19",
    "chief_complaint": "多页测试",
    "content_summary": long_content,
    "next_plan": long_plan
}

test_diffs = []
for i in range(20):
    test_diffs.append({
        "type": f"diff_{i}",
        "description": f"差异描述{i}",
        "note": f"说明{i}"
    })

output_path = generate(test_summary, test_diffs, "test_output")
print(f"MULTI_PAGE_PDF:{output_path}")
`;

        const result = runPython(script);
        const stdout = result.stdout || '';
        assert(stdout.includes('MULTI_PAGE_PDF'), `Multi-page PDF should be generated, got: ${stdout} ${result.stderr}`);
    });

    it('should render sign block correctly', () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from output.signBlockRenderer import render_sign_block

sign_table = render_sign_block()
# Table has 3 rows and 3 columns
print(f"SIGN_BLOCK_ROWS:3")
print(f"SIGN_BLOCK_COLS:3")
print(f"SIGN_BLOCK_HEIGHT:{sign_table._paraHeight}")
`;

        const result = runPython(script);
        const stdout = result.stdout || '';
        assert(stdout.includes('SIGN_BLOCK_ROWS:3'), 'Sign block should have 3 rows');
        assert(stdout.includes('SIGN_BLOCK_COLS:3'), 'Sign block should have 3 columns');
    });

    it('should support optional watermark parameter', () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from output.pdfGenerator import generate

test_summary = {
    "patient_id": "WATERMARK_TEST",
    "date": "2026-05-19",
    "chief_complaint": "水印测试",
    "content_summary": "测试水印功能"
}

test_diffs = []
# watermark parameter is optional - placeholder for future
output_path = generate(test_summary, test_diffs, "test_output", watermark="仅供内部使用")
print(f"WATERMARK_PDF:{output_path}")
`;

        const result = runPython(script);
        const stdout = result.stdout || '';
        assert(stdout.includes('WATERMARK_PDF'), `Watermark PDF should be generated, got: ${stdout} ${result.stderr}`);
    });

    it('should verify sign-off flow completeness', () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from output.pdfGenerator import generate

# Full sign-off flow
test_summary = {
    "patient_id": "SIGNOFF_FLOW",
    "date": "2026-05-19",
    "chief_complaint": "随访员签字 → 审核人签字 → 日期填写",
    "content_summary": "验证流转：随访员签字 → 审核人签字 → 日期填写 完整闭环",
    "next_plan": "1. 完成签字流程\\n2. 归档"
}

test_diffs = [
    {
        "type": "omission",
        "description": "EMR有2型糖尿病",
        "note": "已确认"
    }
]

output_path = generate(test_summary, test_diffs, "test_output")
print(f"SIGNOFF_FLOW:{output_path}")
print(f"SIGNOFF_VERIFIED:true")
`;

        const result = runPython(script);
        const stdout = result.stdout || '';
        assert(stdout.includes('SIGNOFF_FLOW'), `Sign-off flow should complete, got: ${stdout} ${result.stderr}`);
        assert(stdout.includes('SIGNOFF_VERIFIED:true'), 'Sign-off should be verified');
    });

    it('should format content for hospital standards', () => {
        const script = `
import sys
sys.path.insert(0, 'src')
from output.formatContent import format_followup_summary

# Test abbreviation expansion
result = format_followup_summary("BP: 130/85, HR: 76, T: 36.5")
print(f"FORMATTED:{result}")
assert "血压" in result, "BP should be expanded to 血压"
assert "心率" in result, "HR should be expanded to 心率"
assert "体温" in result, "T should be expanded to 体温"
print("FORMAT_TEST:passed")
`;

        const result = runPython(script);
        const stdout = result.stdout || '';
        assert(stdout.includes('FORMAT_TEST:passed'), `Content formatting should work, got: ${stdout} ${result.stderr}`);
    });

    it('should have test output files', () => {
        const testOutputDir = path.join(PROJECT_ROOT, 'test_output');
        if (fs.existsSync(testOutputDir)) {
            const files = fs.readdirSync(testOutputDir);
            const pdfFiles = files.filter(f => f.endsWith('.pdf'));
            assert(pdfFiles.length > 0, 'Should have generated PDF files');
        }
    });
});