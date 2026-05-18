"""Format followup content to hospital-standard expressions."""

from typing import Optional


def format_followup_summary(content: str) -> str:
    """
    Format raw followup content to hospital-standard expressions.

    Args:
        content: Raw content summary text

    Returns:
        Formatted text using hospital-standard terminology
    """
    if not content:
        return ""

    # Strip whitespace
    formatted = content.strip()

    # Normalize common abbreviations
    replacements = {
        "BP": "血压",
        "HR": "心率",
        "RR": "呼吸频率",
        "T": "体温",
        "SPO2": "血氧饱和度",
    }

    for abbr, term in replacements.items():
        # Only replace when standalone (word boundary)
        import re
        pattern = r'\b' + abbr + r'\b'
        formatted = re.sub(pattern, term, formatted, flags=re.IGNORECASE)

    return formatted


def format_medication_list(medications: list) -> str:
    """
    Format medication list to standard hospital format.

    Args:
        medications: List of medication strings

    Returns:
        Formatted medication string
    """
    if not medications:
        return "无"

    formatted_items = []
    for i, med in enumerate(medications, 1):
        formatted_items.append(f"{i}. {med}")

    return "\n".join(formatted_items)


def format_diagnosis(diagnosis: str) -> str:
    """
    Format diagnosis text to standard hospital format.

    Args:
        diagnosis: Raw diagnosis text

    Returns:
        Formatted diagnosis
    """
    if not diagnosis:
        return ""

    # Normalize whitespace
    diagnosis = " ".join(diagnosis.split())

    return diagnosis