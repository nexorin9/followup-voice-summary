# 样例数据说明

本目录包含随访语音摘要系统的脱敏样例数据，用于演示和测试。

## 文件说明

| 文件 | 说明 |
|------|------|
| `sample_transcript.json` | 模拟随访对话转写文本（约2分钟对话，10条对话记录） |
| `sample_emr.json` | 脱敏的患者EMR摘要（包含诊断、用药、过敏史等） |
| `expected_output.json` | 期望的系统输出结构（含口径差示例） |
| `demo.ps1` | PowerShell演示脚本 |
| `demo.sh` | Bash演示脚本（Linux/Mac） |

## 脱敏原则

1. **患者信息**：使用假名"张先生"、脱敏ID"P001"，无任何真实身份信息
2. **诊断与用药**：使用常见高血压+糖尿病组合，无特定医院或医生信息
3. **时间戳**：使用通用时间格式，无具体日期（除随访日期外）
4. **数值数据**：使用合理范围内的模拟数值（非真实病例数据）

## 数据契约

### 输入

```json
// sample_transcript.json
[
  {
    "role": "follow_up_staff | patient",
    "content": "对话内容（中文）",
    "timestamp": "MM:SS格式"
  }
]

// sample_emr.json
{
  "patient_id": "P001",
  "diagnosis": [...],
  "medication": [...],
  "allergy": [...],
  ...
}
```

### 输出

```json
// expected_output.json 结构
{
  "patient_id": "...",
  "follow_up_date": "...",
  "chief_complaint": "...",
  "content_summary": "...",
  "next_plan": "...",
  "alerts": [...],
  "caliber_diff": [...],
  "verification_status": "pending | verified | rejected"
}
```

## 使用方式

### PowerShell
```powershell
.\demo.ps1
```

### Bash (Linux/Mac)
```bash
chmod +x demo.sh
./demo.sh
```

## 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| patient_id | string | 患者ID（脱敏） |
| chief_complaint | string | 主诉 |
| content_summary | string | 随访内容摘要（≥50字符） |
| next_plan | string | 下一步计划 |
| alerts | array | 告警信息列表 |
| caliber_diff | array | 口径差列表 |
| verification_status | enum | pending/verified/rejected |

## 口径差类型

| 类型 | 说明 |
|------|------|
| omission | 遗漏：EMR有但随访无 |
| value_mismatch | 数值差异：剂量、时间等不一致 |
| expression_difference | 表述差异：口语vs书面 |
| extra | 多出：随访提及但EMR无 |

## 严重度

| 级别 | 说明 |
|------|------|
| high | 高优先级：需立即核实（如剂量差异、过敏遗漏） |
| medium | 中优先级：建议核实（如诊断遗漏） |
| low | 低优先级：注意观察 |