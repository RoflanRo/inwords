@echo off
chcp 65001 >nul
netstat -ano | findstr /r ":8765 .*LISTENING" >nul
if errorlevel 1 (
  start "" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
  timeout /t 1 /nobreak >nul
)
start "" http://localhost:8765/
