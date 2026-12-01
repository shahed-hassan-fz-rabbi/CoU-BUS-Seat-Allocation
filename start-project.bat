@echo off
setlocal
cd /d "%~dp0"

echo =====================================================
echo   CoU Bus Seat Allocation System - Starting Project
echo =====================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

if not exist "server\.env" (
  if exist "server\.env.example" (
    echo [INFO] Creating server\.env from server\.env.example...
    copy /Y "server\.env.example" "server\.env" >nul
  )
)

echo [1/2] Starting Backend Server (http://localhost:5000)...
start "CoU Bus Backend (Port 5000)" /D "%~dp0" cmd /k npm run start:server

echo [2/2] Starting Frontend Client (http://localhost:5173)...
start "CoU Bus Frontend (Port 5173)" /D "%~dp0" cmd /k npm run start:client

echo Waiting for servers to initialize...
timeout /t 3 /nobreak >nul

echo Opening http://localhost:5173 in your browser...
start "" "http://localhost:5173"

echo.
echo Both servers launched in separate windows.
echo Close those windows anytime to stop the servers.
endlocal
