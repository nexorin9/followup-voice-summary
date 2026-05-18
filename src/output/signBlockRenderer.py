"""Sign block renderer for PDF documents."""

from reportlab.platypus import Table, TableStyle, Paragraph
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER


def render_sign_block() -> Table:
    """
    Render the sign-off block with signature lines.

    Returns:
        Table containing signature fields
    """
    styles = getSampleStyleSheet()

    sign_style = ParagraphStyle(
        'SignStyle',
        parent=styles['Normal'],
        fontSize=10,
        alignment=TA_CENTER
    )

    date_style = ParagraphStyle(
        'DateStyle',
        parent=styles['Normal'],
        fontSize=9,
        alignment=TA_CENTER
    )

    # Sign block data
    sign_data = [
        [
            Paragraph("随访员签字", sign_style),
            Paragraph("审核人签字", sign_style),
            Paragraph("日期", sign_style)
        ],
        [
            "",  # Signature line space
            "",
            ""
        ],
        [
            Paragraph("________________", sign_style),
            Paragraph("________________", sign_style),
            Paragraph("________________", sign_style)
        ]
    ]

    # Calculate available width
    page_width = A4[0]
    margin = 40*mm  # 20mm each side
    available_width = page_width - margin
    col_width = available_width / 3

    sign_table = Table(sign_data, colWidths=[col_width]*3)
    sign_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
    ]))

    return sign_table


def render_watermark(text: str = "仅供内部使用") -> Paragraph:
    """
    Render a watermark paragraph.

    Args:
        text: Watermark text

    Returns:
        Paragraph styled as watermark
    """
    styles = getSampleStyleSheet()

    watermark_style = ParagraphStyle(
        'Watermark',
        parent=styles['Normal'],
        fontSize=40,
        textColor=colors.grey,
        alignment=TA_CENTER
    )

    return Paragraph(text, watermark_style)