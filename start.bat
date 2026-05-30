@echo off
echo ============================================
echo   Drone Gesture Control - Starting Services
echo ============================================
echo.

echo [1/2] Starting FastAPI Backend (port 8002)...
start "Backend" cmd /k "cd /d %~dp0backend && ..\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8002 --ws wsproto"

echo [2/2] Starting Next.js Frontend (port 3000)...
start "Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ============================================
echo   Services starting...
echo   Backend:  http://localhost:8002
echo   Frontend: http://localhost:3000
echo ============================================
echo.
echo Press any key to exit this window...
pause >nul
