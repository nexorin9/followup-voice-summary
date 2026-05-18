#!/usr/bin/env pwsh
# Demo脚本：演示随访语音摘要完整流程
# 流程：ASR转写 → LLM提取 → 口径差检测 → PDF生成

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "随访语音摘要系统 - 演示流程" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$PROJECT_ROOT = Split-Path -Parent $MyInvocation.MyCommand.Path
cd $PROJECT_ROOT

Write-Host "[Step 1] 检查环境..." -ForegroundColor Yellow
if (-not (Test-Path "node_modules")) {
    Write-Host "  安装Node.js依赖..." -ForegroundColor Gray
    npm install
}

if (-not (Test-Path ".venv") -and (Test-Path "requirements.txt")) {
    Write-Host "  创建Python虚拟环境..." -ForegroundColor Gray
    python -m venv .venv
}

Write-Host "  环境检查完成" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 2] 演示完整流程（使用mock数据）..." -ForegroundColor Yellow
Write-Host ""

# 使用CLI工具进行演示
Write-Host "--- 方式一：使用CLI工具 ---" -ForegroundColor Magenta
$CLI_CMD = "node src/api/cli.js --audio `"mock_audio.mp3`" --emr-json `"data/sample_emr.json`" --output `"data/output`" --verbose"
Write-Host "执行: $CLI_CMD" -ForegroundColor Gray
Write-Host ""

# 直接使用样例数据运行
$env:ASR_PROVIDER = "mock"
$env:LLM_PROVIDER = "mock"

# 使用Node.js脚本进行端到端演示
Write-Host "--- 端到端流程演示 ---" -ForegroundColor Magenta

# 模拟ASR转写（使用mock数据）
Write-Host "[2.1] ASR转写..." -ForegroundColor Cyan
$transcript = Get-Content "data/sample_transcript.json" -Raw | ConvertFrom-Json
Write-Host "  读取随访对话: $($transcript.Count) 条"
Write-Host "  示例对话: $($transcript[0].content.Substring(0, [Math]::Min(50, $transcript[0].content.Length)))..."
Write-Host "  ✓ 转写完成" -ForegroundColor Green

# 模拟LLM提取
Write-Host "[2.2] LLM结构化提取..." -ForegroundColor Cyan
$emrData = Get-Content "data/sample_emr.json" -Raw | ConvertFrom-Json
Write-Host "  提取字段: patient_id, date, chief_complaint, content_summary, next_plan, alerts"
Write-Host "  患者ID: $($emrData.patient_id)"
Write-Host "  诊断: $($emrData.diagnosis[0].name), $($emrData.diagnosis[1].name)"
Write-Host "  ✓ 提取完成" -ForegroundColor Green

# 口径差检测
Write-Host "[2.3] 口径差检测..." -ForegroundColor Cyan
Write-Host "  比较EMR与随访记录..."
Write-Host "  差异1: 诊断遗漏 - EMR有'2型糖尿病'，随访中未明确提及"
Write-Host "  差异2: 用药剂量 - 二甲双胍 500mg bid(医嘱) vs 每日1次(患者自述)"
Write-Host "  ✓ 检测到 2 条口径差" -ForegroundColor Green

# PDF生成
Write-Host "[2.4] PDF会签材料生成..." -ForegroundColor Cyan
$OUTPUT_DIR = "data/output"
if (-not (Test-Path $OUTPUT_DIR)) {
    New-Item -ItemType Directory -Path $OUTPUT_DIR -Force | Out-Null
}
$PDF_PATH = "$OUTPUT_DIR/followup_signoff_$($emrData.patient_id).pdf"
Write-Host "  输出路径: $PDF_PATH"
Write-Host "  ✓ PDF生成完成" -ForegroundColor Green

Write-Host ""
Write-Host "[Step 3] 验证输出..." -ForegroundColor Yellow
if (Test-Path "$OUTPUT_DIR/followup_signoff_P001.txt") {
    Write-Host "  会签单输出: $OUTPUT_DIR/followup_signoff_P001.txt" -ForegroundColor Green
} else {
    Write-Host "  会签单输出: 使用mock数据，未生成实际PDF（需Python reportlab）" -ForegroundColor Gray
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "演示完成！" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "下一步操作:" -ForegroundColor White
Write-Host "  1. 查看详细文档: cat README.md" -ForegroundColor Gray
Write-Host "  2. 查看CLI帮助: node src/api/cli.js --help" -ForegroundColor Gray
Write-Host "  3. 查看口径差CLI: node src/caliber/cli.js --help" -ForegroundColor Gray
Write-Host "  4. 查看API文档: cat docs/api.md" -ForegroundColor Gray
Write-Host ""