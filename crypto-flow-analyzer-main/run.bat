@echo off
title Crypto Flow Analyzer Startup
echo ===================================================
echo   Starting Dark Web Crypto Flow Analyzer
echo ===================================================
echo.

echo [1/4] Setting up Python virtual environment for backend...
cd backend
if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

echo [2/4] Installing backend dependencies...
call venv\Scripts\activate
pip install -r requirements.txt

echo [3/4] Starting Backend API Server (Port 8000)...
start "Crypto Flow API" cmd /k "call venv\Scripts\activate && uvicorn main:app --reload --port 8000"

echo [4/4] Starting Frontend Server (Port 3000)...
cd ../frontend
start "Crypto Flow Frontend" cmd /k "python -m http.server 3000"

echo.
echo Waiting for servers to start...
timeout /t 3 /nobreak >nul

echo Opening frontend in your default browser...
start http://localhost:3000

echo.
echo Startup complete! You can close this startup window.
echo (Leave the API and Frontend command prompt windows running)
pause
