# CLI 使用说明

## 概述

`followup-voice-summary` 提供命令行工具，可处理随访录音并生成结构化小结与会签PDF。

## 基本用法

```bash
# 单个随访录音处理
node src/cli.js --audio <file> --emr <jsonfile> [--output <dir>]

# 批量处理
node src/cli.js --batch <csvfile> [--output <dir>]

# 交互式模式
node src/cli.js --interactive
```

---

## 命令行参数

### 必填参数

| 参数 | 说明 |
|------|------|
| `--audio <file>` 或 `-a <file>` | 音频文件路径（MP3/WAV格式） |
| `--emr <jsonfile>` 或 `-e <jsonfile>` | EMR摘要JSON文件路径 |

### 可选参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `--emr-json <json>` 或 `-j <json>` | - | EMR摘要JSON字符串（与--emr互斥） |
| `--output <dir>` 或 `-o <dir>` | `./output` | 输出目录 |
| `--interactive` 或 `-i` | false | 交互式模式 |
| `--verbose` 或 `-v` | false | 显示详细输出 |
| `--help` 或 `-h` | - | 显示帮助信息 |

---

## 使用示例

### 示例1：基本用法

```bash
node src/cli.js --audio data/sample.mp3 --emr data/emr-sample.json
```

输出：
```
========== 处理完成 ==========
患者ID: P001
随访日期: 2026-05-19
口径差数量: 0
输出路径: ./output/followup_signoff_P001.txt
总耗时: 1234ms
==============================
```

### 示例2：指定输出目录

```bash
node src/cli.js --audio recording.mp3 --emr emr.json --output ./results
```

### 示例3：使用JSON字符串而非文件

```bash
node src/cli.js --audio recording.mp3 --emr-json '{"patient_id":"P001","diagnosis":"糖尿病"}'
```

### 示例4：详细输出模式

```bash
node src/cli.js --audio data/sample.mp3 --emr data/emr-sample.json --verbose
```

详细输出：
```
[CLI] 开始处理...
[CLI] 音频文件: data/sample.mp3
[CLI] 输出目录: ./output
[CLI] 步骤1: ASR语音转写...
[CLI] 转写完成，获取 7 条对话记录
[CLI] EMR摘要已加载
[CLI] 患者ID: P001
[CLI] 步骤2: LLM结构化提取...
[CLI] 提取结果:
  - patient_id: P001
  - date: 2026-05-19
[CLI] 步骤3: 口径差检测...
[CLI] 发现 0 条口径差
[CLI] 步骤4: 生成会签PDF...
[CLI] PDF已生成: ./output/followup_signoff_P001.txt

========== 处理完成 ==========
...
```

### 示例5：交互式模式

```bash
node src/cli.js --interactive
```

交互式提示：
```
========== 随访语音小结 - 交互模式 ==========

音频文件路径 (MP3/WAV): data/sample.mp3
EMR摘要JSON (或按回车使用示例):
使用示例EMR数据
输出目录 (默认 ./output):

[CLI] 开始处理...
...
```

---

## EMR摘要JSON格式

EMR摘要应包含以下字段：

```json
{
  "patient_id": "患者ID（必填）",
  "diagnosis": "历史诊断",
  "medication": "历史用药",
  "last_followup": "上次随访日期",
  "allergies": "过敏史"
}
```

### 示例EMR文件 (emr-sample.json)

```json
{
  "patient_id": "P001",
  "diagnosis": ["2型糖尿病", "高血压"],
  "medication": [
    { "name": "二甲双胍", "dosage": "500mg", "frequency": "每日2次" },
    { "name": "氨氯地平", "dosage": "5mg", "frequency": "每日1次" }
  ],
  "allergies": ["无"]
}
```

---

## 输出文件

处理完成后，会在输出目录生成以下文件：

| 文件类型 | 命名规则 | 说明 |
|----------|----------|------|
| 会签单 | `followup_signoff_{patient_id}.txt` | 文本格式的随访小结 |
| PDF（实际） | `随访小结_{patient_id}_{date}.pdf` | 可打印的会签PDF |

---

## 批量处理

### CSV格式要求

创建包含以下列的CSV文件：

```csv
audio_path,emr_json
/data/followup1.mp3,"{""patient_id"":""P001""}"
/data/followup2.mp3,"{""patient_id"":""P002""}"
```

### 批量处理示例

```bash
node src/cli.js --batch data/followups.csv --output ./results
```

---

## 降级机制

当ASR或LLM服务不可用时，系统会自动降级：

| 组件 | 不可用时 | 降级方案 |
|------|----------|----------|
| ASR服务 | 自动切换 | 使用Mock转写文本 |
| LLM服务 | 自动切换 | 使用规则引擎提取 |

CLI会输出降级提示：
```
[CLI] ASR服务不可用，使用Mock模式
[CLI] LLM服务不可用，使用规则引擎降级
```

---

## 错误处理

### 常见错误

| 错误信息 | 原因 | 解决方法 |
|----------|------|----------|
| `错误: 必须指定 --audio 或 --interactive` | 未提供音频文件 | 添加 `--audio` 参数 |
| `EMR文件不存在: xxx` | EMR JSON文件路径错误 | 检查文件路径 |
| `EMR JSON解析失败: xxx` | JSON格式错误 | 验证JSON语法 |
| `不支持的音频格式: xxx.ogg` | 音频格式不支持 | 使用MP3或WAV格式 |

### 调试模式

使用 `--verbose` 查看详细执行信息：
```bash
node src/cli.js --audio recording.mp3 --emr emr.json --verbose
```

---

## 性能基准

- 单个随访处理：< 5秒（Mock模式）
- ASR转写（30分钟录音）：< 2秒（Mock模式）
- LLM提取：< 1秒
- 口径差检测：< 1秒
- PDF生成：< 2秒

---

## 返回码

| 返回码 | 说明 |
|--------|------|
| 0 | 成功 |
| 1 | 错误（参数错误、文件不存在等） |