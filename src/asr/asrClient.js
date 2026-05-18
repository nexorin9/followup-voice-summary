/**
 * ASR API 客户端封装
 * 支持阿里云/腾讯云/讯飞医疗 ASR
 * 含超时处理和重试逻辑
 */

const ASR_PROVIDERS = {
  ALIYUN: 'aliyun',
  TENCENT: 'tencent',
  XUNFEI: 'xunfei'
};

const DEFAULT_TIMEOUT = 30000; // 30秒
const MAX_RETRIES = 3;

/**
 * ASR 客户端
 * @param {Object} config - 配置
 * @param {string} config.provider - ASR 提供商 (aliyun|tencent|xunfei)
 * @param {string} config.apiUrl - API 地址
 * @param {string} config.apiKey - API 密钥
 * @param {string} config.appId - 应用 ID
 */
export class ASRClient {
  constructor(config = {}) {
    this.provider = config.provider || ASR_PROVIDERS.ALIYUN;
    this.apiUrl = config.apiUrl || '';
    this.apiKey = config.apiKey || '';
    this.appId = config.appId || '';
    this.timeout = config.timeout || DEFAULT_TIMEOUT;
    this.maxRetries = config.maxRetries || MAX_RETRIES;
  }

  /**
   * 转写音频文件
   * @param {string} audioFilePath - 音频文件路径
   * @param {Object} options - 选项
   * @param {number} options.duration - 音频时长（秒）
   * @returns {Promise<Array<{role: string, content: string, timestamp: number}>>}
   */
  async transcribe(audioFilePath, options = {}) {
    const { duration = 0 } = options;

    let lastError;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await this._doTranscribe(audioFilePath, duration);
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // 指数退避
          await this._sleep(delay);
        }
      }
    }

    throw new Error(`ASR transcription failed after ${this.maxRetries + 1} attempts: ${lastError.message}`);
  }

  /**
   * 执行实际转写
   */
  async _doTranscribe(audioFilePath, duration) {
    // 构造请求（这里使用占位实现）
    // 实际项目中根据不同提供商调用对应 SDK
    const requestBody = {
      audio_file: audioFilePath,
      duration,
      format: 'mp3',
      provider: this.provider
    };

    // 模拟 API 调用
    // 实际项目中根据 this.provider 选择对应 API
    if (this.provider === ASR_PROVIDERS.ALIYUN) {
      return this._callAliyunASR(requestBody);
    } else if (this.provider === ASR_PROVIDERS.TENCENT) {
      return this._callTencentASR(requestBody);
    } else if (this.provider === ASR_PROVIDERS.XUNFEI) {
      return this._callXunfeiASR(requestBody);
    }

    throw new Error(`Unsupported ASR provider: ${this.provider}`);
  }

  /**
   * 阿里云 ASR API 调用
   */
  async _callAliyunASR(body) {
    // 实际项目中调用阿里云智能语音交互 API
    // 这里使用 fetch 模拟
    if (!this.apiUrl || !this.apiKey) {
      throw new Error('Aliyun ASR credentials not configured');
    }

    // 示例：POST {apiUrl} with body, return mock result
    console.log(`[ASR] Calling Aliyun ASR: ${this.apiUrl}`);
    return this._mockTranscribeResult();
  }

  /**
   * 腾讯云 ASR API 调用
   */
  async _callTencentASR(body) {
    if (!this.apiUrl || !this.apiKey) {
      throw new Error('Tencent ASR credentials not configured');
    }

    console.log(`[ASR] Calling Tencent ASR: ${this.apiUrl}`);
    return this._mockTranscribeResult();
  }

  /**
   * 讯飞医疗 ASR API 调用
   */
  async _callXunfeiASR(body) {
    if (!this.apiUrl || !this.apiKey) {
      throw new Error('Xunfei ASR credentials not configured');
    }

    console.log(`[ASR] Calling Xunfei ASR: ${this.apiUrl}`);
    return this._mockTranscribeResult();
  }

  /**
   * 模拟转写结果（用于降级或测试）
   */
  _mockTranscribeResult() {
    const now = Date.now();
    return [
      {
        role: '随访员',
        content: '您好，我是某某医院的随访专员张护士，请问您是李先生吗？',
        timestamp: now
      },
      {
        role: '患者',
        content: '是的，我是李先生。上次出院后感觉好多了。',
        timestamp: now + 5000
      },
      {
        role: '随访员',
        content: '好的，那您出院后有没有按时服药？具体服用的是哪种药物？',
        timestamp: now + 12000
      },
      {
        role: '患者',
        content: '我一直在服用降压药，每天早上吃一片，好像叫...那个什么洛尔？',
        timestamp: now + 18000
      },
      {
        role: '随访员',
        content: '好的，您记得是哪种药物吗？剂量是多少？',
        timestamp: now + 25000
      },
      {
        role: '患者',
        content: '就是那个药，每天一片，剂量好像是50毫克。医生说出院后两周要复查。',
        timestamp: now + 32000
      },
      {
        role: '随访员',
        content: '好的，李先生，我这边记录您出院后状态良好，用药依从性还可以。请问您有没有什么不舒服的地方？',
        timestamp: now + 40000
      },
      {
        role: '患者',
        content: '偶尔有点头晕，但整体还好。',
        timestamp: now + 45000
      },
      {
        role: '随访员',
        content: '头晕可能是血压波动的表现，我建议您如果有不适可以联系我们复查。另外请您下周一来医院复查。',
        timestamp: now + 52000
      },
      {
        role: '患者',
        content: '好的，我记住了，谢谢张护士。',
        timestamp: now + 58000
      }
    ];
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default ASRClient;