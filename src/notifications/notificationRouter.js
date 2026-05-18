/**
 * 统一通知路由模块
 * 根据配置选择企业微信或钉钉进行通知
 */
import { WecomClient } from './wecomWebhook.js';
import { DingtalkClient } from './dingtalkWebhook.js';

/**
 * 通知渠道枚举
 */
export const NotificationChannel = {
  WECOM: 'wecom',
  DINGTALK: 'dingtalk',
};

/**
 * 通知类型枚举
 */
export const NotificationType = {
  FOLLOWUP_COMPLETE: 'followup_complete',
  CALIBER_DIFF_ALERT: 'caliber_diff_alert',
  ERROR: 'error',
  CUSTOM: 'custom',
};

/**
 * 通知路由器类
 * 根据配置自动选择通知渠道（企业微信或钉钉）
 */
export class NotificationRouter {
  /**
   * @param {object} config - 通知配置
   * @param {string} config.channel - 通知渠道: 'wecom' | 'dingtalk'
   * @param {string} config.webhookUrl - Webhook URL
   * @param {string} [config.secret] - 签名密钥（企业微信用）
   */
  constructor(config) {
    const { channel, webhookUrl, secret } = config;

    if (!channel || !webhookUrl) {
      throw new Error('channel and webhookUrl are required');
    }

    this.channel = channel;
    this.webhookUrl = webhookUrl;
    this.secret = secret;

    // 根据渠道创建客户端
    if (channel === NotificationChannel.WECOM) {
      this.client = new WecomClient(webhookUrl, secret);
    } else if (channel === NotificationChannel.DINGTALK) {
      this.client = new DingtalkClient(webhookUrl);
    } else {
      throw new Error(`Unsupported notification channel: ${channel}`);
    }
  }

  /**
   * 发送随访完成通知
   * @param {object} followupData - 随访数据
   * @param {string} [actionUrl] - 点击后跳转的 URL
   */
  async notifyFollowupComplete(followupData, actionUrl = null) {
    try {
      let result;
      if (this.channel === NotificationChannel.WECOM) {
        result = await this.client.notifyFollowupComplete(followupData);
      } else {
        result = await this.client.notifyFollowupComplete(followupData, actionUrl);
      }
      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Unknown error',
      };
    }
  }

  /**
   * 发送口径差告警通知
   * @param {object} followupData - 随访数据
   * @param {Array} caliberDiffList - 口径差列表
   */
  async notifyCaliberDiffAlert(followupData, caliberDiffList) {
    try {
      const result = await this.client.notifyCaliberDiffAlert(followupData, caliberDiffList);
      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Unknown error',
      };
    }
  }

  /**
   * 发送自定义文本消息
   * @param {string} content - 消息内容
   */
  async sendTextMessage(content) {
    try {
      if (this.channel === NotificationChannel.WECOM) {
        return await this.client.sendTextMessage(content);
      } else {
        return await this.client.sendTextMessage(content);
      }
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Unknown error',
      };
    }
  }

  /**
   * 发送 Markdown 消息
   * @param {string} content - Markdown 内容
   */
  async sendMarkdownMessage(content) {
    try {
      if (this.channel === NotificationChannel.WECOM) {
        return await this.client.sendMarkdownMessage(content);
      } else {
        return await this.client.sendMarkdownMessage(content, content);
      }
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Unknown error',
      };
    }
  }
}

/**
 * 从环境变量创建通知路由器
 * @returns {NotificationRouter|null}
 */
export function createNotificationRouterFromEnv() {
  const channel = process.env.NOTIFICATION_CHANNEL;
  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;
  const secret = process.env.NOTIFICATION_WEBHOOK_SECRET;

  if (!channel || !webhookUrl) {
    return null;
  }

  try {
    return new NotificationRouter({ channel, webhookUrl, secret });
  } catch (error) {
    console.error(`Failed to create notification router: ${error.message}`);
    return null;
  }
}

/**
 * 快捷函数：发送随访完成通知
 * @param {object} followupData - 随访数据
 * @param {Array} [caliberDiffList] - 口径差列表（可选）
 */
export async function sendFollowupNotification(followupData, caliberDiffList = []) {
  const router = createNotificationRouterFromEnv();
  if (!router) {
    return { success: false, error: 'Notification not configured' };
  }

  // 如果有口径差，发送告警通知
  if (caliberDiffList.length > 0) {
    return router.notifyCaliberDiffAlert(followupData, caliberDiffList);
  }

  return router.notifyFollowupComplete(followupData);
}

export default {
  NotificationRouter,
  NotificationChannel,
  NotificationType,
  createNotificationRouterFromEnv,
  sendFollowupNotification,
  WecomClient,
  DingtalkClient,
};