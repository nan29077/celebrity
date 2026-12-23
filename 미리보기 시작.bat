@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
title 크레비오 미리보기 시작
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo 크레비오 실행에는 Node.js 24 이상이 필요합니다.
  goto error
)
if not exist "node_modules\next\package.json" (
  echo 처음 실행할 때 필요한 패키지를 설치합니다.
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto error
)
node scripts\preview.mjs start
if errorlevel 1 goto error
if /i not "%~1"=="--no-browser" start "" "http://localhost:3070/"
exit /b 0
:error
echo 미리보기를 시작하지 못했습니다. 위 안내를 확인해 주세요.
pause
exit /b 1
