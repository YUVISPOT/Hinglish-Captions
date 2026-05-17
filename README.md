# 🎬 Hinglish Caption AI

Auto-generate **Hinglish captions** on any video using:
- 🎙️ **faster-whisper** — GPU-accelerated speech-to-text (RTX 2050)
- 🤖 **Groq AI (llama3-70b)** — rewrites captions in natural Hinglish + emoji
- 🎬 **FFmpeg** — burns styled captions into the video

---

## ⚡ Quick Start

### Step 1 — Install prerequisites

| Tool | Windows |
|------|---------|
| **Python 3.10+** | [python.org](https://python.org) |
| **Node.js 18+** | [nodejs.org](https://nodejs.org) |
| **FFmpeg** | `winget install ffmpeg` |
| **CUDA 11.8** | [developer.nvidia.com/cuda-11-8-0-download-archive](https://developer.nvidia.com/cuda-11-8-0-download-archive) |

> Your RTX 2050 supports CUDA 11.8. The setup script installs the correct PyTorch build automatically.

### Step 2 — Get your Groq API key

Sign up free at [console.groq.com](https://console.groq.com) and copy your API key.

### Step 3 — Run!

**Windows:**
```
Double-click start.bat
```

**Mac / Linux:**
```bash
chmod +x start.sh
./start.sh
```

The script will:
1. Ask for your Groq API key (first time only)
2. Install PyTorch with CUDA 11.8 support for your RTX 2050
3. Install all Python + Node dependencies
4. Start both servers
5. Open the app at **http://localhost:5173**

---

## 🎛️ How to Use

1. **Drop your video** (MP4, MOV, AVI, MKV) into the app
2. **Choose a mood** — Funny, Emotional, Romantic, Motivational, Savage, Chill
3. **Customize the style** — font, size, color, position, background, emoji density
4. **Click "Generate Hinglish Captions"**
5. **Download** the video with captions burned in

---

## 🏗️ Architecture

```
Video Upload
     │
     ▼
faster-whisper (RTX 2050 GPU) → transcribes speech → segments with timestamps
     │
     ▼
Groq API (llama3-70b) → rewrites each segment in Hinglish + adds emoji per mood
     │
     ▼
SRT subtitle file generated
     │
     ▼
FFmpeg burns subtitles into video (custom font/color/position/box)
     │
     ▼
Download captioned video
```

---

## ⚙️ Configuration

### Whisper model quality
In `backend/main.py`:
```python
whisper_model = WhisperModel("medium", device="cuda", compute_type="float16")
# Options: "tiny", "base", "small", "medium", "large-v2"
# Your RTX 2050 (4GB VRAM) handles up to "medium" comfortably
# Use "small" if you get out-of-memory errors
```

### Port configuration
- Backend: port 8000 (change in `start.sh` / `start.bat`)
- Frontend: port 5173 (change in `vite.config.js`)

---

## 📁 Project Structure

```
hinglish-captions/
├── backend/
│   ├── main.py          # FastAPI — Whisper, Groq, FFmpeg pipeline
│   ├── requirements.txt # Python dependencies
│   ├── uploads/         # Temp uploaded videos (auto-cleaned)
│   └── outputs/         # Processed videos with captions
├── frontend/
│   ├── src/
│   │   ├── App.jsx      # Main React UI
│   │   └── main.jsx     # Entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── start.sh             # Mac/Linux launcher
├── start.bat            # Windows launcher
└── README.md
```

---

## 🐛 Troubleshooting

**CUDA out of memory:** Switch to `"small"` model in `main.py`. The RTX 2050 has 4GB VRAM — `medium` uses ~2.5GB, `large-v2` needs ~5GB (too much).

**CUDA not detected:** Make sure CUDA 11.8 drivers are installed. Run `nvidia-smi` to verify.

**FFmpeg not found:** Make sure `ffmpeg` is in your PATH. Test: `ffmpeg -version`

**No captions on video:** `Arial` font is always available as a safe fallback.

**Groq API error:** Check your key at [console.groq.com](https://console.groq.com). Free tier has generous limits.
