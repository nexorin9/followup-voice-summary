/**
 * EMR摘要验证器
 * 验证EMR摘要JSON字段（patient_id、diagnosis、medication等必填字段）
 */

/**
 * 必填字段列表
 */
const REQUIRED_FIELDS = ['patient_id'];

/**
 * 可选字段列表
 */
const OPTIONAL_FIELDS = ['diagnosis', 'medication', 'last_followup', 'allergies'];

/**
 * 验证EMR摘要必填字段
 * @param {Object} emrSummary - EMR摘要对象
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validateRequiredFields(emrSummary) {
  if (!emrSummary || typeof emrSummary !== 'object') {
    return { valid: false, error: 'EMR摘要必须是有效的JSON对象' };
  }

  for (const field of REQUIRED_FIELDS) {
    if (!emrSummary[field]) {
      return { valid: false, error: `缺少必填字段: ${field}` };
    }
  }

  return { valid: true };
}

/**
 * 验证patient_id格式
 * @param {string} patientId - 患者ID
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validatePatientId(patientId) {
  if (!patientId || typeof patientId !== 'string') {
    return { valid: false, error: 'patient_id必须是字符串' };
  }

  if (patientId.trim().length === 0) {
    return { valid: false, error: 'patient_id不能为空' };
  }

  // 允许字母、数字、下划线、连字符
  const validPattern = /^[A-Za-z0-9_-]+$/;
  if (!validPattern.test(patientId)) {
    return {
      valid: false,
      error: 'patient_id只能包含字母、数字、下划线和连字符'
    };
  }

  return { valid: true };
}

/**
 * 验证diagnosis字段格式
 * @param {any} diagnosis - 诊断信息
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validateDiagnosis(diagnosis) {
  if (diagnosis === undefined || diagnosis === null) {
    return { valid: true }; // 可选字段
  }

  if (typeof diagnosis === 'string') {
    return { valid: true };
  }

  if (Array.isArray(diagnosis)) {
    for (let i = 0; i < diagnosis.length; i++) {
      if (typeof diagnosis[i] !== 'string') {
        return {
          valid: false,
          error: `diagnosis[${i}]必须是字符串`
        };
      }
    }
    return { valid: true };
  }

  return { valid: false, error: 'diagnosis必须是字符串或字符串数组' };
}

/**
 * 验证medication字段格式
 * @param {any} medication - 用药信息
 * @returns {Object} - { valid: boolean, error?: string }
 */
export function validateMedication(medication) {
  if (medication === undefined || medication === null) {
    return { valid: true }; // 可选字段
  }

  if (typeof medication === 'string') {
    return { valid: true };
  }

  if (Array.isArray(medication)) {
    for (let i = 0; i < medication.length; i++) {
      const item = medication[i];
      if (typeof item !== 'object') {
        return {
          valid: false,
          error: `medication[${i}]必须是对象或字符串`
        };
      }
      // 验证对象结构
      if (typeof item.name !== 'string' || !item.name.trim()) {
        return {
          valid: false,
          error: `medication[${i}].name是必填的字符串字段`
        };
      }
    }
    return { valid: true };
  }

  if (typeof medication === 'object') {
    if (typeof medication.name !== 'string' || !medication.name.trim()) {
      return {
        valid: false,
        error: 'medication.name是必填的字符串字段'
      };
    }
    return { valid: true };
  }

  return { valid: false, error: 'medication必须是字符串、对象数组或对象' };
}

/**
 * 综合验证EMR摘要
 * @param {Object} emrSummary - EMR摘要对象
 * @returns {Object} - { valid: boolean, errors?: string[] }
 */
export function validateEmrSummary(emrSummary) {
  const errors = [];

  if (!emrSummary || typeof emrSummary !== 'object') {
    return { valid: false, errors: ['EMR摘要必须是有效的JSON对象'] };
  }

  // 验证必填字段
  const requiredResult = validateRequiredFields(emrSummary);
  if (!requiredResult.valid) {
    errors.push(requiredResult.error);
  }

  // 验证patient_id格式
  if (emrSummary.patient_id) {
    const patientIdResult = validatePatientId(emrSummary.patient_id);
    if (!patientIdResult.valid) {
      errors.push(patientIdResult.error);
    }
  }

  // 验证diagnosis格式
  if (emrSummary.diagnosis !== undefined) {
    const diagnosisResult = validateDiagnosis(emrSummary.diagnosis);
    if (!diagnosisResult.valid) {
      errors.push(diagnosisResult.error);
    }
  }

  // 验证medication格式
  if (emrSummary.medication !== undefined) {
    const medicationResult = validateMedication(emrSummary.medication);
    if (!medicationResult.valid) {
      errors.push(medicationResult.error);
    }
  }

  return errors.length > 0
    ? { valid: false, errors }
    : { valid: true };
}

export default {
  validateRequiredFields,
  validatePatientId,
  validateDiagnosis,
  validateMedication,
  validateEmrSummary
};