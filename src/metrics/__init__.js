/**
 * Metrics模块
 * 导出所有指标相关功能
 */

export {
  recordAsrDuration,
  recordLlmDuration,
  recordCaliberDuration,
  recordPdfDuration,
  recordTotalDuration,
  recordFallback,
  recordFieldCompleteness,
  getStats,
  reset,
  toPrometheusFormat
} from './metricsCollector.js';

export {
  exportToJson,
  exportToCsv,
  exportToPrometheus,
  toPrometheusText,
  generateFilename,
  exportToDefaultDir
} from './metricsExporter.js';

export {
  generateTextReport,
  generateJsonReport,
  generateHtmlReport,
  saveReport
} from './performanceReport.js';

export default {
  // metricsCollector
  recordAsrDuration,
  recordLlmDuration,
  recordCaliberDuration,
  recordPdfDuration,
  recordTotalDuration,
  recordFallback,
  recordFieldCompleteness,
  getStats,
  reset,
  toPrometheusFormat,
  // metricsExporter
  exportToJson,
  exportToCsv,
  exportToPrometheus,
  toPrometheusText,
  generateFilename,
  exportToDefaultDir,
  // performanceReport
  generateTextReport,
  generateJsonReport,
  generateHtmlReport,
  saveReport
};