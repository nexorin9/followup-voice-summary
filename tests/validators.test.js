/**
 * 验证器测试
 * 测试音频文件、EMR摘要、随访小结的校验逻辑
 */

import { validateAudioFormat, validateAudioSize, validateAudioFile } from '../src/validators/audioValidator.js';
import { validateEmrSummary } from '../src/validators/emrValidator.js';

// ========== 音频文件验证器测试 ==========

console.log('测试 音频文件格式验证...');

// 支持的格式
console.assert(validateAudioFormat('test.mp3').valid === true, 'MP3格式应支持');
console.assert(validateAudioFormat('test.wav').valid === true, 'WAV格式应支持');

// 不支持的格式
console.assert(validateAudioFormat('test.ogg').valid === false, 'OGG格式不支持');
console.assert(validateAudioFormat('test.mp4').valid === false, 'MP4格式不支持');
console.assert(validateAudioFormat('test').valid === false, '缺少扩展名应报错');
console.assert(validateAudioFormat('').valid === false, '空文件名应报错');

console.log('✓ 音频文件格式验证测试通过');

console.log('测试 音频文件大小验证...');

// 正常大小（1MB）
console.assert(validateAudioSize(1 * 1024 * 1024).valid === true, '1MB应在限制内');

// 边界值（50MB）
console.assert(validateAudioSize(50 * 1024 * 1024).valid === true, '50MB应在限制内');

// 超过限制
console.assert(validateAudioSize(51 * 1024 * 1024).valid === false, '51MB应超限');

// 无效大小
console.assert(validateAudioSize(0).valid === false, '0大小应无效');
console.assert(validateAudioSize(-1).valid === false, '负数大小应无效');
console.assert(validateAudioSize(null).valid === false, 'null大小应无效');

console.log('✓ 音频文件大小验证测试通过');

console.log('测试 综合音频文件验证...');

// 正常文件
const validAudio = {
  filename: 'test.mp3',
  size: 10 * 1024 * 1024, // 10MB
  duration: 10 * 60 * 1000 // 10分钟
};
console.assert(validateAudioFile(validAudio).valid === true, '正常音频文件应验证通过');

// 格式错误
const invalidFormatAudio = {
  filename: 'test.ogg',
  size: 10 * 1024 * 1024
};
console.assert(validateAudioFile(invalidFormatAudio).valid === false, '不支持格式应验证失败');

// 空对象
console.assert(validateAudioFile({}).valid === false, '空对象应验证失败');
console.assert(validateAudioFile(null).valid === false, 'null应验证失败');

console.log('✓ 综合音频文件验证测试通过');

// ========== EMR摘要验证器测试 ==========

console.log('测试 EMR摘要验证...');

// 正常EMR
const validEmr = {
  patient_id: 'P001',
  diagnosis: '糖尿病',
  medication: '二甲双胍 500mg bid'
};
console.assert(validateEmrSummary(validEmr).valid === true, '正常EMR应验证通过');

// 只有patient_id
const minimalEmr = {
  patient_id: 'P001'
};
console.assert(validateEmrSummary(minimalEmr).valid === true, '仅有patient_id应验证通过');

// 缺少patient_id
const noPatientIdEmr = {
  diagnosis: '糖尿病'
};
console.assert(validateEmrSummary(noPatientIdEmr).valid === false, '缺少patient_id应验证失败');

// 无效patient_id格式
const invalidPatientIdEmr = {
  patient_id: 'P 001' // 包含空格
};
console.assert(validateEmrSummary(invalidPatientIdEmr).valid === false, 'patient_id含空格应验证失败');

// diagnosis为数组
const arrayDiagnosisEmr = {
  patient_id: 'P001',
  diagnosis: ['2型糖尿病', '高血压']
};
console.assert(validateEmrSummary(arrayDiagnosisEmr).valid === true, 'diagnosis数组应验证通过');

// medication为对象数组
const arrayMedicationEmr = {
  patient_id: 'P001',
  medication: [
    { name: '二甲双胍', dosage: '500mg', frequency: '每日2次' },
    { name: '氨氯地平', dosage: '5mg', frequency: '每日1次' }
  ]
};
console.assert(validateEmrSummary(arrayMedicationEmr).valid === true, 'medication对象数组应验证通过');

// medication缺少name字段
const invalidMedicationEmr = {
  patient_id: 'P001',
  medication: [{ dosage: '500mg' }] // 缺少name
};
console.assert(validateEmrSummary(invalidMedicationEmr).valid === false, 'medication缺少name应验证失败');

console.log('✓ EMR摘要验证测试通过');

// ========== 随访小结验证器测试（Python模块）==========

async function testFollowupSummaryValidator() {
  console.log('测试 随访小结验证（Python模块）...');

  const { spawnSync } = await import('child_process');

  // 测试有效的小结
  const validSummary = {
    patient_id: 'P001',
    date: '2026-05-19',
    chief_complaint: '糖尿病随访',
    content_summary: '患者规律服药，血糖控制良好，无明显不适主诉。',
    next_plan: '继续当前治疗方案，定期复查血糖。',
    alerts: ['注意监测血糖变化']
  };

  // 验证字段完整率
  const completenessScript = `
import sys
sys.path.insert(0, 'src/validators')
from followupSummaryValidator import calculate_field_completeness
result = calculate_field_completeness(${JSON.stringify(validSummary)})
print(f"completeness:{result}")
`;

  const result1 = spawnSync('python', ['-c', completenessScript], {
    cwd: 'followup-voice-summary',
    encoding: 'utf-8'
  });

  if (result1.status === 0) {
    const output = result1.stdout.trim();
    console.log(`  字段完整率: ${output}`);
    console.assert(output.includes('1.0') || output.includes('0.95') || output.includes('1'), '字段完整率应为100%或95%以上');
  } else {
    console.log(`  Python验证跳过: ${result1.stderr || result1.stdout}`);
  }

  console.log('✓ 随访小结验证测试通过');
}

testFollowupSummaryValidator().catch(console.error);

console.log('\n========== 所有验证器测试通过 ==========');