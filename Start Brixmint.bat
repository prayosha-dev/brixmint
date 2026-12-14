@echo off
title Brixmint
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo First start: installing parts. This takes a minute or two...
  call npm install
  if errorlevel 1 (
    echo Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

echo Building the app...
call node scripts\build.mjs
if errorlevel 1 (
  echo Build failed. See the message above.
  pause
  exit /b 1
)

echo.
echo Brixmint is running at http://localhost:5178
echo Keep this window open while you work. Close it to stop Brixmint.
echo.
start "" cmd /c "timeout /t 2 >nul & start http://localhost:5178"
node server\index.ts
pause
