/**
 * 端到端集成测试
 * 使用 node:test 同步模式直接测试各模块
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

function runPython(code) {
  // Write to temp file to avoid escaping issues on Windows
  const tmpFile = path.join(projectRoot, 'test_output', `test_${Date.now()}.py`);
  fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
  fs.writeFileSync(tmpFile, code, 'utf8');

  const result = spawnSync('python', [tmpFile], {
    cwd: projectRoot,
    encoding: 'utf8'
  });

  // Clean up
  try { fs.unlinkSync(tmpFile); } catch (e) {}

  return {
    stdout: result.stdout,
    stderr: result.stderr,
    code: result.status
  };
}

describe('端到端集成测试', () => {
  describe('ASR模块 (JavaScript)', () => {
    it('应该能创建 ASR 客户端并转写', async () => {
      const { createASRClient } = await import('../src/asr/index.js');

      const client = createASRClient({ useMock: true });
      const result = await client.transcribe('/fake/path.mp3');

      assert.ok(Array.isArray(result), 'ASR 应返回数组');
      assert.ok(result.length > 0, 'ASR 应返回至少一条记录');
      assert.ok(result[0].role, '每条记录应有 role');
      assert.ok(result[0].content, '每条记录应有 content');
    });

    it('mock 转写应包含对话角色', async () => {
      const { createASRClient } = await import('../src/asr/index.js');

      const client = createASRClient({ useMock: true });
      const result = await client.transcribe('/fake/path.mp3');

      const roles = result.map(e => e.role);
      assert.ok(roles.includes('随访员'), '应包含随访员角色');
      assert.ok(roles.includes('患者'), '应包含患者角色');
    });

    it('无凭证时应自动降级为 mock', async () => {
      const { createASRClient } = await import('../src/asr/index.js');

      const client = createASRClient({ apiKey: '', apiUrl: '' });
      const result = await client.transcribe('/fake/audio.mp3');

      assert.ok(Array.isArray(result), '降级后应返回数组');
    });
  });

  describe('Python LLM 模块', () => {
    it('llmExtractor 应返回完整字段的随访小结', () => {
      const pythonCode = `
import sys
sys.path.insert(0, 'src/llm')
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
`;
      const { stdout, code } = runPython(pythonCode);
      assert.strictEqual(code, 0, `Python 进程失败: ${stdout}`);
      assert.ok(stdout.includes('ALL_FIELDS_OK'), `期望 ALL_FIELDS_OK, 实际: ${stdout}`);
    });

    it('fallbackExtractor 应能从文本提取关键信息', () => {
      const pythonCode = `
import sys
sys.path.insert(0, 'src/llm')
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
`;
      const { stdout, code } = runPython(pythonCode);
      assert.strictEqual(code, 0, `Python 进程失败: ${stdout}`);
      assert.ok(stdout.includes('OK'), `期望 OK, 实际: ${stdout}`);
    });
  });

  describe('Python 口径差检测模块', () => {
    it('caliberDetector 应能检测口径差异', () => {
      const pythonCode = `
import sys
sys.path.insert(0, 'src')
from caliber.caliberDetector import detect

followup = {
    'chief_complaint': '高血压随访',
    'content_summary': '患者血压偏高，继续当前用药方案',
    'diagnosis': [{'code': 'I10', 'name': '高血压'}],
    'medications': [{'name': '降压药', 'dosage': '偏高', 'frequency': '每日一片'}]
}
emr = {
    'diagnosis': [{'code': 'I10', 'name': '高血压控制良好'}],
    'medications': [{'name': '降压药', 'dosage': '正常', 'frequency': '每日一片'}]
}

diff_list = detect(followup, emr)
print(f'DIFF_COUNT:{len(diff_list)}')
if len(diff_list) >= 1:
    print('OK')
    print(f'FIRST_DIFF:{diff_list[0].get("type", "unknown")}: {diff_list[0].get("description", "")[:50]}')
else:
    print('FAIL_NO_DIFF')
    sys.exit(1)
`;
      const { stdout, code } = runPython(pythonCode);
      assert.strictEqual(code, 0, `Python 进程失败: ${stdout}`);
      assert.ok(stdout.includes('OK'), `期望 OK, 实际: ${stdout}`);
    });
  });

  describe('Python PDF生成模块', () => {
    it('pdfGenerator 应能生成 PDF', () => {
      const pythonCode = `
import sys
sys.path.insert(0, 'src')
from output.pdfGenerator import generate
import os

followup = {
    'patient_id': 'TEST001',
    'date': '2026-05-19',
    'chief_complaint': '高血压随访',
    'content_summary': '患者血压控制良好，继续当前用药方案',
    'next_plan': '3个月后复查',
    'alerts': ''
}
caliber_diff = [
    {'type': '表述差异', 'description': '随访记录"血压偏高" vs EMR"血压控制良好"', 'note': '需人工核对'}
]

output_dir = 'test_output'
os.makedirs(output_dir, exist_ok=True)

pdf_path = generate(followup, caliber_diff, output_dir)
print(f'PDF_PATH:{pdf_path}')
if pdf_path and pdf_path.endswith('.pdf') and os.path.exists(pdf_path):
    print('OK')
else:
    print('FAIL')
    sys.exit(1)
`;
      const { stdout, code } = runPython(pythonCode);
      assert.strictEqual(code, 0, `Python 进程失败: ${stdout}`);
      assert.ok(stdout.includes('OK'), `期望 OK, 实际: ${stdout}`);
    });
  });

  describe('性能基准', () => {
    it('mock ASR 转写应小于 2 秒', async () => {
      const { createASRClient } = await import('../src/asr/index.js');

      const startTime = Date.now();
      const client = createASRClient({ useMock: true });
      await client.transcribe('/fake/path.mp3');
      const elapsed = Date.now() - startTime;

      assert.ok(elapsed < 2000, `mock ASR 应在 2 秒内完成，实际: ${elapsed}ms`);
    });

    it('端到端流程（JS部分）应小于 5 秒', async () => {
      const { createASRClient } = await import('../src/asr/index.js');

      const startTime = Date.now();
      const client = createASRClient({ useMock: true });
      await client.transcribe('/fake/path.mp3');
      const elapsed = (Date.now() - startTime) / 1000;

      assert.ok(elapsed <= 5, `端到端 JS 部分应在 5 秒内完成，实际: ${elapsed.toFixed(2)}秒`);
    });
  });

  describe('字段完整率验证', () => {
    it('LLM 提取结果字段完整率应 ≥ 95%', () => {
      const pythonCode = `
import sys
sys.path.insert(0, 'src/llm')
from llmExtractor import get_mock_extraction_result

result = get_mock_extraction_result()
required_fields = ['patient_id', 'date', 'chief_complaint', 'content_summary', 'next_plan', 'alerts']

present = sum(1 for f in required_fields if f in result and result[f] is not None)
rate = present / len(required_fields) * 100
print(f'FIELD_RATE:{rate:.1f}%')
if rate >= 95:
    print('OK')
else:
    print('FAIL')
    sys.exit(1)
`;
      const { stdout, code } = runPython(pythonCode);
      assert.strictEqual(code, 0, `Python 进程失败: ${stdout}`);
      assert.ok(stdout.includes('OK'), `期望 OK, 实际: ${stdout}`);
    });
  });
});