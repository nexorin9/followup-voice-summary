/**
 * 通知模块统一导出
 */
export {
  // 企业微信
  sendWecomMessage,
  buildFollowupCompleteMessage as buildWecomFollowupMessage,
  buildCaliberDiffAlertMessage as buildWecomCaliberDiffAlert,
  generateWecomSignature,
  WecomClient,
} from './wecomWebhook.js';

export {
  // 钉钉
  sendDingtalkMessage,
  buildFollowupCompleteMessage as buildDingtalkFollowupMessage,
  buildCaliberDiffAlertMessage as buildDingtalkCaliberDiffAlert,
  buildTextMessage,
  DingtalkClient,
} from './dingtalkWebhook.js';

export {
  // 统一路由
  NotificationRouter,
  NotificationChannel,
  NotificationType,
  createNotificationRouterFromEnv,
  sendFollowupNotification,
} from './notificationRouter.js';

import { WecomClient } from './wecomWebhook.js';
import { DingtalkClient } from './dingtalkWebhook.js';
import { NotificationRouter, NotificationChannel, NotificationType, createNotificationRouterFromEnv, sendFollowupNotification } from './notificationRouter.js';

export default {
  WecomClient,
  DingtalkClient,
  NotificationRouter,
  NotificationChannel,
  NotificationType,
  createNotificationRouterFromEnv,
  sendFollowupNotification,
};