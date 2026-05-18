/**
 * 输入数据校验模块
 */

/**
 * 校验音频文件
 * @param {Object} audioFile - 音频文件对象
 * @returns {{valid: boolean, error?: string}}
 */
export function validateAudioFile(audioFile) {
  if (!audioFile) {
    return { valid: false, error: '音频文件不能为空' };
  }

  // 检查文件类型
  const validTypes = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp3', 'audio/wave'];
  const filename = audioFile.filename || '';

  // 通过MIME类型或扩展名判断
  const ext = filename.split('.').pop().toLowerCase();
  const validExts = ['mp3', 'wav'];

  if (!validExts.includes(ext)) {
    return { valid: false, error: `不支持的音频格式: ${ext}，支持 MP3 和 WAV` };
  }

  // 检查文件大小 (50MB上限)
  if (audioFile.data && audioFile.data.length > 50 * 1024 * 1024) {
    return { valid: false, error: '音频文件大小超过50MB限制' };
  }

  return { valid: true };
}

/**
 * 校验EMR摘要
 * @param {Object} emrSummary - EMR摘要对象
 * @returns {{valid: boolean, error?: string}}
 */
export function validateEmrSummary(emrSummary) {
  if (!emrSummary || typeof emrSummary !== 'object') {
    return { valid: false, error: 'EMR摘要格式错误' };
  }

  // 至少需要有 patient_id
  if (!emrSummary.patient_id && !emrSummary.patientId) {
    return { valid: false, error: 'EMR摘要缺少患者ID (patient_id)' };
  }

  return { valid: true };
}

/**
 * 校验随访小结
 * @param {Object} followupSummary - 随访小结对象
 * @returns {{valid: boolean, error?: string, warnings?: string[]}}
 */
export function validateFollowupSummary(followupSummary) {
  const warnings = [];

  if (!followupSummary || typeof followupSummary !== 'object') {
    return { valid: false, error: '随访小结格式错误' };
  }

  // 检查必填字段
  const requiredFields = ['patient_id', 'date', 'chief_complaint', 'content_summary'];
  for (const field of requiredFields) {
    if (!followupSummary[field]) {
      warnings.push(`建议字段 ${field} 为空`);
    }
  }

  // 检查 content_summary 长度
  if (followupSummary.content_summary && followupSummary.content_summary.length < 20) {
    warnings.push('content_summary 内容过短，可能提取不完整');
  }

  return {
    valid: true,
    warnings: warnings.length > 0 ? warnings : undefined
  };
}

export default {
  validateAudioFile,
  validateEmrSummary,
  validateFollowupSummary
};