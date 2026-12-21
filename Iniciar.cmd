@echo off
cd /d "%~dp0"
curl.exe -fsS --max-time 2 http://127.0.0.1:4178/ -o NUL 2>nul
if errorlevel 1 (
  start "Arsenal - servidor local" /min node server.cjs
  timeout /t 2 /nobreak >nul
)
start "" http://127.0.0.1:4178/
