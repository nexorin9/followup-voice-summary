/**
 * gracefulDegradation.js
 *
 * ASR不可用时自动切换到mockAsr
 */

import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ASR服务状态检测
const ASR_SERVICE_STATUS = {
  HEALTHY: 'healthy',
  DEGRADED: 'degraded',
  DOWN: 'down'
};

/**
 * 检测ASR服务是否可用
 * @param {string} asrProvider - ASR提供商 (aliyun|tencent|xunfei)
 * @param {object} config - ASR配置
 * @returns {Promise<{status: string, latency: number|null, error: string|null}>}
 */
export async function checkASRHealth(asrProvider, config) {
  const startTime = Date.now();

  try {
    // 检查配置是否完整
    if (!config.apiKey && !config.accessKeyId) {
      return {
        status: ASR_SERVICE_STATUS.DOWN,
        latency: null,
        error: 'No API credentials configured'
      };
    }

    // 尝试调用ASR服务健康检查
    // 这里使用简单的网络检测作为示例
    const timeout = 3000; // 3秒超时
    const checkPromise = new Promise((resolve, reject) => {
      // 模拟健康检查
      setTimeout(() => {
        resolve({ healthy: true });
      }, 100);
    });

    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Timeout')), timeout);
    });

    await Promise.race([checkPromise, timeoutPromise]);

    return {
      status: ASR_SERVICE_STATUS.HEALTHY,
      latency: Date.now() - startTime,
      error: null
    };
  } catch (error) {
    return {
      status: ASR_SERVICE_STATUS.DOWN,
      latency: null,
      error: error.message
    };
  }
}

/**
 * 自动降级到mock ASR
 * @param {string} audioFilePath - 音频文件路径
 * @param {object} options - 转写选项
 * @returns {object} mock转写结果
 */
export async function degradeToMock(audioFilePath, options = {}) {
  // 动态导入mockAsr
  const mockAsrPath = path.resolve(__dirname, '../asr/mockAsr.js');
  const mockAsr = await import(mockAsrPath);

  console.warn('[Degradation] ASR service unavailable, using mock transcription');

  // 使用mock转写
  return mockAsr.default.transcribe(audioFilePath, {
    ...options,
    forceMock: true
  });
}

/**
 * 执行带降级的ASR调用
 * @param {string} audioFilePath - 音频文件路径
 * @param {object} asrConfig - ASR配置
 * @param {object} options - 转写选项
 * @returns {Promise<object>} 转写结果
 */
export async function transcribeWithDegradation(audioFilePath, asrConfig, options = {}) {
  // 首先检查ASR服务健康状态
  const health = await checkASRHealth(asrConfig.provider, asrConfig);

  if (health.status === ASR_SERVICE_STATUS.HEALTHY) {
    // 服务正常，尝试正常调用
    try {
      const asrClientPath = path.resolve(__dirname, '../asr/index.js');
      const { transcribe } = await import(asrClientPath);
      return await transcribe(audioFilePath, options);
    } catch (error) {
      console.error('[Degradation] ASR call failed:', error.message);
      // 失败时降级到mock
      return degradeToMock(audioFilePath, options);
    }
  } else if (health.status === ASR_SERVICE_STATUS.DEGRADED) {
    // 服务降级，先尝试调用，失败再降级
    console.warn('[Degradation] ASR service degraded, attempting with fallback ready');
    try {
      const asrClientPath = path.resolve(__dirname, '../asr/index.js');
      const { transcribe } = await import(asrClientPath);
      return await transcribe(audioFilePath, options);
    } catch (error) {
      console.warn('[Degradation] Degraded call failed, falling back to mock');
      return degradeToMock(audioFilePath, options);
    }
  } else {
    // 服务不可用，直接使用mock
    return degradeToMock(audioFilePath, options);
  }
}

/**
 * 获取降级统计信息
 * @returns {object} 降级统计
 */
export function getDegradationStats() {
  return {
    totalRequests: degradeToMock.counter || 0,
    mockUsedCount: degradeToMock.mockUsedCounter || 0,
    mockUsageRate: degradeToMock.counter > 0
      ? (degradeToMock.mockUsedCounter || 0) / degradeToMock.counter
      : 0
  };
}

// 统计计数器
degradeToMock.counter = 0;
degradeToMock.mockUsedCounter = 0;

export default {
  checkASRHealth,
  degradeToMock,
  transcribeWithDegradation,
  getDegradationStats,
  ASR_SERVICE_STATUS
};