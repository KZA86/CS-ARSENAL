@echo off
cd /d "%~dp0"
rem Cria o atalho com o logo uma vez por pasta; se for apagado, nao volta.
set "atalho="
if exist local\atalho.txt set /p atalho=<local\atalho.txt
if not [%atalho%]==["%cd%"] (
  if not exist local md local
  powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Arsenal CS2.lnk'); $s.TargetPath=$pwd.Path+'\Arsenal.cmd'; $s.WorkingDirectory=$pwd.Path; $s.IconLocation=$pwd.Path+'\arsenal.ico'; $s.WindowStyle=7; $s.Save()" && >local\atalho.txt echo "%cd%"
)
curl.exe -fsS --max-time 2 http://127.0.0.1:4178/ -o NUL 2>nul
if errorlevel 1 (
  start "Arsenal - servidor local" /min node server.cjs
  timeout /t 2 /nobreak >nul
)
start "" http://127.0.0.1:4178/
