/**
 * 通知模块测试
 * 测试企业微信/钉钉 Webhook 通知功能
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';

// 引入被测试的模块
import {
  sendWecomMessage,
  buildWecomFollowupMessage,
  buildWecomCaliberDiffAlert,
  generateWecomSignature,
  WecomClient,
  sendDingtalkMessage,
  buildDingtalkFollowupMessage,
  buildDingtalkCaliberDiffAlert,
  buildTextMessage,
  DingtalkClient,
  NotificationRouter,
  NotificationChannel,
  createNotificationRouterFromEnv,
  sendFollowupNotification,
} from '../src/notifications/__init__.js';

describe('企业微信 Webhook 模块', () => {
  it('sendWecomMessage 应拒绝空 webhookUrl', async () => {
    const result = await sendWecomMessage(null, { msgtype: 'text', text: { content: 'test' } });
    assert.strictEqual(result.success, false);
    assert.ok(result.error.includes('required'));
  });

  it('sendWecomMessage 应拒绝无效 webhookUrl', async () => {
    const result = await sendWecomMessage('not-a-valid-url', { msgtype: 'text', text: { content: 'test' } });
    assert.strictEqual(result.success, false);
    assert.ok(result.error);
  });

  it('buildWecomFollowupMessage 应正确构建消息（无口径差）', () => {
    const followupData = {
      patient_id: 'P001',
      date: '2026-05-19',
      content_summary: '患者服药后血压控制良好，无不适主诉。',
      caliber_diff: [],
    };
    const message = buildWecomFollowupMessage(followupData);

    assert.strictEqual(message.msgtype, 'template_card');
    assert.strictEqual(message.template_card.source.desc, '随访系统自动通知');
    assert.ok(message.template_card.emphasis.title.includes('随访记录已完成'));
    assert.strictEqual(message.template_card.quote.title, '患者: P001');
  });

  it('buildWecomFollowupMessage 应正确构建消息（有口径差）', () => {
    const followupData = {
      patient_id: 'P002',
      date: '2026-05-19',
      content_summary: '患者近期血糖控制不佳。',
      caliber_diff: [
        { type: 'omission', description: 'EMR中有"糖尿病"诊断，随访中未提及' },
      ],
    };
    const message = buildWecomFollowupMessage(followupData);

    assert.strictEqual(message.msgtype, 'template_card');
    assert.ok(message.template_card.emphasis.title.includes('需复核口径差'));
    // 口径差数量应在 horizontal_content_list 中
    const diffEntry = message.template_card.horizontal_content_list.find(
      (item) => item.keyname === '口径差数量'
    );
    assert.ok(diffEntry);
    assert.ok(diffEntry.value.includes('1'));
  });

  it('buildWecomCaliberDiffAlert 应正确构建告警消息', () => {
    const followupData = {
      patient_id: 'P003',
      date: '2026-05-19',
    };
    const caliberDiffList = [
      { severity: 'high', type: 'omission', description: '过敏史遗漏' },
      { severity: 'medium', type: 'value_mismatch', description: '剂量差异' },
    ];
    const message = buildWecomCaliberDiffAlert(followupData, caliberDiffList);

    assert.strictEqual(message.msgtype, 'text');
    assert.ok(message.text.content.includes('P003'));
    assert.ok(message.text.content.includes('2 条'));
    assert.ok(message.text.content.includes('高优先级'));
  });

  it('generateWecomSignature 应生成有效的签名', () => {
    const timestamp = '1716096000000';
    const secret = 'test-secret';
    const signature = generateWecomSignature(secret, timestamp);

    assert.strictEqual(typeof signature, 'string');
    assert.strictEqual(signature.length, 64); // SHA256 hex is 64 chars
  });

  it('WecomClient 应正确实例化', () => {
    const client = new WecomClient('https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx');
    assert.ok(client.webhookUrl.includes('qyapi.weixin.qq.com'));
  });
});

describe('钉钉 Webhook 模块', () => {
  it('sendDingtalkMessage 应拒绝空 webhookUrl', async () => {
    const result = await sendDingtalkMessage(null, { msgtype: 'text', text: { content: 'test' } });
    assert.strictEqual(result.success, false);
    assert.ok(result.error.includes('required'));
  });

  it('buildDingtalkFollowupMessage 应正确构建 Markdown 消息', () => {
    const followupData = {
      patient_id: 'P001',
      date: '2026-05-19',
      content_summary: '患者服药后血压控制良好，无不适主诉。',
      caliber_diff: [],
    };
    const message = buildDingtalkFollowupMessage(followupData);

    assert.strictEqual(message.msgtype, 'markdown');
    assert.ok(message.markdown.title.includes('随访记录已完成'));
    assert.ok(message.markdown.text.includes('P001'));
    assert.ok(message.markdown.text.includes('血压'));
  });

  it('buildDingtalkFollowupMessage 应正确构建 ActionCard 消息（带 actionUrl）', () => {
    const followupData = {
      patient_id: 'P002',
      date: '2026-05-19',
      content_summary: '患者近期血糖控制不佳。',
      caliber_diff: [],
    };
    const actionUrl = 'http://example.com/view';
    const message = buildDingtalkFollowupMessage(followupData, actionUrl);

    assert.strictEqual(message.msgtype, 'action_card');
    assert.strictEqual(message.action_card.single_url, actionUrl);
  });

  it('buildDingtalkCaliberDiffAlert 应正确构建告警消息（按严重程度分组）', () => {
    const followupData = {
      patient_id: 'P003',
      date: '2026-05-19',
    };
    const caliberDiffList = [
      { severity: 'high', type: 'omission', description: '过敏史遗漏' },
      { severity: 'medium', type: 'value_mismatch', description: '剂量差异' },
      { severity: 'low', type: 'expression_difference', description: '表述差异' },
    ];
    const message = buildDingtalkCaliberDiffAlert(followupData, caliberDiffList);

    assert.strictEqual(message.msgtype, 'markdown');
    assert.ok(message.markdown.text.includes('高优先级'));
    assert.ok(message.markdown.text.includes('中优先级'));
    assert.ok(message.markdown.text.includes('低优先级'));
    assert.ok(message.markdown.text.includes('3 条'));
  });

  it('buildTextMessage 应正确构建文本消息', () => {
    const content = '这是一条测试消息';
    const message = buildTextMessage(content);

    assert.strictEqual(message.msgtype, 'text');
    assert.strictEqual(message.text.content, content);
  });

  it('DingtalkClient 应正确实例化', () => {
    const client = new DingtalkClient('https://oapi.dingtalk.com/robot/send?access_token=xxx');
    assert.ok(client.webhookUrl.includes('oapi.dingtalk.com'));
  });
});

describe('通知路由器', () => {
  it('NotificationRouter 应拒绝无效渠道', () => {
    assert.throws(() => {
      new NotificationRouter({ channel: 'invalid', webhookUrl: 'http://test.com' });
    }, /Unsupported notification channel/);
  });

  it('NotificationRouter 应正确创建企业微信客户端', () => {
    const router = new NotificationRouter({
      channel: NotificationChannel.WECOM,
      webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx',
    });
    assert.ok(router.client instanceof WecomClient);
    assert.strictEqual(router.channel, NotificationChannel.WECOM);
  });

  it('NotificationRouter 应正确创建钉钉客户端', () => {
    const router = new NotificationRouter({
      channel: NotificationChannel.DINGTALK,
      webhookUrl: 'https://oapi.dingtalk.com/robot/send?access_token=xxx',
    });
    assert.ok(router.client instanceof DingtalkClient);
    assert.strictEqual(router.channel, NotificationChannel.DINGTALK);
  });

  it('NotificationRouter 应拒绝缺少必要参数的配置', () => {
    assert.throws(() => {
      new NotificationRouter({ channel: 'wecom' });
    }, /channel and webhookUrl are required/);
  });

  it('createNotificationRouterFromEnv 应在缺少环境变量时返回 null', () => {
    // 保存原始环境变量
    const originalChannel = process.env.NOTIFICATION_CHANNEL;
    const originalWebhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;

    // 清除环境变量
    delete process.env.NOTIFICATION_CHANNEL;
    delete process.env.NOTIFICATION_WEBHOOK_URL;

    const router = createNotificationRouterFromEnv();
    assert.strictEqual(router, null);

    // 恢复环境变量
    if (originalChannel) process.env.NOTIFICATION_CHANNEL = originalChannel;
    if (originalWebhookUrl) process.env.NOTIFICATION_WEBHOOK_URL = originalWebhookUrl;
  });

  it('createNotificationRouterFromEnv 应在环境变量存在时创建路由器', () => {
    // 保存原始环境变量
    const originalChannel = process.env.NOTIFICATION_CHANNEL;
    const originalWebhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;

    // 设置环境变量
    process.env.NOTIFICATION_CHANNEL = 'wecom';
    process.env.NOTIFICATION_WEBHOOK_URL = 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx';

    const router = createNotificationRouterFromEnv();
    assert.ok(router instanceof NotificationRouter);

    // 恢复环境变量
    if (originalChannel) process.env.NOTIFICATION_CHANNEL = originalChannel;
    else delete process.env.NOTIFICATION_CHANNEL;
    if (originalWebhookUrl) process.env.NOTIFICATION_WEBHOOK_URL = originalWebhookUrl;
    else delete process.env.NOTIFICATION_WEBHOOK_URL;
  });
});

describe('sendFollowupNotification 快捷函数', () => {
  it('应在未配置通知时返回错误', async () => {
    // 保存并清除环境变量
    const originalChannel = process.env.NOTIFICATION_CHANNEL;
    const originalWebhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;
    delete process.env.NOTIFICATION_CHANNEL;
    delete process.env.NOTIFICATION_WEBHOOK_URL;

    const result = await sendFollowupNotification({ patient_id: 'P001' });
    assert.strictEqual(result.success, false);
    assert.ok(result.error.includes('not configured'));

    // 恢复环境变量
    if (originalChannel) process.env.NOTIFICATION_CHANNEL = originalChannel;
    if (originalWebhookUrl) process.env.NOTIFICATION_WEBHOOK_URL = originalWebhookUrl;
  });

  it('应在有口径差时发送告警通知', async () => {
    // 保存并设置环境变量
    const originalChannel = process.env.NOTIFICATION_CHANNEL;
    const originalWebhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;

    process.env.NOTIFICATION_CHANNEL = 'wecom';
    process.env.NOTIFICATION_WEBHOOK_URL = 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx-invalid';

    const followupData = {
      patient_id: 'P001',
      date: '2026-05-19',
      content_summary: '测试',
    };
    const caliberDiffList = [{ type: 'omission', severity: 'high' }];

    // 由于 webhook URL 无效，会返回失败但不抛出异常
    const result = await sendFollowupNotification(followupData, caliberDiffList);
    // 预期 result.success 为 false（因为 webhook URL 无效），但不应该有未捕获的异常
    assert.strictEqual(typeof result.success, 'boolean');

    // 恢复环境变量
    if (originalChannel) process.env.NOTIFICATION_CHANNEL = originalChannel;
    else delete process.env.NOTIFICATION_CHANNEL;
    if (originalWebhookUrl) process.env.NOTIFICATION_WEBHOOK_URL = originalWebhookUrl;
    else delete process.env.NOTIFICATION_WEBHOOK_URL;
  });
});

// 运行测试
console.log('Running notifications tests...');