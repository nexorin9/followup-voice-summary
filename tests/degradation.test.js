/**
 * tests/degradation.test.js
 *
 * 测试降级逻辑、错误处理、熔断器
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';

// 导入被测模块
import * as gracefulDegradation from '../src/degradation/gracefulDegradation.js';
import * as llmFallback from '../src/degradation/llmFallback.js';
import { AppError, createErrorResponse, createValidationError, handleError, asyncErrorHandler, getHTTPStatusCode } from '../src/degradation/errorHandler.js';
import { ERROR_CODES, ERROR_LEVELS } from '../src/degradation/errorHandler.js';
import { CircuitBreaker, getCircuitBreaker, CIRCUIT_STATES } from '../src/degradation/circuitBreaker.js';

describe('gracefulDegradation', () => {
  it('should return DOWN status when no credentials configured', async () => {
    const health = await gracefulDegradation.checkASRHealth('aliyun', {});
    assert.strictEqual(health.status, 'down');
    assert.ok(health.error.includes('No API credentials'));
  });

  it('should have degradation stats', () => {
    const stats = gracefulDegradation.getDegradationStats();
    assert.ok(typeof stats.totalRequests === 'number');
    assert.ok(typeof stats.mockUsedCount === 'number');
    assert.ok(typeof stats.mockUsageRate === 'number');
  });
});

describe('llmFallback', () => {
  it('should return DOWN status when no API key', async () => {
    const health = await llmFallback.checkLLMHealth({});
    assert.strictEqual(health.status, 'down');
  });

  it('should have fallback stats', () => {
    const stats = llmFallback.getLLMFallbackStats();
    assert.ok(typeof stats.totalRequests === 'number');
    assert.ok(typeof stats.fallbackUsedCount === 'number');
  });
});

describe('errorHandler', () => {
  it('should create AppError with correct properties', () => {
    const error = new AppError(ERROR_CODES.VALIDATION_ERROR, 'Invalid input', ERROR_LEVELS.HIGH, { field: 'name' });

    assert.strictEqual(error.code, ERROR_CODES.VALIDATION_ERROR);
    assert.strictEqual(error.message, 'Invalid input');
    assert.strictEqual(error.level, ERROR_LEVELS.HIGH);
    assert.strictEqual(error.details.field, 'name');
    assert.ok(error.timestamp);
  });

  it('should convert AppError to JSON correctly', () => {
    const error = new AppError(ERROR_CODES.LLM_UNAVAILABLE, 'LLM service down');
    const json = error.toJSON();

    assert.ok(json.error);
    assert.strictEqual(json.error.code, ERROR_CODES.LLM_UNAVAILABLE);
    assert.strictEqual(json.error.message, 'LLM service down');
  });

  it('should create error response with createErrorResponse', () => {
    const response = createErrorResponse('Test error', ERROR_CODES.UNKNOWN_ERROR);

    assert.ok(response.error);
    assert.strictEqual(response.error.code, ERROR_CODES.UNKNOWN_ERROR);
    assert.strictEqual(response.error.message, 'Test error');
  });

  it('should create validation error correctly', () => {
    const response = createValidationError('patient_id', 'required field');

    assert.strictEqual(response.error.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(response.error.message.includes('patient_id'));
  });

  it('should handle standard Error', () => {
    const error = new Error('Standard error');
    const response = handleError(error);

    assert.ok(response.error);
    assert.strictEqual(response.error.code, ERROR_CODES.UNKNOWN_ERROR);
  });

  it('should return correct HTTP status codes', () => {
    assert.strictEqual(getHTTPStatusCode(ERROR_CODES.ASR_UNAVAILABLE), 503);
    assert.strictEqual(getHTTPStatusCode(ERROR_CODES.LLM_UNAVAILABLE), 503);
    assert.strictEqual(getHTTPStatusCode(ERROR_CODES.FILE_NOT_FOUND), 400);
    assert.strictEqual(getHTTPStatusCode(ERROR_CODES.INTERNAL_ERROR), 500);
  });

  it('should wrap async functions with asyncErrorHandler', async () => {
    const failingFn = async () => {
      throw new Error('Test error');
    };

    const wrappedFn = asyncErrorHandler(failingFn);
    const result = await wrappedFn();

    assert.ok(result.error);
    assert.strictEqual(result.error.code, ERROR_CODES.UNKNOWN_ERROR);
  });
});

describe('circuitBreaker', () => {
  it('should start in CLOSED state', () => {
    const breaker = new CircuitBreaker('test');
    assert.strictEqual(breaker.state, CIRCUIT_STATES.CLOSED);
  });

  it('should open after reaching failure threshold', async () => {
    const breaker = new CircuitBreaker('test', { failureThreshold: 3, timeout: 60000 });

    // 执行3次失败的请求
    for (let i = 0; i < 3; i++) {
      try {
        await breaker.execute(async () => {
          throw new Error('Fail');
        });
      } catch (e) {
        // expected
      }
    }

    assert.strictEqual(breaker.state, CIRCUIT_STATES.OPEN);
  });

  it('should reset failure count on success in CLOSED state', () => {
    const breaker = new CircuitBreaker('test-success', { failureThreshold: 5 });
    assert.strictEqual(breaker.failureCount, 0);

    breaker.onFailure();
    assert.strictEqual(breaker.failureCount, 1);

    breaker.onSuccess();
    // In CLOSED state, onSuccess resets failureCount (not incrementing successCount)
    assert.strictEqual(breaker.failureCount, 0);
  });

  it('should reject requests when OPEN', async () => {
    const breaker = new CircuitBreaker('test', { failureThreshold: 1, timeout: 60000 });

    // 触发熔断
    try {
      await breaker.execute(async () => {
        throw new Error('Fail');
      });
    } catch (e) {
      // expected
    }

    // 再次执行应该被拒绝
    let rejected = false;
    try {
      await breaker.execute(async () => {
        return 'success';
      });
    } catch (e) {
      rejected = e.message.includes('Circuit is OPEN');
    }

    assert.ok(rejected, 'Request should be rejected when circuit is OPEN');
  });

  it('should get correct stats', () => {
    const breaker = new CircuitBreaker('test', { failureThreshold: 5 });
    const stats = breaker.getStats();

    assert.ok(typeof stats.failureRate === 'number');
    assert.ok(typeof stats.successRate === 'number');
    assert.strictEqual(stats.totalRequests, 0);
  });

  it('should reset correctly', () => {
    const breaker = new CircuitBreaker('test', { failureThreshold: 1 });
    breaker.toOpen();
    breaker.reset();

    assert.strictEqual(breaker.state, CIRCUIT_STATES.CLOSED);
    assert.strictEqual(breaker.failureCount, 0);
  });

  it('should get circuit breaker from factory', () => {
    const breaker1 = getCircuitBreaker('service1');
    const breaker2 = getCircuitBreaker('service1');

    assert.strictEqual(breaker1, breaker2, 'Should return same instance');
  });
});

describe('Degradation Integration', () => {
  it('should provide complete degradation chain', async () => {
    const gd = await import('../src/degradation/gracefulDegradation.js');
    const lf = await import('../src/degradation/llmFallback.js');
    const eh = await import('../src/degradation/errorHandler.js');
    const { CircuitBreaker: CB } = await import('../src/degradation/circuitBreaker.js');

    // 验证所有模块都导出
    assert.ok(gd.checkASRHealth);
    assert.ok(gd.degradeToMock);
    assert.ok(gd.transcribeWithDegradation);

    assert.ok(lf.checkLLMHealth);
    assert.ok(lf.degradeToFallback);
    assert.ok(lf.extractWithFallback);

    assert.ok(eh.AppError);
    assert.ok(eh.handleError);
    assert.ok(eh.asyncErrorHandler);

    assert.ok(CB);
  });
});

console.log('Running degradation tests...');