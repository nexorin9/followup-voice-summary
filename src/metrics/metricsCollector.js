/**
 * 指标采集器
 * 采集ASR转写时长、LLM提取时长、口径差检测时长、PDF生成时长
 */

import { createLogger } from '../logger/logger.js';

const logger = createLogger('Metrics');

// 指标存储
const metricsStore = {
  // 各环节时长（毫秒）
  durations: {
    asr: [],
    llm: [],
    caliber: [],
    pdf: [],
    total: []
  },
  // 吞吐量统计
  throughput: {
    totalProcessed: 0,
    totalDuration: 0
  },
  // 错误计数
  errors: {
    asr: 0,
    llm: 0,
    caliber: 0,
    pdf: 0
  },
  // 降级次数
  fallbacks: {
    asr: 0,
    llm: 0
  },
  // 字段完整率
  fieldCompleteness: []
};

/**
 * 记录ASR转写时长
 */
export function recordAsrDuration(durationMs, success = true) {
  metricsStore.durations.asr.push({
    timestamp: new Date().toISOString(),
    durationMs,
    success
  });

  if (!success) {
    metricsStore.errors.asr++;
  }

  logger.debug('ASR duration recorded', { durationMs, success });
}

/**
 * 记录LLM提取时长
 */
export function recordLlmDuration(durationMs, success = true) {
  metricsStore.durations.llm.push({
    timestamp: new Date().toISOString(),
    durationMs,
    success
  });

  if (!success) {
    metricsStore.errors.llm++;
  }

  logger.debug('LLM duration recorded', { durationMs, success });
}

/**
 * 记录口径差检测时长
 */
export function recordCaliberDuration(durationMs, success = true) {
  metricsStore.durations.caliber.push({
    timestamp: new Date().toISOString(),
    durationMs,
    success
  });

  if (!success) {
    metricsStore.errors.caliber++;
  }

  logger.debug('Caliber duration recorded', { durationMs, success });
}

/**
 * 记录PDF生成时长
 */
export function recordPdfDuration(durationMs, success = true) {
  metricsStore.durations.pdf.push({
    timestamp: new Date().toISOString(),
    durationMs,
    success
  });

  if (!success) {
    metricsStore.errors.pdf++;
  }

  logger.debug('PDF duration recorded', { durationMs, success });
}

/**
 * 记录端到端总时长
 */
export function recordTotalDuration(durationMs, success = true) {
  metricsStore.durations.total.push({
    timestamp: new Date().toISOString(),
    durationMs,
    success
  });

  metricsStore.throughput.totalProcessed++;
  metricsStore.throughput.totalDuration += durationMs;

  logger.debug('Total duration recorded', { durationMs, success });
}

/**
 * 记录降级事件
 */
export function recordFallback(component, reason) {
  metricsStore.fallbacks[component]++;
  logger.info(`${component} fallback triggered`, { reason });
}

/**
 * 记录字段完整率
 */
export function recordFieldCompleteness(completeness) {
  metricsStore.fieldCompleteness.push({
    timestamp: new Date().toISOString(),
    completeness
  });
}

/**
 * 获取统计摘要
 */
export function getStats() {
  const stats = {
    durations: {},
    throughput: { ...metricsStore.throughput },
    errors: { ...metricsStore.errors },
    fallbacks: { ...metricsStore.fallbacks },
    fieldCompleteness: {}
  };

  // 计算各环节时长统计
  for (const [key, values] of Object.entries(metricsStore.durations)) {
    if (values.length > 0) {
      const durations = values.map(v => v.durationMs);
      stats.durations[key] = {
        count: durations.length,
        avg: durations.reduce((a, b) => a + b, 0) / durations.length,
        min: Math.min(...durations),
        max: Math.max(...durations),
        p50: percentile(durations, 50),
        p95: percentile(durations, 95)
      };
    }
  }

  // 计算平均处理时长
  if (metricsStore.throughput.totalProcessed > 0) {
    stats.throughput.avgDuration =
      metricsStore.throughput.totalDuration / metricsStore.throughput.totalProcessed;
  }

  // 计算字段完整率统计
  if (metricsStore.fieldCompleteness.length > 0) {
    const values = metricsStore.fieldCompleteness.map(v => v.completeness);
    stats.fieldCompleteness = {
      count: values.length,
      avg: values.reduce((a, b) => a + b, 0) / values.length,
      min: Math.min(...values),
      max: Math.max(...values)
    };
  }

  return stats;
}

/**
 * 计算百分位数
 */
function percentile(arr, p) {
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

/**
 * 重置指标（用于测试）
 */
export function reset() {
  metricsStore.durations = {
    asr: [],
    llm: [],
    caliber: [],
    pdf: [],
    total: []
  };
  metricsStore.throughput = {
    totalProcessed: 0,
    totalDuration: 0
  };
  metricsStore.errors = {
    asr: 0,
    llm: 0,
    caliber: 0,
    pdf: 0
  };
  metricsStore.fallbacks = {
    asr: 0,
    llm: 0
  };
  metricsStore.fieldCompleteness = [];
  logger.info('Metrics reset');
}

/**
 * 获取Prometheus格式指标
 */
export function toPrometheusFormat() {
  const stats = getStats();
  const lines = [];

  // 各环节时长
  for (const [key, value] of Object.entries(stats.durations)) {
    lines.push(`# HELP followup_duration_${key}_avg ${key} average duration in ms`);
    lines.push(`# TYPE followup_duration_${key}_avg gauge`);
    lines.push(`followup_duration_${key}_avg ${value.avg.toFixed(2)}`);

    lines.push(`# HELP followup_duration_${key}_count Total ${key} operations`);
    lines.push(`# TYPE followup_duration_${key}_count counter`);
    lines.push(`followup_duration_${key}_count ${value.count}`);
  }

  // 错误计数
  for (const [key, value] of Object.entries(stats.errors)) {
    lines.push(`# HELP followup_errors_${key} ${key} errors`);
    lines.push(`# TYPE followup_errors_${key} counter`);
    lines.push(`followup_errors_${key} ${value}`);
  }

  // 降级次数
  for (const [key, value] of Object.entries(stats.fallbacks)) {
    lines.push(`# HELP followup_fallbacks_${key} ${key} fallback count`);
    lines.push(`# TYPE followup_fallbacks_${key} counter`);
    lines.push(`followup_fallbacks_${key} ${value}`);
  }

  // 吞吐量
  lines.push(`# HELP followup_throughput_total Total processed count`);
  lines.push(`# TYPE followup_throughput_total counter`);
  lines.push(`followup_throughput_total ${stats.throughput.totalProcessed}`);

  lines.push(`# HELP followup_throughput_avg_duration Average processing duration in ms`);
  lines.push(`# TYPE followup_throughput_avg_duration gauge`);
  lines.push(`followup_throughput_avg_duration ${(stats.throughput.avgDuration || 0).toFixed(2)}`);

  // 字段完整率
  if (stats.fieldCompleteness.count > 0) {
    lines.push(`# HELP followup_field_completeness_avg Average field completeness`);
    lines.push(`# TYPE followup_field_completeness_avg gauge`);
    lines.push(`followup_field_completeness_avg ${(stats.fieldCompleteness.avg * 100).toFixed(2)}`);
  }

  return lines.join('\n');
}

export default {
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
};