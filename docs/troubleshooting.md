# 常见问题与降级方案

## 概述

本文档列出使用 `followup-voice-summary` 过程中可能遇到的常见问题及其解决方案。

---

## 1. ASR服务问题

### 问题：ASR API调用超时

**症状**：
```
[CLI] 步骤1: ASR语音转写...
Error: ASR API 调用超时
```

**原因**：
- 网络连接不稳定
- ASR服务响应过慢
- 音频文件过大

**解决方案**：
1. 检查网络连接
2. 使用Mock模式降级：
   ```bash
   node src/cli.js --audio recording.mp3 --emr emr.json --verbose
   # 系统会自动降级到Mock模式
   ```
3. 减少音频文件大小（建议 ≤ 50MB）

---

### 问题：ASR不支持的音频格式

**症状**：
```
Error: 不支持的音频格式: xxx.ogg
```

**原因**：
- 音频格式不在支持列表中

**解决方案**：
- 使用支持的格式：MP3、WAV
- 使用格式转换工具将OGG转为MP3

---

## 2. LLM服务问题

### 问题：LLM API调用失败

**症状**：
```
[CLI] 步骤2: LLM结构化提取...
Error: LLM API 调用失败
```

**原因**：
- API密钥未设置或错误
- API额度用尽
- 网络问题

**解决方案**：
1. 设置环境变量：
   ```bash
   export ANTHROPIC_API_KEY="your-key-here"
   # 或
   export OPENAI_API_KEY="your-key-here"
   ```
2. 系统会自动降级到规则引擎模式

---

### 问题：LLM返回格式错误

**症状**：
```
Error: LLM返回不是有效的JSON格式
```

**原因**：
- 模型输出不符合JSON格式要求

**解决方案**：
- 系统会自动使用fallbackExtractor进行规则提取
- 无需手动操作

---

## 3. 口径差检测问题

### 问题：口径差检测结果为空

**症状**：
```
[CLI] 发现 0 条口径差
```

**原因**：
- 随访小结与EMR确实一致
- 字段匹配逻辑问题

**解决方案**：
1. 这是正常情况，表示没有发现差异
2. 如需验证检测逻辑，可使用CLI验证工具：
   ```bash
   node src/caliber/cli.js --followup followup.json --emr emr.json --expected expected.json --verbose
   ```

---

## 4. PDF生成问题

### 问题：PDF生成失败

**症状**：
```
[CLI] 步骤4: 生成会签PDF...
Error: PDF生成失败
```

**原因**：
- reportlab库未安装
- 输出目录权限问题
- 磁盘空间不足

**解决方案**：
1. 安装Python依赖：
   ```bash
   pip install -r requirements.txt
   ```
2. 检查输出目录权限
3. 确保磁盘空间充足

---

### 问题：生成的PDF中文显示异常

**症状**：
- PDF中中文字符显示为方框或乱码

**原因**：
- 系统缺少中文字体

**解决方案**：
1. 安装中文字体：
   ```bash
   # Ubuntu/Debian
   sudo apt-get install fonts-wqy-microhei

   # macOS
   brew install wget && wget -q https://github.com/adobe-fonts/source-han-sans/releases/download/2.0R-1.00/SourceHanSansCN.zip
   ```
2. 重新生成PDF

---

## 5. API服务问题

### 问题：API服务启动失败

**症状**：
```
Error: listen EADDRINUSE :::3000
```

**原因**：
- 端口3000已被占用

**解决方案**：
1. 使用其他端口启动：
   ```bash
   PORT=3001 npm start
   ```
2. 或关闭占用端口的进程：
   ```bash
   # Windows
   netstat -ano | findstr :3000
   taskkill /PID <pid> /F
   ```

---

### 问题：API返回500错误

**症状**：
```json
{
  "error": "处理失败",
  "message": "xxx"
}
```

**原因**：
- 内部处理异常
- 模块调用失败

**解决方案**：
1. 查看详细错误日志
2. 使用 `--verbose` 参数运行CLI进行调试
3. 检查各模块依赖是否正常

---

## 6. CLI使用问题

### 问题：找不到命令

**症状**：
```
bash: node: command not found
```

**原因**：
- Node.js未安装或未正确配置

**解决方案**：
1. 安装Node.js >= 18.0.0
2. 验证安装：
   ```bash
   node --version
   ```

---

### 问题：参数解析错误

**症状**：
```
错误: EMR JSON解析失败: Unexpected token
```

**原因**：
- JSON格式错误

**解决方案**：
1. 使用JSON文件而非字符串：
   ```bash
   node src/cli.js --audio recording.mp3 --emr emr.json
   ```
2. 或检查JSON语法

---

## 7. 降级模式说明

系统提供两层降级机制：

### 第1层：ASR降级

```
ASR服务不可用 → 使用Mock转写文本
```

触发条件：
- 环境变量 `ASR_API_KEY` 未设置
- ASR API调用超时
- ASR服务返回错误

### 第2层：LLM降级

```
LLM服务不可用 → 使用规则引擎提取
```

触发条件：
- 环境变量 `ANTHROPIC_API_KEY` 或 `OPENAI_API_KEY` 未设置
- LLM API调用超时
- LLM返回格式错误

---

## 8. 日志与调试

### 启用详细日志

```bash
node src/cli.js --audio recording.mp3 --emr emr.json --verbose
```

### 查看API服务日志

```bash
# 启动服务
npm start

# 日志输出到控制台
```

### 使用测试脚本验证

```bash
# 运行端到端测试
node tests/e2e.test.js

# 运行特定模块测试
node tests/asr.test.js
```

---

## 9. 联系与支持

如遇到本文档未覆盖的问题，请：

1. 查看 `progress.txt` 了解项目进度
2. 检查 `README.md` 了解项目说明
3. 查看 `docs/api.md` 和 `docs/cli.md` 了解详细用法