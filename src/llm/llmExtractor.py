"""
LLM-based structured extraction module.
Calls LLM API to extract structured fields from ASR transcript.
"""

import json
import os
import re
from typing import Optional, Dict, Any

try:
    from anthropic import Anthropic
    ANTHROPIC_AVAILABLE = True
except ImportError:
    ANTHROPIC_AVAILABLE = False

from extractPrompt import get_extraction_prompt, get_system_prompt


class LLMExtractor:
    """Extract structured fields from transcript using LLM."""

    def __init__(self, api_key: Optional[str] = None, model: str = "claude-sonnet-4-7"):
        self.model = model
        self.api_key = api_key or os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("OPENAI_API_KEY")
        self.client = None
        if self.api_key and ANTHROPIC_AVAILABLE:
            self.client = Anthropic(api_key=self.api_key)

    def extract(self, transcript_json: Dict[str, Any], emr_summary: Dict[str, Any]) -> Dict[str, Any]:
        """
        Extract structured follow-up summary from transcript + EMR.

        Args:
            transcript_json: ASR transcript in format {role, content, timestamp}
            emr_summary: Patient EMR summary with historical records

        Returns:
            Follow-up summary dict with extracted fields
        """
        if not self.client:
            return {"error": "LLM client not initialized", "status": "no_api_key"}

        # Format transcript for prompt
        transcript_text = self._format_transcript(transcript_json)

        # Format EMR summary for reference
        emr_text = self._format_emr(emr_summary)

        prompt = f"""请从以下随访录音转写文本中提取结构化信息：

=== 随访录音转写 ===
{transcript_text}

=== 患者历史EMR摘要（仅供参考） ===
{emr_text}

=== 提取要求 ===
{get_extraction_prompt()}

请直接输出JSON格式的提取结果，不要其他文字：
"""

        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=1024,
                system=get_system_prompt(),
                messages=[{"role": "user", "content": prompt}]
            )

            result_text = response.content[0].text.strip()

            # Try to parse JSON from response
            if "```json" in result_text:
                result_text = result_text.split("```json")[1].split("```")[0]
            elif "```" in result_text:
                result_text = result_text.split("```")[1].split("```")[0]

            result = json.loads(result_text.strip())
            result["_meta"] = {
                "model": self.model,
                "usage": {
                    "input_tokens": response.usage.input_tokens,
                    "output_tokens": response.usage.output_tokens
                }
            }
            return result

        except json.JSONDecodeError as e:
            return {
                "error": f"Failed to parse LLM response as JSON: {e}",
                "raw_response": result_text[:500] if result_text else "",
                "status": "parse_error"
            }
        except Exception as e:
            return {
                "error": str(e),
                "status": "api_error"
            }

    def _format_transcript(self, transcript_json: Dict[str, Any]) -> str:
        """Format transcript JSON into readable text."""
        if isinstance(transcript_json, list):
            lines = []
            for item in transcript_json:
                role = item.get("role", "unknown")
                content = item.get("content", "")
                timestamp = item.get("timestamp", "")
                lines.append(f"[{timestamp}] {role}: {content}")
            return "\n".join(lines)
        elif isinstance(transcript_json, dict):
            # Single transcript format
            return transcript_json.get("content", str(transcript_json))
        else:
            return str(transcript_json)

    def _format_emr(self, emr_summary: Dict[str, Any]) -> str:
        """Format EMR summary into readable text."""
        lines = []
        for key, value in emr_summary.items():
            if isinstance(value, (list, dict)):
                value = json.dumps(value, ensure_ascii=False)
            lines.append(f"{key}: {value}")
        return "\n".join(lines)


def extract(transcript_json: Dict[str, Any], emr_summary: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convenience function for extraction.
    Uses ANTHROPIC_API_KEY or OPENAI_API_KEY from environment.
    """
    extractor = LLMExtractor()
    return extractor.extract(transcript_json, emr_summary)


# Mock data for testing without API key
MOCK_TRANSCRIPT = [
    {"role": "patient", "content": "医生，我最近咳嗽得厉害，咳了大概三天了，昨天开始还发烧。", "timestamp": "10:01"},
    {"role": "nurse", "content": "好的，您体温现在多少度？有没有吃过头孢之类的药？", "timestamp": "10:02"},
    {"role": "patient", "content": "昨天量的38度5，我在药店买了阿莫西林，吃了两次好像没什么效果。", "timestamp": "10:03"},
    {"role": "nurse", "content": "您平时血压怎么样？有没有基础疾病？", "timestamp": "10:04"},
    {"role": "patient", "content": "血压有点高，吃着降压药呢。咳嗽主要是干咳为主，痰不多。", "timestamp": "10:05"},
    {"role": "nurse", "content": "好的，我记录一下。建议您明天来医院做个胸部CT，然后三到四天后复诊。", "timestamp": "10:06"},
]

MOCK_EMR_SUMMARY = {
    "patient_id": "P-2024-001",
    "visit_date": "2024-01-10",
    "diagnosis": "急性支气管炎",
    "medications": ["阿莫西林胶囊 0.5g tid", "氨溴索片 30mg tid"],
    "blood_pressure": "145/95mmHg",
    "allergies": ["青霉素"]
}


def get_mock_extraction_result() -> Dict[str, Any]:
    """Return a mock extraction result for testing without API."""
    return {
        "patient_id": "P-2024-001",
        "date": "2024-01-15",
        "chief_complaint": "咳嗽3天，发热1天",
        "content_summary": "患者诉咳嗽加剧伴黄痰，自行服用阿莫西林效果不佳，体温38.5°C。平时血压偏高服降压药控制。体检示干咳为主，痰少。建议胸部CT检查，3-4天后复诊。",
        "next_plan": "建议胸部CT检查，3天后复诊，如症状加重可提前就诊。",
        "alerts": ["血压偏高", "用药依从性差（自行购药服用）"],
        "_meta": {
            "model": "mock",
            "usage": {"input_tokens": 0, "output_tokens": 0}
        }
    }