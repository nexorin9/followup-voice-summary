/**
 * Mock ASR 实现 - 当 ASR 服务不可用时降级使用
 * 内置示例对话，支持测试和离线场景
 */

const MOCK_CONVERSATIONS = {
  // 标准随访对话
  standard: [
    { role: '随访员', content: '您好，我是某某医院的随访专员，请问您是王先生吗？', timestamp: 0 },
    { role: '患者', content: '是的，我是王先生。上周出院后感觉还不错。', timestamp: 5000 },
    { role: '随访员', content: '好的，那您出院后有没有按时服药？', timestamp: 12000 },
    { role: '患者', content: '我每天都有吃药，医生开的降压药和降糖药都有吃。', timestamp: 20000 },
    { role: '随访员', content: '剂量还记得吗？有没有什么不适？', timestamp: 30000 },
    { role: '患者', content: '剂量和出院时一样，没什么不舒服，就是有时候有点口干。', timestamp: 40000 },
    { role: '随访员', content: '口干可能是药物副作用，如果持续可以来医院复查。谢谢您的配合，再见。', timestamp: 50000 }
  ],

  // 术后随访对话
  postSurgery: [
    { role: '随访员', content: '您好，我是医院随访中心李护士，想了解一下您术后的恢复情况。', timestamp: 0 },
    { role: '患者', content: '您好李护士，我恢复得还可以。', timestamp: 4000 },
    { role: '随访员', content: '伤口疼不疼？有没有发热或其他不适？', timestamp: 10000 },
    { role: '患者', content: '伤口有点疼，但没有发热，其他都还好。', timestamp: 18000 },
    { role: '随访员', content: '注意伤口清洁，按时服药，一周后来复查。谢谢，再见。', timestamp: 25000 }
  ],

  // 慢病随访对话
  chronic: [
    { role: '随访员', content: '您好张先生，我是您的随访医生，想了解一下您的血压血糖控制情况。', timestamp: 0 },
    { role: '患者', content: '您好，我最近血压有点不稳定，时高时低。', timestamp: 6000 },
    { role: '随访员', content: '您有坚持测量血压吗？数值大概是多少？', timestamp: 15000 },
    { role: '患者', content: '我每天早上测，大概在140到160之间徘徊。', timestamp: 24000 },
    { role: '随访员', content: '这个数值偏高，建议您尽快来医院调整用药方案。', timestamp: 35000 }
  ]
};

/**
 * 获取 Mock ASR 转写结果
 * @param {string} conversationType - 对话类型 (standard|postSurgery|chronic)
 * @returns {Array<{role: string, content: string, timestamp: number}>}
 */
export function getMockTranscript(conversationType = 'standard') {
  const transcript = MOCK_CONVERSATIONS[conversationType] || MOCK_CONVERSATIONS.standard;
  return JSON.parse(JSON.stringify(transcript)); // 深拷贝避免修改原始数据
}

/**
 * Mock ASR 类 - 提供与 ASRClient 相同的接口
 */
export class MockASR {
  constructor(config = {}) {
    this.conversationType = config.conversationType || 'standard';
  }

  /**
   * 获取模拟转写结果
   * @param {string} audioFilePath - 音频文件路径（此处忽略）
   * @param {Object} options - 选项
   * @returns {Promise<Array<{role: string, content: string, timestamp: number}>>}
   */
  async transcribe(audioFilePath, options = {}) {
    // 模拟异步延迟
    await this._sleep(500);
    return getMockTranscript(this.conversationType);
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * 创建默认 Mock ASR 实例
 */
export function createMockASR(conversationType = 'standard') {
  return new MockASR({ conversationType });
}

export default { MockASR, createMockASR, getMockTranscript, MOCK_CONVERSATIONS };