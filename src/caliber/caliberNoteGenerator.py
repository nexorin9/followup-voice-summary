"""
Generates explanatory notes for caliber differences.
Helps follow-up staff understand why a difference was flagged.
"""


class CaliberNoteGenerator:
    """
    Generates human-readable notes for caliber differences.
    Uses templates based on diff type and field.
    """

    def generate_note(self, diff):
        """
        Generate a note for a caliber difference.

        Args:
            diff: Classified diff dict from DiffClassifier

        Returns:
            Human-readable note string
        """
        field = diff.get("field", "")
        diff_type = diff.get("diff_type", "")
        field_name = diff.get("field_name", field)

        if diff_type == "omission":
            return self._generate_omission_note(diff, field, field_name)
        elif diff_type == "value_mismatch":
            return self._generate_value_mismatch_note(diff, field, field_name)
        elif diff_type == "expression":
            return self._generate_expression_note(diff, field, field_name)
        elif diff_type == "extra":
            return self._generate_extra_note(diff, field, field_name)
        else:
            return f"发现{field_name}存在差异，请复核。"

    def _generate_omission_note(self, diff, field, field_name):
        """
        Generate note for omission differences.
        """
        emr_value = diff.get("emr_value", {})
        severity = diff.get("severity", "medium")

        if field == "alerts":
            alerts = emr_value.get("alerts", [])
            if alerts:
                return f"【高优先级】EMR记录有过敏/警示信息 {'、'.join(alerts)}，随访小结未提及，请确认随访时是否已知晓。"
            return f"EMR记录中有{field_name}，但随访小结未提及，建议复核。"

        if field == "diagnosis":
            diag_name = emr_value.get("name", "未知诊断") if isinstance(emr_value, dict) else "未知诊断"
            return f"EMR记录诊断「{diag_name}」在随访小结中未提及，建议与患者确认该诊断情况。"

        if field == "medication" or field == "medication_dosage":
            med_name = emr_value.get("name", "未知药品") if isinstance(emr_value, dict) else "未知药品"
            dosage = emr_value.get("dosage", "") if isinstance(emr_value, dict) else ""
            if dosage:
                return f"EMR记录用药「{med_name}」（剂量：{dosage}）在随访小结中未提及，请确认患者用药情况。"
            return f"EMR记录用药「{med_name}」在随访小结中未提及，请确认患者用药情况。"

        return f"EMR记录的{field_name}在随访小结中未提及，建议复核。"

    def _generate_value_mismatch_note(self, diff, field, field_name):
        """
        Generate note for value mismatch differences.
        """
        fu_value = diff.get("followup_value", {})
        emr_value = diff.get("emr_value", {})

        if field == "medication_dosage":
            med_name = fu_value.get("name", emr_value.get("name", "未知药品"))
            fu_dosage = fu_value.get("dosage", "未记录")
            emr_dosage = emr_value.get("dosage", "未记录")

            severity = diff.get("severity", "medium")
            if severity == "high":
                return f"【高优先级】药品「{med_name}」剂量存在差异：随访记录剂量为{fu_dosage}，EMR历史记录为{emr_dosage}。请与患者确认实际用药剂量，避免剂量错误。"
            return f"药品「{med_name}」剂量存在差异：随访记录剂量为{fu_dosage}，EMR历史记录为{emr_dosage}。请复核。"

        return f"{field_name}存在数值差异：随访记录「{fu_value}」vs EMR记录「{emr_value}」，请复核。"

    def _generate_expression_note(self, diff, field, field_name):
        """
        Generate note for expression differences.
        """
        fu_value = diff.get("followup_value", {})
        emr_value = diff.get("emr_value", {})

        fu_content = fu_value.get("content", str(fu_value)) if isinstance(fu_value, dict) else str(fu_value)
        emr_content = emr_value.get("content", str(emr_value)) if isinstance(emr_value, dict) else str(emr_value)

        return f"{field_name}表述存在差异：随访记录为「{fu_content[:50]}...」vs EMR记录为「{emr_content[:50]}...」。可能为口语与书面的表达方式不同，建议核实。"

    def _generate_extra_note(self, diff, field, field_name):
        """
        Generate note for extra items (in follow-up but not in EMR).
        """
        fu_value = diff.get("followup_value", {})

        if field == "diagnosis":
            diag_name = fu_value.get("name", "未知诊断") if isinstance(fu_value, dict) else "未知诊断"
            return f"随访小结提及诊断「{diag_name}」，但EMR历史记录中无此诊断。可能为本次新增诊断或记录延迟，请确认。"

        return f"随访小结提及{field_name}，但EMR历史记录中无对应记录，请确认该信息准确性。"


__all__ = ["CaliberNoteGenerator"]