# API 文档

## 基础信息

- **Base URL**: `http://localhost:3000`
- **Content-Type**: `multipart/form-data`（文件上传）或 `application/json`（JSON请求）

---

## 端点列表

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 服务信息 |
| GET | `/health` | 健康检查 |
| POST | `/followup` | 单次随访处理 |
| POST | `/followup/batch` | 批量处理 |
| GET | `/verify` | 获取复核记录列表 |
| GET | `/verify/:id` | 获取单个复核记录 |
| POST | `/verify` | 创建/更新复核记录 |
| PATCH | `/verify/:id` | 更新复核状态 |
| POST | `/verify/export` | 导出复核记录 |
| DELETE | `/verify/:id` | 删除复核记录 |
| POST | `/verify/reset` | 清除所有记录（测试用） |

---

## 详细说明

### GET /

服务信息端点。

**响应示例**:
```json
{
  "service": "followup-voice-summary",
  "status": "running",
  "version": "1.0.0",
  "endpoints": [
    "POST /followup - 单次随访处理",
    "POST /followup/batch - 批量处理",
    "GET /health - 健康检查"
  ]
}
```

---

### GET /health

健康检查端点。

**响应示例**:
```json
{
  "status": "ok",
  "timestamp": "2026-05-19T10:30:00.000Z"
}
```

---

### POST /followup

单次随访处理。

**请求格式**: `multipart/form-data`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| audio | File | 是 | 音频文件（MP3/WAV，最大50MB） |
| emr | String | 是 | EMR摘要JSON字符串 |

**EMR摘要字段**:
```json
{
  "patient_id": "患者ID（字符串）",
  "diagnosis": "历史诊断",
  "medication": "历史用药",
  "last_followup": "上次随访日期"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "followupSummary": {
      "patient_id": "P001",
      "date": "2026-05-19",
      "chief_complaint": "患者主诉",
      "content_summary": "随访内容摘要",
      "next_plan": "下一步计划",
      "alerts": ["告警事项"]
    },
    "caliberDiffs": [
      {
        "field": "medication",
        "type": "数值差异",
        "emr_value": "二甲双胍 500mg bid",
        "followup_value": "二甲双胍 500mg tid",
        "note": "用药频次不一致，请核实",
        "severity": "high"
      }
    ],
    "pdfPath": "output/随访小结_P001_20260519.pdf"
  },
  "meta": {
    "processingTimeMs": 5234,
    "asrDuration": 1800,
    "audioFile": "sample.mp3"
  }
}
```

**错误响应**:
```json
{
  "error": "缺少音频文件或EMR摘要"
}
```

---

### POST /followup/batch

批量处理随访录音。

**请求格式**: `multipart/form-data`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| file | File | 是 | CSV文件（含audio_path,emr_json列） |

**CSV格式**:
```csv
audio_path,emr_json
/data/followup1.mp3,"{""patient_id"":""P001""}"
/data/followup2.mp3,"{""patient_id"":""P002""}"
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "results": [
      { "line": 2, "audioPath": "/data/followup1.mp3", "status": "skipped_mock" }
    ],
    "errors": [],
    "total": 1,
    "processed": 1,
    "failed": 0
  },
  "meta": {
    "processingTimeMs": 1234
  }
}
```

---

### 复核工作流端点

#### GET /verify

获取复核记录列表。

**查询参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| patient_id | String | 按患者ID过滤 |
| status | String | 按状态过滤（pending/confirmed/rejected） |

**响应示例**:
```json
{
  "records": [
    {
      "id": "v_1716096000000",
      "patient_id": "P001",
      "followup_date": "2026-05-19",
      "diff_type": "medication",
      "diff_description": "用药频次不一致",
      "status": "pending",
      "reviewer": "随访员A",
      "review_date": null,
      "notes": ""
    }
  ],
  "total": 1
}
```

---

#### POST /verify

创建或更新复核记录。

**请求体**:
```json
{
  "id": "v_1716096000000",
  "patient_id": "P001",
  "followup_date": "2026-05-19",
  "diff_type": "medication",
  "diff_description": "用药频次不一致",
  "action": "confirm",
  "reviewer": "随访员A",
  "notes": "确认用药调整是医生指示"
}
```

**action 值**: `confirm`（确认）或 `reject`（驳回）

**响应示例**:
```json
{
  "success": true,
  "record": {
    "id": "v_1716096000000",
    "status": "confirmed",
    "reviewer": "随访员A",
    "review_date": "2026-05-19T10:35:00.000Z"
  }
}
```

---

#### POST /verify/export

导出复核记录。

**请求体**:
```json
{
  "format": "csv",
  "patient_id": "P001",
  "date_from": "2026-05-01",
  "date_to": "2026-05-31"
}
```

**format 值**: `csv` 或 `json`

**响应**: 返回文件下载

---

## 状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 成功 |
| 400 | 请求参数错误 |
| 500 | 服务器内部错误 |

---

## 超时设置

- ASR转写: 30秒
- LLM提取: 15秒
- 口径差检测: 5秒
- PDF生成: 10秒
- 整体流程: 60秒内完成

---

## 降级机制

当ASR或LLM服务不可用时，系统会自动降级：

| 组件 | 不可用时 | 降级方案 |
|------|----------|----------|
| ASR服务 | 自动切换 | 使用Mock转写文本 |
| LLM服务 | 自动切换 | 使用规则引擎提取 |

降级状态下仍可完成完整流程，仅精度有所降低。