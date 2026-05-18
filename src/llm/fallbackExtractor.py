"""
Fallback rule-based extractor when LLM is unavailable.
Uses keyword matching and regex to extract basic fields.
"""

import re
import json
from datetime import datetime
from typing import Dict, Any, List, Optional


class FallbackExtractor:
    """Rule-based extraction using keywords and regex patterns."""

    def __init__(self):
        self.date_patterns = [
            (r"(\d{4}[-/]\d{1,2}[-/]\d{1,2})", "%Y-%m-%d"),
            (r"(\d{4}年\d{1,2}月\d{1,2}日)", "%Y年%m月%d日"),
            (r"今天", lambda: datetime.now().strftime("%Y-%m-%d")),
        ]

    def extract(self, transcript_text: str, emr_summary: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Extract basic fields using rules when LLM unavailable.

        Args:
            transcript_text: Plain text of ASR transcript
            emr_summary: Optional EMR summary for reference

        Returns:
            Follow-up summary with extracted fields
        """
        result = {
            "patient_id": self._extract_patient_id(transcript_text, emr_summary),
            "date": self._extract_date(transcript_text),
            "chief_complaint": self._extract_chief_complaint(transcript_text),
            "content_summary": self._extract_content_summary(transcript_text),
            "next_plan": self._extract_next_plan(transcript_text),
            "alerts": self._extract_alerts(transcript_text),
            "_meta": {"method": "fallback", "status": "ok"}
        }
        return result

    def _extract_patient_id(self, text: str, emr_summary: Optional[Dict]) -> Optional[str]:
        """Extract patient ID."""
        # Pattern: P-XXXX-XXX format
        match = re.search(r"P[-\s]?\d{4}[-\s]?\d{3,6}", text, re.IGNORECASE)
        if match:
            return match.group(0).replace(" ", "").replace("-", "-")

        # Fall back to EMR summary
        if emr_summary and "patient_id" in emr_summary:
            return emr_summary["patient_id"]

        return None

    def _extract_date(self, text: str) -> Optional[str]:
        """Extract date."""
        for pattern, fmt_or_func in self.date_patterns:
            match = re.search(pattern, text)
            if match:
                # Handle patterns without capture groups (like literal "今天")
                if pattern == r"今天":
                    if callable(fmt_or_func):
                        return fmt_or_func()
                    continue
                date_str = match.group(1)
                if callable(fmt_or_func):
                    return fmt_or_func()
                try:
                    dt = datetime.strptime(date_str, fmt_or_func)
                    return dt.strftime("%Y-%m-%d")
                except ValueError:
                    continue
        return datetime.now().strftime("%Y-%m-%d")

    def _extract_chief_complaint(self, text: str) -> str:
        """Extract chief complaint."""
        patterns = [
            r"主诉[：:]([^。\n]+)",
            r"主要症状[：:]([^。\n]+)",
            r"患者诉([^。，,]+)",
            r"(.+?)院就诊",
        ]

        for pattern in patterns:
            match = re.search(pattern, text)
            if match:
                return match.group(1).strip()

        # Fallback: first line of conversation
        lines = [l.strip() for l in text.split("\n") if l.strip() and "医生" in l or "患者" in l]
        if lines:
            return lines[0][:100]

        return "无法提取主诉"

    def _extract_content_summary(self, text: str) -> str:
        """Extract content summary."""
        sentences = re.split(r"[。！？\n]", text)
        summary_parts = []

        for sent in sentences:
            # Look for symptom descriptions
            if any(kw in sent for kw in ["咳嗽", "发烧", "发热", "头痛", "腹痛", "不适", "疼"]):
                summary_parts.append(sent.strip())
            # Look for medication mentions
            if any(kw in sent for kw in ["吃了", "服用", "药", "剂量"]):
                summary_parts.append(sent.strip())

        if summary_parts:
            # Join first 3-5 relevant sentences
            result = "".join(summary_parts[:5])
            if len(result) < 50 and summary_parts:
                result = "".join(summary_parts)
            return result[:500] if result else "随访内容见录音转写"

        return "随访内容见录音转写"

    def _extract_next_plan(self, text: str) -> str:
        """Extract next plan."""
        patterns = [
            r"(建议|安排|计划|要求)[^。\n]+",
            r"(胸部)?CT[^。\n]+",
            r"复诊[^。\n]+",
            r"(\d+[天周月]后)",
        ]

        for pattern in patterns:
            match = re.search(pattern, text)
            if match:
                plan = match.group(0).strip()
                if len(plan) > 5:
                    return plan

        return "按医嘱执行"

    def _extract_alerts(self, text: str) -> List[str]:
        """Extract alert items."""
        alerts = []

        # High blood pressure
        if any(kw in text for kw in ["血压高", "血压偏高", "高血压", "140/"]):
            alerts.append("血压偏高")

        # Allergies
        if any(kw in text for kw in ["过敏", "皮试", "青霉素"]):
            alerts.append("过敏史")

        # Medication non-compliance
        if any(kw in text for kw in ["自行", "没有按时", "没吃", "忘记"]):
            alerts.append("用药依从性差")

        # Fever
        if any(kw in text for kw in ["发烧", "发热", "38", "37.5"]):
            alerts.append("发热")

        return alerts


def extract(transcript_text: str, emr_summary: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Convenience function for rule-based extraction.
    Used when LLM API is unavailable.
    """
    extractor = FallbackExtractor()
    return extractor.extract(transcript_text, emr_summary)