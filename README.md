# 🎆 Pháo Hoa Đón Tết – Game Tương Tác TikTok LIVE (9:16)

Game tương tác pháo hoa lễ hội dành cho phòng livestream **TikTok LIVE**, hỗ trợ khung hình điện thoại dọc chuẩn **9:16 (1080×1920)**, OBS / TikTok LIVE Studio, WebSocket Bridge (TikFinity / `tiktok_bridge.py`) và chạy trực tiếp từ **GitHub Pages**.

## 🚀 Cách chạy nhanh

### 1. Chạy từ GitHub Pages (không cần cài đặt để mở giao diện)
Sau khi bật **Settings → Pages → Deploy from branch (`main` / `/root`)**:
- **Bảng điều khiển đầy đủ (3 cột):** `https://<username>.github.io/<repo>/`
- **Link OBS / TikTok LIVE Studio (9:16 có nền):** `https://<username>.github.io/<repo>/?obs=1`
- **Link OBS nền trong suốt (lồng lên camera):** `https://<username>.github.io/<repo>/?obs=1&alpha=1`
- **Link khung Điện Thoại Dọc toàn màn hình (có vùng an toàn TikTok):** `https://<username>.github.io/<repo>/?phone=1&fit=cover&safe=1`

> **Lưu ý khi chạy trên GitHub Pages:**
> - Game tự động chạy mượt ở chế độ web tĩnh (dùng Web Audio, giọng trình duyệt Web Speech, kho quà chuẩn và kết nối được WebSocket `ws://127.0.0.1:21213` tới TikFinity hoặc `bridge/tiktok_bridge.py` trên máy bạn).
> - Nếu muốn dùng thêm **AI TTS Hoài My / Nam Minh**, **Proxy Avatar phác họa chân dung** và **API đồng bộ ~820 quà TikTok**, hãy chạy thêm `python server.py` trên máy rồi điền `http://127.0.0.1:8088` vào mục **Nâng Cao → Server API Python**.

### 2. Chạy đầy đủ trên máy tính Windows (Local Server)
1. Nhấp đúp `start.bat` (hoặc chạy `python server.py`), mở `http://127.0.0.1:8088`.
2. Để nhận bình luận, thả tim & quà thật từ TikTok LIVE:
   - **Cách A (TikFinity):** Bật WebSocket API cổng `21213`.
   - **Cách B (Bridge Python kèm sẵn):**
     ```bash
     pip install websockets TikTokLive edge-tts
     python bridge/tiktok_bridge.py
     ```

## 📱 Cách phát đúng khung hình điện thoại dọc TikTok LIVE (9:16)

1. **TikTok LIVE Studio / OBS (Khuyên dùng):**
   - Mở tab **Link OBS** → bật **Vùng an toàn UI TikTok LIVE** (tránh thanh tên phòng trên cùng & khung comment dưới đáy).
   - Copy **Link OBS có nền** (hoặc **Nền trong suốt**) → thêm **Browser Source**, đặt kích thước **Width `1080` × Height `1920`**.
2. **Mở cửa sổ riêng trên PC (Window Capture):**
   - Trong tab **Link OBS**, bấm **📱 Mở khung 405×720** (hoặc **540×960**) để bật cửa sổ chuẩn tỷ lệ điện thoại dọc, rồi bắt cửa sổ bằng Window Capture.
3. **Mở thẳng trên điện thoại dọc:**
   - Mở **Link Điện Thoại 9:16** (`?phone=1&fit=cover&safe=1`) bằng Chrome/Safari trên điện thoại → chọn **Thêm vào màn hình chính** để chạy toàn màn hình dọc không bị thanh địa chỉ che khuất.

## 🎛️ Chỉnh Setting & Điều Khiển Ngầm (không lộ lên Livestream)
- **Cách 1 (GitHub Pages / Popup `?phone=1` + Window Capture):** Mở bảng điều khiển chính và bấm **📱 Mở khung 405×720** (hoặc **540×960**). Mọi thay đổi setting, ẩn/hiện mốc quà, bấm giả lập, test comment, reset BXH đều tự đồng bộ tức thì (`0ms`, không reload) qua `BroadcastChannel`.
- **Cách 2 (OBS / TikTok LIVE Studio Browser Source `?obs=1`):** Chạy `python bridge/tiktok_bridge.py` — bảng điều khiển và OBS Browser Source tự đồng bộ setting + lệnh điều khiển realtime qua WebSocket Bridge (`ws://127.0.0.1:21213`) mà không cần dán lại link hay reload OBS.
- Bật **Tắt tiếng ở bảng điều khiển (chống vang âm)** trong tab **Link OBS** để chỉ phát tiếng ở cửa sổ Live / OBS.

