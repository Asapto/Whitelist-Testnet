@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Installez Node.js 24.15 ou plus puis relancez cet apercu.
  pause
  exit /b 1
)
node tools\launch-preview.cjs --open
if errorlevel 1 pause
