@echo off
cd /d %~dp0backend
call venv\Scripts\activate
set GROQ_API_KEY=%GROQ_API_KEY%
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
