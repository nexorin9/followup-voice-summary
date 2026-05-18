/**
 * 批量处理器模块
 * 批量处理多患者随访录音，输出批量结果CSV
 */

import { JobQueue, JobStatus } from './jobQueue.js';
import path from 'path';
import fs from 'fs';

/**
 * 批量处理器类
 */
export class BatchProcessor {
  /**
   * @param {Object} options - 配置选项
   * @param {Object} options.asrModule - ASR模块
   * @param {Object} options.llmModule - LLM模块
   * @param {Object} options.caliberModule - 口径差模块
   * @param {Object} options.outputModule - 输出模块
   * @param {number} options.concurrency - 并发数，默认3
   */
  constructor(options = {}) {
    this.asrModule = options.asrModule;
    this.llmModule = options.llmModule;
    this.caliberModule = options.caliberModule;
    this.outputModule = options.outputModule;
    this.concurrency = options.concurrency || 3;
    this.queue = new JobQueue({ concurrency: this.concurrency });
    this.results = [];
  }

  /**
   * 处理批量随访任务
   * @param {Array<Object>} tasks - 任务列表 [{audioPath, emrSummary, patientId}, ...]
   * @returns {Promise<Array<Object>>} 处理结果
   */
  async processBatch(tasks) {
    this.results = [];
    const promises = tasks.map(task => this.queue.add(
      task.patientId,
      async (data) => this._processSingle(data),
      task
    ));

    await this.queue.awaitAll();
    return this.results;
  }

  /**
   * 处理单个随访任务
   * @param {Object} task - 任务数据
   * @returns {Promise<Object>} 处理结果
   */
  async _processSingle(task) {
    const { audioPath, emrSummary, patientId } = task;
    const result = {
      patientId,
      success: false,
      followupSummary: null,
      caliberDiffList: null,
      pdfPath: null,
      error: null,
      processingTime: 0
    };

    const startTime = Date.now();

    try {
      // ASR转写
      let transcript = null;
      if (this.asrModule) {
        const asrResult = await this.asrModule.transcribe(audioPath, {});
        transcript = asrResult;
      }

      // LLM提取
      let followupSummary = null;
      if (this.llmModule && transcript) {
        followupSummary = await this.llmModule.extract(transcript, emrSummary);
      } else if (this.llmModule) {
        // 使用mock数据
        followupSummary = this.llmModule.get_mock_extraction_result
          ? this.llmModule.get_mock_extraction_result()
          : { patient_id: patientId, date: new Date().toISOString().split('T')[0] };
      }
      result.followupSummary = followupSummary;

      // 口径差检测
      let caliberDiffList = [];
      if (this.caliberModule && followupSummary) {
        caliberDiffList = await this.caliberModule.detect(followupSummary, emrSummary);
      }
      result.caliberDiffList = caliberDiffList;

      // PDF生成
      let pdfPath = null;
      if (this.outputModule && followupSummary) {
        pdfPath = await this.outputModule.generate(followupSummary, caliberDiffList);
      }
      result.pdfPath = pdfPath;

      result.success = true;
    } catch (error) {
      result.error = error.message;
    }

    result.processingTime = Date.now() - startTime;
    this.results.push(result);
    return result;
  }

  /**
   * 生成批量结果CSV
   * @param {Array<Object>} results - 处理结果
   * @param {string} outputPath - 输出路径
   * @returns {Promise<string>} CSV文件路径
   */
  async generateCSV(results, outputPath) {
    const header = '患者ID,处理状态,随访小结,口径差数量,PDF路径,处理时长(ms),错误信息';
    const rows = results.map(r => [
      r.patientId,
      r.success ? '成功' : '失败',
      r.followupSummary ? this._escapeCSV(JSON.stringify(r.followupSummary)) : '',
      r.caliberDiffList ? r.caliberDiffList.length : 0,
      r.pdfPath || '',
      r.processingTime,
      r.error || ''
    ].join(','));

    const csv = [header, ...rows].join('\n');
    fs.writeFileSync(outputPath, csv, 'utf-8');
    return outputPath;
  }

  /**
   * 转义CSV特殊字符
   * @param {string} str - 待转义字符串
   * @returns {string} 转义后的字符串
   */
  _escapeCSV(str) {
    if (!str) return '';
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * 获取批量处理统计信息
   * @returns {Object} 统计信息
   */
  getStatistics() {
    const status = this.queue.getStatus();
    const totalTime = this.results.reduce((sum, r) => sum + r.processingTime, 0);
    const avgTime = this.results.length > 0 ? totalTime / this.results.length : 0;
    const successCount = this.results.filter(r => r.success).length;

    return {
      total: this.results.length,
      success: successCount,
      failed: status.failed,
      avgProcessingTime: Math.round(avgTime),
      totalProcessingTime: totalTime
    };
  }
}

export default BatchProcessor;