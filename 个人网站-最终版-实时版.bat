@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Personal Website - Live

rem 如果本地服务已在运行，直接打开页面，避免重复启动
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if not errorlevel 1 goto ready

echo Starting local server...
start "Website Server" cmd /k npm run dev:full

echo Waiting for server (up to 90 seconds)...
set /a WAITED=0
:wait_loop
timeout /t 1 /nobreak >nul
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if not errorlevel 1 goto ready
set /a WAITED+=1
if %WAITED% LSS 90 goto wait_loop

echo.
echo [Error] Server did not start. Check the "Website Server" window.
pause
exit /b 1

:ready
echo Opening live website...
start "" http://localhost:5173/
