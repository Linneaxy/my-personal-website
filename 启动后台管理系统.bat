@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting website server (frontend + backend)...

start "Website Server" cmd /k npm run dev:full

echo Waiting for server to be ready (up to 90 seconds)...
set /a WAITED=0
:wait_loop
timeout /t 1 /nobreak >nul
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if not errorlevel 1 goto server_ready
set /a WAITED+=1
if %WAITED% LSS 90 goto wait_loop

echo.
echo [Warning] Server did not become ready in 90 seconds.
echo Please check the "Website Server" window for error messages.
pause
exit /b 1

:server_ready
echo Server is ready. Opening frontend and admin pages...
start "" http://localhost:5173/
start "" http://localhost:5173/admin
