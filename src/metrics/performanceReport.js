/**
 * 性能报告生成器
 * 生成各环节耗时、总耗时、吞吐量性能报告
 */

import { getStats } from './metricsCollector.js';

/**
 * 生成文本格式性能报告
 * @returns {string}
 */
export function generateTextReport() {
  const stats = getStats();
  const lines = [];

  lines.push('='.repeat(60));
  lines.push('          随访语音小结生成器 - 性能报告');
  lines.push('='.repeat(60));
  lines.push(`生成时间: ${new Date().toLocaleString('zh-CN')}`);
  lines.push('');

  // 各环节耗时统计
  lines.push('【各环节耗时统计】');
  lines.push('-'.repeat(60));

  const durationLabels = {
    asr: 'ASR语音转写',
    llm: 'LLM结构化提取',
    caliber: '口径差检测',
    pdf: 'PDF生成',
    total: '端到端总耗时'
  };

  for (const [key, label] of Object.entries(durationLabels)) {
    const data = stats.durations[key];
    if (data && data.count > 0) {
      lines.push(`${label}:`);
      lines.push(`  平均: ${data.avg.toFixed(2)} ms`);
      lines.push(`  最小: ${data.min} ms`);
      lines.push(`  最大: ${data.max} ms`);
      lines.push(`  P50:  ${data.p50} ms`);
      lines.push(`  P95:  ${data.p95} ms`);
      lines.push(`  次数: ${data.count}`);
      lines.push('');
    }
  }

  // 吞吐量统计
  lines.push('【吞吐量统计】');
  lines.push('-'.repeat(60));
  lines.push(`总处理量: ${stats.throughput.totalProcessed} 次`);
  lines.push(`平均耗时: ${(stats.throughput.avgDuration || 0).toFixed(2)} ms`);
  lines.push('');

  // 错误统计
  lines.push('【错误统计】');
  lines.push('-'.repeat(60));
  const totalErrors = Object.values(stats.errors).reduce((a, b) => a + b, 0);
  lines.push(`总错误数: ${totalErrors}`);
  for (const [key, count] of Object.entries(stats.errors)) {
    if (count > 0) {
      lines.push(`  ${key}: ${count}`);
    }
  }
  lines.push('');

  // 降级统计
  lines.push('【降级统计】');
  lines.push('-'.repeat(60));
  const totalFallbacks = Object.values(stats.fallbacks).reduce((a, b) => a + b, 0);
  lines.push(`总降级次数: ${totalFallbacks}`);
  for (const [key, count] of Object.entries(stats.fallbacks)) {
    if (count > 0) {
      lines.push(`  ${key}: ${count}`);
    }
  }
  lines.push('');

  // 字段完整率
  if (stats.fieldCompleteness.count > 0) {
    lines.push('【字段完整率】');
    lines.push('-'.repeat(60));
    lines.push(`统计次数: ${stats.fieldCompleteness.count}`);
    lines.push(`平均完整率: ${(stats.fieldCompleteness.avg * 100).toFixed(1)}%`);
    lines.push(`最低完整率: ${(stats.fieldCompleteness.min * 100).toFixed(1)}%`);
    lines.push(`最高完整率: ${(stats.fieldCompleteness.max * 100).toFixed(1)}%`);
    lines.push('');
  }

  lines.push('='.repeat(60));

  return lines.join('\n');
}

/**
 * 生成JSON格式性能报告
 * @returns {Object}
 */
export function generateJsonReport() {
  const stats = getStats();

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalProcessed: stats.throughput.totalProcessed,
      avgDurationMs: stats.throughput.avgDuration || 0,
      totalErrors: Object.values(stats.errors).reduce((a, b) => a + b, 0),
      totalFallbacks: Object.values(stats.fallbacks).reduce((a, b) => a + b, 0)
    },
    durations: stats.durations,
    throughput: stats.throughput,
    errors: stats.errors,
    fallbacks: stats.fallbacks,
    fieldCompleteness: stats.fieldCompleteness
  };
}

/**
 * 生成HTML格式性能报告
 * @returns {string}
 */
export function generateHtmlReport() {
  const stats = getStats();
  const timestamp = new Date().toLocaleString('zh-CN');

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>性能报告 - 随访语音小结生成器</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { color: #333; border-bottom: 2px solid #007bff; padding-bottom: 10px; }
    h2 { color: #666; margin-top: 30px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #f8f9fa; font-weight: bold; }
    .metric { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
    .metric-label { color: #666; }
    .metric-value { font-weight: bold; color: #333; }
    .summary { background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .error { color: #dc3545; }
    .warning { color: #ffc107; }
    .success { color: #28a745; }
    .footer { margin-top: 30px; color: #999; font-size: 12px; }
  </style>
</head>
<body>
  <h1>性能报告</h1>
  <p>生成时间: ${timestamp}</p>

  <div class="summary">
    <h2>概览</h2>
    <div class="metric">
      <span class="metric-label">总处理量</span>
      <span class="metric-value">${stats.throughput.totalProcessed} 次</span>
    </div>
    <div class="metric">
      <span class="metric-label">平均耗时</span>
      <span class="metric-value">${(stats.throughput.avgDuration || 0).toFixed(2)} ms</span>
    </div>
    <div class="metric">
      <span class="metric-label">总错误数</span>
      <span class="metric-value ${Object.values(stats.errors).reduce((a,b)=>a+b,0) > 0 ? 'error' : 'success'}">${Object.values(stats.errors).reduce((a,b)=>a+b,0)}</span>
    </div>
    <div class="metric">
      <span class="metric-label">总降级次数</span>
      <span class="metric-value ${Object.values(stats.fallbacks).reduce((a,b)=>a+b,0) > 0 ? 'warning' : 'success'}">${Object.values(stats.fallbacks).reduce((a,b)=>a+b,0)}</span>
    </div>
  </div>

  <h2>各环节耗时 (ms)</h2>
  <table>
    <tr><th>环节</th><th>平均</th><th>最小</th><th>最大</th><th>P50</th><th>P95</th><th>次数</th></tr>
    ${generateDurationTableRow('ASR语音转写', stats.durations.asr)}
    ${generateDurationTableRow('LLM结构化提取', stats.durations.llm)}
    ${generateDurationTableRow('口径差检测', stats.durations.caliber)}
    ${generateDurationTableRow('PDF生成', stats.durations.pdf)}
    ${generateDurationTableRow('端到端总耗时', stats.durations.total)}
  </table>

  <h2>错误统计</h2>
  <table>
    <tr><th>环节</th><th>错误数</th></tr>
    <tr><td>ASR</td><td class="${stats.errors.asr > 0 ? 'error' : ''}">${stats.errors.asr}</td></tr>
    <tr><td>LLM</td><td class="${stats.errors.llm > 0 ? 'error' : ''}">${stats.errors.llm}</td></tr>
    <tr><td>口径差检测</td><td class="${stats.errors.caliber > 0 ? 'error' : ''}">${stats.errors.caliber}</td></tr>
    <tr><td>PDF生成</td><td class="${stats.errors.pdf > 0 ? 'error' : ''}">${stats.errors.pdf}</td></tr>
  </table>

  <div class="footer">
    随访语音小结生成器 - 性能报告
  </div>
</body>
</html>`;

  return html;
}

/**
 * 生成表格行
 */
function generateDurationTableRow(label, data) {
  if (!data || data.count === 0) {
    return `<tr><td>${label}</td><td colspan="6">暂无数据</td></tr>`;
  }
  return `<tr>
    <td>${label}</td>
    <td>${data.avg.toFixed(2)}</td>
    <td>${data.min}</td>
    <td>${data.max}</td>
    <td>${data.p50}</td>
    <td>${data.p95}</td>
    <td>${data.count}</td>
  </tr>`;
}

/**
 * 将报告保存到文件
 * @param {string} format - 格式（'text' | 'json' | 'html'）
 * @param {string} outputPath - 输出路径
 */
export function saveReport(format, outputPath) {
  let content;

  switch (format) {
    case 'json':
      content = JSON.stringify(generateJsonReport(), null, 2);
      break;
    case 'html':
      content = generateHtmlReport();
      break;
    case 'text':
    default:
      content = generateTextReport();
  }

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(outputPath, content, 'utf-8');
  return outputPath;
}

export default {
  generateTextReport,
  generateJsonReport,
  generateHtmlReport,
  saveReport
};