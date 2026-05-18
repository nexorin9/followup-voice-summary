
import sys
sys.path.insert(0, 'src')
from output.pdfGenerator import generate

test_summary = {
    "patient_id": "PRINT_TEST",
    "date": "2026-05-19",
    "chief_complaint": "测试打印优化功能",
    "content_summary": "这是一段测试内容，用于验证PDF打印优化功能。应该能够正确显示在A4纸张上。",
    "next_plan": "1. 测试第一项\n2. 测试第二项\n3. 测试第三项"
}

test_diffs = [
    {
        "type": "test",
        "description": "测试差异",
        "note": "这是测试"
    }
]

output_path = generate(test_summary, test_diffs, "test_output", watermark=None)
print(f"PDF_GENERATED:{output_path}")
