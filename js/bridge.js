'use strict';
/* ===== Kết nối WebSocket Bridge (TikFinity / TikTok-Live-Connector / tiktok_bridge.py) & API Quà TikTok ===== */
const Bridge = (() => {
  let ws = null, reconnectTimer = null, manualClose = false, connected = false, roomState = '';
  const listeners = [], syncListeners = [], remoteListeners = [], stageCountListeners = [];
  const ttsPending = new Map();
  const streakState = new Map(); // theo dõi repeatCount thời gian thực tránh bắn lặp

  function emitStatus(state, title, sub) {
    for (const fn of listeners) { try { fn(state, title, sub); } catch (e) { } }
  }
  function onStatus(fn) { listeners.push(fn); }
  function onSyncCfg(fn) { syncListeners.push(fn); }
  function onRemote(fn) { remoteListeners.push(fn); }
  function onStageCount(fn) { stageCountListeners.push(fn); }

  function normUser(d) {
    d = d || {};
    const u = d.user || d;
    return {
      id: u.userId || u.uniqueId || d.userId || d.uniqueId || u.nickname || d.nickname || 'viewer',
      name: u.nickname || d.nickname || u.uniqueId || d.uniqueId || 'Khán giả',
      avatar: u.profilePictureUrl || d.profilePictureUrl || u.avatarUrl || d.avatarUrl || ''
    };
  }

  function handleGiftEvent(d) {
    const u = normUser(d);
    const id = Number(d.giftId ?? d.gift?.id ?? d.id ?? 0) || 0;
    const rawName = d.giftName || d.gift?.name || d.describe || '';
    const img = d.giftPictureUrl || d.gift?.giftPictureUrl || d.gift?.image?.url_list?.[0] || d.gift?.icon?.url_list?.[0] || '';
    const found = TikTokGifts.lookup({ id, name: rawName, img });
    const coins = Number(d.diamondCount ?? d.coins ?? d.cost ?? d.gift?.diamond_count ?? found?.coins ?? 1) || 1;
    const name = rawName || found?.vi || found?.name || 'Quà TikTok';
    const rawCount = Math.max(1, Number(d.repeatCount ?? d.count ?? 1) || 1);

    if (id && rawName) TikTokGifts.register({ id, name: rawName, coins, img }, !!img);

    // Xử lý streak theo delta thời gian thực cho TikTok-Live-Connector / TikFinity
    let count = rawCount;
    const isStreakable = d.giftType === 1 || d.gift?.streakable === true;
    if (isStreakable && d._streakDelta !== true) {
      const sk = `${u.id}:${id || name}`;
      const now = Date.now();
      const prev = streakState.get(sk);
      const prevCount = prev && (now - prev.t < 8000) ? prev.c : 0;
      if (d.repeatEnd === true) {
        streakState.delete(sk);
        count = rawCount > prevCount ? rawCount - prevCount : (prevCount === 0 ? rawCount : 0);
      } else {
        count = rawCount > prevCount ? rawCount - prevCount : 0;
        streakState.set(sk, { c: rawCount, t: now });
      }
      if (count <= 0) return;
      if (streakState.size > 200) {
        for (const [k, v] of streakState) if (now - v.t > 12000) streakState.delete(k);
      }
    }

    Game.onGift(u, { id: id || found?.id || 0, name, coins, count, img: img || found?.img || '' });
  }

  function handleMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    const ev = String(msg.event || msg.type || '').toLowerCase();
    const d = msg.data || msg.payload || msg;

    switch (ev) {
      case 'gift':
        handleGiftEvent(d);
        break;
      case 'availablegifts':
      case 'giftlist':
      case 'gifts': {
        const list = Array.isArray(d) ? d : (d.gifts || d.availableGifts || []);
        const n = TikTokGifts.syncFromApi(list, d.source || 'TikTok LIVE API');
        if (n > 0) {
          UI.log(`🎁 Đã đồng bộ ${n} quà từ API TikTok LIVE`, 'sys');
          UI.flash(`Đã đồng bộ ${n} quà TikTok LIVE!`);
        }
        break;
      }
      case 'chat':
      case 'comment':
        Game.onComment(normUser(d), d.comment || d.text || d.message || '');
        break;
      case 'like':
        Game.onLike(normUser(d), Number(d.likeCount ?? d.count ?? 1) || 1);
        break;
      case 'follow':
      case 'social': {
        const sub = String(d.displayType || d.action || ev).toLowerCase();
        Game.onFollow(normUser(d), sub.includes('share') ? 'share' : 'follow');
        break;
      }
      case 'share':
        Game.onFollow(normUser(d), 'share');
        break;
      case 'member':
      case 'join':
        Game.onJoin(normUser(d));
        break;
      case 'roomuser':
      case 'viewers':
        if (typeof d.viewerCount === 'number') Game.stats.viewers = d.viewerCount;
        break;
      case 'connected':
      case 'roominfo':
        roomState = d.roomId ? `Phòng #${d.roomId}` : (d.uniqueId ? `@${d.uniqueId}` : 'Đã kết nối phòng LIVE');
        emitStatus('on', 'Đã kết nối App PC Bridge', roomState);
        UI.log(`🟢 Bridge: ${roomState}`, 'sys');
        if (Array.isArray(d.availableGifts) && d.availableGifts.length) {
          TikTokGifts.syncFromApi(d.availableGifts, 'TikTok Room Info');
        } else if (CFG.autoSyncGifts) {
          requestGifts(true, d.roomId ? String(d.roomId) : '');
        }
        break;
      case 'disconnected':
      case 'streamend':
        emitStatus('wait', 'Bridge đang chờ phòng LIVE', d.reason || 'Phòng live đã kết thúc');
        UI.log('🟡 Phòng LIVE tạm ngắt kết nối', 'sys');
        break;
      case 'synccfg':
        if (d.from && d.from === CLIENT_ID) break;
        if (d.cfg && typeof d.cfg === 'object') {
          for (const fn of syncListeners) { try { fn(d.cfg, d.mid); } catch (e) { } }
        }
        break;
      case 'remote':
        if (d.from && d.from === CLIENT_ID) break;
        if (d.cmd) {
          for (const fn of remoteListeners) { try { fn(d.cmd, d.payload || {}, d.mid); } catch (e) { } }
        }
        break;
      case 'stagecount': {
        const cnt = Number(d.count || 0);
        for (const fn of stageCountListeners) { try { fn(cnt); } catch (e) { } }
        break;
      }
      case 'ttsresult': {
        const rid = String(d.id || '');
        const p = ttsPending.get(rid);
        if (p) {
          ttsPending.delete(rid);
          clearTimeout(p.to);
          if (d.ok && d.audioB64) {
            try {
              const bin = atob(d.audioB64);
              const arr = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
              p.resolve({ buf: arr.buffer, mime: d.mime || 'audio/wav' });
            } catch (e) { p.resolve(null); }
          } else p.resolve(null);
        }
        break;
      }
      case 'error':
        UI.log('🔴 Lỗi Bridge: ' + (d.message || d.error || 'Không rõ'), 'sys');
        break;
    }
  }

  function connect(silent = false) {
    clearTimeout(reconnectTimer);
    manualClose = false;
    const url = (CFG.wsUrl || 'ws://127.0.0.1:21213').trim();
    if (!url) return;
    if (ws) { try { ws.close(); } catch (e) { } ws = null; }
    emitStatus('wait', 'Đang kết nối Bridge...', url);
    try {
      ws = new WebSocket(url);
    } catch (e) {
      emitStatus('off', 'Chưa bật App PC Bridge', 'URL WebSocket không hợp lệ');
      return;
    }
    ws.onopen = () => {
      connected = true;
      emitStatus('on', 'Đã kết nối App PC Bridge', roomState || 'Đang lắng nghe sự kiện LIVE');
      if (!silent) UI.log('🟢 Đã kết nối Bridge: ' + url, 'sys');
      try { ws.send(JSON.stringify({ action: 'hello', role: STAGE_ONLY ? 'stage' : 'control', from: CLIENT_ID })); } catch (e) { }
      if (!STAGE_ONLY && CFG.remoteSync) sendSyncCfg(CFG, CLIENT_ID + '_init');
      if (CFG.username || CFG.roomId) linkRoom();
      requestGifts(true);
    };
    ws.onmessage = e => handleMessage(e.data);
    ws.onerror = () => { /* onclose sẽ xử lý */ };
    ws.onclose = () => {
      const was = connected;
      connected = false; ws = null;
      emitStatus('off', 'Chưa bật App PC Bridge', manualClose ? 'Đã ngắt thủ công' : 'Chưa bật tiktoklive-bridge');
      if (was) UI.log('🔴 Mất kết nối WebSocket Bridge', 'sys');
      if (!manualClose && CFG.autoConnect) {
        reconnectTimer = setTimeout(() => connect(true), 6000);
      }
    };
  }

  function disconnect() {
    manualClose = true;
    clearTimeout(reconnectTimer);
    if (ws) { try { ws.close(); } catch (e) { } ws = null; }
    connected = false;
    emitStatus('off', 'Chưa bật App PC Bridge', 'Đã ngắt kết nối');
  }

  function linkRoom() {
    const user = (CFG.username || '').trim().replace(/^@/, '');
    const roomId = (CFG.roomId || '').trim();
    if (CFG.autoSyncGifts) requestGifts(true, roomId);
    if (!ws || ws.readyState !== 1) {
      connect();
      return false;
    }
    try {
      ws.send(JSON.stringify({
        action: 'connect',
        uniqueId: user,
        roomId: roomId || undefined,
        signApiKey: (CFG.signKey || '').trim() || undefined
      }));
      UI.log(`🔗 Đã gửi yêu cầu nối phòng: ${user ? '@' + user : roomId || '(mặc định)'}`, 'sys');
      return true;
    } catch (e) { return false; }
  }

  async function requestGifts(silent = false, overrideRoomId = '') {
    const rid = (overrideRoomId || CFG.roomId || '').trim();
    if (ws && ws.readyState === 1) {
      try {
        ws.send(JSON.stringify({ action: 'getGifts', roomId: rid || undefined }));
        if (!silent) UI.flash('Đang đồng bộ danh mục quà qua Bridge...');
        return true;
      } catch (e) { }
    }
    // Fallback: gọi thẳng endpoint /api/tiktok-gifts trên server Python (cục bộ hoặc Server API URL)
    const giftApi = apiUrl('/api/tiktok-gifts');
    if (giftApi) {
      try {
        if (!silent) UI.flash('Đang gọi TikTok Webcast Gift API...');
        const q = rid ? '?room_id=' + encodeURIComponent(rid) : '';
        const res = await fetch(giftApi + q);
        if (res.ok) {
          const j = await res.json();
          if (j.ok && Array.isArray(j.gifts) && j.gifts.length) {
            const n = TikTokGifts.syncFromApi(j.gifts, j.source || 'TikTok Webcast API');
            UI.log(`🎁 Tự động cập nhật ${n} quà thật từ ${j.source || 'TikTok Webcast API'}`, 'sys');
            if (!silent) UI.flash(`Đã đồng bộ ${n} quà TikTok LIVE!`);
            return true;
          }
        }
      } catch (e) { }
    }
    if (!silent) UI.flash('Đang dùng kho 18 quà TikTok chuẩn (bật Bridge để lấy thêm theo phòng)');
    return false;
  }

  let autoSyncTimer = null;
  function startAutoSync() {
    if (CFG.autoSyncGifts) requestGifts(true);
    clearInterval(autoSyncTimer);
    autoSyncTimer = setInterval(() => {
      if (CFG.autoSyncGifts) requestGifts(true);
    }, 10 * 60 * 1000);
  }

  function sendSyncCfg(cfg, mid) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify({ action: 'syncCfg', from: CLIENT_ID, mid, cfg }));
      return true;
    } catch (e) { return false; }
  }

  function sendRemote(cmd, payload, mid) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify({ action: 'remote', from: CLIENT_ID, mid, cmd, payload }));
      return true;
    } catch (e) { return false; }
  }

  function requestTts({ text, voice, rate, pitch }) {
    if (!ws || ws.readyState !== 1 || !text) return Promise.resolve(null);
    return new Promise(resolve => {
      const id = 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const to = setTimeout(() => { ttsPending.delete(id); resolve(null); }, 10000);
      ttsPending.set(id, { resolve, to });
      try {
        ws.send(JSON.stringify({ action: 'tts', id, text, voice, rate, pitch }));
      } catch (e) {
        clearTimeout(to); ttsPending.delete(id); resolve(null);
      }
    });
  }

  return { connect, disconnect, linkRoom, requestGifts, startAutoSync, onStatus, onSyncCfg, onRemote, onStageCount, sendSyncCfg, sendRemote, requestTts, get connected() { return connected; } };
})();
