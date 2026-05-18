/**
 * 验证器模块
 * 导出所有校验器
 */

export { validateAudioFormat, validateAudioSize, validateAudioDuration, validateAudioFile } from './audioValidator.js';
export { validateRequiredFields, validatePatientId, validateDiagnosis, validateMedication, validateEmrSummary } from './emrValidator.js';

export default {
  // audio validators
  validateAudioFormat,
  validateAudioSize,
  validateAudioDuration,
  validateAudioFile,
  // emr validators
  validateRequiredFields,
  validatePatientId,
  validateDiagnosis,
  validateMedication,
  validateEmrSummary
};