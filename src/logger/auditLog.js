/**
 * 审计日志模块
 * 记录关键操作：录音上传、LLM提取、口径差检测、PDF生成、复核
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createLogger } from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..', '..');

// 审计日志存储（内存 + 文件）
let auditRecords = [];
const AUDIT_FILE = path.join(projectRoot, 'logs', 'audit.json');

// 操作类型枚举
export const OPERATION_TYPES = {
  AUDIO_UPLOAD: 'AUDIO_UPLOAD',
  LLM_EXTRACT: 'LLM_EXTRACT',
  CALIBER_DETECT: 'CALIBER_DETECT',
  PDF_GENERATE: 'PDF_GENERATE',
  VERIFY_CONFIRM: 'VERIFY_CONFIRM',
  VERIFY_REJECT: 'VERIFY_REJECT',
  VERIFY_EXPORT: 'VERIFY_EXPORT',
  API_REQUEST: 'API_REQUEST',
  CLI_COMMAND: 'CLI_COMMAND'
};

// 创建审计日志记录器
const logger = createLogger('AuditLog');

/**
 * 初始化审计日志目录
 */
function initAuditDir() {
  const auditDir = path.dirname(AUDIT_FILE);
  if (!fs.existsSync(auditDir)) {
    fs.mkdirSync(auditDir, { recursive: true });
  }
}

/**
 * 创建审计记录
 * @param {string} operationType - 操作类型
 * @param {Object} details - 操作详情
 * @param {string} userId - 用户ID（可选）
 * @returns {Object} - 审计记录
 */
export function createAuditRecord(operationType, details = {}, userId = 'system') {
  const record = {
    id: generateAuditId(),
    timestamp: new Date().toISOString(),
    operationType,
    userId,
    details,
    // 计算操作耗时（如果有startTime和endTime）
    durationMs: details.startTime && details.endTime
      ? new Date(details.endTime) - new Date(details.startTime)
      : null
  };

  // 添加到内存存储
  auditRecords.push(record);

  // 追加到文件
  appendToAuditFile(record);

  // 输出到结构化日志
  logger.info(`Audit: ${operationType}`, {
    auditId: record.id,
    userId: record.userId,
    durationMs: record.durationMs
  });

  return record;
}

/**
 * 生成审计ID
 */
function generateAuditId() {
  return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 追加审计记录到文件
 */
function appendToAuditFile(record) {
  try {
    initAuditDir();

    const line = JSON.stringify(record) + '\n';
    fs.appendFileSync(AUDIT_FILE, line, 'utf-8');
  } catch (error) {
    logger.error('Failed to write audit record', { error: error.message });
  }
}

/**
 * 记录录音上传
 */
export function logAudioUpload(audioFilename, fileSize, userId = 'system') {
  return createAuditRecord(OPERATION_TYPES.AUDIO_UPLOAD, {
    audioFilename,
    fileSize,
    startTime: new Date().toISOString()
  }, userId);
}

/**
 * 记录LLM提取
 */
export function logLlmExtract(patientId, durationMs, fieldCount, success, error = null) {
  return createAuditRecord(OPERATION_TYPES.LLM_EXTRACT, {
    patientId,
    durationMs,
    fieldCount,
    success,
    error,
    startTime: new Date().toISOString()
  });
}

/**
 * 记录口径差检测
 */
export function logCaliberDetect(patientId, diffCount, severityCounts, durationMs) {
  return createAuditRecord(OPERATION_TYPES.CALIBER_DETECT, {
    patientId,
    diffCount,
    severityCounts, // { high: n, medium: n, low: n }
    durationMs,
    startTime: new Date().toISOString()
  });
}

/**
 * 记录PDF生成
 */
export function logPdfGenerate(patientId, pdfPath, pageCount, durationMs) {
  return createAuditRecord(OPERATION_TYPES.PDF_GENERATE, {
    patientId,
    pdfPath,
    pageCount,
    durationMs,
    startTime: new Date().toISOString()
  });
}

/**
 * 记录复核确认
 */
export function logVerifyConfirm(recordId, patientId, reviewer) {
  return createAuditRecord(OPERATION_TYPES.VERIFY_CONFIRM, {
    recordId,
    patientId,
    reviewer,
    startTime: new Date().toISOString()
  }, reviewer);
}

/**
 * 记录复核驳回
 */
export function logVerifyReject(recordId, patientId, reviewer, reason) {
  return createAuditRecord(OPERATION_TYPES.VERIFY_REJECT, {
    recordId,
    patientId,
    reviewer,
    reason,
    startTime: new Date().toISOString()
  }, reviewer);
}

/**
 * 记录复核导出
 */
export function logVerifyExport(format, recordCount, exportedBy) {
  return createAuditRecord(OPERATION_TYPES.VERIFY_EXPORT, {
    format,
    recordCount,
    exportedBy,
    startTime: new Date().toISOString()
  }, exportedBy);
}

/**
 * 记录API请求
 */
export function logApiRequest(endpoint, method, ip, durationMs, statusCode) {
  return createAuditRecord(OPERATION_TYPES.API_REQUEST, {
    endpoint,
    method,
    ip,
    durationMs,
    statusCode,
    startTime: new Date().toISOString()
  }, ip);
}

/**
 * 记录CLI命令
 */
export function logCliCommand(args, outputPath, durationMs, success) {
  return createAuditRecord(OPERATION_TYPES.CLI_COMMAND, {
    args,
    outputPath,
    durationMs,
    success,
    startTime: new Date().toISOString()
  });
}

/**
 * 查询审计记录
 * @param {Object} filters - 过滤条件
 * @returns {Array} - 匹配的审计记录
 */
export function queryAuditRecords(filters = {}) {
  let results = [...auditRecords];

  if (filters.operationType) {
    results = results.filter(r => r.operationType === filters.operationType);
  }

  if (filters.userId) {
    results = results.filter(r => r.userId === filters.userId);
  }

  if (filters.patientId) {
    results = results.filter(r => r.details.patientId === filters.patientId);
  }

  if (filters.startTime) {
    results = results.filter(r => new Date(r.timestamp) >= new Date(filters.startTime));
  }

  if (filters.endTime) {
    results = results.filter(r => new Date(r.timestamp) <= new Date(filters.endTime));
  }

  return results;
}

/**
 * 获取审计统计
 */
export function getAuditStats() {
  const stats = {
    total: auditRecords.length,
    byType: {},
    byUser: {}
  };

  for (const record of auditRecords) {
    // 按类型统计
    stats.byType[record.operationType] = (stats.byType[record.operationType] || 0) + 1;

    // 按用户统计
    stats.byUser[record.userId] = (stats.byUser[record.userId] || 0) + 1;
  }

  return stats;
}

/**
 * 导出审计记录到CSV
 */
export function exportToCsv(records) {
  const headers = ['ID', 'Timestamp', 'OperationType', 'UserID', 'PatientID', 'DurationMs', 'Details'];
  const rows = records.map(r => [
    r.id,
    r.timestamp,
    r.operationType,
    r.userId,
    r.details.patientId || '',
    r.durationMs || '',
    JSON.stringify(r.details).replace(/"/g, '""')
  ]);

  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

/**
 * 从文件加载历史审计记录
 */
export function loadHistoricalRecords(limit = 1000) {
  try {
    if (!fs.existsSync(AUDIT_FILE)) {
      return [];
    }

    const content = fs.readFileSync(AUDIT_FILE, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());

    const records = lines.slice(-limit).map(line => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    }).filter(r => r !== null);

    // 合并到内存存储
    auditRecords = [...auditRecords, ...records].slice(-limit * 2);

    return records;
  } catch (error) {
    logger.error('Failed to load historical audit records', { error: error.message });
    return [];
  }
}

export default {
  OPERATION_TYPES,
  createAuditRecord,
  logAudioUpload,
  logLlmExtract,
  logCaliberDetect,
  logPdfGenerate,
  logVerifyConfirm,
  logVerifyReject,
  logVerifyExport,
  logApiRequest,
  logCliCommand,
  queryAuditRecords,
  getAuditStats,
  exportToCsv,
  loadHistoricalRecords
};