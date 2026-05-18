"""
LLM module for structured extraction from ASR transcript.
Provides both LLM-based and fallback rule-based extraction.
"""

from llmExtractor import LLMExtractor, extract as llm_extract, get_mock_extraction_result, MOCK_TRANSCRIPT, MOCK_EMR_SUMMARY
from fallbackExtractor import FallbackExtractor, extract as fallback_extract


def extract(transcript_json, emr_summary):
    """
    Main extraction function.
    Attempts LLM extraction, falls back to rules if API unavailable.

    Args:
        transcript_json: ASR transcript dict or list
        emr_summary: EMR summary dict

    Returns:
        Extracted follow-up summary dict
    """
    # Try LLM extraction first
    try:
        result = llm_extract(transcript_json, emr_summary)
        if result.get("status") in (None, "ok"):
            return result
        if result.get("status") in ("no_api_key", "api_error", "parse_error"):
            # Fall back to rule-based
            pass
    except Exception:
        pass

    # Fallback to rule-based extraction
    if isinstance(transcript_json, list):
        # Flatten transcript to text
        lines = []
        for item in transcript_json:
            role = item.get("role", "")
            content = item.get("content", "")
            timestamp = item.get("timestamp", "")
            lines.append(f"[{timestamp}] {role}: {content}")
        text = "\n".join(lines)
    elif isinstance(transcript_json, dict):
        text = transcript_json.get("content", str(transcript_json))
    else:
        text = str(transcript_json)

    return fallback_extract(text, emr_summary)


__all__ = [
    "LLMExtractor",
    "FallbackExtractor",
    "extract",
    "llm_extract",
    "fallback_extract",
    "get_mock_extraction_result",
    "MOCK_TRANSCRIPT",
    "MOCK_EMR_SUMMARY"
]