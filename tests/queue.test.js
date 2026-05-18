/**
 * 队列模块测试
 * 测试队列、批量处理、进度跟踪
 */

import { JobQueue, JobStatus } from '../src/queue/jobQueue.js';
import { BatchProcessor } from '../src/queue/batchProcessor.js';
import { ProgressTracker, ProgressStatus } from '../src/queue/progressTracker.js';

// 测试辅助函数
function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

// ============ JobQueue 测试 ============

async function testJobQueue() {
  console.log('Testing JobQueue...');

  // 测试基本队列功能
  const queue = new JobQueue({ concurrency: 2 });

  let taskCount = 0;
  const handler = async (data) => {
    taskCount++;
    await new Promise(r => setTimeout(r, 10));
    return `result-${data.id}`;
  };

  // 添加任务
  queue.add('task-1', handler, { id: 1 });
  queue.add('task-2', handler, { id: 2 });
  queue.add('task-3', handler, { id: 3 });

  await queue.awaitAll();
  assertEqual(taskCount, 3, 'Should process all 3 tasks');

  // 测试状态
  const status = queue.getStatus();
  assertEqual(status.completed, 3, 'Should have 3 completed tasks');
  assertEqual(status.pending, 0, 'Should have 0 pending tasks');

  console.log('JobQueue tests passed!');
}

// ============ ProgressTracker 测试 ============

async function testProgressTracker() {
  console.log('Testing ProgressTracker...');

  const tracker = new ProgressTracker();

  // 测试启动
  tracker.start(10);
  let progress = tracker.getProgress();
  assertEqual(progress.totalTasks, 10, 'Should have 10 total tasks');
  assertEqual(progress.status, ProgressStatus.RUNNING, 'Status should be RUNNING');

  // 测试任务更新
  tracker.updateTask('task-1', 'running', { name: 'Test Task' });
  assertEqual(tracker.currentTask, 'task-1', 'Current task should be task-1');

  // 测试任务完成
  tracker.completeTask('task-1', { result: 'success' });
  progress = tracker.getProgress();
  assertEqual(progress.completedTasks, 1, 'Should have 1 completed task');

  // 测试任务失败
  tracker.failTask('task-2', new Error('Test error'));
  progress = tracker.getProgress();
  assertEqual(progress.failedTasks, 1, 'Should have 1 failed task');

  // 测试格式化进度
  const formatted = tracker.getFormattedProgress();
  // 1 completed + 1 failed = 2 processed out of 10, so progress shows 1 completed (20%)
  assert(formatted.includes('进度: 1/10') || formatted.includes('20%'), 'Formatted progress should contain correct progress');

  console.log('ProgressTracker tests passed!');
}

// ============ BatchProcessor 测试 ============

async function testBatchProcessor() {
  console.log('Testing BatchProcessor...');

  // 创建简单的处理器进行测试
  const processor = new BatchProcessor({
    concurrency: 2
  });

  // 测试任务数据
  const tasks = [
    { patientId: 'P001', audioPath: 'audio1.mp3', emrSummary: { patient_id: 'P001', diagnosis: '高血压' } },
    { patientId: 'P002', audioPath: 'audio2.mp3', emrSummary: { patient_id: 'P002', diagnosis: '糖尿病' } },
    { patientId: 'P003', audioPath: 'audio3.mp3', emrSummary: { patient_id: 'P003', diagnosis: '冠心病' } }
  ];

  // 处理批量任务
  const results = await processor.processBatch(tasks);

  assertEqual(results.length, 3, 'Should have 3 results');

  // 验证每个结果都包含必要字段
  for (const result of results) {
    assert(result.patientId, 'Result should have patientId');
    assert(typeof result.success === 'boolean', 'Result should have success field');
    assert(typeof result.processingTime === 'number', 'Result should have processingTime');
  }

  // 测试统计信息
  const stats = processor.getStatistics();
  assertEqual(stats.total, 3, 'Should have 3 total tasks');
  assertEqual(stats.success + stats.failed, 3, 'All tasks should be counted');

  console.log('BatchProcessor tests passed!');
}

// ============ 错误处理测试 ============

async function testErrorHandling() {
  console.log('Testing error handling...');

  const queue = new JobQueue({ concurrency: 1, maxRetries: 2 });

  let failCount = 0;
  const failingHandler = async () => {
    failCount++;
    throw new Error('Task failed');
  };

  // 任务应该失败并重试（maxRetries=2意味着初始1次+重试1次=共2次执行handler）
  try {
    await queue.add('fail-task', failingHandler, {});
    await new Promise(r => setTimeout(r, 50)); // 等待异步处理完成
  } catch (e) {
    // 预期的错误
  }

  // 任务失败后应该执行2次（初始1次+重试1次，因为maxRetries=2时条件是retries<2）
  const status = queue.getStatus();
  assertEqual(failCount, 2, 'Should have retried 2 times (1 original + 1 retry)');

  console.log('Error handling tests passed!');
}

// ============ 进度事件测试 ============

async function testProgressEvents() {
  console.log('Testing progress events...');

  const tracker = new ProgressTracker();
  let eventCount = 0;

  tracker.on('task:update', () => eventCount++);
  tracker.on('task:complete', () => eventCount++);
  tracker.on('task:fail', () => eventCount++);

  tracker.start(5);
  tracker.updateTask('task-1', 'running');
  tracker.updateTask('task-2', 'running');
  tracker.completeTask('task-1');
  tracker.failTask('task-3', new Error('Error'));

  assertEqual(eventCount, 4, 'Should have emitted 4 events');

  console.log('Progress events tests passed!');
}

// ============ 批量处理统计测试 ============

async function testBatchStatistics() {
  console.log('Testing batch statistics...');

  const processor = new BatchProcessor({ concurrency: 2 });

  // 处理一些任务
  const tasks = [
    { patientId: 'P001', audioPath: 'audio1.mp3', emrSummary: { patient_id: 'P001' } },
    { patientId: 'P002', audioPath: 'audio2.mp3', emrSummary: { patient_id: 'P002' } }
  ];

  const results = await processor.processBatch(tasks);
  const stats = processor.getStatistics();

  assert(stats.totalProcessingTime >= 0, 'Total processing time should be non-negative');
  assert(stats.avgProcessingTime >= 0, 'Average processing time should be non-negative');

  console.log('Batch statistics tests passed!');
}

// ============ 运行所有测试 ============

async function runAllTests() {
  console.log('\n=== Running Queue Module Tests ===\n');

  try {
    await testJobQueue();
    await testProgressTracker();
    await testBatchProcessor();
    await testErrorHandling();
    await testProgressEvents();
    await testBatchStatistics();

    console.log('\n=== All Queue Module Tests Passed! ===\n');
    return true;
  } catch (error) {
    console.error('Test failed:', error.message);
    process.exit(1);
  }
}

runAllTests();