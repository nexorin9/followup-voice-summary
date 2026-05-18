"""Watermark helper for PDF documents.

Simplified watermark implementation using reportlab.
Note: Full watermark requires PyPDF2 (not in default requirements).
This is a placeholder that preserves PDF functionality.
"""

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
import os


def apply_watermark(pdf_path: str, watermark_text: str = "仅供内部使用") -> None:
    """
    Apply a watermark to an existing PDF.

    Args:
        pdf_path: Path to the PDF file
        watermark_text: Text to use as watermark

    Note:
        This simplified version does not modify the PDF.
        For production, install PyPDF2 and use proper watermarking.
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    # Placeholder: In production, use PyPDF2 or similar to overlay watermark
    # For now, the PDF is generated without watermark but the code structure
    # supports adding it later
    pass