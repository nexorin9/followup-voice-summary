"""
Caliber difference detection engine.
Compares LLM-generated follow-up summary with EMR historical records.
Outputs caliber_diff[] with classification and explanations.
"""

from .diffClassifier import DiffClassifier, classify_diff
from .caliberNoteGenerator import CaliberNoteGenerator


class CaliberDetector:
    """
    Detects caliber differences between follow-up summary and EMR summary.
    Compares key fields: diagnosis, medication, dosage, timing.
    """

    def __init__(self):
        self.classifier = DiffClassifier()
        self.note_generator = CaliberNoteGenerator()

    def detect(self, followup_summary, emr_summary):
        """
        Detect caliber differences between follow-up and EMR records.

        Args:
            followup_summary: Follow-up summary dict with fields:
                - patient_id: str
                - date: str
                - chief_complaint: str
                - content_summary: str
                - next_plan: str
                - alerts: list
                - diagnosis: list (optional, from LLM extraction)
                - medications: list (optional, from LLM extraction)
            emr_summary: EMR summary dict with fields:
                - patient_id: str
                - diagnosis: list of dicts with code, name
                - medications: list of dicts with name, dosage, frequency
                - allergies: list
                """

        caliber_diffs = []

        # Compare diagnosis
        diag_diffs = self._compare_diagnosis(
            followup_summary.get("diagnosis", []),
            emr_summary.get("diagnosis", [])
        )
        caliber_diffs.extend(diag_diffs)

        # Compare medications
        med_diffs = self._compare_medications(
            followup_summary.get("medications", []),
            emr_summary.get("medications", [])
        )
        caliber_diffs.extend(med_diffs)

        # Compare chief complaint
        cc_diff = self._compare_chief_complaint(
            followup_summary.get("chief_complaint", ""),
            emr_summary.get("chief_complaint", "")
        )
        if cc_diff:
            caliber_diffs.append(cc_diff)

        # Compare alerts
        alerts_diff = self._compare_alerts(
            followup_summary.get("alerts", []),
            emr_summary.get("alerts", [])
        )
        if alerts_diff:
            caliber_diffs.append(alerts_diff)

        return caliber_diffs

    def _compare_diagnosis(self, fu_diagnosis, emr_diagnosis):
        """
        Compare follow-up diagnosis with EMR diagnosis.
        Returns list of caliber differences.
        """
        diffs = []

        fu_diag_names = set(d.get("name", "").lower().strip() for d in fu_diagnosis)
        emr_diag_names = set(d.get("name", "").lower().strip() for d in emr_diagnosis)

        # Find missing in follow-up (EMR has but follow-up doesn't)
        missing_in_followup = emr_diag_names - fu_diag_names
        for diag in missing_in_followup:
            for d in emr_diagnosis:
                if d.get("name", "").lower().strip() == diag:
                    diff = self.classifier.classify(
                        field="diagnosis",
                        diff_type="omission",
                        followup_value=None,
                        emr_value=d,
                        description=f"EMR记录诊断「{d.get('name')}」在随访小结中未提及"
                    )
                    diff["note"] = self.note_generator.generate_note(diff)
                    diffs.append(diff)
                    break

        # Find extra in follow-up (follow-up has but EMR doesn't)
        extra_in_followup = fu_diag_names - emr_diag_names
        for diag in extra_in_followup:
            for d in fu_diagnosis:
                if d.get("name", "").lower().strip() == diag:
                    diff = self.classifier.classify(
                        field="diagnosis",
                        diff_type="extra",
                        followup_value=d,
                        emr_value=None,
                        description=f"随访小结提及诊断「{d.get('name')}」，但EMR历史记录中无此诊断"
                    )
                    diff["note"] = self.note_generator.generate_note(diff)
                    diffs.append(diff)
                    break

        return diffs

    def _compare_medications(self, fu_medications, emr_medications):
        """
        Compare follow-up medications with EMR medications.
        Focuses on dosage differences.
        """
        diffs = []

        fu_med_map = {}
        for med in fu_medications:
            name = med.get("name", "").lower().strip()
            fu_med_map[name] = med

        emr_med_map = {}
        for med in emr_medications:
            name = med.get("name", "").lower().strip()
            emr_med_map[name] = med

        # Check medications in both
        common_meds = set(fu_med_map.keys()) & set(emr_med_map.keys())
        for med_name in common_meds:
            fu_med = fu_med_map[med_name]
            emr_med = emr_med_map[med_name]

            fu_dosage = fu_med.get("dosage", "").strip()
            emr_dosage = emr_med.get("dosage", "").strip()

            if fu_dosage and emr_dosage and fu_dosage != emr_dosage:
                # Dosage difference
                diff = self.classifier.classify(
                    field="medication_dosage",
                    diff_type="value_mismatch",
                    followup_value=fu_med,
                    emr_value=emr_med,
                    description=f"药品「{med_name}」剂量不一致：随访{ fu_dosage} vs EMR{emr_dosage}"
                )
                diff["note"] = self.note_generator.generate_note(diff)
                diffs.append(diff)

        # Check medications only in EMR
        only_in_emr = set(emr_med_map.keys()) - set(fu_med_map.keys())
        for med_name in only_in_emr:
            emr_med = emr_med_map[med_name]
            diff = self.classifier.classify(
                field="medication",
                diff_type="omission",
                followup_value=None,
                emr_value=emr_med,
                description=f"EMR记录用药「{med_name}」在随访小结中未提及"
            )
            diff["note"] = self.note_generator.generate_note(diff)
            diffs.append(diff)

        return diffs

    def _compare_chief_complaint(self, fu_cc, emr_cc):
        """
        Compare chief complaint between follow-up and EMR.
        Uses simple keyword overlap as heuristic.
        """
        if not fu_cc or not emr_cc:
            return None

        # Extract key words
        fu_keywords = set(fu_cc.lower().replace(",", " ").replace("。", " ").split())
        emr_keywords = set(emr_cc.lower().replace(",", " ").replace("。", " ").split())

        overlap = fu_keywords & emr_keywords

        # If very low overlap (< 30%), flag as potential discrepancy
        if len(overlap) < 0.3 * min(len(fu_keywords), len(emr_keywords)):
            diff = self.classifier.classify(
                field="chief_complaint",
                diff_type="expression_difference",
                followup_value={"content": fu_cc},
                emr_value={"content": emr_cc},
                description="主诉表述差异：随访记录与EMR记录的主诉描述重合度低"
            )
            diff["note"] = self.note_generator.generate_note(diff)
            return diff

        return None

    def _compare_alerts(self, fu_alerts, emr_alerts):
        """
        Compare alerts between follow-up and EMR.
        """
        if not emr_alerts:
            return None

        fu_alert_set = set(a.lower().strip() for a in fu_alerts if a)
        emr_alert_set = set(a.lower().strip() for a in emr_alerts if a)

        missing_alerts = emr_alert_set - fu_alert_set

        if missing_alerts:
            diff = self.classifier.classify(
                field="alerts",
                diff_type="omission",
                followup_value=None,
                emr_value={"alerts": list(missing_alerts)},
                description="EMR记录中的过敏/警示信息在随访小结中未提及"
            )
            diff["note"] = self.note_generator.generate_note(diff)
            return diff

        return None


def detect(followup_summary, emr_summary):
    """
    Convenience function for caliber detection.
    Creates a CaliberDetector and returns differences.
    """
    detector = CaliberDetector()
    return detector.detect(followup_summary, emr_summary)


__all__ = ["CaliberDetector", "detect", "DiffClassifier", "CaliberNoteGenerator", "classify_diff"]