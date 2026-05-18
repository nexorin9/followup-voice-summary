# 随访语音小结生成器（会签版）

## 产品介绍

**followup-voice-summary** 是一款专为医院随访场景设计的语音小结生成工具。随访员每日处理 20–50 通随访电话，传统方式需人工听录音后手动录入小结，耗时 20–25 分钟。本工具可在 1 分钟内自动完成：语音转写 → 结构化提取 → 口径差检测 → 会签 PDF 生成。

## 核心功能

### 1. ASR 语音转写（Node.js）
- 支持 MP3/WAV 格式录音解析
- 支持阿里云/腾讯云/讯飞医疗 ASR API 对接
- **Mock 降级**：ASR 不可用时自动切换为内置示例对话转写

### 2. LLM 结构化提取（Python）
- 从转写文本中自动提取：
  - `patient_id` 患者 ID
  - `date` 随访日期
  - `chief_complaint` 主诉
  - `content_summary` 内容摘要
  - `next_plan` 下一步计划
  - `alerts` 告警事项
- **规则引擎降级**：LLM 不可用时使用关键词匹配+正则提取基本字段

### 3. 口径差检测引擎（核心差异化模块）
- 自动比对**随访小结**与**历史 EMR 摘要**的关键字段
- 差异常见类型：
  - **表述差异**：口语 vs 书面表达不一致
  - **数值差异**：用药剂量/频次差异
  - **遗漏差异**：EMR 有记录但随访未提及
- 为每条差异生成说明文字，供随访员二次核对

### 4. 会签 PDF 生成
- 符合医院打印习惯的版式设计
- 包含：随访小结表 + 口径差列表 + 签字栏
- 支持多页自动分页，签字栏在最后一页
- 可选「仅供内部使用」水印

### 5. API + CLI 双入口
- **REST API**：`POST /followup` 上传录音+EMR摘要 → 返回结构化结果
- **CLI 工具**：`followup-voice-summary --audio <file> --emr <jsonfile> --output <dir>`
- 支持批量处理（CSV 格式多患者）

## 最小数据契约

### 输入
```json
{
  "audio": "录音文件路径（MP3/WAV）",
  "emr_summary": {
    "patient_id": "患者ID",
    "diagnosis": "历史诊断",
    "medication": "历史用药",
    "last_followup": "上次随访日期"
  }
}
```

### 输出
```json
{
  "followup_summary": {
    "patient_id": "患者ID",
    "date": "2026-05-19",
    "chief_complaint": "主诉",
    "content_summary": "内容摘要",
    "next_plan": "下一步计划",
    "alerts": ["告警事项"]
  },
  "caliber_diff": [
    {
      "field": "medication",
      "type": "数值差异",
      "emr_value": "二甲双胍 500mg bid",
      "followup_value": "二甲双胍 500mg tid",
      "note": "用药频次不一致，请核实"
    }
  ],
  "pdf_path": "output/随访小结_20260519.pdf"
}
```

## 技术架构

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  录音文件    │───▶│  ASR 转写    │───▶│  LLM 提取   │
│  MP3/WAV    │    │  (Node.js)  │    │  (Python)   │
└─────────────┘    └─────────────┘    └─────────────┘
                                              │
                                              ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  会签 PDF   │◀───│  口径差检测  │◀───│  EMR 摘要   │
│  (Python)   │    │  (Python)   │    │  JSON       │
└─────────────┘    └─────────────┘    └─────────────┘
```

## 安装

### 环境要求

- Node.js >= 18.0.0
- Python >= 3.10

```bash
# 克隆项目
git clone <repository-url>
cd followup-voice-summary

# 安装 Node.js 依赖
npm install

# 安装 Python 依赖
pip install -r requirements.txt
```

## 目录结构

```
followup-voice-summary/
├── src/
│   ├── asr/          # ASR 语音转写模块
│   ├── llm/          # LLM 结构化提取模块
│   ├── caliber/      # 口径差检测引擎
│   ├── output/       # PDF 生成模块
│   ├── api/          # REST API 服务
│   ├── cli.js        # CLI 入口
│   └── config/       # 配置管理
├── tests/            # 测试文件
├── data/             # 样例数据
├── docs/             # 详细文档
│   ├── api.md        # API文档
│   ├── cli.md        # CLI使用说明
│   ├── troubleshooting.md  # 常见问题
│   └── deployment.md # 部署说明
└── buymeacoffee.png
```

## 使用方法

### CLI 使用

```bash
# 单个随访录音处理
node src/cli.js --audio data/sample.mp3 --emr data/emr-sample.json --output output/

# 批量处理
node src/cli.js --batch data/followups.csv --output output/

# 交互式模式
node src/cli.js --interactive

# 查看帮助
node src/cli.js --help
```

### API 使用

```bash
# 启动服务
npm start

# 调用接口
curl -X POST http://localhost:3000/followup \
  -F "audio=@data/sample.mp3" \
  -F "emr=@data/emr-sample.json"
```

## 详细文档

- [API文档](docs/api.md) - REST API 端点详解
- [CLI使用说明](docs/cli.md) - 命令行工具详解
- [常见问题](docs/troubleshooting.md) - 问题排查与降级方案
- [部署说明](docs/deployment.md) - Docker与服务器部署

## 降级机制

| 组件 | 不可用时 | 降级方案 |
|------|----------|----------|
| ASR 服务 | 自动切换 | Mock 转写文本 |
| LLM 服务 | 自动切换 | 规则引擎提取 |

## 应用场景

- **随访员**：每日处理 20–50 通随访电话，节省 20–25 分钟/通
- **质控科**：季度抽检时快速核查随访记录与 EMR 差异
- **医务科**：会签流程数字化，减少人工传递

## 性能指标

- 端到端处理：≤ 60 秒（vs. 人工 20–25 分钟）
- ASR 转写：≤ 30 秒（30 分钟录音）
- LLM 提取：≤ 5 秒
- 口径差检测：≤ 2 秒
- PDF 生成：≤ 10 秒

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |