"""
Caliber difference detection module.
Compares LLM-generated follow-up summary with EMR historical records.
"""

from .caliberDetector import CaliberDetector, detect
from .diffClassifier import DiffClassifier, classify_diff
from .caliberNoteGenerator import CaliberNoteGenerator


def detect_caliber_diff(followup_summary, emr_summary):
    """
    Convenience function to detect caliber differences.

    Args:
        followup_summary: Follow-up summary dict from LLM extraction
        emr_summary: EMR summary dict with historical records

    Returns:
        List of caliber differences with notes
    """
    detector = CaliberDetector()
    return detector.detect(followup_summary, emr_summary)


__all__ = [
    "CaliberDetector",
    "detect",
    "detect_caliber_diff",
    "DiffClassifier",
    "classify_diff",
    "CaliberNoteGenerator"
]