#!/bin/bash
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║     Hinglish Caption AI                  ║"
echo "╚══════════════════════════════════════════╝"
echo ""

check_cmd() {
  if ! command -v "$1" &>/dev/null; then
    echo "❌ '$1' not found. $2"; exit 1
  fi
}
check_cmd python3 "Install from https://python.org"
check_cmd node    "Install from https://nodejs.org"
check_cmd ffmpeg  "brew install ffmpeg  OR  sudo apt install ffmpeg"

# Load saved key or ask once
if [ -z "$GROQ_API_KEY" ] && [ -f backend/.env ]; then
  export GROQ_API_KEY=$(grep GROQ_API_KEY backend/.env | cut -d= -f2)
fi
if [ -z "$GROQ_API_KEY" ]; then
  read -rp "🔑 Paste your Groq API key (console.groq.com): " key
  export GROQ_API_KEY="$key"
  echo "GROQ_API_KEY=$key" > backend/.env
  echo "   ✅ Key saved — won't ask again"
fi
echo "   ✅ Groq API key loaded"
echo ""

# First-time setup only
if [ ! -d "backend/venv" ]; then
  echo "📦 First-time setup — installing dependencies (once only)..."
  cd backend
  python3 -m venv venv
  source venv/bin/activate
  pip install --quiet --upgrade pip
  pip install --quiet torch torchaudio --index-url https://download.pytorch.org/whl/cu118
  pip install --quiet -r requirements.txt
  cd ..
  cd frontend && npm install --silent && cd ..
  echo "✅ Setup complete! Future starts will be instant."
  echo ""
else
  echo "   ✅ Dependencies already installed. Skipping setup."
  echo ""
  source backend/venv/bin/activate
fi

echo "🚀 Starting servers..."

cd backend
GROQ_API_KEY="$GROQ_API_KEY" uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
cd ..

sleep 2
cd frontend && npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║  ✅ http://localhost:5173                 ║"
echo "║  Press Ctrl+C to stop                    ║"
echo "╚══════════════════════════════════════════╝"

sleep 2
open "http://localhost:5173" 2>/dev/null || xdg-open "http://localhost:5173" 2>/dev/null || true

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
