/**
 * circuitBreaker.js
 *
 * 熔断器模式，防止级联失败
 */

// 熔断器状态
export const CIRCUIT_STATES = {
  CLOSED: 'closed',     // 正常，请求可以通过
  OPEN: 'open',         // 熔断，请求被拒绝
  HALF_OPEN: 'half_open' // 半开，部分请求可以通过
};

// 熔断器配置默认值
const DEFAULT_CONFIG = {
  failureThreshold: 5,      // 失败次数阈值，达到后打开熔断器
  successThreshold: 2,     // 成功次数阈值，达到后关闭熔断器
  timeout: 30000,          // 熔断器打开持续时间（毫秒）
  halfOpenRequests: 3      // 半开状态下允许的请求数
};

/**
 * 熔断器类
 */
export class CircuitBreaker {
  constructor(name, config = {}) {
    this.name = name;
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.state = CIRCUIT_STATES.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = null;
    this.halfOpenRequests = 0;

    // 统计
    this.totalRequests = 0;
    this.totalFailures = 0;
    this.totalSuccesses = 0;
  }

  /**
   * 请求通过熔断器
   * @param {Function} fn - 要执行的函数
   * @returns {Promise<any>} 函数执行结果
   */
  async execute(fn) {
    this.totalRequests++;

    // 检查熔断器状态
    if (this.state === CIRCUIT_STATES.OPEN) {
      // 检查是否应该转换到半开状态
      if (this.shouldAttemptReset()) {
        this.toHalfOpen();
      } else {
        this.totalFailures++;
        throw new Error(`[CircuitBreaker:${this.name}] Circuit is OPEN, request rejected`);
      }
    }

    // 如果是半开状态，检查请求数限制
    if (this.state === CIRCUIT_STATES.HALF_OPEN) {
      if (this.halfOpenRequests >= this.config.halfOpenRequests) {
        this.totalFailures++;
        throw new Error(`[CircuitBreaker:${this.name}] Circuit is HALF_OPEN, max requests reached`);
      }
      this.halfOpenRequests++;
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * 成功回调
   */
  onSuccess() {
    this.totalSuccesses++;
    this.failureCount = 0;

    if (this.state === CIRCUIT_STATES.HALF_OPEN) {
      this.successCount++;
      if (this.successCount >= this.config.successThreshold) {
        this.toClosed();
      }
    }
  }

  /**
   * 失败回调
   */
  onFailure() {
    this.totalFailures++;
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.state === CIRCUIT_STATES.CLOSED) {
      if (this.failureCount >= this.config.failureThreshold) {
        this.toOpen();
      }
    } else if (this.state === CIRCUIT_STATES.HALF_OPEN) {
      // 半开状态下失败，立即打开熔断器
      this.toOpen();
    }
  }

  /**
   * 转换到OPEN状态
   */
  toOpen() {
    this.state = CIRCUIT_STATES.OPEN;
    this.successCount = 0;
    this.halfOpenRequests = 0;
    console.warn(`[CircuitBreaker:${this.name}] State changed to OPEN`);
  }

  /**
   * 转换到HALF_OPEN状态
   */
  toHalfOpen() {
    this.state = CIRCUIT_STATES.HALF_OPEN;
    this.halfOpenRequests = 0;
    this.successCount = 0;
    console.warn(`[CircuitBreaker:${this.name}] State changed to HALF_OPEN`);
  }

  /**
   * 转换到CLOSED状态
   */
  toClosed() {
    this.state = CIRCUIT_STATES.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.halfOpenRequests = 0;
    console.warn(`[CircuitBreaker:${this.name}] State changed to CLOSED`);
  }

  /**
   * 检查是否应该尝试重置熔断器
   */
  shouldAttemptReset() {
    if (!this.lastFailureTime) return true;
    return Date.now() - this.lastFailureTime >= this.config.timeout;
  }

  /**
   * 获取熔断器状态
   */
  getStatus() {
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      totalRequests: this.totalRequests,
      totalFailures: this.totalFailures,
      totalSuccesses: this.totalSuccesses,
      lastFailureTime: this.lastFailureTime
    };
  }

  /**
   * 手动重置熔断器
   */
  reset() {
    this.toClosed();
  }

  /**
   * 获取熔断器统计信息
   */
  getStats() {
    const status = this.getStatus();
    return {
      ...status,
      failureRate: status.totalRequests > 0
        ? status.totalFailures / status.totalRequests
        : 0,
      successRate: status.totalRequests > 0
        ? status.totalSuccesses / status.totalRequests
        : 0
    };
  }
}

/**
 * 熔断器工厂
 */
const breakers = new Map();

export function getCircuitBreaker(name, config) {
  if (!breakers.has(name)) {
    breakers.set(name, new CircuitBreaker(name, config));
  }
  return breakers.get(name);
}

/**
 * 获取所有熔断器状态
 */
export function getAllBreakersStatus() {
  const result = {};
  for (const [name, breaker] of breakers) {
    result[name] = breaker.getStatus();
  }
  return result;
}

/**
 * 重置所有熔断器
 */
export function resetAllBreakers() {
  for (const breaker of breakers.values()) {
    breaker.reset();
  }
}

export default {
  CircuitBreaker,
  getCircuitBreaker,
  getAllBreakersStatus,
  resetAllBreakers,
  CIRCUIT_STATES
};