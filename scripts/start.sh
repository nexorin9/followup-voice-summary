#!/bin/sh
# 启动脚本

set -e

echo "Starting followup-voice-summary service..."

# 检查 Python 环境
python --version || echo "Python not found"

# 检查 Node 环境
node --version || echo "Node not found"

# 设置环境变量（如果有.env文件）
if [ -f .env ]; then
    echo "Loading environment from .env"
    export $(grep -v '^#' .env | xargs)
fi

# 启动服务
echo "Starting server on port 3000..."

# 使用 node 运行 API 服务器
node src/api/server.js