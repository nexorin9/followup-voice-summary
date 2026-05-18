/**
 * 企业微信 Webhook 通知模块
 * 随访完成后自动推送通知到相关角色
 */
import crypto from 'crypto';

/**
 * 发送企业微信 Webhook 消息
 * @param {string} webhookUrl - 企业微信机器人 Webhook URL
 * @param {object} message - 消息内容
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function sendWecomMessage(webhookUrl, message) {
  if (!webhookUrl) {
    return { success: false, error: 'Webhook URL is required' };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const result = await response.json();

    if (result.errcode !== 0) {
      return {
        success: false,
        error: `企业微信错误: ${result.errmsg}`,
      };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Unknown error',
    };
  }
}

/**
 * 构建随访完成通知消息
 * @param {object} followupData - 随访数据
 * @returns {object} 企业微信消息格式
 */
export function buildFollowupCompleteMessage(followupData) {
  const {
    patient_id: patientId,
    date,
    content_summary: summary,
    caliber_diff: caliberDiff = [],
  } = followupData;

  // 主内容卡片
  const message = {
    msgtype: 'template_card',
    template_card: {
      card_type: 'text_notice',
      source: {
        desc: '随访系统自动通知',
      },
      emphasis: {
        title: '📋 随访记录已完成',
      },
      quote: {
        title: `患者: ${patientId}`,
        description: date,
      },
      sub_title_text: summary ? summary.substring(0, 100) + (summary.length > 100 ? '...' : '') : '无摘要',
      horizontal_content_list: [
        {
          keyname: '患者ID',
          value: patientId,
        },
        {
          keyname: '随访日期',
          value: date,
        },
        {
          keyname: '口径差数量',
          value: caliberDiff.length > 0 ? `${caliberDiff.length} 条` : '无',
        },
      ],
      card_action: {
        type: 1,
        url: process.env.FOLLOWUP_UI_URL || 'http://localhost:3000',
      },
    },
  };

  // 如果有口径差，添加告警提示
  if (caliberDiff.length > 0) {
    message.template_card.emphasis = {
      title: '⚠️ 随访记录已完成 - 需复核口径差',
    };

    // 添加口径差摘要到消息
    const diffTypes = caliberDiff.map((d) => d.type).join('、');
    message.template_card.horizontal_content_list.push({
      keyname: '口径差类型',
      value: diffTypes,
    });
  }

  return message;
}

/**
 * 构建口径差告警通知消息
 * @param {object} followupData - 随访数据
 * @param {Array} caliberDiffList - 口径差列表
 * @returns {object} 企业微信消息格式
 */
export function buildCaliberDiffAlertMessage(followupData, caliberDiffList) {
  const { patient_id: patientId, date } = followupData;

  // 按严重程度分组
  const highSeverity = caliberDiffList.filter((d) => d.severity === 'high');
  const mediumSeverity = caliberDiffList.filter((d) => d.severity === 'medium');
  const lowSeverity = caliberDiffList.filter((d) => d.severity === 'low');

  let alertText = '';
  if (highSeverity.length > 0) {
    alertText += `\n🔴 高优先级: ${highSeverity.length} 条`;
  }
  if (mediumSeverity.length > 0) {
    alertText += `\n🟡 中优先级: ${mediumSeverity.length} 条`;
  }
  if (lowSeverity.length > 0) {
    alertText += `\n🟢 低优先级: ${lowSeverity.length} 条`;
  }

  const message = {
    msgtype: 'text',
    text: {
      content: `【口径差告警】患者 ${patientId} (${date})\n检测到 ${caliberDiffList.length} 条口径差，请及时复核。${alertText}\n\n请登录随访系统进行复核确认。`,
    },
  };

  return message;
}

/**
 * 生成 Webhook 签名（用于安全性增强）
 * @param {string} secret - 密钥
 * @param {string} timestamp - 时间戳
 * @returns {string} 签名
 */
export function generateWecomSignature(secret, timestamp) {
  const str = `${timestamp}\n${secret}`;
  return crypto.createHash('sha256').update(str).digest('hex');
}

/**
 * 企业微信通知客户端类
 */
export class WecomClient {
  constructor(webhookUrl, secret = null) {
    this.webhookUrl = webhookUrl;
    this.secret = secret;
  }

  /**
   * 发送随访完成通知
   * @param {object} followupData - 随访数据
   */
  async notifyFollowupComplete(followupData) {
    const message = buildFollowupCompleteMessage(followupData);
    return sendWecomMessage(this.webhookUrl, message);
  }

  /**
   * 发送口径差告警通知
   * @param {object} followupData - 随访数据
   * @param {Array} caliberDiffList - 口径差列表
   */
  async notifyCaliberDiffAlert(followupData, caliberDiffList) {
    const message = buildCaliberDiffAlertMessage(followupData, caliberDiffList);
    return sendWecomMessage(this.webhookUrl, message);
  }

  /**
   * 发送自定义文本消息
   * @param {string} content - 消息内容
   */
  async sendTextMessage(content) {
    return sendWecomMessage(this.webhookUrl, { msgtype: 'text', text: { content } });
  }

  /**
   * 发送 Markdown 消息
   * @param {string} content - Markdown 内容
   */
  async sendMarkdownMessage(content) {
    return sendWecomMessage(this.webhookUrl, { msgtype: 'markdown', markdown: { content } });
  }
}

export default {
  sendWecomMessage,
  buildFollowupCompleteMessage,
  buildCaliberDiffAlertMessage,
  generateWecomSignature,
  WecomClient,
};