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
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import viet_tts

try:
    import websockets
except ImportError:
    print("Thiếu thư viện websockets. Cài bằng: pip install websockets TikTokLive")
    sys.exit(1)

CLIENTS = set()
STAGE_CLIENTS = set()
CURRENT_TASK = None
GIFT_CACHE = []
LAST_CFG = None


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
            elif act == "hello":
                if msg.get("role") == "stage":
                    STAGE_CLIENTS.add(ws)
                    await broadcast("stageCount", {"count": len(STAGE_CLIENTS)})
                else:
                    await send_ws(ws, "stageCount", {"count": len(STAGE_CLIENTS)})
            elif act == "remote" and msg.get("cmd"):
                await broadcast("remote", {"cmd": msg["cmd"], "payload": msg.get("payload") or {}, "from": msg.get("from"), "mid": msg.get("mid")}, exclude_ws=ws)
            elif act == "tts" and msg.get("text"):
                req_id = str(msg.get("id") or "")
                async def _handle_tts(target_ws=ws, rid=req_id, m=msg):
                    try:
                        audio, mime = await asyncio.to_thread(
                            viet_tts.synth_tts,
                            m.get("text", ""),
                            m.get("voice", "piper:ngoclan"),
                            float(m.get("rate", 1.02) or 1.02),
                            float(m.get("pitch", 1.0) or 1.0),
                        )
                        if audio:
                            b64 = base64.b64encode(audio).decode("ascii")
                            await send_ws(target_ws, "ttsResult", {"id": rid, "ok": True, "mime": mime, "audioB64": b64})
                        else:
                            await send_ws(target_ws, "ttsResult", {"id": rid, "ok": False})
                    except Exception as exc:
                        await send_ws(target_ws, "ttsResult", {"id": rid, "ok": False, "error": str(exc)})
                asyncio.create_task(_handle_tts())
    finally:
        CLIENTS.discard(ws)
        if ws in STAGE_CLIENTS:
            STAGE_CLIENTS.discard(ws)
            await broadcast("stageCount", {"count": len(STAGE_CLIENTS)})


async def main():
    host = os.environ.get("BRIDGE_HOST", "127.0.0.1")
    port = int(os.environ.get("BRIDGE_PORT", "21213"))
    print(f"[Bridge] Đang lắng nghe tại ws://{host}:{port} (PiperViet={viet_tts.has_piper_models()} · đồng bộ OBS/Remote realtime)", flush=True)
    asyncio.create_task(fetch_gifts())
    asyncio.create_task(asyncio.to_thread(viet_tts.warmup))
    async with websockets.serve(handler, host, port):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
