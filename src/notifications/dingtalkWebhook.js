/**
 * 钉钉 Webhook 通知模块
 * 随访完成后自动推送通知到相关角色
 */

/**
 * 发送钉钉 Webhook 消息
 * @param {string} webhookUrl - 钉钉机器人 Webhook URL
 * @param {object} message - 消息内容
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function sendDingtalkMessage(webhookUrl, message) {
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
        error: `钉钉错误: ${result.errmsg}`,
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
 * 构建随访完成通知消息（钉钉 ActionCard 格式）
 * @param {object} followupData - 随访数据
 * @param {string} actionUrl - 点击卡片后跳转的 URL
 * @returns {object} 钉钉消息格式
 */
export function buildFollowupCompleteMessage(followupData, actionUrl = null) {
  const {
    patient_id: patientId,
    date,
    content_summary: summary,
    caliber_diff: caliberDiff = [],
  } = followupData;

  const hasCaliberDiff = caliberDiff.length > 0;
  const title = hasCaliberDiff ? '⚠️ 随访记录已完成 - 需复核口径差' : '📋 随访记录已完成';

  const summaryText = summary
    ? summary.substring(0, 200) + (summary.length > 200 ? '...' : '')
    : '无摘要';

  const diffInfo = hasCaliberDiff
    ? `\n\n**口径差信息**\n- 数量: ${caliberDiff.length} 条\n- 类型: ${caliberDiff.map((d) => d.type).join('、')}`
    : '';

  const markdownContent = `### ${title}\n\n**患者信息**\n- 患者ID: ${patientId}\n- 随访日期: ${date}\n\n**随访摘要**\n${summaryText}${diffInfo}\n\n---\n*来自随访语音摘要系统*`;

  const message = {
    msgtype: 'markdown',
    markdown: {
      title,
      text: markdownContent,
    },
  };

  // 如果提供了 actionUrl，转换为 ActionCard 类型
  if (actionUrl) {
    return {
      msgtype: 'action_card',
      action_card: {
        title,
        markdown: markdownContent,
        single_title: '查看详情',
        single_url: actionUrl,
      },
    };
  }

  return message;
}

/**
 * 构建口径差告警通知消息
 * @param {object} followupData - 随访数据
 * @param {Array} caliberDiffList - 口径差列表
 * @returns {object} 钉钉消息格式
 */
export function buildCaliberDiffAlertMessage(followupData, caliberDiffList) {
  const { patient_id: patientId, date } = followupData;

  // 按严重程度分组
  const highSeverity = caliberDiffList.filter((d) => d.severity === 'high');
  const mediumSeverity = caliberDiffList.filter((d) => d.severity === 'medium');
  const lowSeverity = caliberDiffList.filter((d) => d.severity === 'low');

  let alertDetails = '';
  if (highSeverity.length > 0) {
    alertDetails += '\n\n🔴 **高优先级**';
    highSeverity.forEach((d, i) => {
      alertDetails += `\n${i + 1}. ${d.description || d.note || d.type}`;
    });
  }
  if (mediumSeverity.length > 0) {
    alertDetails += '\n\n🟡 **中优先级**';
    mediumSeverity.forEach((d, i) => {
      alertDetails += `\n${i + 1}. ${d.description || d.note || d.type}`;
    });
  }
  if (lowSeverity.length > 0) {
    alertDetails += '\n\n🟢 **低优先级**';
    lowSeverity.forEach((d, i) => {
      alertDetails += `\n${i + 1}. ${d.description || d.note || d.type}`;
    });
  }

  const markdownContent = `### ⚠️ 口径差告警\n\n**患者**: ${patientId}\n**随访日期**: ${date}\n**口径差总数**: ${caliberDiffList.length} 条${alertDetails}\n\n---\n*请登录随访系统进行复核确认*`;

  return {
    msgtype: 'markdown',
    markdown: {
      title: `口径差告警 - 患者 ${patientId}`,
      text: markdownContent,
    },
  };
}

/**
 * 构建文本消息
 * @param {string} content - 文本内容
 * @returns {object} 钉钉消息格式
 */
export function buildTextMessage(content) {
  return {
    msgtype: 'text',
    text: {
      content,
    },
  };
}

/**
 * 钉钉通知客户端类
 */
export class DingtalkClient {
  constructor(webhookUrl) {
    this.webhookUrl = webhookUrl;
  }

  /**
   * 发送随访完成通知
   * @param {object} followupData - 随访数据
   * @param {string} actionUrl - 点击后跳转的 URL
   */
  async notifyFollowupComplete(followupData, actionUrl = null) {
    const message = buildFollowupCompleteMessage(followupData, actionUrl);
    return sendDingtalkMessage(this.webhookUrl, message);
  }

  /**
   * 发送口径差告警通知
   * @param {object} followupData - 随访数据
   * @param {Array} caliberDiffList - 口径差列表
   */
  async notifyCaliberDiffAlert(followupData, caliberDiffList) {
    const message = buildCaliberDiffAlertMessage(followupData, caliberDiffList);
    return sendDingtalkMessage(this.webhookUrl, message);
  }

  /**
   * 发送文本消息
   * @param {string} content - 消息内容
   */
  async sendTextMessage(content) {
    const message = buildTextMessage(content);
    return sendDingtalkMessage(this.webhookUrl, message);
  }

  /**
   * 发送 Markdown 消息
   * @param {string} title - 标题
   * @param {string} content - Markdown 内容
   */
  async sendMarkdownMessage(title, content) {
    return sendDingtalkMessage(this.webhookUrl, {
      msgtype: 'markdown',
      markdown: {
        title,
        text: content,
      },
    });
  }
}

export default {
  sendDingtalkMessage,
  buildFollowupCompleteMessage,
  buildCaliberDiffAlertMessage,
  buildTextMessage,
  DingtalkClient,
};