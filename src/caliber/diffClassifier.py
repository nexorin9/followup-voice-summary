"""
Diff classifier for caliber differences.
Classifies differences into categories: expression, value_mismatch, omission, extra.
"""


class DiffClassifier:
    """
    Classifies caliber differences into structured types.
    """

    DIFF_TYPES = {
        "expression": "表述差异（口语vs书面）",
        "value_mismatch": "数值差异（剂量/时间）",
        "omission": "遗漏差异（EMR有但随访无）",
        "extra": "多出差异（随访有但EMR无）"
    }

    FIELDS = {
        "diagnosis": "诊断",
        "medication": "用药",
        "medication_dosage": "用药剂量",
        "chief_complaint": "主诉",
        "alerts": "过敏/警示信息",
        "next_plan": "下次计划"
    }

    def classify(self, field, diff_type, followup_value, emr_value, description):
        """
        Classify a caliber difference.

        Args:
            field: Field name (e.g., 'diagnosis', 'medication_dosage')
            diff_type: Type of difference ('expression', 'value_mismatch', 'omission', 'extra')
            followup_value: Value from follow-up summary (can be None for omissions)
            emr_value: Value from EMR summary (can be None for extras)
            description: Human-readable description

        Returns:
            Classified diff dict with metadata
        """
        return {
            "field": field,
            "field_name": self.FIELDS.get(field, field),
            "diff_type": diff_type,
            "diff_type_name": self.DIFF_TYPES.get(diff_type, diff_type),
            "followup_value": self._format_value(followup_value),
            "emr_value": self._format_value(emr_value),
            "description": description,
            "severity": self._assess_severity(field, diff_type)
        }

    def _format_value(self, value):
        """
        Format a value for display in diff output.
        """
        if value is None:
            return None
        if isinstance(value, dict):
            return value
        if isinstance(value, list):
            return [self._format_value(v) for v in value]
        return str(value)

    def _assess_severity(self, field, diff_type):
        """
        Assess severity of the difference.
        Returns: 'high', 'medium', 'low'
        """
        # Omissions of critical fields are high severity
        if diff_type == "omission":
            if field in ("alerts", "diagnosis", "medication"):
                return "high"
            return "medium"

        # Value mismatches in dosage are high
        if diff_type == "value_mismatch":
            if field == "medication_dosage":
                return "high"
            return "medium"

        # Expression differences are usually medium
        if diff_type == "expression":
            return "medium"

        # Extra items are usually low
        if diff_type == "extra":
            return "low"

        return "medium"


def classify_diff(field, diff_type, followup_value, emr_value, description):
    """
    Convenience function for single diff classification.
    """
    classifier = DiffClassifier()
    return classifier.classify(field, diff_type, followup_value, emr_value, description)


__all__ = ["DiffClassifier", "classify_diff"]