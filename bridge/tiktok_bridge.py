"""
TikTok LIVE -> WebSocket Bridge cho Game Pháo Hoa Đón Tết (Hỗ trợ API Quà TikTok)
Cài đặt:
    pip install websockets TikTokLive
Chạy:
    python bridge/tiktok_bridge.py
Mặc định lắng nghe tại ws://127.0.0.1:21213 (tương thích giao diện LIVE & BRIDGE).
"""
import asyncio
import base64
import collections
import json
import os
import sys
import urllib.parse
import urllib.request

try:
    import websockets
except ImportError:
    print("Thiếu thư viện websockets. Cài bằng: pip install websockets TikTokLive")
    sys.exit(1)

try:
    import edge_tts
    HAS_EDGE_TTS = True
except Exception:
    HAS_EDGE_TTS = False

CLIENTS = set()
CURRENT_TASK = None
GIFT_CACHE = []
LAST_CFG = None
TTS_CACHE = collections.OrderedDict()
TTS_CACHE_MAX = 180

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


def _tts_cache_get(key):
    val = TTS_CACHE.get(key)
    if val is not None:
        TTS_CACHE.move_to_end(key)
    return val


def _tts_cache_put(key, data: bytes):
    if not data:
        return
    TTS_CACHE[key] = data
    TTS_CACHE.move_to_end(key)
    while len(TTS_CACHE) > TTS_CACHE_MAX:
        TTS_CACHE.popitem(last=False)


def _google_tts_sync(text: str, lang: str = "vi") -> bytes:
    q = urllib.parse.quote(text[:200])
    url = f"https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl={lang}&q={q}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.read(2 * 1024 * 1024)


async def _edge_synth_once(text: str, voice: str, rate: str, pitch: str) -> bytes:
    kw = {"text": text, "voice": voice, "rate": rate}
    if pitch and pitch != "+0Hz":
        kw["pitch"] = pitch
    comm = edge_tts.Communicate(**kw)
    buf = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            buf.extend(chunk["data"])
    return bytes(buf)


async def synth_studio_tts(text: str, voice: str = "vi-VN-HoaiMyNeural", rate_num: float = 1.04, pitch_num: float = 1.0) -> bytes:
    text = str(text or "").strip()[:280]
    if not text:
        return b""
    pct_rate = max(-35, min(60, int(round((float(rate_num) - 1.0) * 100))))
    hz_pitch = max(-18, min(18, int(round((float(pitch_num) - 1.0) * 24))))
    if abs(hz_pitch) < 2:
        hz_pitch = 0
    rate_str = f"{pct_rate:+d}%"
    pitch_str = f"{hz_pitch:+d}Hz"
    ckey = (voice, rate_str, pitch_str, text)
    cached = _tts_cache_get(ckey)
    if cached:
        return cached

    data = b""
    if voice == "google:vi" or not HAS_EDGE_TTS:
        data = await asyncio.to_thread(_google_tts_sync, text, "vi")
    else:
        real_voice = voice if voice in ALLOWED_EDGE_VOICES else "vi-VN-HoaiMyNeural"
        # Thử tối đa 3 lần (bỏ pitch ở lần thử sau nếu Microsoft trả NoAudioReceived)
        for attempt in range(3):
            try:
                use_pitch = pitch_str if attempt == 0 else "+0Hz"
                data = await asyncio.wait_for(_edge_synth_once(text, real_voice, rate_str, use_pitch), timeout=7.5)
                if len(data) > 256:
                    break
            except Exception:
                await asyncio.sleep(0.15)
        # Nếu giọng Việt bản địa tạm nghẽn, chuyển sang giọng HD đa ngôn ngữ cùng giới tính trước khi về Google
        if len(data) <= 256:
            is_male = ("Nam" in real_voice) or ("Andrew" in real_voice) or ("Brian" in real_voice) or ("Remy" in real_voice)
            hd_fb = "en-US-AndrewMultilingualNeural" if is_male else "en-US-AvaMultilingualNeural"
            if hd_fb != real_voice:
                try:
                    data = await asyncio.wait_for(_edge_synth_once(text, hd_fb, rate_str, "+0Hz"), timeout=7.5)
                except Exception:
                    data = b""
        if len(data) <= 256:
            try:
                data = await asyncio.to_thread(_google_tts_sync, text, "vi")
            except Exception:
                data = b""

    if len(data) > 256:
        _tts_cache_put(ckey, data)
    return data


async def send_ws(ws, event: str, data):
    try:
        await ws.send(json.dumps({"event": event, "data": data}, ensure_ascii=False))
    except Exception:
        pass


async def broadcast(event: str, data, exclude_ws=None):
    if not CLIENTS:
        return
    msg = json.dumps({"event": event, "data": data}, ensure_ascii=False)
    dead = set()
    for ws in list(CLIENTS):
        if exclude_ws is not None and ws is exclude_ws:
            continue
        try:
            await ws.send(msg)
        except Exception:
            dead.add(ws)
    CLIENTS.difference_update(dead)


def fetch_webcast_gifts_sync(room_id: str = "") -> list:
    """Lấy danh mục quà chính thức từ TikTok Webcast Gift List API."""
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


async def fetch_gifts(room_id: str = "") -> list:
    global GIFT_CACHE
    try:
        items = await asyncio.to_thread(fetch_webcast_gifts_sync, room_id)
        if items:
            GIFT_CACHE = items
        return GIFT_CACHE
    except Exception as exc:
        print(f"[Bridge] Không thể tải TikTok Gift API trực tiếp: {exc}")
        return GIFT_CACHE


def user_payload(user):
    if not user:
        return {}
    avatar = ""
    if getattr(user, "avatar_thumb", None) and getattr(user.avatar_thumb, "m_urls", None):
        avatar = user.avatar_thumb.m_urls[0]
    elif getattr(user, "avatar", None) and getattr(user.avatar, "urls", None):
        avatar = user.avatar.urls[0]
    return {
        "userId": str(getattr(user, "id", getattr(user, "user_id", ""))),
        "uniqueId": getattr(user, "username", getattr(user, "unique_id", "")),
        "nickname": getattr(user, "nick_name", getattr(user, "nickname", "Khán giả")),
        "profilePictureUrl": avatar,
    }


def gift_picture(gift) -> str:
    for attr in ("image", "icon", "info"):
        obj = getattr(gift, attr, None)
        if not obj:
            continue
        urls = getattr(obj, "m_urls", None) or getattr(obj, "urls", None) or getattr(obj, "url_list", None)
        if urls:
            return urls[0]
        inner = getattr(obj, "image", None)
        if inner:
            u2 = getattr(inner, "m_urls", None) or getattr(inner, "urls", None) or getattr(inner, "url_list", None)
            if u2:
                return u2[0]
    return ""


async def run_tiktok(unique_id: str, sign_key: str | None = None):
    try:
        from TikTokLive import TikTokLiveClient
        from TikTokLive.events import (
            ConnectEvent, DisconnectEvent, CommentEvent, GiftEvent,
            LikeEvent, FollowEvent, ShareEvent, JoinEvent, RoomUserSeqEvent
        )
    except ImportError:
        await broadcast("error", {"message": "Chưa cài TikTokLive (pip install TikTokLive)"})
        return

    if sign_key:
        os.environ["SIGN_API_KEY"] = sign_key

    client = TikTokLiveClient(unique_id=unique_id)
    streak_seen = {}

    @client.on(ConnectEvent)
    async def on_connect(ev: ConnectEvent):
        rid = str(getattr(ev, "room_id", ""))
        await broadcast("connected", {"uniqueId": unique_id, "roomId": rid})
        gifts = await fetch_gifts(rid)
        if gifts:
            await broadcast("availableGifts", {"gifts": gifts, "source": f"TikTok LIVE @{unique_id}"})

    @client.on(DisconnectEvent)
    async def on_disconnect(_):
        await broadcast("disconnected", {"reason": "Ngắt kết nối phòng LIVE"})

    @client.on(CommentEvent)
    async def on_comment(ev: CommentEvent):
        d = user_payload(ev.user)
        d["comment"] = ev.comment
        await broadcast("chat", d)

    @client.on(LikeEvent)
    async def on_like(ev: LikeEvent):
        d = user_payload(ev.user)
        d["likeCount"] = int(getattr(ev, "count", 1) or 1)
        await broadcast("like", d)

    @client.on(FollowEvent)
    async def on_follow(ev: FollowEvent):
        await broadcast("follow", user_payload(ev.user))

    @client.on(ShareEvent)
    async def on_share(ev: ShareEvent):
        await broadcast("share", user_payload(ev.user))

    @client.on(JoinEvent)
    async def on_join(ev: JoinEvent):
        await broadcast("member", user_payload(ev.user))

    @client.on(RoomUserSeqEvent)
    async def on_viewers(ev: RoomUserSeqEvent):
        await broadcast("roomUser", {"viewerCount": int(getattr(ev, "m_total", 0) or 0)})

    @client.on(GiftEvent)
    async def on_gift(ev: GiftEvent):
        d = user_payload(ev.user)
        gid = int(getattr(ev.gift, "id", 0) or 0)
        rep = int(getattr(ev, "repeat_count", 1) or 1)
        streakable = bool(getattr(ev.gift, "streakable", False))
        streaking = bool(getattr(ev, "streaking", False))
        key = f"{d.get('userId')}:{gid}"

        if streakable:
            prev = streak_seen.get(key, 0)
            delta = rep - prev if rep > prev else (rep if prev == 0 else 0)
            if streaking:
                streak_seen[key] = rep
            else:
                streak_seen.pop(key, None)
            if delta <= 0:
                return
            send_count = delta
        else:
            send_count = rep

        d["giftId"] = gid
        d["giftName"] = getattr(ev.gift, "name", "Quà tặng")
        d["diamondCount"] = int(getattr(ev.gift, "diamond_count", 1) or 1)
        d["giftPictureUrl"] = gift_picture(ev.gift)
        d["giftType"] = 1 if streakable else 0
        d["repeatCount"] = send_count
        d["repeatEnd"] = not streaking
        d["_streakDelta"] = True
        await broadcast("gift", d)

    try:
        await client.connect()
    except asyncio.CancelledError:
        try:
            await client.disconnect()
        except Exception:
            pass
    except Exception as exc:
        await broadcast("error", {"message": str(exc)})


async def handler(ws):
    global CURRENT_TASK, LAST_CFG
    CLIENTS.add(ws)
    if GIFT_CACHE:
        await send_ws(ws, "availableGifts", {"gifts": GIFT_CACHE, "source": "TikTok Webcast API"})
    if LAST_CFG:
        await send_ws(ws, "syncCfg", {"cfg": LAST_CFG, "from": "bridge_cache"})
    try:
        async for raw in ws:
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            act = msg.get("action")
            if act == "connect" and msg.get("uniqueId"):
                if CURRENT_TASK and not CURRENT_TASK.done():
                    CURRENT_TASK.cancel()
                CURRENT_TASK = asyncio.create_task(
                    run_tiktok(str(msg["uniqueId"]).lstrip("@"), msg.get("signApiKey"))
                )
            elif act == "getGifts":
                gifts = await fetch_gifts(str(msg.get("roomId") or ""))
                if gifts:
                    await send_ws(ws, "availableGifts", {"gifts": gifts, "source": "TikTok Webcast API"})
                else:
                    await send_ws(ws, "error", {"message": "Không lấy được danh sách quà từ TikTok Webcast API"})
            elif act == "syncCfg" and isinstance(msg.get("cfg"), dict):
                LAST_CFG = msg["cfg"]
                await broadcast("syncCfg", {"cfg": LAST_CFG, "from": msg.get("from"), "mid": msg.get("mid")}, exclude_ws=ws)
            elif act == "remote" and msg.get("cmd"):
                await broadcast("remote", {"cmd": msg["cmd"], "payload": msg.get("payload") or {}, "from": msg.get("from"), "mid": msg.get("mid")}, exclude_ws=ws)
            elif act == "tts" and msg.get("text"):
                req_id = str(msg.get("id") or "")
                async def _handle_tts(target_ws=ws, rid=req_id, m=msg):
                    try:
                        audio = await synth_studio_tts(
                            m.get("text", ""),
                            m.get("voice", "vi-VN-HoaiMyNeural"),
                            float(m.get("rate", 1.04) or 1.04),
                            float(m.get("pitch", 1.0) or 1.0),
                        )
                        if audio:
                            b64 = base64.b64encode(audio).decode("ascii")
                            await send_ws(target_ws, "ttsResult", {"id": rid, "ok": True, "mime": "audio/mpeg", "audioB64": b64})
                        else:
                            await send_ws(target_ws, "ttsResult", {"id": rid, "ok": False})
                    except Exception as exc:
                        await send_ws(target_ws, "ttsResult", {"id": rid, "ok": False, "error": str(exc)})
                asyncio.create_task(_handle_tts())
    finally:
        CLIENTS.discard(ws)


async def main():
    host = os.environ.get("BRIDGE_HOST", "127.0.0.1")
    port = int(os.environ.get("BRIDGE_PORT", "21213"))
    print(f"[Bridge] Đang lắng nghe tại ws://{host}:{port} (hỗ trợ đồng bộ OBS/Remote realtime)")
    asyncio.create_task(fetch_gifts())
    async with websockets.serve(handler, host, port):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
