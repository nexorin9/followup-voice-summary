/**
 * ASR 语音转写模块 - 统一入口
 * 支持真实 ASR 和 Mock 降级
 */

import { ASRClient } from './asrClient.js';
import { MockASR, createMockASR } from './mockAsr.js';
import { parseAudioFile } from './audioFileParser.js';

const ASR_PROVIDERS = {
  ALIYUN: 'aliyun',
  TENCENT: 'tencent',
  XUNFEI: 'xunfei'
};

/**
 * 创建 ASR 客户端
 * @param {Object} config - 配置
 * @param {string} config.provider - ASR 提供商
 * @param {string} config.apiUrl - API 地址
 * @param {string} config.apiKey - API 密钥
 * @param {string} config.appId - 应用 ID
 * @param {boolean} config.useMock - 是否强制使用 Mock
 * @returns {ASRClient|MockASR}
 */
export function createASRClient(config = {}) {
  if (config.useMock) {
    return new MockASR({ conversationType: config.conversationType });
  }

  // 检查是否配置了真实的 ASR 凭证
  if (!config.apiKey || !config.apiUrl) {
    console.warn('[ASR] ASR credentials not configured, using mock fallback');
    return new MockASR({ conversationType: config.conversationType });
  }

  return new ASRClient(config);
}

/**
 * 执行语音转写
 * @param {string} audioFilePath - 音频文件路径
 * @param {Object} options - 选项
 * @param {Object} options.asrConfig - ASR 配置
 * @param {number} options.audioDuration - 音频时长（秒）
 * @returns {Promise<Array<{role: string, content: string, timestamp: number}>>}
 */
export async function transcribe(audioFilePath, options = {}) {
  const { asrConfig = {}, audioDuration = 0 } = options;

  // 解析音频文件获取元数据
  let audioInfo = { duration: audioDuration };
  try {
    audioInfo = await parseAudioFile(audioFilePath);
  } catch (error) {
    console.warn(`[ASR] Failed to parse audio file: ${error.message}, using provided duration`);
  }

  // 创建 ASR 客户端（自动降级）
  const asrClient = createASRClient(asrConfig);

  // 执行转写
  const result = await asrClient.transcribe(audioFilePath, {
    duration: audioInfo.duration
  });

  return result;
}

/**
 * 检查 ASR 服务是否可用
 * @param {Object} config - ASR 配置
 * @returns {Promise<boolean>}
 */
export async function checkASRAvailability(config = {}) {
  try {
    const client = createASRClient(config);
    // 尝试一次快速调用
    await client.transcribe('__test__', { duration: 1 });
    return true;
  } catch (error) {
    return false;
  }
}

export { ASRClient, MockASR, createMockASR, parseAudioFile };
export default { transcribe, createASRClient, checkASRAvailability, ASRClient, MockASR };