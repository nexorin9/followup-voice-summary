#!/bin/sh
# 停止脚本

set -e

echo "Stopping followup-voice-summary service..."

# 查找并杀死 node 进程
if pgrep -f "node src/api/server.js" > /dev/null; then
    echo "Killing node server process..."
    pkill -f "node src/api/server.js"
else
    echo "No running node server found"
fi

echo "Service stopped."