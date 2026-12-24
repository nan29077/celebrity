@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
where cloudflared.exe >nul 2>&1
if errorlevel 1 (
  echo Cloudflare Tunnel이 필요합니다. cloudflared를 설치한 뒤 다시 실행해 주세요.
  echo winget install --id Cloudflare.cloudflared
  pause
  exit /b 1
)
call "미리보기 시작.bat" --no-browser
if errorlevel 1 exit /b 1
title 크레비오 외부 미리보기
echo.
echo 외부 접속을 확인하고 있습니다. 연결이 되면 공유 주소가 표시됩니다.
echo 테스트 로그인이 켜져 있으면 주소를 아는 누구나 최고관리자로 로그인할 수 있습니다.
echo 신뢰하는 사람에게만 공유하고, 공유를 마치면 이 창을 닫으세요.
echo 창을 닫아도 로컬 미리보기는 계속 실행됩니다.
echo.
node scripts\preview.mjs tunnel
if errorlevel 1 (
  echo 외부 터널 연결이 종료됐습니다. 위 안내를 확인해 주세요.
  pause
  exit /b 1
)
