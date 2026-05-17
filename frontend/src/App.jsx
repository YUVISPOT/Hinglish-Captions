import { useState, useRef, useCallback } from "react";

const FONTS = [
  { label: "Impact", value: "Impact" },
  { label: "Arial Bold", value: "Arial Bold" },
  { label: "Comic Sans", value: "Comic Sans MS" },
  { label: "Georgia", value: "Georgia" },
  { label: "Courier New", value: "Courier New" },
  { label: "Trebuchet MS", value: "Trebuchet MS" },
];

const MOODS = [
  { label: "😂 Funny", value: "funny" },
  { label: "😢 Emotional", value: "emotional" },
  { label: "😍 Romantic", value: "romantic" },
  { label: "💪 Motivational", value: "motivational" },
  { label: "🔥 Savage", value: "savage" },
  { label: "😎 Chill", value: "chill" },
];

const EMOJI_OPTS = [
  { label: "None", value: "none" },
  { label: "Minimal", value: "minimal" },
  { label: "Moderate", value: "moderate" },
  { label: "Heavy", value: "heavy" },
];

const BG_STYLES = [
  { label: "Dark Box", value: "black" },
  { label: "Light Box", value: "white" },
  { label: "Frosted", value: "blur" },
  { label: "None", value: "none" },
];

const POSITIONS = [
  { label: "Top", value: "top" },
  { label: "Center", value: "center" },
  { label: "Bottom", value: "bottom" },
];

const COLORS = ["#ffffff", "#FFD700", "#FF6B6B", "#4ECDC4", "#FF69B4", "#00FF88", "#000000"];

export default function App() {
  const [file, setFile] = useState(null);
  const [videoURL, setVideoURL] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | processing | done | error
  const [progress, setProgress] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);

  // Style options
  const [mood, setMood] = useState("funny");
  const [emoji, setEmoji] = useState("moderate");
  const [fontName, setFontName] = useState("Impact");
  const [fontSize, setFontSize] = useState(22);
  const [fontColor, setFontColor] = useState("#ffffff");
  const [bgStyle, setBgStyle] = useState("black");
  const [position, setPosition] = useState("bottom");

  const fileInputRef = useRef();

  const handleFile = (f) => {
    if (!f || !f.type.startsWith("video/")) return;
    setFile(f);
    setVideoURL(URL.createObjectURL(f));
    setResult(null);
    setStatus("idle");
  };

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  }, []);

  const onDragOver = (e) => { e.preventDefault(); setDragging(true); };
  const onDragLeave = () => setDragging(false);

  const processVideo = async () => {
    if (!file) return;
    setStatus("processing");
    setErrorMsg("");
    setResult(null);

    const steps = [
      "🎙️ Extracting audio from video...",
      "🧠 Transcribing speech with Whisper AI...",
      "✍️ Rewriting captions in Hinglish...",
      "🎬 Burning captions into video with FFmpeg...",
    ];
    let stepIdx = 0;
    setProgress(steps[stepIdx]);
    const stepInterval = setInterval(() => {
      stepIdx = Math.min(stepIdx + 1, steps.length - 1);
      setProgress(steps[stepIdx]);
    }, 6000);

    try {
      const form = new FormData();
      form.append("video", file, file.name);
      form.append("mood", mood);
      form.append("emoji_density", emoji);
      form.append("font_name", fontName);
      form.append("font_size", fontSize);
      form.append("font_color", fontColor);
      form.append("bg_style", bgStyle);
      form.append("position", position);

      const res = await fetch("/api/process", {
        method: "POST",
        body: form,
      });

      clearInterval(stepInterval);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Processing failed");
      }

      const data = await res.json();
      setResult(data);
      setStatus("done");
    } catch (e) {
      clearInterval(stepInterval);
      setErrorMsg(e.message);
      setStatus("error");
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#f0ede8", fontFamily: "'Syne', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <header style={{ borderBottom: "1px solid #1e1e2e", padding: "1.25rem 2rem", display: "flex", alignItems: "center", gap: "14px" }}>
        <div style={{ width: 38, height: 38, background: "linear-gradient(135deg, #FF6B6B, #FFD700)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🎬</div>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>Hinglish Caption AI</h1>
          <p style={{ fontSize: 12, color: "#888", margin: 0, fontFamily: "'Space Mono', monospace" }}>Auto-caption your videos in Hinglish</p>
        </div>
        <div style={{ marginLeft: "auto", background: "#12121c", border: "1px solid #2a2a3e", borderRadius: 8, padding: "6px 14px", fontSize: 12, color: "#888", fontFamily: "'Space Mono', monospace" }}>
          Whisper + Claude + FFmpeg
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "2rem 1.5rem", display: "grid", gridTemplateColumns: "1fr 320px", gap: "1.5rem" }}>

        {/* LEFT COLUMN */}
        <div>
          {/* Drop Zone */}
          <div
            onDrop={onDrop} onDragOver={onDragOver} onDragLeave={onDragLeave}
            onClick={() => !file && fileInputRef.current.click()}
            style={{
              border: `2px dashed ${dragging ? "#FFD700" : file ? "#FF6B6B" : "#2a2a3e"}`,
              borderRadius: 16,
              padding: "2rem",
              textAlign: "center",
              cursor: file ? "default" : "pointer",
              transition: "all 0.2s",
              background: dragging ? "rgba(255,215,0,0.04)" : "#0d0d18",
              marginBottom: "1.5rem",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <input ref={fileInputRef} type="file" accept="video/*" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
            {!file ? (
              <>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🎥</div>
                <p style={{ fontSize: 16, fontWeight: 600, margin: "0 0 6px" }}>Drop your video here</p>
                <p style={{ fontSize: 13, color: "#666", margin: 0 }}>MP4, MOV, AVI, MKV · up to 500MB</p>
              </>
            ) : (
              <div>
                <video src={videoURL} controls style={{ width: "100%", borderRadius: 10, maxHeight: 340, background: "#000" }} />
                <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: "#888" }}>📁 {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span>
                  <button onClick={() => { setFile(null); setVideoURL(null); setResult(null); setStatus("idle"); }}
                    style={{ background: "transparent", border: "1px solid #333", color: "#888", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontSize: 12 }}>
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Result */}
          {status === "done" && result && (
            <div style={{ background: "#0d0d18", border: "1px solid #1e1e2e", borderRadius: 16, padding: "1.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
                <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>✅ Captions Generated</h2>
                <a href={result.download_url} download
                  style={{ background: "linear-gradient(135deg, #FF6B6B, #FFD700)", color: "#000", fontWeight: 700, fontSize: 13, padding: "8px 18px", borderRadius: 10, textDecoration: "none" }}>
                  ⬇ Download Video
                </a>
              </div>

              <h3 style={{ fontSize: 13, color: "#888", fontFamily: "'Space Mono', monospace", marginBottom: 10, fontWeight: 400 }}>HINGLISH CAPTIONS</h3>
              <div style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                {result.segments.map((seg, i) => (
                  <div key={i} style={{ background: "#12121c", borderRadius: 8, padding: "8px 12px", display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 11, color: "#444", flexShrink: 0, paddingTop: 2 }}>
                      {formatTime(seg.start)}
                    </span>
                    <span style={{ fontSize: 14 }}>{seg.text}</span>
                  </div>
                ))}
              </div>

              <details style={{ marginTop: "1rem" }}>
                <summary style={{ fontSize: 13, color: "#666", cursor: "pointer" }}>View SRT file</summary>
                <pre style={{ marginTop: 8, background: "#080812", padding: "1rem", borderRadius: 8, fontSize: 11, overflowX: "auto", color: "#888", fontFamily: "'Space Mono', monospace" }}>
                  {result.srt}
                </pre>
              </details>
            </div>
          )}

          {status === "error" && (
            <div style={{ background: "#1a0808", border: "1px solid #5c1a1a", borderRadius: 12, padding: "1rem 1.25rem", color: "#ff8888", fontSize: 14 }}>
              ❌ {errorMsg}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN — Controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>

          {/* Mood */}
          <Panel title="🎭 Mood">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {MOODS.map(m => (
                <Chip key={m.value} active={mood === m.value} onClick={() => setMood(m.value)}>{m.label}</Chip>
              ))}
            </div>
          </Panel>

          {/* Emoji */}
          <Panel title="😄 Emoji Density">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {EMOJI_OPTS.map(e => (
                <Chip key={e.value} active={emoji === e.value} onClick={() => setEmoji(e.value)}>{e.label}</Chip>
              ))}
            </div>
          </Panel>

          {/* Font */}
          <Panel title="🔤 Font & Size">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {FONTS.map(f => (
                <Chip key={f.value} active={fontName === f.value} onClick={() => setFontName(f.value)} style={{ fontFamily: f.value }}>{f.label}</Chip>
              ))}
            </div>
            <label style={{ fontSize: 12, color: "#666", display: "flex", justifyContent: "space-between" }}>
              <span>Font size</span><span style={{ fontFamily: "'Space Mono', monospace" }}>{fontSize}px</span>
            </label>
            <input type="range" min={14} max={42} value={fontSize} step={1}
              onChange={e => setFontSize(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#FF6B6B", marginTop: 6 }} />
          </Panel>

          {/* Colors */}
          <Panel title="🎨 Text Color">
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              {COLORS.map(c => (
                <div key={c} onClick={() => setFontColor(c)}
                  style={{ width: 26, height: 26, borderRadius: "50%", background: c, border: `2px solid ${fontColor === c ? "#FF6B6B" : "#2a2a3e"}`, cursor: "pointer", outline: c === "#ffffff" || c === "#000000" ? "1px solid #444" : "none", transform: fontColor === c ? "scale(1.2)" : "scale(1)", transition: "all 0.15s" }} />
              ))}
              <input type="color" value={fontColor} onChange={e => setFontColor(e.target.value)}
                style={{ width: 26, height: 26, borderRadius: "50%", border: "1px solid #333", cursor: "pointer", padding: 1, background: "transparent" }} />
            </div>
          </Panel>

          {/* Background */}
          <Panel title="📦 Caption Box">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {BG_STYLES.map(b => (
                <Chip key={b.value} active={bgStyle === b.value} onClick={() => setBgStyle(b.value)}>{b.label}</Chip>
              ))}
            </div>
            <label style={{ fontSize: 12, color: "#666", marginBottom: 6, display: "block" }}>Position</label>
            <div style={{ display: "flex", gap: 6 }}>
              {POSITIONS.map(p => (
                <Chip key={p.value} active={position === p.value} onClick={() => setPosition(p.value)}>{p.label}</Chip>
              ))}
            </div>
          </Panel>

          {/* Action */}
          <button
            disabled={!file || status === "processing"}
            onClick={processVideo}
            style={{
              width: "100%", padding: "14px", border: "none", borderRadius: 12,
              background: !file || status === "processing" ? "#1e1e2e" : "linear-gradient(135deg, #FF6B6B, #FFD700)",
              color: !file || status === "processing" ? "#555" : "#000",
              fontWeight: 800, fontSize: 15, cursor: !file || status === "processing" ? "not-allowed" : "pointer",
              fontFamily: "'Syne', sans-serif", letterSpacing: "-0.01em", transition: "all 0.2s",
            }}
          >
            {status === "processing" ? "⏳ Processing..." : "✨ Generate Hinglish Captions"}
          </button>

          {status === "processing" && (
            <div style={{ background: "#0d0d18", border: "1px solid #1e1e2e", borderRadius: 12, padding: "1rem", textAlign: "center" }}>
              <div style={{ fontSize: 13, color: "#aaa", marginBottom: 8 }}>{progress}</div>
              <div style={{ height: 3, background: "#1e1e2e", borderRadius: 3, overflow: "hidden" }}>
                <div style={{ height: "100%", background: "linear-gradient(90deg, #FF6B6B, #FFD700)", width: "60%", animation: "slide 1.5s ease-in-out infinite alternate", borderRadius: 3 }} />
              </div>
              <style>{`@keyframes slide { from { margin-left: 0; width: 30%; } to { margin-left: 70%; width: 30%; } }`}</style>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div style={{ background: "#0d0d18", border: "1px solid #1e1e2e", borderRadius: 12, padding: "1rem" }}>
      <p style={{ fontSize: 12, fontWeight: 700, color: "#555", fontFamily: "'Space Mono', monospace", margin: "0 0 10px", letterSpacing: "0.05em" }}>{title}</p>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children, style = {} }) {
  return (
    <button onClick={onClick} style={{
      padding: "5px 12px", borderRadius: 20, fontSize: 12, cursor: "pointer",
      border: `1px solid ${active ? "#FF6B6B" : "#2a2a3e"}`,
      background: active ? "rgba(255,107,107,0.15)" : "transparent",
      color: active ? "#FF6B6B" : "#888",
      fontFamily: "'Syne', sans-serif", fontWeight: active ? 600 : 400,
      transition: "all 0.15s", ...style,
    }}>{children}</button>
  );
}

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}
