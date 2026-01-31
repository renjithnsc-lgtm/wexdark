@echo off
title Photo Gallery Server
echo ==============================================
echo      Starting Photo Gallery Website...
echo ==============================================
echo.
echo 1. Server is identifying...
echo 2. Opening your browser automatically...
echo.

cd /d "%~dp0"

:: Start the browser after 2 seconds (giving server time to boot)
timeout /t 2 >nul
start "" "http://localhost:3001"

:: Start the server
node server.js
pause
