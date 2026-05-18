"""
随访小结验证器
验证输出随访小结的字段完整率
"""

import re
from typing import Dict, List, Tuple, Optional


# 必填字段列表
REQUIRED_FIELDS = [
    'patient_id',
    'date',
    'chief_complaint',
    'content_summary',
    'next_plan'
]

# 可选字段列表
OPTIONAL_FIELDS = ['alerts']

# 所有字段
ALL_FIELDS = REQUIRED_FIELDS + OPTIONAL_FIELDS


def validate_field_exists(followup_summary: Dict, field: str) -> Tuple[bool, Optional[str]]:
    """验证单个字段是否存在且非空"""
    if field not in followup_summary:
        return False, f"缺少字段: {field}"

    value = followup_summary[field]
    if value is None:
        return False, f"字段 {field} 不能为 None"

    if isinstance(value, str) and not value.strip():
        return False, f"字段 {field} 不能为空字符串"

    if isinstance(value, (list, dict)) and len(value) == 0:
        return False, f"字段 {field} 不能为空"

    return True, None


def validate_patient_id(patient_id: str) -> Tuple[bool, Optional[str]]:
    """验证patient_id格式"""
    if not patient_id or not isinstance(patient_id, str):
        return False, "patient_id必须是字符串"

    if patient_id.strip() != patient_id:
        return False, "patient_id不能包含前后空格"

    # 允许字母、数字、下划线、连字符
    if not re.match(r'^[A-Za-z0-9_-]+$', patient_id):
        return False, "patient_id只能包含字母、数字、下划线和连字符"

    return True, None


def validate_date(date_str: str) -> Tuple[bool, Optional[str]]:
    """验证日期格式"""
    if not date_str or not isinstance(date_str, str):
        return False, "date必须是字符串"

    # 支持多种日期格式
    date_patterns = [
        r'^\d{4}-\d{2}-\d{2}$',  # YYYY-MM-DD
        r'^\d{4}/\d{2}/\d{2}$',  # YYYY/MM/DD
        r'^\d{8}$',  # YYYYMMDD
    ]

    for pattern in date_patterns:
        if re.match(pattern, date_str):
            return True, None

    return False, f"date格式不正确，支持: YYYY-MM-DD, YYYY/MM/DD, YYYYMMDD"


def validate_text_field(value: str, field_name: str, min_length: int = 0) -> Tuple[bool, Optional[str]]:
    """验证文本字段"""
    if not isinstance(value, str):
        return False, f"{field_name}必须是字符串"

    if min_length > 0 and len(value) < min_length:
        return False, f"{field_name}长度不能少于{min_length}个字符"

    return True, None


def validate_alerts(alerts: any) -> Tuple[bool, Optional[str]]:
    """验证alerts字段格式"""
    if alerts is None:
        return True, None  # 可选字段

    if isinstance(alerts, list):
        for i, item in enumerate(alerts):
            if not isinstance(item, str):
                return False, f"alerts[{i}]必须是字符串"
        return True, None

    if isinstance(alerts, str):
        return True, None

    return False, "alerts必须是字符串数组或字符串"


def validate_followup_summary(followup_summary: Dict) -> Tuple[bool, List[str]]:
    """
    综合验证随访小结

    Returns:
        (is_valid, errors)
    """
    errors = []

    if not followup_summary or not isinstance(followup_summary, dict):
        return False, ["followup_summary必须是有效的字典对象"]

    # 验证必填字段存在
    for field in REQUIRED_FIELDS:
        exists, error = validate_field_exists(followup_summary, field)
        if not exists:
            errors.append(error)

    # 如果必填字段验证失败，不再继续验证其他字段
    if errors:
        return False, errors

    # 验证patient_id格式
    if 'patient_id' in followup_summary:
        valid, error = validate_patient_id(followup_summary['patient_id'])
        if not valid:
            errors.append(error)

    # 验证date格式
    if 'date' in followup_summary:
        valid, error = validate_date(followup_summary['date'])
        if not valid:
            errors.append(error)

    # 验证chief_complaint
    if 'chief_complaint' in followup_summary:
        valid, error = validate_text_field(
            followup_summary['chief_complaint'],
            'chief_complaint',
            min_length=2
        )
        if not valid:
            errors.append(error)

    # 验证content_summary
    if 'content_summary' in followup_summary:
        valid, error = validate_text_field(
            followup_summary['content_summary'],
            'content_summary',
            min_length=10
        )
        if not valid:
            errors.append(error)

    # 验证next_plan
    if 'next_plan' in followup_summary:
        valid, error = validate_text_field(
            followup_summary['next_plan'],
            'next_plan',
            min_length=2
        )
        if not valid:
            errors.append(error)

    # 验证alerts格式
    if 'alerts' in followup_summary:
        valid, error = validate_alerts(followup_summary['alerts'])
        if not valid:
            errors.append(error)

    return len(errors) == 0, errors


def calculate_field_completeness(followup_summary: Dict) -> float:
    """
    计算字段完整率

    Returns:
        完整率（0.0 - 1.0）
    """
    if not followup_summary or not isinstance(followup_summary, dict):
        return 0.0

    present_fields = 0
    for field in ALL_FIELDS:
        if field in followup_summary:
            value = followup_summary[field]
            if value is not None and value != '' and value != [] and value != {}:
                present_fields += 1

    return present_fields / len(ALL_FIELDS)


def validate_field_completeness(followup_summary: Dict, threshold: float = 0.95) -> Tuple[bool, Optional[str]]:
    """
    验证字段完整率是否达标

    Args:
        followup_summary: 随访小结
        threshold: 阈值（默认0.95，即95%）

    Returns:
        (is_valid, error_message)
    """
    completeness = calculate_field_completeness(followup_summary)

    if completeness < threshold:
        return False, f"字段完整率不达标: {completeness:.1%} < {threshold:.1%}"

    return True, None


if __name__ == '__main__':
    # 测试代码
    test_summary = {
        'patient_id': 'P001',
        'date': '2026-05-19',
        'chief_complaint': '糖尿病随访',
        'content_summary': '患者规律服药，血糖控制良好，无明显不适主诉。',
        'next_plan': '继续当前治疗方案，定期复查血糖。',
        'alerts': ['注意监测血糖变化']
    }

    is_valid, errors = validate_followup_summary(test_summary)
    print(f"验证结果: {'通过' if is_valid else '失败'}")
    if errors:
        print(f"错误: {errors}")

    completeness = calculate_field_completeness(test_summary)
    print(f"字段完整率: {completeness:.1%}")