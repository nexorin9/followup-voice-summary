/**
 * 降级和错误处理机制
 *
 * gracefulDegradation.js - ASR不可用时自动切换到mockAsr
 * llmFallback.js - LLM不可用时自动切换到fallbackExtractor
 * errorHandler.js - 统一错误处理和响应格式
 * circuitBreaker.js - 熔断器模式，防止级联失败
 */

export { default as gracefulDegradation } from './gracefulDegradation.js';
export { default as llmFallback } from './llmFallback.js';
export { default as errorHandler } from './errorHandler.js';
export { default as circuitBreaker } from './circuitBreaker.js';