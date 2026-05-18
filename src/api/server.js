/**
 * Fastify Server - 随访语音小结 API 服务
 */

import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import cors from '@fastify/cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { spawnSync } from 'child_process';
import { validateAudioFile, validateEmrSummary } from './validators.js';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Call Python module via spawnSync (like tests/e2e.test.js)
 */
function callPythonModule(modulePath, functionName, args) {
  const projectRoot = dirname(__dirname);
  const pythonCode = `
import sys
sys.path.insert(0, '${modulePath.replace(/\\/g, '\\\\')}')
from ${path.basename(modulePath)} import ${functionName}
import json
result = ${functionName}(${JSON.stringify(args)})
print(json.dumps(result, ensure_ascii=False))
`;

  const result = spawnSync('python', ['-c', pythonCode], {
    cwd: projectRoot,
    encoding: 'utf-8',
    timeout: 30000
  });

  if (result.error || result.status !== 0) {
    throw new Error(result.stderr || result.message);
  }

  return JSON.parse(result.stdout.trim());
}

/**
 * 创建 Fastify 实例
 */
export function createServer(options = {}) {
  const fastify = Fastify({
    logger: options.logger !== false,
    ...options
  });

  // 注册插件
  fastify.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024 // 50MB
    }
  });
  fastify.register(cors);

  // 首页健康检查
  fastify.get('/', async (request, reply) => {
    return {
      service: 'followup-voice-summary',
      status: 'running',
      version: '1.0.0',
      endpoints: [
        'POST /followup - 单次随访处理',
        'POST /followup/batch - 批量处理',
        'GET /health - 健康检查'
      ]
    };
  });

  // 健康检查
  fastify.get('/health', async (request, reply) => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString()
    };
  });

  // 单次随访处理
  fastify.post('/followup', async (request, reply) => {
    const startTime = Date.now();

    try {
      // 收集所有字段
      const fields = {};
      let audioFile = null;

      // 处理 multipart 数据
      for await (const part of request.parts()) {
        if (part.type === 'file') {
          if (part.fieldname === 'audio') {
            // 读取文件内容
            const chunks = [];
            for await (const chunk of part.file) {
              chunks.push(chunk);
            }
            audioFile = {
              filename: part.filename,
              mimetype: part.mimetype,
              data: Buffer.concat(chunks)
            };
          }
        } else {
          // 普通字段
          const value = await part.value;
          fields[part.fieldname] = value;
        }
      }

      // 解析EMR摘要
      let emrSummary = {};
      if (fields.emr) {
        try {
          emrSummary = typeof fields.emr === 'string' ? JSON.parse(fields.emr) : fields.emr;
        } catch (e) {
          reply.code(400);
          return { error: 'EMR摘要JSON格式错误' };
        }
      } else if (fields.emrJson) {
        try {
          emrSummary = JSON.parse(fields.emrJson);
        } catch (e) {
          reply.code(400);
          return { error: 'EMR摘要JSON格式错误' };
        }
      }

      // 验证输入
      if (!audioFile) {
        reply.code(400);
        return { error: '缺少音频文件' };
      }

      const audioValidation = validateAudioFile(audioFile);
      if (!audioValidation.valid) {
        reply.code(400);
        return { error: audioValidation.error };
      }

      const emrValidation = validateEmrSummary(emrSummary);
      if (!emrValidation.valid) {
        reply.code(400);
        return { error: emrValidation.error };
      }

      // 步骤1: ASR转写 (使用mock因为没有真实ASR) - JavaScript直接调用
      const { transcribe } = await import('../asr/index.js');
      const asrResult = await transcribe(audioFile.filename, {
        asrConfig: { useMock: true, conversationType: 'standard' }
      });

      // 步骤2: LLM提取 - 通过spawnSync调用Python
      const projectRoot = path.join(__dirname, '../..');
      const llmCode = `
import sys
sys.path.insert(0, r'${projectRoot.replace(/\\/g, '\\\\')}\\src\\llm')
from llmExtractor import get_mock_extraction_result
import json
result = get_mock_extraction_result()
print(json.dumps(result, ensure_ascii=False))
`;
      const llmResult = spawnSync('python', ['-c', llmCode], {
        cwd: projectRoot,
        encoding: 'utf-8',
        timeout: 30000
      });
      if (llmResult.status !== 0) {
        throw new Error(llmResult.stderr || 'LLM extraction failed');
      }
      const followupSummary = JSON.parse(llmResult.stdout.trim());

      // 步骤3: 口径差检测 - 通过spawnSync调用Python（使用临时文件避免相对导入问题）
      const fs = await import('fs');
      const tmpCaliber = path.join(projectRoot, 'output', `tmp_caliber_${Date.now()}.py`);
      fs.mkdirSync(path.dirname(tmpCaliber), { recursive: true });
      // Replace JSON null with Python None to avoid "name 'null' is not defined" error
      const followupJson = JSON.stringify(followupSummary).replace(/null/g, 'None');
      const emrJson = JSON.stringify(emrSummary).replace(/null/g, 'None');
      fs.writeFileSync(tmpCaliber, `
import sys
sys.path.insert(0, r'${projectRoot.replace(/\\/g, '\\\\')}\\src')
from caliber.caliberDetector import detect
import json
result = detect(${followupJson}, ${emrJson})
print(json.dumps(result, ensure_ascii=False))
`, 'utf8');
      const caliberResult = spawnSync('python', [tmpCaliber], {
        cwd: projectRoot,
        encoding: 'utf-8',
        timeout: 30000
      });
      fs.unlinkSync(tmpCaliber);
      if (caliberResult.status !== 0) {
        throw new Error(caliberResult.stderr || 'Caliber detection failed');
      }
      const caliberDiffs = JSON.parse(caliberResult.stdout.trim());

      // 步骤4: 生成PDF - 通过spawnSync调用Python（使用临时文件）
      const tmpPdf = path.join(projectRoot, 'output', `tmp_pdf_${Date.now()}.py`);
      const followupForPdf = JSON.stringify(followupSummary).replace(/null/g, 'None');
      const caliberDiffsForPdf = JSON.stringify(caliberDiffs).replace(/null/g, 'None');
      fs.writeFileSync(tmpPdf, `
import sys
sys.path.insert(0, r'${projectRoot.replace(/\\/g, '\\\\')}\\src')
from output.pdfGenerator import generate
import json
result = generate(${followupForPdf}, ${caliberDiffsForPdf}, 'output')
print(json.dumps(result, ensure_ascii=False))
`, 'utf8');
      const pdfResult = spawnSync('python', [tmpPdf], {
        cwd: projectRoot,
        encoding: 'utf-8',
        timeout: 30000
      });
      fs.unlinkSync(tmpPdf);
      if (pdfResult.status !== 0) {
        throw new Error(pdfResult.stderr || 'PDF generation failed');
      }
      const pdfPath = JSON.parse(pdfResult.stdout.trim());

      const processingTime = Date.now() - startTime;

      return {
        success: true,
        data: {
          followupSummary,
          caliberDiffs,
          pdfPath
        },
        meta: {
          processingTimeMs: processingTime,
          asrDuration: asrResult.duration || 0,
          audioFile: audioFile.filename
        }
      };

    } catch (error) {
      fastify.log.error(error);
      reply.code(500);
      return {
        error: '处理失败',
        message: error.message
      };
    }
  });

  // 批量处理
  fastify.post('/followup/batch', async (request, reply) => {
    const startTime = Date.now();

    try {
      const data = await request.file();

      if (!data) {
        reply.code(400);
        return { error: '缺少批量处理CSV文件' };
      }

      // 读取CSV内容
      const chunks = [];
      for await (const chunk of data.file) {
        chunks.push(chunk);
      }
      const csvContent = Buffer.concat(chunks).toString('utf-8');

      // 解析CSV (简单实现)
      const lines = csvContent.split('\n').filter(line => line.trim());
      const results = [];
      const errors = [];

      // 跳过表头
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        const parts = line.split(',').map(p => p.trim());

        if (parts.length < 2) {
          errors.push({ line: i + 1, error: '字段不足' });
          continue;
        }

        const [audioPath, emrJson] = parts;

        try {
          const emr = JSON.parse(emrJson);
          // 执行处理流程 (简化，实际需要真实文件路径)
          results.push({
            line: i + 1,
            audioPath,
            status: 'skipped_mock',
            message: '批量处理需要真实文件路径'
          });
        } catch (e) {
          errors.push({ line: i + 1, error: e.message });
        }
      }

      const processingTime = Date.now() - startTime;

      return {
        success: true,
        data: {
          results,
          errors,
          total: lines.length - 1,
          processed: results.length,
          failed: errors.length
        },
        meta: {
          processingTimeMs: processingTime
        }
      };

    } catch (error) {
      fastify.log.error(error);
      reply.code(500);
      return {
        error: '批量处理失败',
        message: error.message
      };
    }
  });

  return fastify;
}

/**
 * 启动服务器
 */
export async function startServer(port = 3000, host = '0.0.0.0') {
  const server = createServer();

  try {
    await server.listen({ port, host });
    console.log(`Server running at http://${host}:${port}`);
    return server;
  } catch (err) {
    server.log.error(err);
    throw err;
  }
}

// 如果直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch(console.error);
}

export default { createServer, startServer };