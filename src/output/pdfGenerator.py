"""PDF generator module for followup summary sign-off document."""

import os
from typing import Optional
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.lib import colors
from .formatContent import format_followup_summary
from .signBlockRenderer import render_sign_block


def generate(
    followup_summary: dict,
    caliber_diff_list: list,
    output_dir: str = "output",
    watermark: Optional[str] = None,
    page_limit: int = 0
) -> str:
    """
    Generate a sign-off PDF document from followup summary and caliber differences.

    Args:
        followup_summary: Dict containing patient_id, date, chief_complaint,
                        content_summary, next_plan, alerts
        caliber_diff_list: List of caliber differences with type, description, etc.
        output_dir: Directory to save the generated PDF
        watermark: Optional watermark text (e.g., "仅供内部使用") - placeholder for future
        page_limit: Maximum number of pages (0 = unlimited) - placeholder for future

    Returns:
        Path to the generated PDF file
    """
    os.makedirs(output_dir, exist_ok=True)

    patient_id = followup_summary.get("patient_id", "UNKNOWN")
    output_path = os.path.join(output_dir, f"followup_signoff_{patient_id}.pdf")

    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        rightMargin=15*mm,  # Optimized margins for hospital printing
        leftMargin=15*mm,
        topMargin=15*mm,
        bottomMargin=18*mm
    )

    styles = getSampleStyleSheet()

    # Custom styles - optimized for hospital printing
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=14,
        alignment=TA_CENTER,
        spaceAfter=6*mm,
        spaceBefore=4*mm
    )

    section_style = ParagraphStyle(
        'Section',
        parent=styles['Heading2'],
        fontSize=11,
        spaceAfter=4*mm,
        spaceBefore=6*mm
    )

    body_style = ParagraphStyle(
        'CustomBody',
        parent=styles['Normal'],
        fontSize=9,
        leading=12,
        spaceAfter=3*mm
    )

    alert_style = ParagraphStyle(
        'AlertStyle',
        parent=body_style,
        textColor=colors.red,
        fontSize=9
    )

    elements = []

    # Title
    elements.append(Paragraph("随访会签单", title_style))

    # Basic info table - compact layout
    basic_info = [
        ["患者ID", followup_summary.get("patient_id", "")],
        ["随访日期", followup_summary.get("date", "")],
        ["主诉", followup_summary.get("chief_complaint", "")],
    ]

    basic_table = Table(basic_info, colWidths=[40*mm, 125*mm])
    basic_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.Color(0.9, 0.9, 0.9)),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 3),
        ('RIGHTPADDING', (0, 0), (-1, -1), 3),
        ('TOPPADDING', (0, 0), (-1, -1), 2),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
    ]))
    elements.append(basic_table)
    elements.append(Spacer(1, 5*mm))

    # Content summary section
    elements.append(Paragraph("随访内容摘要", section_style))
    formatted_content = format_followup_summary(followup_summary.get("content_summary", ""))
    elements.append(Paragraph(formatted_content, body_style))

    # Current medication section
    if followup_summary.get("current_medication"):
        elements.append(Spacer(1, 3*mm))
        elements.append(Paragraph("当前用药", section_style))
        for med in followup_summary["current_medication"]:
            med_text = f"- {med.get('name', '')}: {med.get('dosage', '')}"
            if 'prescribed_dosage' in med:
                med_text += f" (医嘱: {med['prescribed_dosage']})"
            elements.append(Paragraph(med_text, body_style))

    # Next plan section
    if followup_summary.get("next_plan"):
        elements.append(Spacer(1, 3*mm))
        elements.append(Paragraph("下一步计划", section_style))
        # Format next plan as numbered list if it contains newlines
        next_plan = followup_summary["next_plan"]
        if "\n" in next_plan:
            for line in next_plan.split("\n"):
                if line.strip():
                    elements.append(Paragraph(line.strip(), body_style))
        else:
            elements.append(Paragraph(next_plan, body_style))

    # Alerts section
    if followup_summary.get("alerts"):
        elements.append(Spacer(1, 3*mm))
        elements.append(Paragraph("警示信息", section_style))
        for alert in followup_summary["alerts"]:
            if isinstance(alert, dict):
                alert_text = f"【{alert.get('severity', 'medium').upper()}】{alert.get('description', '')}"
            else:
                alert_text = str(alert)
            elements.append(Paragraph(alert_text, alert_style))

    # Caliber differences section - start on new page for clear separation
    if caliber_diff_list:
        elements.append(PageBreak())
        elements.append(Paragraph("口径差异列表", section_style))
        elements.append(Spacer(1, 2*mm))

        diff_data = [["类型", "差异描述", "说明"]]
        for diff in caliber_diff_list:
            diff_type = diff.get("type", "未知")
            emr_val = diff.get("emr_value", "") or ""
            followup_val = diff.get("followup_value", "") or ""
            diff_desc = diff.get("description", emr_val) + " vs " + followup_val
            diff_note = diff.get("note", "")
            diff_data.append([diff_type, diff_desc, diff_note])

        diff_table = Table(diff_data, colWidths=[30*mm, 75*mm, 60*mm])
        diff_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.Color(0.6, 0.6, 0.6)),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 3),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.Color(0.95, 0.95, 0.95)]),
        ]))
        elements.append(diff_table)

    # Sign block - always on last page
    elements.append(PageBreak())
    elements.append(Spacer(1, 10*mm))
    elements.append(render_sign_block())

    # Build PDF
    doc.build(elements)

    return output_path