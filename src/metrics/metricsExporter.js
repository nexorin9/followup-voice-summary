/**
 * 指标导出器
 * 导出指标到CSV/Prometheus格式
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getStats } from './metricsCollector.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..', '..');

// 默认输出目录
const DEFAULT_OUTPUT_DIR = path.join(projectRoot, 'output', 'metrics');

/**
 * 导出统计结果为JSON
 * @param {string} outputPath - 输出文件路径
 */
export function exportToJson(outputPath) {
  const stats = getStats();
  const json = JSON.stringify(stats, null, 2);

  ensureDirectory(path.dirname(outputPath));
  fs.writeFileSync(outputPath, json, 'utf-8');

  return outputPath;
}

/**
 * 导出统计结果为CSV
 * @param {string} outputPath - 输出文件路径
 */
export function exportToCsv(outputPath) {
  const stats = getStats();
  const lines = [];

  // 标题行
  lines.push('metric_name,component,value,unit');

  // 各环节时长
  for (const [component, data] of Object.entries(stats.durations)) {
    if (data) {
      lines.push(`duration_avg,${component},${data.avg.toFixed(2)},ms`);
      lines.push(`duration_min,${component},${data.min},ms`);
      lines.push(`duration_max,${component},${data.max},ms`);
      lines.push(`duration_p50,${component},${data.p50},ms`);
      lines.push(`duration_p95,${component},${data.p95},ms`);
      lines.push(`duration_count,${component},${data.count},count`);
    }
  }

  // 错误计数
  for (const [component, count] of Object.entries(stats.errors)) {
    lines.push(`errors,${component},${count},count`);
  }

  // 降级次数
  for (const [component, count] of Object.entries(stats.fallbacks)) {
    lines.push(`fallbacks,${component},${count},count`);
  }

  // 吞吐量
  lines.push(`throughput_total,all,${stats.throughput.totalProcessed},count`);
  lines.push(`throughput_avg_duration,all,${(stats.throughput.avgDuration || 0).toFixed(2)},ms`);

  // 字段完整率
  if (stats.fieldCompleteness.count > 0) {
    lines.push(`field_completeness_avg,all,${(stats.fieldCompleteness.avg * 100).toFixed(2)},percent`);
    lines.push(`field_completeness_min,all,${(stats.fieldCompleteness.min * 100).toFixed(2)},percent`);
    lines.push(`field_completeness_max,all,${(stats.fieldCompleteness.max * 100).toFixed(2)},percent`);
  }

  ensureDirectory(path.dirname(outputPath));
  fs.writeFileSync(outputPath, lines.join('\n'), 'utf-8');

  return outputPath;
}

/**
 * 导出Prometheus格式
 * @param {string} outputPath - 输出文件路径
 */
export function exportToPrometheus(outputPath) {
  const { toPrometheusFormat } = require('./metricsCollector.js');
  const content = toPrometheusFormat();

  ensureDirectory(path.dirname(outputPath));
  fs.writeFileSync(outputPath, content, 'utf-8');

  return outputPath;
}

/**
 * 导出为Prometheus抓取格式（返回字符串）
 */
export function toPrometheusText() {
  const { toPrometheusFormat } = require('./metricsCollector.js');
  return toPrometheusFormat();
}

/**
 * 确保目录存在
 */
function ensureDirectory(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * 生成带时间戳的文件名
 * @param {string} prefix - 文件名前缀
 * @param {string} extension - 扩展名（如 '.csv'）
 */
export function generateFilename(prefix, extension) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
  return `${prefix}_${timestamp}${extension}`;
}

/**
 * 导出到默认目录
 * @param {string} format - 格式（'json' | 'csv' | 'prometheus'）
 */
export function exportToDefaultDir(format = 'csv') {
  ensureDirectory(DEFAULT_OUTPUT_DIR);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const extensions = {
    json: '.json',
    csv: '.csv',
    prometheus: '.prom'
  };

  const filename = `metrics_${timestamp}${extensions[format] || '.csv'}`;
  const outputPath = path.join(DEFAULT_OUTPUT_DIR, filename);

  switch (format) {
    case 'json':
      return exportToJson(outputPath);
    case 'prometheus':
      return exportToPrometheus(outputPath);
    case 'csv':
    default:
      return exportToCsv(outputPath);
  }
}

export default {
  exportToJson,
  exportToCsv,
  exportToPrometheus,
  toPrometheusText,
  generateFilename,
  exportToDefaultDir
};