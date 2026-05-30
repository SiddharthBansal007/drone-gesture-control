#!/bin/bash
echo "============================================"
echo "  Drone Gesture Control - Starting Services"
echo "============================================"
echo ""

DIR="$(cd "$(dirname "$0")" && pwd)"

# Start backend
echo "[1/2] Starting FastAPI Backend (port 8000)..."
cd "$DIR/backend"
"$DIR/venv/bin/python" -m uvicorn app.main:app --host 0.0.0.0 --port 8002 --ws wsproto &
BACKEND_PID=$!

# Start frontend
echo "[2/2] Starting Next.js Frontend (port 3000)..."
cd "$DIR/frontend"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "============================================"
echo "  Backend:  http://localhost:8002"
echo "  Frontend: http://localhost:3000"
echo "============================================"
echo ""
echo "Press Ctrl+C to stop both services"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
