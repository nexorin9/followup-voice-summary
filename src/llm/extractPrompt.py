"""
Structured extraction prompt for follow-up call summary.
Defines fields to extract from ASR transcript + EMR summary.
"""

EXTRACTION_PROMPT = """## 任务：从随访录音转写文本中提取结构化信息

### 输入
1. **transcript**: ASR转写文本（口语化，含医患对话）
2. **emr_summary**: 患者历史EMR摘要（结构化字段）

### 需要提取的字段

| 字段名 | 类型 | 说明 | 示例 |
|--------|------|------|------|
| patient_id | string | 患者唯一标识 | P-2024-001 |
| date | string | 随访日期（YYYY-MM-DD） | 2024-01-15 |
| chief_complaint | string | 主诉（患者自述症状） | 咳嗽3天，发热1天 |
| content_summary | string | 随访内容摘要（≥50字） | 患者诉咳嗽加剧伴黄痰... |
| next_plan | string | 下一步计划（检查/用药/复诊） | 建议胸部CT，3天后复诊 |
| alerts | string[] | 需关注的异常项 | ["血压偏高", "用药依从性差"] |

### 输出要求
- 所有字段必须完整提取
- content_summary 不少于50字，须覆盖：症状变化、用药情况、患者反馈
- alerts 可为空数组，表示无异常
- 日期格式为 YYYY-MM-DD，若转写中为口语日期需转换

### 合规约束
- 不输出诊断建议，仅记录患者自述
- 使用中性表述：如"患者诉"而非"确诊为"
- 保留患者原话中的量词和描述

### 输出格式（JSON）
```json
{
  "patient_id": "P-2024-001",
  "date": "2024-01-15",
  "chief_complaint": "咳嗽3天，发热1天",
  "content_summary": "患者诉咳嗽加剧伴黄痰，自行服用阿莫西林效果不佳... ",
  "next_plan": "建议胸部CT，3天后复诊",
  "alerts": ["血压偏高"]
}
```
"""


def get_extraction_prompt():
    """Return the extraction prompt template."""
    return EXTRACTION_PROMPT


def get_system_prompt():
    """Return the system prompt for the LLM."""
    return """你是一个医疗随访信息提取助手。你的任务是从医患对话转写文本中提取结构化信息。
严格遵循提取规则，只输出JSON格式的结果，不要其他解释文字。
如果某些字段无法从文本中提取，使用null表示。
"""


def get_field_descriptions():
    """Return detailed field descriptions for validation."""
    return {
        "patient_id": "患者唯一标识，如P-2024-001格式",
        "date": "随访日期，格式YYYY-MM-DD",
        "chief_complaint": "患者自述的主诉症状",
        "content_summary": "随访内容摘要，至少50字，覆盖症状变化、用药情况、患者反馈",
        "next_plan": "下一步医疗计划，包括检查、用药调整、复诊安排",
        "alerts": "需要关注的异常项数组，可为空"
    }