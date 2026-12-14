@echo off
rem Updates this copy of Brixmint from GitHub. Your projects and keys (the data folder) are never touched.
title Update Brixmint
cd /d "%~dp0"
where git >nul 2>nul || (echo Git is not installed. Get it from https://git-scm.com and try again. & pause & exit /b 1)
if not exist ".git" (echo This copy was not installed from GitHub, so it cannot update itself. See README.md. & pause & exit /b 1)
echo Stopping Brixmint...
call "Stop Brixmint.bat"
echo Downloading the newest version...
git pull --ff-only || (echo. & echo Update failed. If you changed Brixmint's own files, undo those changes and try again. & pause & exit /b 1)
echo Installing parts and rebuilding (1-2 minutes)...
call npm install --no-audit --no-fund || (echo. & echo Installing parts failed. Check your internet connection. & pause & exit /b 1)
node scripts\build.mjs || (echo. & echo Building failed. & pause & exit /b 1)
echo Done. Opening Brixmint...
start "" wscript.exe "%~dp0Brixmint.vbs"
