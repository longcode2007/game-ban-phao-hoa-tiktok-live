"""
Máy chủ cục bộ cho Game Pháo Hoa TikTok LIVE:
- Đồng bộ trực tiếp API Quà TikTok (/api/tiktok-gifts)
- Proxy ảnh Avatar TikTok để phác họa chân dung bằng hạt pháo hoa (/api/avatar-proxy)
- AI TTS Giọng Nam & Nữ Tiếng Việt chuẩn studio (Edge Neural + Google fallback + FPT.AI + nguồn ngoài) (/api/tts, /api/fpt-tts, /api/audio-proxy)
Chạy: python server.py
"""
import asyncio
import collections
import functools
import http.server
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8088"))
AVATAR_HOSTS = ("tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "muscdn.com", "ibytedtos.com")

sys.path.insert(0, os.path.join(ROOT, "bridge"))
import viet_tts
HAS_EDGE_TTS = viet_tts.HAS_EDGE_TTS

# Bộ nhớ đệm âm thanh TTS (tối đa 120 câu gần nhất) để câu lặp lại phát tức thì
TTS_CACHE = collections.OrderedDict()
TTS_CACHE_MAX = 120


def cache_get(key):
    val = TTS_CACHE.get(key)
    if val is not None:
        TTS_CACHE.move_to_end(key)
    return val


def cache_put(key, data):
    if not data:
        return
    TTS_CACHE[key] = data
    TTS_CACHE.move_to_end(key)
    while len(TTS_CACHE) > TTS_CACHE_MAX:
        TTS_CACHE.popitem(last=False)


def fetch_tiktok_gifts(room_id: str = "") -> list:
    url = "https://webcast.tiktok.com/webcast/gift/list/?aid=1988&app_name=tiktok_web&webcast_language=vi-VN"
    if room_id:
        url += f"&room_id={room_id}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
            "Referer": "https://www.tiktok.com/",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
    raw_gifts = (payload.get("data") or {}).get("gifts") or []
    out = []
    for g in raw_gifts:
        gid = g.get("id")
        name = g.get("name")
        coins = g.get("diamond_count") or 0
        imgs = (g.get("image") or {}).get("url_list") or (g.get("icon") or {}).get("url_list") or []
        if gid and name and coins > 0:
            out.append({
                "id": int(gid),
                "name": str(name),
                "diamond_count": int(coins),
                "img": imgs[0] if imgs else "",
            })
    return out


ALLOWED_EDGE_VOICES = {
    "vi-VN-HoaiMyNeural",
    "vi-VN-NamMinhNeural",
    "en-US-AvaMultilingualNeural",
    "en-US-EmmaMultilingualNeural",
    "en-US-AndrewMultilingualNeural",
    "en-US-BrianMultilingualNeural",
    "fr-FR-VivienneMultilingualNeural",
    "fr-FR-RemyMultilingualNeural",
}


async def _edge_tts_bytes(text: str, voice: str, rate: str, pitch: str) -> bytes:
    kw = {"text": text, "voice": voice, "rate": rate}
    if pitch and pitch != "+0Hz":
        kw["pitch"] = pitch
    comm = edge_tts.Communicate(**kw)
    buf = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            buf.extend(chunk["data"])
    return bytes(buf)


async def _edge_tts_reliable(text: str, voice: str, rate: str, pitch: str) -> bytes:
    for attempt in range(3):
        try:
            use_pitch = pitch if attempt == 0 else "+0Hz"
            data = await asyncio.wait_for(_edge_tts_bytes(text, voice, rate, use_pitch), timeout=7.5)
            if len(data) > 256:
                return data
        except Exception:
            await asyncio.sleep(0.15)
    is_male = ("Nam" in voice) or ("Andrew" in voice) or ("Brian" in voice) or ("Remy" in voice)
    hd_fb = "en-US-AndrewMultilingualNeural" if is_male else "en-US-AvaMultilingualNeural"
    if hd_fb != voice:
        try:
            data = await asyncio.wait_for(_edge_tts_bytes(text, hd_fb, rate, "+0Hz"), timeout=7.5)
            if len(data) > 256:
                return data
        except Exception:
            pass
    return b""


def google_tts_bytes(text: str, lang: str = "vi") -> bytes:
    q = urllib.parse.quote(text[:200])
    url = f"https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl={lang}&q={q}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.read(2 * 1024 * 1024)


def synth_ai_tts(text: str, voice: str, rate_num: float, pitch_num: float) -> bytes:
    text = text.strip()[:280]
    if not text:
        return b""
    pct_rate = max(-35, min(60, int(round((rate_num - 1.0) * 100))))
    hz_pitch = max(-18, min(18, int(round((pitch_num - 1.0) * 24))))
    if abs(hz_pitch) < 2:
        hz_pitch = 0
    rate_str = f"{pct_rate:+d}%"
    pitch_str = f"{hz_pitch:+d}Hz"
    ckey = (voice, rate_str, pitch_str, text)
    cached = cache_get(ckey)
    if cached:
        return cached

    data = b""
    if voice == "google:vi":
        data = google_tts_bytes(text, "vi")
    elif HAS_EDGE_TTS:
        real_voice = voice if voice in ALLOWED_EDGE_VOICES else "vi-VN-HoaiMyNeural"
        try:
            data = asyncio.run(_edge_tts_reliable(text, real_voice, rate_str, pitch_str))
        except Exception as exc:
            print(f"[TTS] Edge fallback sang Google: {exc}", flush=True)
            data = b""
        if len(data) <= 256:
            data = google_tts_bytes(text, "vi")
    else:
        data = google_tts_bytes(text, "vi")

    if data:
        cache_put(ckey, data)
    return data


def synth_fpt_tts(text: str, api_key: str, voice: str = "banmai", speed: int = 0) -> bytes:
    req = urllib.request.Request(
        "https://api.fpt.ai/hmi/tts/v5",
        data=text[:400].encode("utf-8"),
        headers={
            "api-key": api_key,
            "voice": voice or "banmai",
            "speed": str(max(-3, min(3, int(speed)))),
            "Content-Type": "text/plain; charset=utf-8",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        info = json.loads(resp.read().decode("utf-8", errors="ignore"))
    async_url = info.get("async")
    if not async_url:
        raise RuntimeError(info.get("message") or "FPT.AI không trả về URL âm thanh")
    # FPT.AI tạo file bất đồng bộ trong ~0.4–1.5s
    for _ in range(8):
        time.sleep(0.35)
        try:
            with urllib.request.urlopen(async_url, timeout=8) as r2:
                data = r2.read(4 * 1024 * 1024)
                if len(data) > 512:
                    return data
        except Exception:
            continue
    raise RuntimeError("Hết thời gian chờ file MP3 từ FPT.AI")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_audio(self, data: bytes, ctype="audio/mpeg"):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path.startswith("/api/fpt-tts"):
            try:
                length = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(min(length, 16384)).decode("utf-8", errors="ignore"))
                api_key = str(body.get("apiKey") or "").strip()
                text = str(body.get("text") or "").strip()
                voice = str(body.get("voice") or "banmai").strip()
                speed = int(body.get("speed") or 0)
                if not api_key or not text:
                    self.send_error(400, "Missing apiKey or text")
                    return
                data = synth_fpt_tts(text, api_key, voice, speed)
                self.send_audio(data, "audio/mpeg")
            except Exception as exc:
                self.send_json({"ok": False, "error": str(exc)}, 502)
            return
        self.send_error(404)

    def do_GET(self):
        if self.path.startswith("/api/tts-info"):
            self.send_json({"ok": True, "edgeTts": HAS_EDGE_TTS, "piperViet": viet_tts.has_piper_models()})
            return

        if self.path.startswith("/api/tts"):
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            text = (qs.get("text") or [""])[0].strip()
            voice = (qs.get("voice") or ["piper:ngoclan"])[0].strip()
            try:
                rate = float((qs.get("rate") or ["1.02"])[0])
                pitch = float((qs.get("pitch") or ["1.0"])[0])
            except ValueError:
                rate, pitch = 1.02, 1.0
            if not text:
                self.send_error(400, "Missing text")
                return
            try:
                data, mime = viet_tts.synth_tts(text, voice, rate, pitch)
                if not data:
                    self.send_error(502, "Empty TTS")
                    return
                self.send_audio(data, mime)
            except Exception as exc:
                self.send_json({"ok": False, "error": str(exc)}, 502)
            return

        if self.path.startswith("/api/audio-proxy"):
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            raw_url = (qs.get("url") or [""])[0].strip()
            try:
                u = urllib.parse.urlparse(raw_url)
                host = (u.hostname or "").lower()
                if u.scheme not in ("http", "https") or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
                    self.send_error(403, "URL not allowed")
                    return
                req = urllib.request.Request(raw_url, headers={"User-Agent": "Mozilla/5.0", "Accept": "audio/*,*/*"})
                with urllib.request.urlopen(req, timeout=12) as resp:
                    data = resp.read(5 * 1024 * 1024)
                    ctype = resp.headers.get("Content-Type", "audio/mpeg")
                self.send_audio(data, ctype)
            except Exception as exc:
                self.send_json({"ok": False, "error": str(exc)}, 502)
            return

        if self.path.startswith("/api/avatar-proxy"):
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            raw_url = (qs.get("url") or [""])[0]
            try:
                u = urllib.parse.urlparse(raw_url)
                host = (u.hostname or "").lower()
                if u.scheme not in ("http", "https") or not any(host == h or host.endswith("." + h) for h in AVATAR_HOSTS):
                    self.send_error(403, "Host not allowed")
                    return
                req = urllib.request.Request(raw_url, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.tiktok.com/"})
                with urllib.request.urlopen(req, timeout=8) as resp:
                    data = resp.read(2 * 1024 * 1024)
                    ctype = resp.headers.get("Content-Type", "image/jpeg")
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            except Exception:
                self.send_error(502, "Avatar fetch failed")
            return

        if self.path.startswith("/api/tiktok-gifts"):
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            room_id = (qs.get("room_id") or [""])[0].strip()
            try:
                gifts = fetch_tiktok_gifts(room_id)
                src = f"TikTok LIVE #{room_id}" if room_id else "TikTok Webcast API"
                self.send_json({"ok": True, "source": src, "gifts": gifts})
            except Exception as exc:
                self.send_json({"ok": False, "error": str(exc), "gifts": []})
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        try:
            sys.stdout.write(f"[HTTP] {self.address_string()} - {fmt % args}\n")
            sys.stdout.flush()
        except Exception:
            pass


class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    handler_cls = functools.partial(Handler, directory=ROOT)
    srv = Server((HOST, PORT), handler_cls)
    print(f"[Server] Dang chay tai http://{HOST}:{PORT} (EdgeTTS={HAS_EDGE_TTS})", flush=True)
    srv.serve_forever()
