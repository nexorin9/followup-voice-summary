/**
 * 进度跟踪器模块
 * 跟踪批量任务进度，输出实时进度
 */

import { EventEmitter } from 'events';

export const ProgressStatus = {
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
};

/**
 * 进度跟踪器类
 */
export class ProgressTracker extends EventEmitter {
  /**
   * @param {Object} options - 配置选项
   * @param {number} options.totalTasks - 总任务数
   */
  constructor(options = {}) {
    super();
    this.totalTasks = options.totalTasks || 0;
    this.completedTasks = 0;
    this.failedTasks = 0;
    this.currentTask = null;
    this.status = ProgressStatus.IDLE;
    this.startTime = null;
    this.endTime = null;
    this.taskDetails = new Map();
  }

  /**
   * 启动跟踪器
   * @param {number} totalTasks - 总任务数
   */
  start(totalTasks) {
    this.totalTasks = totalTasks;
    this.completedTasks = 0;
    this.failedTasks = 0;
    this.status = ProgressStatus.RUNNING;
    this.startTime = Date.now();
    this.endTime = null;
    this.emit('start', { totalTasks });
  }

  /**
   * 更新任务进度
   * @param {string} taskId - 任务ID
   * @param {string} status - 任务状态
   * @param {Object} details - 任务详情
   */
  updateTask(taskId, status, details = {}) {
    this.currentTask = taskId;
    this.taskDetails.set(taskId, {
      status,
      ...details,
      updatedAt: new Date()
    });
    this.emit('task:update', { taskId, status, details });
  }

  /**
   * 标记任务完成
   * @param {string} taskId - 任务ID
   * @param {Object} result - 任务结果
   */
  completeTask(taskId, result = {}) {
    this.completedTasks++;
    const detail = this.taskDetails.get(taskId) || {};
    detail.status = 'completed';
    detail.result = result;
    detail.completedAt = new Date();
    this.taskDetails.set(taskId, detail);
    this.emit('task:complete', { taskId, result });
  }

  /**
   * 标记任务失败
   * @param {string} taskId - 任务ID
   * @param {Error} error - 错误信息
   */
  failTask(taskId, error) {
    this.failedTasks++;
    const detail = this.taskDetails.get(taskId) || {};
    detail.status = 'failed';
    detail.error = error.message || String(error);
    detail.failedAt = new Date();
    this.taskDetails.set(taskId, detail);
    this.emit('task:fail', { taskId, error });
  }

  /**
   * 暂停跟踪
   */
  pause() {
    if (this.status === ProgressStatus.RUNNING) {
      this.status = ProgressStatus.PAUSED;
      this.emit('pause');
    }
  }

  /**
   * 恢复跟踪
   */
  resume() {
    if (this.status === ProgressStatus.PAUSED) {
      this.status = ProgressStatus.RUNNING;
      this.emit('resume');
    }
  }

  /**
   * 完成跟踪
   */
  finish() {
    this.status = ProgressStatus.COMPLETED;
    this.endTime = Date.now();
    this.emit('finish', this.getProgress());
  }

  /**
   * 取消跟踪
   */
  cancel() {
    this.status = ProgressStatus.CANCELLED;
    this.endTime = Date.now();
    this.emit('cancel');
  }

  /**
   * 获取当前进度
   * @returns {Object} 进度信息
   */
  getProgress() {
    const elapsed = this.startTime ? Date.now() - this.startTime : 0;
    const processed = this.completedTasks + this.failedTasks;
    const pending = this.totalTasks - processed;
    const progressPercent = this.totalTasks > 0
      ? Math.round((processed / this.totalTasks) * 100)
      : 0;
    const avgTimePerTask = processed > 0 ? elapsed / processed : 0;
    const estimatedRemaining = pending * avgTimePerTask;

    return {
      status: this.status,
      totalTasks: this.totalTasks,
      completedTasks: this.completedTasks,
      failedTasks: this.failedTasks,
      pendingTasks: pending,
      progressPercent,
      currentTask: this.currentTask,
      elapsedTime: elapsed,
      estimatedRemainingTime: estimatedRemaining,
      avgTimePerTask: Math.round(avgTimePerTask)
    };
  }

  /**
   * 获取格式化进度字符串
   * @returns {string} 格式化进度字符串
   */
  getFormattedProgress() {
    const progress = this.getProgress();
    const statusMap = {
      [ProgressStatus.IDLE]: '空闲',
      [ProgressStatus.RUNNING]: '运行中',
      [ProgressStatus.PAUSED]: '已暂停',
      [ProgressStatus.COMPLETED]: '已完成',
      [ProgressStatus.CANCELLED]: '已取消'
    };

    return [
      `状态: ${statusMap[progress.status] || progress.status}`,
      `进度: ${progress.completedTasks}/${progress.totalTasks} (${progress.progressPercent}%)`,
      `当前任务: ${progress.currentTask || '无'}`,
      `耗时: ${Math.round(progress.elapsedTime / 1000)}s`,
      progress.status === ProgressStatus.RUNNING
        ? `预计剩余: ${Math.round(progress.estimatedRemainingTime / 1000)}s`
        : ''
    ].filter(Boolean).join(' | ');
  }

  /**
   * 获取详细任务列表
   * @returns {Array<Object>} 任务列表
   */
  getTaskDetails() {
    return Array.from(this.taskDetails.entries()).map(([id, detail]) => ({
      taskId: id,
      ...detail
    }));
  }

  /**
   * 重置跟踪器
   */
  reset() {
    this.totalTasks = 0;
    this.completedTasks = 0;
    this.failedTasks = 0;
    this.currentTask = null;
    this.status = ProgressStatus.IDLE;
    this.startTime = null;
    this.endTime = null;
    this.taskDetails.clear();
    this.emit('reset');
  }
}

export default ProgressTracker;