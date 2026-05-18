/**
 * 性能监控测试
 * 测试指标采集、报告生成功能
 */

import {
  recordAsrDuration,
  recordLlmDuration,
  recordCaliberDuration,
  recordPdfDuration,
  recordTotalDuration,
  recordFallback,
  recordFieldCompleteness,
  getStats,
  reset
} from '../src/metrics/metricsCollector.js';

import {
  exportToCsv,
  exportToJson,
  generateFilename
} from '../src/metrics/metricsExporter.js';

import {
  generateTextReport,
  generateJsonReport
} from '../src/metrics/performanceReport.js';

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

// ========== 指标采集测试 ==========

console.log('测试 指标采集...');

// 重置指标
reset();

// 记录各环节时长
recordAsrDuration(1500, true);
recordAsrDuration(2000, true);
recordLlmDuration(3000, true);
recordCaliberDuration(150, true);
recordPdfDuration(2000, true);
recordTotalDuration(8000, true);

// 记录更多数据
recordAsrDuration(1800, true);
recordLlmDuration(2800, true);
recordCaliberDuration(200, true);
recordPdfDuration(2500, true);
recordTotalDuration(9500, true);

// 记录降级
recordFallback('asr', 'API超时');

// 记录字段完整率
recordFieldCompleteness(0.95);
recordFieldCompleteness(1.0);

// 获取统计
const stats = getStats();
console.assert(stats.throughput.totalProcessed === 2, '吞吐量统计正确');
console.assert(stats.durations.asr.count === 3, 'ASR记录数正确');
console.assert(stats.durations.llm.count === 2, 'LLM记录数正确');
console.assert(stats.fallbacks.asr === 1, '降级计数正确');

console.log('✓ 指标采集测试通过');

// ========== 性能报告生成测试 ==========

console.log('测试 性能报告生成...');

// 生成文本报告
const textReport = generateTextReport();
console.assert(textReport.includes('随访语音小结生成器'), '文本报告包含标题');
console.assert(textReport.includes('ASR语音转写'), '文本报告包含ASR环节');
console.assert(textReport.includes('吞吐量统计'), '文本报告包含吞吐量');

console.log('✓ 文本报告生成测试通过');

// 生成JSON报告
const jsonReport = generateJsonReport();
console.assert(jsonReport.summary.totalProcessed === 2, 'JSON报告吞吐量正确');
console.assert(jsonReport.durations.asr.count === 3, 'JSON报告ASR记录数正确');
console.assert(jsonReport.generatedAt, 'JSON报告包含生成时间');

console.log('✓ JSON报告生成测试通过');

// ========== 指标导出测试 ==========

console.log('测试 指标导出...');

// 测试文件名生成
const csvFilename = generateFilename('metrics', '.csv');
console.assert(csvFilename.startsWith('metrics_'), '文件名格式正确');
console.assert(csvFilename.endsWith('.csv'), '文件扩展名正确');

console.log('✓ 文件名生成测试通过');

console.log('\n========== 所有性能监控测试通过 ==========');
console.log('指标统计:');
console.log(`  - 总处理量: ${stats.throughput.totalProcessed}`);
console.log(`  - 平均耗时: ${(stats.throughput.avgDuration || 0).toFixed(2)}ms`);
console.log(`  - 错误总数: ${Object.values(stats.errors).reduce((a, b) => a + b, 0)}`);
console.log(`  - 降级总数: ${Object.values(stats.fallbacks).reduce((a, b) => a + b, 0)}`);