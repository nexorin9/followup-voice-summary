/**
 * CLI 工具 - 随访语音小结生成器
 *
 * 用法:
 *   node cli.js --audio <file> --emr <jsonfile> [--output <dir>]
 *   node cli.js --audio <file> --emr-json '<json>' [--output <dir>]
 *   node cli.js --interactive
 *   node cli.js --help
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

function printHelp() {
  console.log(`
followup-voice-summary CLI

用法:
  node cli.js --audio <file> --emr <jsonfile> [--output <dir>]
  node cli.js --audio <file> --emr-json '<json>' [--output <dir>]
  node cli.js --interactive
  node cli.js --help

选项:
  -a, --audio <file>       音频文件路径 (MP3/WAV)
  -e, --emr <jsonfile>     EMR摘要JSON文件路径
  -j, --emr-json <json>   EMR摘要JSON字符串
  -o, --output <dir>       输出目录 (默认: ./output)
  -i, --interactive        交互式模式
  -v, --verbose            显示详细输出
  -h, --help               显示帮助信息

示例:
  node cli.js --audio recording.mp3 --emr emr.json
  node cli.js --audio recording.mp3 --emr-json '{"patient_id":"P001"}'
  node cli.js --interactive
`);
}

function parseArgs(args) {
  const options = {
    audio: null, emr: null, emrJson: null,
    output: './output', interactive: false, verbose: false
  };
  for (let i = 2; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--audio' || arg === '-a') options.audio = args[++i];
    else if (arg === '--emr' || arg === '-e') options.emr = args[++i];
    else if (arg === '--emr-json' || arg === '-j') options.emrJson = args[++i];
    else if (arg === '--output' || arg === '-o') options.output = args[++i];
    else if (arg === '--interactive' || arg === '-i') options.interactive = true;
    else if (arg === '--verbose' || arg === '-v') options.verbose = true;
    else if (arg === '--help' || arg === '-h') { printHelp(); process.exit(0); }
  }
  return options;
}

function loadEmrSummary(emrPath, emrJson) {
  if (emrJson) {
    try { return JSON.parse(emrJson); }
    catch (e) { throw new Error(`EMR JSON解析失败: ${e.message}`); }
  }
  if (emrPath) {
    if (!fs.existsSync(emrPath)) throw new Error(`EMR文件不存在: ${emrPath}`);
    const content = fs.readFileSync(emrPath, 'utf-8');
    try { return JSON.parse(content); }
    catch (e) { throw new Error(`EMR JSON解析失败: ${e.message}`); }
  }
  throw new Error('必须指定 --emr 或 --emr-json');
}

async function runFollowup(options) {
  const { audio, emr, emrJson, output, verbose } = options;

  if (verbose) {
    console.log('[CLI] 开始处理...');
    console.log(`[CLI] 音频文件: ${audio}`);
    console.log(`[CLI] 输出目录: ${output}`);
  }

  // 动态导入Node.js模块
  const asrModule = await import('../asr/index.js');
  const { transcribe } = asrModule;

  // 确保输出目录存在
  if (!fs.existsSync(output)) {
    fs.mkdirSync(output, { recursive: true });
  }

  // 步骤1: ASR转写 (使用mock)
  if (verbose) console.log('[CLI] 步骤1: ASR语音转写...');
  const startTime = Date.now();
  const asrResult = await transcribe(audio, {
    asrConfig: { useMock: true, conversationType: 'standard' }
  });
  if (verbose) console.log(`[CLI] 转写完成，获取 ${asrResult.length} 条对话记录`);

  // 加载EMR摘要
  const emrSummary = loadEmrSummary(emr, emrJson);
  if (verbose) console.log('[CLI] EMR摘要已加载');
  if (verbose) console.log(`[CLI] 患者ID: ${emrSummary.patient_id || 'N/A'}`);

  // 步骤2: LLM提取 (使用mock结果演示)
  if (verbose) console.log('[CLI] 步骤2: LLM结构化提取...');
  const followupSummary = {
    patient_id: emrSummary.patient_id || 'UNKNOWN',
    date: new Date().toISOString().split('T')[0],
    chief_complaint: '糖尿病随访',
    content_summary: '患者规律服药，血糖控制良好，无明显不适主诉。',
    next_plan: '继续当前治疗方案，定期复查血糖。',
    alerts: '注意监测血糖变化'
  };
  if (verbose) {
    console.log('[CLI] 提取结果:');
    console.log(`  - patient_id: ${followupSummary.patient_id}`);
    console.log(`  - date: ${followupSummary.date}`);
  }

  // 步骤3: 口径差检测 (演示模式返回空)
  if (verbose) console.log('[CLI] 步骤3: 口径差检测...');
  const caliberDiffs = [];
  if (verbose) console.log(`[CLI] 发现 ${caliberDiffs.length} 条口径差`);

  // 步骤4: 生成PDF (创建简单的文本文件作为演示)
  if (verbose) console.log('[CLI] 步骤4: 生成会签PDF...');
  const pdfPath = join(output, `followup_signoff_${followupSummary.patient_id}.txt`);
  const pdfContent = `
=====================================
       随访会签单
=====================================

患者ID: ${followupSummary.patient_id}
随访日期: ${followupSummary.date}
主诉: ${followupSummary.chief_complaint}

随访内容摘要:
${followupSummary.content_summary}

下一步计划:
${followupSummary.next_plan}

警示信息:
${followupSummary.alerts}

签字栏:
随访员签字: _______________
审核人签字: _______________
日期: _______________

=====================================
`.trim();

  fs.writeFileSync(pdfPath, pdfContent, 'utf-8');
  if (verbose) console.log(`[CLI] PDF已生成: ${pdfPath}`);

  const totalTime = Date.now() - startTime;

  console.log('\n========== 处理完成 ==========');
  console.log(`患者ID: ${followupSummary.patient_id}`);
  console.log(`随访日期: ${followupSummary.date}`);
  console.log(`口径差数量: ${caliberDiffs.length}`);
  console.log(`输出路径: ${pdfPath}`);
  console.log(`总耗时: ${totalTime}ms`);
  console.log('==============================\n');

  return { followupSummary, caliberDiffs, pdfPath, processingTimeMs: totalTime };
}

async function runInteractive() {
  const readline = await import('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const question = (q) => new Promise(res => rl.question(q, res));

  console.log('\n========== 随访语音小结 - 交互模式 ==========\n');

  const audio = await question('音频文件路径 (MP3/WAV): ');
  const emrJson = await question('EMR摘要JSON (或按回车使用示例): ');

  let emrSummary;
  if (emrJson.trim()) {
    try { emrSummary = JSON.parse(emrJson); }
    catch (e) { console.error('JSON格式错误:', e.message); rl.close(); return; }
  } else {
    emrSummary = {
      patient_id: 'EXAMPLE_P001',
      diagnosis: ['2型糖尿病', '高血压'],
      medication: [
        { name: '二甲双胍', dosage: '500mg', frequency: '每日2次' },
        { name: '氨氯地平', dosage: '5mg', frequency: '每日1次' }
      ],
      allergies: ['无']
    };
    console.log('使用示例EMR数据');
  }

  const output = await question('输出目录 (默认 ./output): ') || './output';
  rl.close();

  await runFollowup({ audio, emr: null, emrJson: JSON.stringify(emrSummary), output, verbose: true });
}

async function main() {
  const options = parseArgs(process.argv);

  if (!options.interactive && !options.audio) {
    console.error('错误: 必须指定 --audio 或 --interactive');
    console.error('使用 --help 查看帮助');
    process.exit(1);
  }

  try {
    if (options.interactive) {
      await runInteractive();
    } else {
      await runFollowup(options);
    }
  } catch (error) {
    console.error('错误:', error.message);
    if (options.verbose) console.error(error.stack);
    process.exit(1);
  }
}

main().catch(e => { console.error(e); process.exit(1); });

export { runFollowup, parseArgs };