@echo off
setlocal enabledelayedexpansion

echo.
echo ============================================
echo     Hinglish Caption AI
echo ============================================
echo.

:: Load API key from .env if not set
if "%GROQ_API_KEY%"=="" (
  if exist backend\.env (
    for /f "tokens=1,2 delims==" %%a in (backend\.env) do (
      if "%%a"=="GROQ_API_KEY" set GROQ_API_KEY=%%b
    )
  )
)

:: Ask for key if still not set
if "%GROQ_API_KEY%"=="" (
  set /p GROQ_API_KEY="Paste your Groq API key (console.groq.com): "
  echo GROQ_API_KEY=!GROQ_API_KEY!> backend\.env
  echo Key saved - won't ask again!
  echo.
)

:: First time setup
if not exist backend\venv (
  echo [First time] Installing dependencies - this only runs once...
  echo.
  cd backend
  python -m venv venv
  call venv\Scripts\activate.bat
  python -m pip install --upgrade pip setuptools wheel
  pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu118
  pip install -r requirements.txt
  cd ..
  cd frontend
  call npm install
  cd ..
  echo.
  echo Setup done! Launching...
  echo.
)

:: Start backend in its own window (stays open)
start "Hinglish Backend" cmd /k "cd /d %~dp0backend && call venv\Scripts\activate && set GROQ_API_KEY=%GROQ_API_KEY% && uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

:: Wait for backend to be ready
echo Waiting for backend to start...
timeout /t 5 /nobreak >nul

:: Start frontend in its own window (stays open)
start "Hinglish Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

timeout /t 3 /nobreak >nul

:: Open browser
start http://localhost:5173

echo.
echo ============================================
echo   Both servers are running in their own
echo   windows. Close those windows to stop.
echo ============================================
echo.
echo You can close THIS window now.
pause
