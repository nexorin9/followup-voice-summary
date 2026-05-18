# followup-voice-summary Dockerfile
# 多阶段构建：Node.js + Python

FROM node:18-alpine AS node-builder

WORKDIR /app

# 复制 package 文件
COPY package*.json ./

# 安装 Node.js 依赖
RUN npm ci --only=production || npm install --only=production

# Python 阶段
FROM python:3.11-slim AS python-deps

WORKDIR /app

# 安装 Python 依赖
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# 最终镜像
FROM node:18-alpine

WORKDIR /app

# 安装 Python 和必要系统包
RUN apk add --no-cache python3 py3-pip && \
    ln -sf python3 /usr/bin/python

# 复制 Node.js 依赖
COPY --from=node-builder /app/node_modules ./node_modules

# 复制 Python 依赖
COPY --from=python-deps /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=python-deps /usr/local/bin /usr/local/bin

# 复制应用代码
COPY . .

# 创建输出目录
RUN mkdir -p output data logs

# 暴露端口
EXPOSE 3000

# 启动命令
CMD ["sh", "scripts/start.sh"]