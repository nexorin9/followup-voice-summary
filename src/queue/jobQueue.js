/**
 * 任务队列模块
 * 支持并发数控制的批量任务队列
 */

import { EventEmitter } from 'events';

export const JobStatus = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled'
};

/**
 * 任务队列类
 */
export class JobQueue extends EventEmitter {
  /**
   * @param {Object} options - 配置选项
   * @param {number} options.concurrency - 并发数，默认3
   * @param {number} options.maxRetries - 最大重试次数，默认2
   */
  constructor(options = {}) {
    super();
    this.concurrency = options.concurrency || 3;
    this.maxRetries = options.maxRetries || 2;
    this.jobs = new Map();
    this.running = 0;
    this.pending = [];
    this.completed = 0;
    this.failed = 0;
  }

  /**
   * 添加任务到队列
   * @param {string} id - 任务ID
   * @param {Function} handler - 任务处理函数
   * @param {Object} data - 任务数据
   * @returns {Promise<Object>} 任务结果
   */
  add(id, handler, data = {}) {
    return new Promise((resolve, reject) => {
      const job = {
        id,
        handler,
        data,
        status: JobStatus.PENDING,
        retries: 0,
        result: null,
        error: null,
        resolve,
        reject,
        createdAt: new Date()
      };
      this.jobs.set(id, job);
      this.pending.push(id);
      this.emit('job:add', id);
      this._processNext();
    });
  }

  /**
   * 处理下一个待执行任务
   */
  _processNext() {
    while (this.running < this.concurrency && this.pending.length > 0) {
      const id = this.pending.shift();
      this._runJob(id);
    }
  }

  /**
   * 执行任务
   * @param {string} id - 任务ID
   */
  async _runJob(id) {
    const job = this.jobs.get(id);
    if (!job) return;

    this.running++;
    job.status = JobStatus.RUNNING;
    job.startedAt = new Date();
    this.emit('job:start', id);

    try {
      const result = await job.handler(job.data);
      job.status = JobStatus.COMPLETED;
      job.result = result;
      job.resolve(result);
      this.completed++;
      this.emit('job:complete', id, result);
    } catch (error) {
      job.retries++;
      if (job.retries < this.maxRetries) {
        job.status = JobStatus.PENDING;
        this.pending.unshift(id);
        this.emit('job:retry', id, error);
      } else {
        job.status = JobStatus.FAILED;
        job.error = error;
        job.reject(error);
        this.failed++;
        this.emit('job:fail', id, error);
      }
    } finally {
      this.running--;
      this._processNext();
    }
  }

  /**
   * 获取队列状态
   * @returns {Object} 队列状态
   */
  getStatus() {
    return {
      pending: this.pending.length,
      running: this.running,
      completed: this.completed,
      failed: this.failed,
      total: this.jobs.size,
      concurrency: this.concurrency
    };
  }

  /**
   * 获取任务状态
   * @param {string} id - 任务ID
   * @returns {Object|null} 任务状态
   */
  getJobStatus(id) {
    const job = this.jobs.get(id);
    if (!job) return null;
    return {
      id: job.id,
      status: job.status,
      retries: job.retries,
      result: job.result,
      error: job.error,
      createdAt: job.createdAt,
      startedAt: job.startedAt
    };
  }

  /**
   * 取消任务
   * @param {string} id - 任务ID
   */
  cancel(id) {
    const job = this.jobs.get(id);
    if (!job) return false;

    const pendingIndex = this.pending.indexOf(id);
    if (pendingIndex !== -1) {
      this.pending.splice(pendingIndex, 1);
      job.status = JobStatus.CANCELLED;
      job.reject(new Error('Job cancelled'));
      this.emit('job:cancel', id);
      return true;
    }
    return false;
  }

  /**
   * 清空队列
   */
  clear() {
    this.pending.forEach(id => {
      const job = this.jobs.get(id);
      if (job) {
        job.status = JobStatus.CANCELLED;
        job.reject(new Error('Queue cleared'));
      }
    });
    this.pending = [];
    this.emit('queue:clear');
  }

  /**
   * 等待所有任务完成
   * @returns {Promise<void>}
   */
  awaitAll() {
    return new Promise((resolve) => {
      const check = () => {
        if (this.running === 0 && this.pending.length === 0) {
          resolve();
        } else {
          setTimeout(check, 100);
        }
      };
      check();
    });
  }
}

export default JobQueue;