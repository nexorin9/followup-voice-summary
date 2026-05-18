# 部署说明

## 概述

`followup-voice-summary` 支持 Docker 容器化部署，也支持传统服务器部署。

---

## Docker 部署（推荐）

### 前置要求

- Docker >= 20.10
- Docker Compose >= 2.0

### 快速启动

```bash
# 克隆项目
git clone <repository-url>
cd followup-voice-summary

# 启动服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

### docker-compose.yml 说明

```yaml
version: '3.8'

services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - ASR_API_KEY=${ASR_API_KEY:-}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY:-}
      - OPENAI_API_KEY=${OPENAI_API_KEY:-}
    volumes:
      - ./data:/app/data
      - ./output:/app/output
    restart: unless-stopped
```

### 环境变量

| 变量名 | 必填 | 默认值 | 说明 |
|--------|------|--------|------|
| `NODE_ENV` | 否 | development | 运行环境 |
| `ASR_API_KEY` | 否 | - | ASR服务API密钥 |
| `ANTHROPIC_API_KEY` | 否 | - | Anthropic API密钥 |
| `OPENAI_API_KEY` | 否 | - | OpenAI API密钥 |
| `PORT` | 否 | 3000 | 服务端口 |

### 构建自定义镜像

```bash
# 构建镜像
docker build -t followup-voice-summary:latest .

# 运行
docker run -d -p 3000:3000 \
  -e ANTHROPIC_API_KEY="your-key" \
  -v $(pwd)/data:/app/data \
  followup-voice-summary:latest
```

---

## 传统服务器部署

### 环境要求

| 组件 | 版本要求 |
|------|----------|
| Node.js | >= 18.0.0 |
| Python | >= 3.10 |
| pip | 最新版本 |

### 安装步骤

#### 1. 克隆项目

```bash
git clone <repository-url>
cd followup-voice-summary
```

#### 2. 安装 Node.js 依赖

```bash
npm install
```

#### 3. 安装 Python 依赖

```bash
pip install -r requirements.txt
```

#### 4. 配置环境变量

创建 `.env` 文件：

```bash
# ASR配置（可选）
ASR_API_KEY=your_asr_api_key
ASR_PROVIDER=aliyun  # aliyun/tencent/xfyun

# LLM配置（可选）
ANTHROPIC_API_KEY=your_anthropic_key
# 或
OPENAI_API_KEY=your_openai_key

# 服务配置
PORT=3000
NODE_ENV=production
```

#### 5. 创建必要目录

```bash
mkdir -p data output logs
```

#### 6. 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

---

## 使用systemd管理服务

### 创建服务文件

```bash
sudo nano /etc/systemd/system/followup-voice-summary.service
```

内容：

```ini
[Unit]
Description=Followup Voice Summary Service
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/followup-voice-summary
ExecStart=/usr/bin/node src/api/server.js
Restart=on-failure
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
```

### 启用服务

```bash
sudo systemctl daemon-reload
sudo systemctl enable followup-voice-summary
sudo systemctl start followup-voice-summary

# 查看状态
sudo systemctl status followup-voice-summary
```

---

## 反向代理配置

### Nginx 配置

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 允许大文件上传
    client_max_body_size 50M;
}
```

### 启用HTTPS（Let's Encrypt）

```bash
# 安装certbot
sudo apt-get install certbot python3-certbot-nginx

# 获取证书
sudo certbot --nginx -d your-domain.com

# 自动续期测试
sudo certbot renew --dry-run
```

---

## 健康检查

### 本地检查

```bash
# 健康检查端点
curl http://localhost:3000/health

# 响应
{
  "status": "ok",
  "timestamp": "2026-05-19T10:30:00.000Z"
}
```

### 外部监控

可使用以下URL进行健康检查：
- `http://your-domain.com/health`

---

## 日志管理

### 日志位置

- API服务日志：`./logs/api.log`
- 审计日志：`./logs/audit.log`

### 日志轮转配置（logrotate）

创建 `/etc/logrotate.d/followup-voice-summary`：

```
/path/to/followup-voice-summary/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data www-data
    sharedscripts
    postrotate
        systemctl reload followup-voice-summary > /dev/null 2>&1 || true
    endscript
}
```

---

## 备份与恢复

### 备份数据

```bash
# 备份输出文件
tar -czf backup_output_$(date +%Y%m%d).tar.gz output/

# 备份配置
cp .env .env.backup
```

### 恢复数据

```bash
# 恢复输出文件
tar -xzf backup_output_20260519.tar.gz

# 恢复配置
cp .env.backup .env
```

---

## 卸载

### Docker卸载

```bash
# 停止服务
docker-compose down

# 删除容器和镜像
docker-compose down --rmi all

# 删除数据卷
docker-compose down -v
```

### 传统部署卸载

```bash
# 停止服务
sudo systemctl stop followup-voice-summary
sudo systemctl disable followup-voice-summary

# 删除文件
sudo rm /etc/systemd/system/followup-voice-summary.service
sudo rm -rf /path/to/followup-voice-summary
```

---

## 故障排查

### 服务无法启动

1. 检查端口占用：
   ```bash
   lsof -i :3000
   ```
2. 检查日志：
   ```bash
   journalctl -u followup-voice-summary -n 50
   ```

### 容器启动失败

1. 检查Docker日志：
   ```bash
   docker logs <container_id>
   ```
2. 验证Dockerfile构建：
   ```bash
   docker build -t test-build .
   ```