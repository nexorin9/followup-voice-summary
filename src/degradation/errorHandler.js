/**
 * errorHandler.js
 *
 * 统一错误处理和响应格式
 */

// 错误代码枚举
export const ERROR_CODES = {
  // 通用错误 (1000-1999)
  UNKNOWN_ERROR: 1000,
  VALIDATION_ERROR: 1001,
  INTERNAL_ERROR: 1002,

  // ASR相关错误 (2000-2999)
  ASR_UNAVAILABLE: 2001,
  ASR_TIMEOUT: 2002,
  ASR_INVALID_FORMAT: 2003,

  // LLM相关错误 (3000-3999)
  LLM_UNAVAILABLE: 3001,
  LLM_TIMEOUT: 3002,
  LLM_INVALID_RESPONSE: 3003,

  // 口径差检测错误 (4000-4999)
  CALIBER_DETECTION_ERROR: 4001,

  // PDF生成错误 (5000-5999)
  PDF_GENERATION_ERROR: 5001,

  // 文件相关错误 (6000-6999)
  FILE_NOT_FOUND: 6001,
  FILE_TOO_LARGE: 6002,
  INVALID_FILE_TYPE: 6003
};

// 错误级别
export const ERROR_LEVELS = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

/**
 * 自定义错误类
 */
export class AppError extends Error {
  constructor(code, message, level = ERROR_LEVELS.MEDIUM, details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.level = level;
    this.details = details;
    this.timestamp = new Date().toISOString();
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        level: this.level,
        details: this.details,
        timestamp: this.timestamp
      }
    };
  }
}

/**
 * 创建通用错误响应
 * @param {string} message - 错误消息
 * @param {number} code - 错误代码
 * @param {object} details - 错误详情
 * @returns {object} 错误响应对象
 */
export function createErrorResponse(message, code = ERROR_CODES.UNKNOWN_ERROR, details = null) {
  return {
    error: {
      code,
      message,
      level: ERROR_LEVELS.MEDIUM,
      details,
      timestamp: new Date().toISOString()
    }
  };
}

/**
 * 创建验证错误响应
 * @param {string} field - 验证失败的字段
 * @param {string} reason - 验证失败原因
 * @returns {object} 验证错误响应
 */
export function createValidationError(field, reason) {
  return createErrorResponse(
    `Validation failed for field: ${field}`,
    ERROR_CODES.VALIDATION_ERROR,
    { field, reason }
  );
}

/**
 * 统一错误处理中间件
 * @param {Error} error - 错误对象
 * @returns {object} 标准化的错误响应
 */
export function handleError(error) {
  // 如果是AppError，直接返回其JSON格式
  if (error instanceof AppError) {
    return error.toJSON();
  }

  // 处理标准Error
  console.error('[ErrorHandler] Unhandled error:', error);

  return createErrorResponse(
    error.message || 'An unexpected error occurred',
    ERROR_CODES.UNKNOWN_ERROR,
    { stack: error.stack }
  );
}

/**
 * 异步错误处理包装器
 * @param {Function} fn - 异步函数
 * @returns {Function} 包装后的函数
 */
export function asyncErrorHandler(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      return handleError(error);
    }
  };
}

/**
 * 根据错误类型返回HTTP状态码
 * @param {number} errorCode - 错误代码
 * @returns {number} HTTP状态码
 */
export function getHTTPStatusCode(errorCode) {
  if (errorCode >= 1000 && errorCode < 2000) {
    return 500; // 通用错误
  } else if (errorCode >= 2000 && errorCode < 3000) {
    return 503; // ASR服务不可用
  } else if (errorCode >= 3000 && errorCode < 4000) {
    return 503; // LLM服务不可用
  } else if (errorCode >= 4000 && errorCode < 5000) {
    return 500; // 口径差检测错误
  } else if (errorCode >= 5000 && errorCode < 6000) {
    return 500; // PDF生成错误
  } else if (errorCode >= 6000 && errorCode < 7000) {
    return 400; // 文件相关错误
  }
  return 500;
}

/**
 * 错误日志记录
 * @param {Error|object} error - 错误对象
 * @param {string} context - 错误发生的上下文
 */
export function logError(error, context = '') {
  const timestamp = new Date().toISOString();
  const errorInfo = error instanceof AppError
    ? { code: error.code, message: error.message, level: error.level }
    : { code: ERROR_CODES.UNKNOWN_ERROR, message: error.message };

  console.error(JSON.stringify({
    timestamp,
    context,
    ...errorInfo,
    stack: error.stack || null
  }, null, 2));
}

export default {
  AppError,
  ERROR_CODES,
  ERROR_LEVELS,
  createErrorResponse,
  createValidationError,
  handleError,
  asyncErrorHandler,
  getHTTPStatusCode,
  logError
};