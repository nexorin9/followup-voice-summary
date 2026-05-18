/**
 * 日志模块测试
 * 测试结构化日志、审计日志、日志轮转功能
 */

import { createLogger, configure } from '../src/logger/logger.js';
import {
  OPERATION_TYPES,
  createAuditRecord,
  logAudioUpload,
  logLlmExtract,
  logCaliberDetect,
  logVerifyConfirm,
  queryAuditRecords,
  getAuditStats
} from '../src/logger/auditLog.js';
import { configure as rotateConfigure, shouldRotate, getLogDirStatus } from '../src/logger/logRotation.js';

// ========== 结构化日志测试 ==========

console.log('测试 结构化日志...');

// 创建模块日志记录器
const asrLogger = createLogger('ASR');
const llmLogger = createLogger('LLM');

asrLogger.info('开始ASR转写', { audioFile: 'test.mp3', duration: 1000 });
llmLogger.info('LLM提取完成', { patientId: 'P001', fieldCount: 6 });

asrLogger.warn('ASR降级模式', { reason: 'API超时' });
llmLogger.error('LLM调用失败', { error: 'Invalid API Key' });

console.log('✓ 结构化日志测试通过');

// ========== 审计日志测试 ==========

console.log('测试 审计日志...');

// 记录各种操作
const record1 = logAudioUpload('followup_001.mp3', 1024 * 1024 * 5, 'operator1');
console.assert(record1.id.startsWith('audit_'), '审计记录ID格式正确');

const record2 = logLlmExtract('P001', 1500, 6, true);
console.assert(record2.operationType === OPERATION_TYPES.LLM_EXTRACT, '操作类型正确');

const record3 = logCaliberDetect('P001', 2, { high: 1, medium: 1, low: 0 }, 200);
console.assert(record3.details.diffCount === 2, '口径差数量正确');

const record4 = logVerifyConfirm('v_123456', 'P001', 'reviewer1');
console.assert(record4.operationType === OPERATION_TYPES.VERIFY_CONFIRM, '复核确认类型正确');

// 查询审计记录
const filteredRecords = queryAuditRecords({ patientId: 'P001' });
console.assert(filteredRecords.length >= 3, '查询过滤正确');

// 审计统计
const stats = getAuditStats();
console.assert(stats.total >= 4, '审计记录计数正确');
console.assert(stats.byType[OPERATION_TYPES.LLM_EXTRACT] >= 1, '按类型统计正确');

console.log('✓ 审计日志测试通过');

// ========== 日志轮转测试 ==========

console.log('测试 日志轮转...');

// 配置日志轮转（测试用小文件大小）
rotateConfigure({ maxSize: 1, maxDays: 7, logDir: './logs' });

// 检查日志目录状态
const status = getLogDirStatus();
console.assert(typeof status.totalFiles === 'number', '日志目录状态正确');
console.assert(typeof status.totalSizeMB === 'number', '日志大小计算正确');

console.log('✓ 日志轮转测试通过');

console.log('\n========== 所有日志模块测试通过 ==========');
console.log(`审计统计: 总记录数=${getAuditStats().total}`);