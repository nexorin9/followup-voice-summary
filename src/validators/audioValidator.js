/**
 * 音频文件验证器
 * 验证音频文件格式（MP3/WAV）、大小（≤50MB）、时长（≤30分钟）
 */

const SUPPORTED_FORMATS = ['mp3', 'wav'];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_DURATION_MS = 30 * 60 * 1000; // 30 minutes

/**
 * 验证音频文件格式
 * @param {string} filename - 文件名
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validateAudioFormat(filename) {
  if (!filename) {
    return { valid: false, error: '文件名不能为空' };
  }

  const ext = filename.split('.').pop()?.toLowerCase();
  if (!ext) {
    return { valid: false, error: '文件缺少扩展名' };
  }

  if (!SUPPORTED_FORMATS.includes(ext)) {
    return {
      valid: false,
      error: `不支持的音频格式: ${ext}。支持的格式：${SUPPORTED_FORMATS.join(', ')}`
    };
  }

  return { valid: true };
}

/**
 * 验证音频文件大小
 * @param {number} size - 文件大小（字节）
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validateAudioSize(size) {
  if (!size || size <= 0) {
    return { valid: false, error: '文件大小无效' };
  }

  if (size > MAX_FILE_SIZE) {
    const sizeMB = (size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `文件大小超过限制：${sizeMB}MB > 50MB`
    };
  }

  return { valid: true };
}

/**
 * 验证音频时长
 * @param {number} durationMs - 时长（毫秒）
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validateAudioDuration(durationMs) {
  if (!durationMs || durationMs <= 0) {
    return { valid: false, error: '音频时长无效' };
  }

  if (durationMs > MAX_DURATION_MS) {
    const durationMin = Math.round(durationMs / 60000);
    return {
      valid: false,
      error: `音频时长超过限制：${durationMin}分钟 > 30分钟`
    };
  }

  return { valid: true };
}

/**
 * 综合验证音频文件
 * @param {Object} audioFile - { filename: string, size?: number, duration?: number }
 * @returns {Object} - { valid: boolean, errors?: string[] }
 */
export function validateAudioFile(audioFile) {
  const errors = [];

  if (!audioFile) {
    return { valid: false, errors: ['音频文件对象不能为空'] };
  }

  const formatResult = validateAudioFormat(audioFile.filename);
  if (!formatResult.valid) {
    errors.push(formatResult.error);
  }

  if (audioFile.size) {
    const sizeResult = validateAudioSize(audioFile.size);
    if (!sizeResult.valid) {
      errors.push(sizeResult.error);
    }
  }

  if (audioFile.duration) {
    const durationResult = validateAudioDuration(audioFile.duration);
    if (!durationResult.valid) {
      errors.push(durationResult.error);
    }
  }

  return errors.length > 0
    ? { valid: false, errors }
    : { valid: true };
}

export default {
  validateAudioFormat,
  validateAudioSize,
  validateAudioDuration,
  validateAudioFile
};