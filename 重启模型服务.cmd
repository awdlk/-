@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Please install Node.js 20 or newer and try again.
  pause
  exit /b 1
)
node backend/launch.cjs --restart %*
if errorlevel 1 pause
