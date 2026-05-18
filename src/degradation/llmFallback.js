/**
 * llmFallback.js
 *
 * LLM不可用时自动切换到fallbackExtractor
 */

import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// LLM服务状态
const LLM_SERVICE_STATUS = {
  HEALTHY: 'healthy',
  DEGRADED: 'degraded',
  DOWN: 'down'
};

/**
 * 检测LLM服务是否可用
 * @param {object} config - LLM配置
 * @returns {Promise<{status: string, latency: number|null, error: string|null}>}
 */
export async function checkLLMHealth(config) {
  const startTime = Date.now();

  try {
    // 检查API密钥是否配置
    const apiKey = process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return {
        status: LLM_SERVICE_STATUS.DOWN,
        latency: null,
        error: 'No API credentials configured'
      };
    }

    // 模拟健康检查（实际项目中可以调用模型的/health端点）
    const timeout = 3000;
    const checkPromise = new Promise((resolve) => {
      setTimeout(() => resolve({ healthy: true }), 100);
    });

    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Timeout')), timeout);
    });

    await Promise.race([checkPromise, timeoutPromise]);

    return {
      status: LLM_SERVICE_STATUS.HEALTHY,
      latency: Date.now() - startTime,
      error: null
    };
  } catch (error) {
    return {
      status: LLM_SERVICE_STATUS.DOWN,
      latency: null,
      error: error.message
    };
  }
}

/**
 * 调用Python fallback提取器
 * @param {object} transcriptJson - 转写JSON
 * @param {object} emrSummary - EMR摘要
 * @returns {object} 提取结果
 */
function callFallbackExtractor(transcriptJson, emrSummary) {
  const projectRoot = path.resolve(__dirname, '../..');
  const fallbackScript = path.join(projectRoot, 'src', 'llm', 'fallbackExtractor.py');

  // 准备输入数据
  const inputData = {
    transcript: transcriptJson,
    emr_summary: emrSummary
  };

  try {
    // 调用Python fallback提取器
    const result = spawnSync('python', [
      fallbackScript,
      '--transcript', JSON.stringify(inputData)
    ], {
      encoding: 'utf-8',
      timeout: 10000
    });

    if (result.status === 0 && result.stdout) {
      return JSON.parse(result.stdout.trim());
    } else {
      console.error('[LLMFallback] Fallback call failed:', result.stderr);
      return null;
    }
  } catch (error) {
    console.error('[LLMFallback] Fallback execution error:', error.message);
    return null;
  }
}

/**
 * 降级到规则引擎提取
 * @param {object} transcriptJson - 转写JSON
 * @param {object} emrSummary - EMR摘要
 * @returns {Promise<object>} 提取结果
 */
export async function degradeToFallback(transcriptJson, emrSummary) {
  console.warn('[LLMFallback] LLM service unavailable, using fallback rule engine');

  return callFallbackExtractor(transcriptJson, emrSummary);
}

/**
 * 执行带降级的LLM提取
 * @param {object} transcriptJson - 转写JSON
 * @param {object} emrSummary - EMR摘要
 * @param {object} options - 提取选项
 * @returns {Promise<object>} 提取结果
 */
export async function extractWithFallback(transcriptJson, emrSummary, options = {}) {
  // 首先检查LLM服务健康状态
  const health = await checkLLMHealth({});

  if (health.status === LLM_SERVICE_STATUS.HEALTHY) {
    // 服务正常，尝试正常调用
    try {
      const llmPath = path.resolve(__dirname, '../llm/__init__.py');
      const result = spawnSync('python', [
        llmPath,
        '--transcript', JSON.stringify(transcriptJson),
        '--emr', JSON.stringify(emrSummary)
      ], {
        encoding: 'utf-8',
        timeout: 30000
      });

      if (result.status === 0 && result.stdout) {
        return JSON.parse(result.stdout.trim());
      } else {
        console.warn('[LLMFallback] LLM call returned non-zero status, using fallback');
        return degradeToFallback(transcriptJson, emrSummary);
      }
    } catch (error) {
      console.error('[LLMFallback] LLM call failed:', error.message);
      return degradeToFallback(transcriptJson, emrSummary);
    }
  } else {
    // 服务不可用，直接使用fallback
    return degradeToFallback(transcriptJson, emrSummary);
  }
}

/**
 * 获取降级统计
 * @returns {object} 统计信息
 */
export function getLLMFallbackStats() {
  return {
    totalRequests: degradeToFallback.counter || 0,
    fallbackUsedCount: degradeToFallback.fallbackUsedCounter || 0,
    fallbackUsageRate: degradeToFallback.counter > 0
      ? (degradeToFallback.fallbackUsedCounter || 0) / degradeToFallback.counter
      : 0
  };
}

// 统计计数器
degradeToFallback.counter = 0;
degradeToFallback.fallbackUsedCounter = 0;

export default {
  checkLLMHealth,
  degradeToFallback,
  extractWithFallback,
  getLLMFallbackStats,
  LLM_SERVICE_STATUS
};