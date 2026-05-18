/**
 * 日志轮转模块
 * 按天/按大小轮转日志文件
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..', '..');

// 默认配置
const DEFAULT_CONFIG = {
  // 按大小轮转（MB）
  maxSize: 10,
  // 按天数轮转
  maxDays: 7,
  // 日志目录
  logDir: path.join(projectRoot, 'logs'),
  // 压缩已轮转的日志
  compress: true
};

let config = { ...DEFAULT_CONFIG };
let currentLogSize = 0;
let currentLogDate = new Date().toISOString().split('T')[0];

/**
 * 配置日志轮转
 * @param {Object} options - { maxSize?: number, maxDays?: number, logDir?: string, compress?: boolean }
 */
export function configure(options = {}) {
  config = { ...config, ...options };

  // 确保日志目录存在
  if (!fs.existsSync(config.logDir)) {
    fs.mkdirSync(config.logDir, { recursive: true });
  }
}

/**
 * 检查是否需要轮转
 * @param {string} logFile - 当前日志文件路径
 */
export function shouldRotate(logFile) {
  // 检查文件是否存在
  if (!fs.existsSync(logFile)) {
    currentLogSize = 0;
    return false;
  }

  // 检查文件大小
  const stats = fs.statSync(logFile);
  const sizeMB = stats.size / (1024 * 1024);

  if (sizeMB >= config.maxSize) {
    return true;
  }

  // 检查日期
  const fileDate = stats.mtime.toISOString().split('T')[0];
  if (fileDate !== currentLogDate) {
    return true;
  }

  return false;
}

/**
 * 执行日志轮转
 * @param {string} logFile - 当前日志文件路径
 * @returns {string|null} - 轮转后的日志文件路径
 */
export function rotate(logFile) {
  if (!fs.existsSync(logFile)) {
    return null;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const rotatedFile = `${logFile}.${timestamp}`;

  try {
    // 读取当前日志内容
    const content = fs.readFileSync(logFile, 'utf-8');
    currentLogSize = content.length;

    // 写入轮转文件
    fs.writeFileSync(rotatedFile, content, 'utf-8');

    // 清空当前日志文件
    fs.writeFileSync(logFile, '', 'utf-8');

    // 如果启用压缩，可以添加压缩逻辑（这里为占位符）
    if (config.compress) {
      compressLog(rotatedFile);
    }

    console.log(`Log rotated: ${logFile} -> ${rotatedFile}`);
    return rotatedFile;
  } catch (error) {
    console.error(`Failed to rotate log: ${error.message}`);
    return null;
  }
}

/**
 * 压缩日志文件（占位符）
 * 实际实现可使用 zlib 或 gzip 模块
 * @param {string} logFile - 日志文件路径
 */
function compressLog(logFile) {
  // 这里可以添加实际的压缩逻辑
  // 例如使用 gzip 压缩或 zlib.deflate
  const compressedFile = `${logFile}.gz`;

  try {
    const content = fs.readFileSync(logFile);
    import('zlib').then(({ deflateSync }) => {
      const compressed = deflateSync(content);
      fs.writeFileSync(compressedFile, compressed);
      console.log(`Log compressed: ${logFile} -> ${compressedFile}`);
    }).catch(err => {
      console.warn(`Failed to compress log: ${err.message}`);
    });
  } catch (error) {
    // 压缩失败不影响主流程
    console.warn(`Failed to compress log: ${error.message}`);
  }
}

/**
 * 清理过期的日志文件
 */
export function cleanOldLogs() {
  if (!fs.existsSync(config.logDir)) {
    return;
  }

  const now = Date.now();
  const maxAge = config.maxDays * 24 * 60 * 60 * 1000; // 毫秒

  try {
    const files = fs.readdirSync(config.logDir);

    for (const file of files) {
      const filePath = path.join(config.logDir, file);
      const stats = fs.statSync(filePath);

      if (now - stats.mtime.getTime() > maxAge) {
        // 删除过期文件
        fs.unlinkSync(filePath);
        console.log(`Deleted old log: ${filePath}`);
      }
    }
  } catch (error) {
    console.error(`Failed to clean old logs: ${error.message}`);
  }
}

/**
 * 获取日志目录状态
 * @returns {Object} - { totalFiles, totalSizeMB, oldestLog, newestLog }
 */
export function getLogDirStatus() {
  if (!fs.existsSync(config.logDir)) {
    return { totalFiles: 0, totalSizeMB: 0, oldestLog: null, newestLog: null };
  }

  const files = fs.readdirSync(config.logDir)
    .filter(f => f.endsWith('.log') || f.endsWith('.json'))
    .map(f => {
      const filePath = path.join(config.logDir, f);
      const stats = fs.statSync(filePath);
      return { name: f, path: filePath, mtime: stats.mtime, size: stats.size };
    });

  if (files.length === 0) {
    return { totalFiles: 0, totalSizeMB: 0, oldestLog: null, newestLog: null };
  }

  files.sort((a, b) => a.mtime - b.mtime);

  const totalSizeMB = files.reduce((sum, f) => sum + f.size, 0) / (1024 * 1024);

  return {
    totalFiles: files.length,
    totalSizeMB: Math.round(totalSizeMB * 100) / 100,
    oldestLog: files[0].name,
    newestLog: files[files.length - 1].name
  };
}

/**
 * 初始化日志轮转检查
 * @param {string} logFile - 日志文件路径
 * @param {number} checkIntervalMs - 检查间隔（毫秒）
 */
export function startRotationWatcher(logFile, checkIntervalMs = 60000) {
  setInterval(() => {
    if (shouldRotate(logFile)) {
      rotate(logFile);
    }
    cleanOldLogs();
  }, checkIntervalMs);
}

export default {
  configure,
  shouldRotate,
  rotate,
  cleanOldLogs,
  getLogDirStatus,
  startRotationWatcher
};