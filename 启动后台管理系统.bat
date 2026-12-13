@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting website server...
start "Website Server" cmd /k npm run dev:full
timeout /t 5 /nobreak >nul
echo Opening admin page...
start "" http://localhost:5173/admin
