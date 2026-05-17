import logging
import os
import re
import shutil
import subprocess
import uuid

from groq import Groq
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from faster_whisper import WhisperModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Groq client — lazy so missing key gives a clear error at request time
def get_groq_client():
    key = os.environ.get("GROQ_API_KEY", "")
    if not key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY is not set.")
    return Groq(api_key=key)

UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "uploads")
OUTPUTS_DIR = os.path.join(os.path.dirname(__file__), "outputs")
os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(OUTPUTS_DIR, exist_ok=True)

# Whisper — lazy load with proper GPU diagnostics
_whisper_model = None

def get_whisper_model():
    global _whisper_model

    if _whisper_model is None:
        import torch

        cuda_available = torch.cuda.is_available()
        logger.info(f"CUDA Available: {cuda_available}")

        if cuda_available:
            try:
                logger.info(f"GPU Detected: {torch.cuda.get_device_name(0)}")
            except Exception:
                logger.warning("GPU detected but device name could not be read.")

        try:
            if not cuda_available:
                raise RuntimeError("PyTorch CUDA is unavailable. Install CUDA-enabled torch.")

            logger.info("Loading Whisper on NVIDIA GPU...")
            _whisper_model = WhisperModel(
                "medium",
                device="cuda",
                device_index=0,
                compute_type="int8_float16",
            )

            logger.info("Whisper loaded on GPU ✅")

        except Exception as e:
            logger.exception(f"CUDA initialization failed: {e}")
            logger.warning("Falling back to CPU mode...")

            _whisper_model = WhisperModel(
                "medium",
                device="cpu",
                compute_type="int8",
            )

            logger.info("Whisper loaded on CPU ✅")

    return _whisper_model


# ── Helpers ──────────────────────────────────────────────────────────────────

def format_srt_time(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    ms = int((seconds - int(seconds)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_srt(segments: list) -> str:
    lines = []
    for i, seg in enumerate(segments, 1):
        lines.append(str(i))
        lines.append(f"{format_srt_time(seg['start'])} --> {format_srt_time(seg['end'])}")
        lines.append(seg["text"])
        lines.append("")
    return "\n".join(lines)


MOOD_PROMPTS = {
    "funny":        "Make it hilariously funny with Hinglish slang and sarcasm.",
    "emotional":    "Make it heartfelt and emotional, using soft Hinglish words that touch the soul.",
    "romantic":     "Make it romantic and shayari-flavored, sweet Hinglish with love.",
    "motivational": "Make it powerful and motivational, like a gym bro pep-talk in Hinglish.",
    "savage":       "Make it brutally savage and roast-style in Hinglish, no mercy.",
    "chill":        "Keep it super chill and laid-back, casual Hinglish vibes.",
}

EMOJI_INSTRUCTIONS = {
    "none":     "Do not add any emojis.",
    "minimal":  "Add 1 emoji per caption only if it really fits.",
    "moderate": "Add 1-2 emojis per caption that match the mood.",
    "heavy":    "Add 3-4 emojis per caption, make it very expressive.",
}


def rewrite_hinglish(segments: list, mood: str, emoji_density: str) -> list:
    mood_instruction = MOOD_PROMPTS.get(mood, MOOD_PROMPTS["funny"])
    emoji_instruction = EMOJI_INSTRUCTIONS.get(emoji_density, EMOJI_INSTRUCTIONS["moderate"])
    numbered = "\n".join(f"{i+1}. {seg['text'].strip()}" for i, seg in enumerate(segments))

    system_prompt = (
        "You are a Hinglish caption writer for Indian social media videos. "
        "Hinglish is a natural mix of Hindi (in Roman script) and English — the way Indians actually speak. "
        "Rewrite each caption in natural Hinglish. Keep the meaning but make it sound desi and fun. "
        f"{mood_instruction} {emoji_instruction} "
        "Return ONLY a numbered list matching the input format (1. caption, 2. caption, ...). "
        "Do not add explanations, headers, or extra text."
    )

    response = get_groq_client().chat.completions.create(
        model="llama3-70b-8192",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Rewrite these captions:\n\n{numbered}"},
        ],
        temperature=0.7,
        max_tokens=2048,
    )

    response_text = response.choices[0].message.content.strip()
    rewritten = [dict(seg) for seg in segments]
    for line in response_text.splitlines():
        match = re.match(r"^(\d+)\.\s+(.+)$", line.strip())
        if match:
            idx = int(match.group(1)) - 1
            if 0 <= idx < len(rewritten):
                rewritten[idx]["text"] = match.group(2).strip()
    return rewritten


POSITION_MAP = {
    "top":    "Alignment=8,MarginV=20",
    "center": "Alignment=5,MarginV=0",
    "bottom": "Alignment=2,MarginV=30",
}


def burn_captions(video_path, srt_path, output_path, font_name, font_size, font_color, bg_style, position):
    hex_color = font_color.lstrip("#")
    if len(hex_color) == 6:
        r, g, b = hex_color[0:2], hex_color[2:4], hex_color[4:6]
        ffmpeg_color = f"&H00{b}{g}{r}"
    else:
        ffmpeg_color = "&H00FFFFFF"

    if bg_style == "black":
        box_style = "BorderStyle=3,BackColour=&H99000000,Outline=0,Shadow=0"
    elif bg_style == "white":
        box_style = "BorderStyle=3,BackColour=&H99FFFFFF,Outline=0,Shadow=0"
        ffmpeg_color = "&H00000000"
    elif bg_style == "blur":
        box_style = "BorderStyle=3,BackColour=&H66000000,Outline=0,Shadow=0"
    else:
        box_style = "BorderStyle=1,Outline=2,Shadow=1,OutlineColour=&H00000000"

    align_style = POSITION_MAP.get(position, POSITION_MAP["bottom"])
    style = f"FontName={font_name},FontSize={font_size},PrimaryColour={ffmpeg_color},{box_style},{align_style}"

    # Windows-safe SRT path escaping for FFmpeg subtitles filter
    escaped_srt = srt_path.replace("\\", "/")
    drive, rest = os.path.splitdrive(escaped_srt)
    if drive:
        escaped_srt = drive.replace(":", "\\:") + rest

    subtitles_filter = f"subtitles='{escaped_srt}':force_style='{style}'"

    cmd = ["ffmpeg", "-y", "-i", video_path, "-vf", subtitles_filter, "-c:a", "copy", "-preset", "fast", output_path]
    logger.info(f"Running FFmpeg: {' '.join(cmd)}")

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        logger.error(f"FFmpeg stderr: {result.stderr}")
        raise RuntimeError(f"FFmpeg error: {result.stderr[-1000:]}")


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/")
def home():
    return {"status": "ok"}


@app.post("/api/process")
async def process_video(
    video: UploadFile = File(...),
    mood: str = Form("funny"),
    emoji_density: str = Form("moderate"),
    font_name: str = Form("Arial"),
    font_size: int = Form(22),
    font_color: str = Form("#ffffff"),
    bg_style: str = Form("black"),
    position: str = Form("bottom"),
):
    job_id = uuid.uuid4().hex
    suffix = os.path.splitext(video.filename or "video.mp4")[-1] or ".mp4"
    upload_path = os.path.join(UPLOADS_DIR, f"{job_id}{suffix}")
    output_path = os.path.join(OUTPUTS_DIR, f"{job_id}_captioned{suffix}")
    srt_path = os.path.join(UPLOADS_DIR, f"{job_id}.srt")

    try:
        logger.info(f"Job {job_id}: saving upload...")
        with open(upload_path, "wb") as f:
            shutil.copyfileobj(video.file, f)

        logger.info(f"Job {job_id}: transcribing...")
        try:
            raw_segments_gen, info = get_whisper_model().transcribe(upload_path, beam_size=5)
            raw_segments = [
                {"start": seg.start, "end": seg.end, "text": seg.text.strip()}
                for seg in raw_segments_gen if seg.text.strip()
            ]
        except RuntimeError as cuda_err:
            if "cublas" in str(cuda_err).lower() or "cuda" in str(cuda_err).lower():
                logger.warning(f"CUDA failed during transcribe, switching to CPU permanently...")
                global _whisper_model
                _whisper_model = WhisperModel("medium", device="cpu", compute_type="int8")
                raw_segments_gen, info = _whisper_model.transcribe(upload_path, beam_size=5)
                raw_segments = [
                    {"start": seg.start, "end": seg.end, "text": seg.text.strip()}
                    for seg in raw_segments_gen if seg.text.strip()
                ]
            else:
                raise
        logger.info(f"Job {job_id}: got {len(raw_segments)} segments, lang={info.language}")

        if not raw_segments:
            raise HTTPException(status_code=422, detail="No speech detected in video.")

        logger.info(f"Job {job_id}: rewriting in Hinglish via Groq...")
        hinglish_segments = rewrite_hinglish(raw_segments, mood, emoji_density)

        logger.info(f"Job {job_id}: writing SRT...")
        srt_content = build_srt(hinglish_segments)
        with open(srt_path, "w", encoding="utf-8") as f:
            f.write(srt_content)

        logger.info(f"Job {job_id}: burning captions with FFmpeg...")
        burn_captions(upload_path, srt_path, output_path, font_name, font_size, font_color, bg_style, position)

        logger.info(f"Job {job_id}: done ✅")
        return {
            "language": info.language,
            "segments": hinglish_segments,
            "srt": srt_content,
            "download_url": f"/api/download/{job_id}_captioned{suffix}",
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Job {job_id} failed")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        for path in [upload_path, srt_path]:
            try:
                if os.path.exists(path):
                    os.remove(path)
            except OSError:
                pass


@app.get("/api/download/{filename}")
def download_video(filename: str):
    filename = os.path.basename(filename)
    file_path = os.path.join(OUTPUTS_DIR, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(file_path, media_type="video/mp4", filename=filename)
