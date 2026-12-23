@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
title 크레비오 미리보기 종료
node scripts\preview.mjs stop
if errorlevel 1 (
  echo 미리보기 종료 중 문제가 발생했습니다.
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul 2>&1
exit /b 0
