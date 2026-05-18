/**
 * 结构化日志模块
 * 时间戳、级别、模块、操作详情
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..', '..');

// 日志级别
const LOG_LEVELS = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3
};

// 当前日志级别（可配置）
let currentLevel = LOG_LEVELS.INFO;

// 日志输出目标
let logFilePath = null;
let logStream = null;

/**
 * 配置日志输出
 * @param {Object} options - { level?: string, filePath?: string }
 */
export function configure(options = {}) {
  if (options.level) {
    currentLevel = LOG_LEVELS[options.level.toUpperCase()] ?? LOG_LEVELS.INFO;
  }

  if (options.filePath) {
    logFilePath = path.isAbsolute(options.filePath)
      ? options.filePath
      : path.join(projectRoot, options.filePath);

    // 确保目录存在
    const dir = path.dirname(logFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    logStream = fs.createWriteStream(logFilePath, { flags: 'a' });
  }
}

/**
 * 格式化日志消息
 * @param {string} level - 日志级别
 * @param {string} module - 模块名
 * @param {string} message - 日志消息
 * @param {Object} meta - 额外元数据
 * @returns {string} - JSON格式的日志字符串
 */
export function formatLog(level, module, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    module,
    message,
    ...meta
  };
  return JSON.stringify(logEntry);
}

/**
 * 输出日志到控制台和文件
 * @param {string} level - 日志级别
 * @param {string} module - 模块名
 * @param {string} message - 日志消息
 * @param {Object} meta - 额外元数据
 */
function writeLog(level, module, message, meta = {}) {
  if (LOG_LEVELS[level] < currentLevel) {
    return;
  }

  const logLine = formatLog(level, module, message, meta);

  // 输出到控制台
  const color = getLevelColor(level);
  console.log(`${color}${logLine}${getResetColor()}`);

  // 输出到文件
  if (logStream) {
    logStream.write(logLine + '\n');
  }
}

/**
 * 获取日志级别对应的颜色
 */
function getLevelColor(level) {
  switch (level) {
    case 'DEBUG': return '\x1b[36m'; // 青色
    case 'INFO': return '\x1b[32m'; // 绿色
    case 'WARN': return '\x1b[33m'; // 黄色
    case 'ERROR': return '\x1b[31m'; // 红色
    default: return '\x1b[0m';
  }
}

/**
 * 重置颜色
 */
function getResetColor() {
  return '\x1b[0m';
}

/**
 * Debug级别日志
 */
export function debug(module, message, meta = {}) {
  writeLog('DEBUG', module, message, meta);
}

/**
 * Info级别日志
 */
export function info(module, message, meta = {}) {
  writeLog('INFO', module, message, meta);
}

/**
 * Warn级别日志
 */
export function warn(module, message, meta = {}) {
  writeLog('WARN', module, message, meta);
}

/**
 * Error级别日志
 */
export function error(module, message, meta = {}) {
  writeLog('ERROR', module, message, meta);
}

/**
 * 创建带模块名的日志记录器
 * @param {string} moduleName - 模块名
 * @returns {Object} - { debug, info, warn, error }
 */
export function createLogger(moduleName) {
  return {
    debug: (message, meta) => debug(moduleName, message, meta),
    info: (message, meta) => info(moduleName, message, meta),
    warn: (message, meta) => warn(moduleName, message, meta),
    error: (message, meta) => error(moduleName, message, meta)
  };
}

/**
 * 关闭日志流
 */
export function close() {
  if (logStream) {
    logStream.end();
    logStream = null;
  }
}

/**
 * 获取当前配置的日志文件路径
 */
export function getLogFilePath() {
  return logFilePath;
}

export default {
  configure,
  formatLog,
  debug,
  info,
  warn,
  error,
  createLogger,
  close,
  getLogFilePath
};