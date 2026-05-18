/**
 * Logger模块
 * 导出所有日志相关功能
 */

export { configure, formatLog, debug, info, warn, error, createLogger, close, getLogFilePath } from './logger.js';
export {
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
} from './auditLog.js';
export { configure as rotateConfigure, shouldRotate, rotate, cleanOldLogs, getLogDirStatus, startRotationWatcher } from './logRotation.js';

export default {
  // logger
  configure,
  formatLog,
  debug,
  info,
  warn,
  error,
  createLogger,
  close,
  getLogFilePath,
  // auditLog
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
  loadHistoricalRecords,
  // logRotation
  rotateConfigure,
  shouldRotate,
  rotate,
  cleanOldLogs,
  getLogDirStatus,
  startRotationWatcher
};