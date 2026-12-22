@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Download the LTS version from https://nodejs.org/
  pause
  exit /b 1
)
if exist Midnight-Slide.html (
  node.exe server.cjs
) else (
  node.exe ..\scripts\build.cjs && node.exe ..\dist\server.cjs
)
if errorlevel 1 pause
popd
