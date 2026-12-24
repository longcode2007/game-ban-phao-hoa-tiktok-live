"""
Bộ tổng hợp giọng nói MC Tiếng Việt Bản Địa Chuẩn Studio:
- 6 giọng Việt bản địa chạy trực tiếp trên máy (Piper ONNX — không ngọng Tây, không rớt mạng):
  + piper:ngoclan  (Nữ Việt chuẩn studio - speaker 0)
  + piper:minhanh  (Nữ Việt trẻ trung hoạt náo - speaker 1)
  + piper:quanghuy (Nam Việt trầm ấm tự nhiên - speaker 2)
  + piper:thuha    (Nữ Việt truyền cảm sân khấu - speaker 3)
  + piper:yennhi   (Nữ Việt tươi vui dễ thương - speaker 4)
  + piper:tramvang (Nam Miền Bắc trầm vang đại lễ)
- Dự phòng & mở rộng: Microsoft Edge Neural Tiếng Việt (vi-VN-HoaiMyNeural / vi-VN-NamMinhNeural) & Google Vi.
"""
import asyncio
import collections
import io
import os
import re
import threading
import urllib.parse
import urllib.request
import wave

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(ROOT_DIR, "models")

try:
    from piper_tts.voice import PiperVoice
    from piper_tts.config import SynthesisConfig
    HAS_PIPER = True
except Exception:
    try:
        from piper.voice import PiperVoice
        from piper.config import SynthesisConfig
        HAS_PIPER = True
    except Exception:
        HAS_PIPER = False

try:
    import edge_tts
    HAS_EDGE_TTS = True
except Exception:
    HAS_EDGE_TTS = False

PIPER_SPEAKERS = {
    "piper:ngoclan":  ("vi_VN-5speakers.onnx", 0),
    "piper:minhanh":  ("vi_VN-5speakers.onnx", 1),
    "piper:quanghuy": ("vi_VN-5speakers.onnx", 2),
    "piper:thuha":    ("vi_VN-5speakers.onnx", 3),
    "piper:yennhi":   ("vi_VN-5speakers.onnx", 4),
    "piper:tramvang": ("vi_VN-tramvang.onnx", None),
}

_PIPER_LOCK = threading.Lock()
_PIPER_MODELS = {}
_CACHE = collections.OrderedDict()
_CACHE_MAX = 200
_CACHE_LOCK = threading.Lock()

# Loại bỏ emoji & ký tự đặc biệt để đọc tiếng Việt tự nhiên, không vấp
_CLEAN_RE = re.compile(r"[^\w\sÀ-ỹà-ỹ.,!?;:%\-/()]+", re.UNICODE)


def clean_text_for_tts(text: str) -> str:
    s = str(text or "").strip()[:280]
    s = _CLEAN_RE.sub(" ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _cache_get(key):
    with _CACHE_LOCK:
        val = _CACHE.get(key)
        if val is not None:
            _CACHE.move_to_end(key)
        return val


def _cache_put(key, val):
    if not val or not val[0]:
        return
    with _CACHE_LOCK:
        _CACHE[key] = val
        _CACHE.move_to_end(key)
        while len(_CACHE) > _CACHE_MAX:
            _CACHE.popitem(last=False)


def _get_piper_model(filename: str):
    if not HAS_PIPER:
        return None
    path = os.path.join(MODELS_DIR, filename)
    if not os.path.exists(path):
        return None
    with _PIPER_LOCK:
        m = _PIPER_MODELS.get(filename)
        if m is None:
            m = PiperVoice.load(path)
            _PIPER_MODELS[filename] = m
        return m


def has_piper_models() -> bool:
    if not HAS_PIPER:
        return False
    return os.path.exists(os.path.join(MODELS_DIR, "vi_VN-5speakers.onnx"))


def warmup():
    """Nạp sẵn model giọng Việt vào RAM để câu đầu tiên đọc tức thì."""
    if not HAS_PIPER:
        return
    for fn in ("vi_VN-5speakers.onnx", "vi_VN-tramvang.onnx"):
        try:
            _get_piper_model(fn)
        except Exception as exc:
            print(f"[VietTTS] Không nạp được {fn}: {exc}", flush=True)


def _synth_piper(text: str, voice_key: str, rate_num: float) -> bytes:
    spec = PIPER_SPEAKERS.get(voice_key) or PIPER_SPEAKERS["piper:ngoclan"]
    filename, sid = spec
    model = _get_piper_model(filename)
    if model is None:
        return b""
    length_scale = max(0.72, min(1.38, 1.0 / max(0.65, float(rate_num or 1.0))))
    syn_cfg = SynthesisConfig(
        speaker_id=sid,
        length_scale=length_scale,
        noise_scale=0.62,
        noise_w_scale=0.78,
        normalize_audio=True,
        sentence_silence=0.12,
    )
    buf = io.BytesIO()
    with _PIPER_LOCK:
        with wave.open(buf, "wb") as wf:
            model.synthesize_wav(text, wf, syn_config=syn_cfg)
    return buf.getvalue()


async def _edge_synth_once(text: str, voice: str, rate: str) -> bytes:
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    buf = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            buf.extend(chunk["data"])
    return bytes(buf)


def _synth_edge_vn(text: str, voice: str, rate_num: float) -> bytes:
    if not HAS_EDGE_TTS:
        return b""
    real_voice = voice if voice in ("vi-VN-HoaiMyNeural", "vi-VN-NamMinhNeural") else "vi-VN-HoaiMyNeural"
    pct_rate = max(-30, min(50, int(round((float(rate_num) - 1.0) * 100))))
    rate_str = f"{pct_rate:+d}%"

    async def _run():
        for _ in range(2):
            try:
                data = await asyncio.wait_for(_edge_synth_once(text, real_voice, rate_str), timeout=5.5)
                if len(data) > 256:
                    return data
            except Exception:
                await asyncio.sleep(0.1)
        return b""

    try:
        return asyncio.run(_run())
    except Exception:
        return b""


def _google_tts_vi(text: str) -> bytes:
    q = urllib.parse.quote(text[:200])
    url = f"https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q={q}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.read(2 * 1024 * 1024)


def synth_tts(text: str, voice: str = "piper:ngoclan", rate_num: float = 1.02, pitch_num: float = 1.0) -> tuple[bytes, str]:
    clean = clean_text_for_tts(text)
    if not clean:
        return b"", "audio/wav"

    v = str(voice or "piper:ngoclan").strip()
    r_key = round(float(rate_num or 1.02), 2)
    ckey = (v, r_key, clean)
    cached = _cache_get(ckey)
    if cached:
        return cached

    data, mime = b"", "audio/wav"

    # 1. Giọng Việt Bản Địa Piper ONNX (ưu tiên hàng đầu: siêu nhanh, 100% giọng Việt thật)
    if v in PIPER_SPEAKERS:
        try:
            data = _synth_piper(clean, v, r_key)
            mime = "audio/wav"
        except Exception as exc:
            print(f"[VietTTS] Lỗi Piper {v}: {exc}", flush=True)
            data = b""
        if len(data) <= 256:
            # Nếu máy khác chưa tải file model cục bộ, fallback về giọng Việt Edge rồi Google
            edge_fb = "vi-VN-NamMinhNeural" if v in ("piper:quanghuy", "piper:tramvang") else "vi-VN-HoaiMyNeural"
            data = _synth_edge_vn(clean, edge_fb, r_key)
            mime = "audio/mpeg"

    # 2. Giọng Microsoft Neural Tiếng Việt (nếu rớt mạng/NoAudioReceived → tự chuyển về Piper Việt cùng giới tính, KHÔNG dùng giọng Tây!)
    elif v in ("vi-VN-HoaiMyNeural", "vi-VN-NamMinhNeural"):
        data = _synth_edge_vn(clean, v, r_key)
        mime = "audio/mpeg"
        if len(data) <= 256:
            piper_fb = "piper:quanghuy" if "Nam" in v else "piper:ngoclan"
            try:
                data = _synth_piper(clean, piper_fb, r_key)
                mime = "audio/wav"
            except Exception:
                data = b""

    # 3. Google Tiếng Việt dự phòng
    if len(data) <= 256:
        try:
            data = _google_tts_vi(clean)
            mime = "audio/mpeg"
        except Exception:
            data = b""

    if len(data) > 256:
        _cache_put(ckey, (data, mime))
    return data, mime
