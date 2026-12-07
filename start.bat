@echo off
chcp 65001 >nul
title jasoseo-agent server
cd /d "%~dp0"

set "PY=.venv\Scripts\python.exe"

rem --- 1) 가상환경이 없으면 생성 ---
if not exist "%PY%" (
  echo [setup] .venv 가 없어 새로 만듭니다...
  python -m venv .venv
  if errorlevel 1 (
    echo [error] Python 이 설치되어 있지 않거나 PATH 에 없습니다. https://www.python.org 에서 설치해 주세요.
    pause
    exit /b 1
  )
)

rem --- 2) 패키지가 없으면 설치 ---
"%PY%" -c "import fastapi, uvicorn, playwright, supabase, bs4, dotenv, requests, google.genai" >nul 2>&1
if errorlevel 1 (
  echo [setup] 패키지를 설치합니다 (처음 한 번만, 몇 분 걸릴 수 있어요)...
  "%PY%" -m pip install --upgrade pip
  "%PY%" -m pip install -r requirements.txt
  if errorlevel 1 (
    echo [error] 패키지 설치에 실패했습니다. 위 메시지를 확인해 주세요.
    pause
    exit /b 1
  )
)

rem --- 3) Playwright 브라우저(Chromium) 설치 - 처음 한 번만 ---
if not exist ".venv\.chromium_ok" (
  echo [setup] Chromium 을 설치합니다 (처음 한 번만)...
  "%PY%" -m playwright install chromium
  if errorlevel 1 (
    echo [error] Chromium 설치에 실패했습니다.
    pause
    exit /b 1
  )
  echo ok> ".venv\.chromium_ok"
)

if not exist ".env" (
  echo [warn] .env 파일이 없습니다. .env.example 을 복사해 .env 로 만들고 키를 채워 주세요.
)

rem --- 4) 서버가 뜰 시간을 준 뒤 웹 화면을 자동으로 엽니다 ---
start "" /min powershell -NoProfile -Command "Start-Sleep 5; Start-Process '%~dp0index.html'"

echo.
echo ===== 서버 시작: http://localhost:8000  (끄려면 이 창을 닫거나 Ctrl+C) =====
echo.
"%PY%" agent.py

echo.
echo [서버가 종료되었습니다]
pause
