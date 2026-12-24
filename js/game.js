'use strict';
/* ===== Logic game: người xem, chibi, thả tim, comment, quà, combo, hàng đợi ưu tiên, Giờ Vàng, minigame, HUD ===== */
const Game = (() => {
  const users = new Map(); let chibis = [];
  const skyL = [], waterL = [], toasts = [], timers = [];
  let time = 0, energy = 0, level = 1, target = CFG.levelBase, golden = 0, lastEvent = -99, idleNext = 3, goldenNext = 0, batch1 = 0, batchT = 0;
  let lastJoinVoice = -99, idleVoiceNext = rand(120, 180), idleVoiceIdx = 0;
  const bigQ = []; let bigActive = null; const smallQ = []; let smallCd = 0;
  const wishQ = []; let wishCd = 0; const sketchQ = []; let sketchCd = 0;
  const combos = new Map(), laneUse = [0, 0, 0], vipList = [];
  const stats = { likes: 0, coins: 0, gifts: 0, viewers: 0, comments: 0 };

  function after(s, fn) { timers.push({ at: time + s, fn }); }
  function user(raw) {
    raw = raw || {}; const id = String(raw.id || raw.name || 'anon');
    let u = users.get(id);
    if (!u) {
      u = { id, name: truncate(cleanName(raw.name), 16), avatarUrl: raw.avatar || '', likes: 0, likeLv: 0, l5: 0, comments: 0, score: 0, coins: 0, color: null, lastWish: -99, lastLantern: -99, lastFun: -99 };
      users.set(id, u); getAvatar(u);
      if (users.size > 3000) { for (const [k, v] of users) { if (!v.score && !v.likes && !v.comments && !chibis.some(c => c.u === v)) { users.delete(k); if (users.size < 2500) break; } } }
    } else if (raw.avatar && !u.avatarUrl) { u.avatarUrl = raw.avatar; u.avatarImg = null; u._loading = false; getAvatar(u); }
    return u;
  }
  const ucolor = u => u.color === 'rainbow' ? 'rainbow' : (u.color || pick(PALETTE));
  function likeTh() { return CFG.preset === 'warm' ? [10, 50, 150, 350, 800] : [20, 100, 300, 700, 1500]; }
  function spot(tier) {
    let best = 0, bv = 1e9; for (let i = 0; i < 3; i++) { const v = laneUse[i] + Math.random() * 0.4; if (v < bv) { bv = v; best = i; } }
    laneUse[best] = time;
    if (!tier) tier = CFG.preset === 'top' ? pick(['low', 'mid']) : pick(['mid', 'mid', 'high']);
    const yr = tier === 'high' ? [0.15, 0.27] : tier === 'low' ? [0.47, 0.55] : [0.32, 0.45];
    return { x: W * [0.22, 0.5, 0.78][best] + rand(-34, 34), y: H * rand(yr[0], yr[1]) };
  }

  /* ---------- Chibi ---------- */
  function chibiFor(u, create = true) {
    let c = chibis.find(c => c.u === u);
    if (c) { c.last = time; return c; }
    if (!create) return null;
    const max = QUAL[CFG.quality].chibis;
    if (chibis.length >= max) { let oi = 0; chibis.forEach((x, i) => { const s = x.last + (x.vip > time ? 1e4 : 0); const so = chibis[oi].last + (chibis[oi].vip > time ? 1e4 : 0); if (s < so) oi = i; }); chibis.splice(oi, 1); }
    c = { u, spr: Scene.chibi(hash(u.id)), x: Math.random() < 0.5 ? -20 : W + 20, tx: W / 2, last: time, jump: -9, wave: 0, ph: rand(0, 6), sparkler: 0, bubble: null, crown: 0, aura: 0, vip: 0 };
    chibis.push(c); layout(); return c;
  }
  function layout() {
    const n = chibis.length;
    chibis.forEach((c, i) => {
      c.tx = n === 1 ? W / 2 : lerp(48, W - 48, i / (n - 1));
      c.row = i % 2;
    });
  }
  function refreshChibiSprites() { chibis.forEach(c => c.spr = Scene.chibi(hash(c.u.id))); }
  function drawChibis(ctx) {
    const order = [...chibis].sort((a, b) => b.row - a.row);
    // Chỉ hiển thị tối đa 3 bong bóng thoại mới nhất cùng lúc để chống đè
    const activeBubbles = new Set(
      chibis.filter(c => c.bubble && c.bubble.until > time)
        .sort((a, b) => (b.bubble.at || 0) - (a.bubble.at || 0))
        .slice(0, 3)
    );
    for (const c of order) {
      const sc = c.row ? 0.82 : 0.92, fy = FEET + (c.row ? -8 : 6);
      const jt = time - c.jump, jy = jt < 0.55 ? -Math.sin(jt / 0.55 * Math.PI) * 26 : 0, bob = Math.sin(time * 3 + c.ph) * 1.2;
      const w = c.spr.w * sc, h = c.spr.h * sc, x = c.x, top = fy - h + jy + bob;
      if (c.aura > time) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 5); ctx.drawImage(FX.glow('#ffd23f'), x - 36, fy - 52, 72, 72); ctx.restore(); }
      ctx.drawImage(c.spr.c, x - w / 2, top, w, h);
      // Tay áo dài viền vàng + phụ kiện Tết cầm tay (Lì xì / Đèn lồng mini / Quạt giấy / Nhành hoa mai)
      const shY = top + 52 * sc, waving = c.wave > time;
      [[-1, waving ? 2.35 + Math.sin(time * 14) * 0.42 : 0.42], [1, c.sparkler > time ? 1.9 : (waving ? 2.35 + Math.sin(time * 14 + 1) * 0.42 : 0.42)]].forEach(([s, ang], k) => {
        const sx = x + s * 10 * sc, L = 14.5 * sc, ax = sx + s * Math.sin(ang) * L, ay = shY + Math.cos(ang) * L;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2b130e'; ctx.lineWidth = 6.2 * sc; ctx.beginPath(); ctx.moveTo(sx, shY); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.strokeStyle = c.spr.arm; ctx.lineWidth = 4.4 * sc; ctx.beginPath(); ctx.moveTo(sx, shY); ctx.lineTo(ax, ay); ctx.stroke();
        // Viền cổ tay chỉ vàng
        ctx.fillStyle = c.spr.trim || '#ffd86b'; ctx.beginPath(); ctx.arc(lerp(sx, ax, 0.85), lerp(shY, ay, 0.85), 2.5 * sc, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe0c8'; ctx.strokeStyle = '#2b130e'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(ax, ay, 2.7 * sc, 0, TAU); ctx.fill(); ctx.stroke();

        if (k === 1 && c.sparkler > time) {
          ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 4, ay - 16); ctx.stroke();
          for (let i = 0; i < 2; i++) { const p = FX.spawn(SPK); if (p) { p.x = ax + 4; p.y = ay - 16; p.vx = rand(-45, 45); p.vy = rand(-50, 20); } }
        } else if (k === 1 && c.spr.prop) {
          drawTetProp(ctx, c.spr.prop, ax, ay, sc, time + c.ph);
        }
      });
      if (c.crown) drawCrown(ctx, x, top + 4, c.crown);
      if (CFG.showNames) {
        ctx.font = `800 ${10.5 * (c.row ? 0.94 : 1)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        const nm = truncate(c.u.name, 11);
        const hw = ctx.measureText(nm).width / 2 + 4;
        const nx = clamp(x, hw, W - hw);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; const ny = top - (c.crown ? 13 : 3) - (c.row ? 4 : 0);
        ctx.strokeText(nm, nx, ny); ctx.fillStyle = c.vip > time ? '#ffd23f' : c.u.likeLv >= 3 ? '#ffe9a0' : '#ffffff'; ctx.fillText(nm, nx, ny);
      }
      if (activeBubbles.has(c)) {
        const a = Math.min(1, (c.bubble.until - time) / 0.4); ctx.save(); ctx.globalAlpha = a; ctx.font = `700 10.5px ${FONT}`;
        const tw = ctx.measureText(c.bubble.text).width + 14, bx = clamp(x, tw / 2 + 4, W - tw / 2 - 4), by = top - 34;
        ctx.fillStyle = 'rgba(255,255,255,.95)'; roundRect(ctx, bx - tw / 2, by - 11, tw, 20, 9); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 4, by + 8); ctx.lineTo(x + 4, by + 8); ctx.lineTo(x, by + 14); ctx.fill();
        ctx.fillStyle = '#4a1020'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.bubble.text, bx, by); ctx.restore();
      }
    }
  }
  function drawTetProp(ctx, prop, x, y, sc, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    if (prop === 'lixi') {
      ctx.rotate(0.22 + Math.sin(t * 4) * 0.08);
      ctx.fillStyle = '#e01b24'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1;
      ctx.fillRect(-3.5, -9, 7, 10); ctx.strokeRect(-3.5, -9, 7, 10);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -4.5, 2, 0, TAU); ctx.fill();
    } else if (prop === 'lantern') {
      ctx.strokeStyle = '#c99738'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, -9); ctx.lineTo(6, -5); ctx.stroke();
      const sw = Math.sin(t * 3.5) * 1.2;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.drawImage(FX.glow('#ff8a1f'), 6 + sw - 9, -2 - 9, 18, 18);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = '#ff2b2b'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(6 + sw, -1, 4, 4.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(4 + sw, -6, 4, 1.5); ctx.fillRect(4 + sw, 3.2, 4, 1.5);
    } else if (prop === 'fan') {
      ctx.rotate(-0.35 + Math.sin(t * 4) * 0.14);
      ctx.fillStyle = '#e8263c'; ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 10, -Math.PI * 0.82, -Math.PI * 0.18); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.arc(0, -6, 1.6, 0, TAU); ctx.fill();
    } else if (prop === 'branch') {
      ctx.strokeStyle = '#4a2a18'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(6, -13); ctx.moveTo(3, -6); ctx.lineTo(9, -9); ctx.stroke();
      [[6, -13], [3, -8], [9, -9]].forEach(([bx, by]) => { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(bx, by, 2.3, 0, TAU); ctx.fill(); });
    }
    ctx.restore();
  }
  const SPK = { g: 120, drag: 0.94, life: 0.35, lj: 0.5, size: 1.8, color: '#ffe9a0', floor: H, flick: 0.5 };
  function drawCrown(ctx, x, y, lv) {
    const col = lv >= 3 ? ['#fff3b0', '#e8a317'] : lv === 2 ? ['#ffffff', '#9fb3c8'] : ['#ffd2a0', '#b06a2a'];
    ctx.save(); ctx.translate(x, y); const gr = ctx.createLinearGradient(0, -8, 0, 4); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-8, 3); ctx.lineTo(-9, -6); ctx.lineTo(-4, -1); ctx.lineTo(0, -9); ctx.lineTo(4, -1); ctx.lineTo(9, -6); ctx.lineTo(8, 3); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  /* ---------- Đèn trời & hoa đăng ---------- */
  function addSkyLantern(u, text) {
    const c = chibiFor(u, false);
    const lx = clamp(c ? c.x + rand(-24, 24) : rand(48, W - 48), 44, W - 44);
    skyL.push({ u, text: truncate(text, 22), x: lx, y: SHORE - 36, vy: -rand(22, 32), ph: rand(0, 6), t: 0 });
    while (skyL.length > CFG.maxLanterns) skyL.shift();
  }
  function addWaterLantern() { waterL.push({ x: rand(-10, W * 0.4), y: rand(HORIZON + 30, SHORE - 14), vx: rand(6, 14), ph: rand(0, 6), col: pick(['#ff7eb6', '#ffd27a', '#ff9a5a']) }); while (waterL.length > 14) waterL.shift(); }
  function drawSkyLanterns(ctx, dt) {
    for (let i = skyL.length - 1; i >= 0; i--) {
      const l = skyL[i]; l.t += dt; l.y += l.vy * dt; l.x += Math.sin(l.t * 0.8 + l.ph) * 6 * dt;
      if (l.y < -60) { skyL.splice(i, 1); continue; }
      const a = Math.min(1, l.t * 2) * clamp((l.y + 40) / 160, 0, 1), fl = 0.85 + 0.15 * Math.sin(time * 9 + l.ph);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(l.x, l.y);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.6 * fl; ctx.drawImage(FX.glow('#ff9a3a'), -34, -40, 68, 68); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
      const gr = ctx.createLinearGradient(0, -20, 0, 2); gr.addColorStop(0, '#ff8a2a'); gr.addColorStop(1, '#ffe08a');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-9, -20); ctx.lineTo(9, -20); ctx.lineTo(7, 0); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1fb58f'; ctx.beginPath(); ctx.arc(0, -30, 6.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d6ffef'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `900 8px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(([...l.u.name][0] || '?').toUpperCase(), 0, -29.5);
      ctx.font = `700 7.5px ${FONT}`; const tw = ctx.measureText(l.text).width + 10;
      ctx.fillStyle = 'rgba(110,8,18,.9)'; roundRect(ctx, -tw / 2, 6, tw, 12, 3); ctx.fill(); ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#ffe08a'; ctx.fillText(l.text, 0, 12.5);
      ctx.restore();
    }
  }
  function drawWaterLanterns(ctx, dt) {
    for (let i = waterL.length - 1; i >= 0; i--) {
      const l = waterL[i]; l.x += l.vx * dt; if (l.x > W + 20) { waterL.splice(i, 1); continue; }
      const y = l.y + Math.sin(time * 1.6 + l.ph) * 1.2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(FX.glow('#ffb347'), l.x - 6, y, 12, 26); ctx.drawImage(FX.glow('#ffd27a'), l.x - 14, y - 18, 28, 28); ctx.restore();
      ctx.fillStyle = l.col; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(l.x + k * 3.4, y - 2 - (2 - Math.abs(k)) * 1.2, 2.4, 5, k * 0.35, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#fff6c8'; ctx.fillRect(l.x - 1, y - 9, 2, 4);
    }
  }

  /* ---------- Năng lượng lễ hội & Giờ Vàng ---------- */
  function energyAdd(v) {
    if (golden > 0) return; energy += v;
    if (energy >= target) { energy = 0; level++; startGolden(); target = Math.round(target * 1.5 / 10) * 10; }
  }
  function startGolden() {
    golden = 60; goldenNext = 0; FX.state.bigMul = 1.6; Snd.setMode('edm'); Snd.playEvent('milestone'); Snd.cheer(4);
    FX.banner('⚡ GIỜ VÀNG ĐẠI LỄ ⚡', 'Pháo hoa x2 kích thước · x2 điểm BXH · 60 giây', 5, 'golden');
    MC.say('Giờ vàng đại lễ đã bắt đầu! Toàn bộ pháo hoa nhân đôi trong sáu mươi giây!', 'golden');
    for (let i = 0; i < 8; i++) after(i * 0.65, () => skyL.push({ u: { name: '福' }, text: 'Giờ Vàng Đại Lễ', x: lerp(55, W - 55, (i % 4) / 3) + rand(-18, 18), y: SHORE - 42 - (i % 2) * 28, vy: -rand(26, 36), ph: rand(0, 6), t: 0 }));
    UI.log('⚡ Kích hoạt GIỜ VÀNG ĐẠI LỄ – cấp ' + level, 'big');
  }

  /* ---------- 5 Bộ Kịch Bản Voice MC AI & Bong Bóng Chibi ---------- */
  const JOIN_LINES = [
    'Chào mừng {name} đã ghé thăm đêm hội pháo hoa! Hôm nay bạn chuẩn bị Tết đến đâu rồi?',
    'A lô {name} ơi, vào sân khấu chọn ngay một góc đẹp bên bờ sông để ngắm pháo hoa cùng cả nhà nhé!',
    'Chào {name} mới vào live! Thả nhẹ vài trái tim để nhân vật của bạn lên đèn pháo bông nào!',
    'Năm mới sắp sang, chào đón {name} đến với đêm hội rực rỡ! Chúc bạn một ngày thật nhiều năng lượng nha!',
    'Nhìn xem ai vừa xuất hiện dưới khán đài kìa — xin chào {name}, bạn muốn bắn pháo hoa màu gì tối nay?'
  ];
  const IDLE_LINES = [
    'Cả nhà mình đang xem live ở tỉnh thành nào thế? Comment tên quê hương để cùng nhau bắn pháo chúc Tết nào!',
    'Năm cũ sắp qua rồi, điều ước lớn nhất của mọi người trong năm mới là gì? Nhắn lên bầu trời pháo hoa ngay nhé!',
    'Chỉ cần gõ chữ Chúc Tết hoặc Tài Lộc, tên và lời chúc của bạn sẽ bay thẳng lên bầu trời đêm hội!',
    'Thanh năng lượng Giờ Vàng sắp đầy rồi cả nhà ơi, cùng nhau gõ màn hình thả tim để kích hoạt đại tiệc pháo hoa miễn phí nha!',
    'Tết này mọi người thích ngắm pháo hoa tầm cao hay thích không khí quây quần bên gia đình hơn?'
  ];
  const GIFT_SMALL_LINES = [
    'Cảm ơn {name} đã khai hỏa một chùm pháo hoa rực rỡ! Chúc bạn năm mới tấn tài tấn lộc!',
    'Pháo hoa đăng đã bay lên mang theo tên của {name}! Chúc bạn một năm mới rạng rỡ như ánh pháo đêm giao thừa!',
    'Quá rực rỡ! Cảm ơn {name} đã thắp sáng bầu trời đêm hội, chúc bạn sức khỏe dồi dào, công việc thuận lợi!',
    'Đỉnh quá {name} ơi! Dàn pháo thác lửa đã bùng cháy, chúc bạn năm mới bứt phá mọi mục tiêu!'
  ];
  const GIFT_VIP_LINES = [
    'Trân trọng cảm ơn đại gia {name} đã kích hoạt siêu phẩm pháo hoa! Kính chúc {name} năm mới an khang thịnh vượng, vạn sự như ý, phú quý cát tường!',
    'Cả khán đài cùng hướng mắt lên bầu trời chào đón màn trình diễn độc quyền từ {name}! Chúc bạn một năm mới rực rỡ vinh quang và thành công vượt bậc!',
    'Rồng vàng cất cánh vinh danh {name}! Cảm ơn món quà cực khủng của bạn, chúc {name} và gia đình một mùa xuân ấm áp, hạnh phúc viên mãn!'
  ];
  const CHIBI_WISHES = [
    'Năm mới phát tài!',
    'Vạn sự như ý!',
    'Tiền vô như nước!',
    'Bình an & Hạnh phúc!',
    'Công thành danh toại!',
    'Tình duyên phơi phới!',
    'Mãi đỉnh luôn bạn ơi!'
  ];
  const fillName = (tpl, name) => String(tpl).replace(/\{name\}|\[Tên\]/g, name);

  function triggerIdlePrompt() {
    const line = IDLE_LINES[idleVoiceIdx % IDLE_LINES.length];
    idleVoiceIdx++;
    MC.say(line, 'welcome');
    UI.log('🎤 MC giữ nhịp phòng live: ' + truncate(line, 56), 'sys');
  }

  /* ---------- Sự kiện ---------- */
  function touch() { lastEvent = time; }
  function onJoin(raw) {
    const u = user(raw); stats.viewers++;
    const c = chibiFor(u); c.wave = time + 2.5;
    c.bubble = { text: '👋 Xin chào cả nhà!', until: time + 3.2, at: time };
    if (CFG.joinVoice && time - lastJoinVoice > 12) {
      lastJoinVoice = time;
      MC.say(fillName(pick(JOIN_LINES), u.name), 'welcome');
      UI.log(`👋 Chào mừng ${u.name} vào phòng live!`, 'sys');
    }
    return u;
  }
  let lastLikeBurst = -99;
  function sideFireworks(u) {
    // Bắn pháo hoa đối xứng 2 bên trái - phải sân khấu cực đẹp (mốc 300 tim)
    const c1 = u && u.color && u.color !== 'rainbow' ? u.color : pick(['#ff5fb4', '#ffd23f', '#25F4EE', '#ff8a1f']);
    const c2 = pick(['#ffd23f', '#25F4EE', '#ff5fb4', '#3dff7a', '#b25bff']);
    const types = ['peony', 'chrys', 'ring', 'multi'];
    // Nhịp 1: 2 bên cánh ngoài
    FX.rocket({ x0: 44, y0: SHORE - 8, x: W * 0.2, y: H * 0.32, type: pick(types), color: c1, scale: 0.92 });
    FX.rocket({ x0: W - 44, y0: SHORE - 8, x: W * 0.8, y: H * 0.32, type: pick(types), color: c1, scale: 0.92 });
    // Nhịp 2: 2 bên tầng cao hơn sau 0.38s
    after(0.38, () => {
      FX.rocket({ x0: 76, y0: SHORE - 8, x: W * 0.3, y: H * 0.23, type: pick(types), color: c2, scale: 0.88 });
      FX.rocket({ x0: W - 76, y0: SHORE - 8, x: W * 0.7, y: H * 0.23, type: pick(types), color: c2, scale: 0.88 });
    });
  }
  function onLike(raw, count = 1) {
    touch(); const u = user(raw); count = Math.max(1, count | 0); u.likes += count; stats.likes += count;
    const c = chibiFor(u); c.wave = time + 1.4;
    if (!c.bubble || c.bubble.until < time) c.bubble = { text: pick(CHIBI_WISHES), until: time + 3.2, at: time };
    Snd.playEvent('like', clamp((c.x / W) * 2 - 1, -1, 1) * 0.7);
    for (let i = 0; i < Math.min(count, 3); i++) { const p = FX.spawn({ g: -12, drag: 0.98, life: 1.5, size: 4.5, color: '#ff5fb4', floor: H }); if (p) { p.x = c.x + rand(-8, 8); p.y = FEET - 80; p.vx = rand(-15, 15); p.vy = rand(-70, -40); } }
    // Lưu ý: Thả tim KHÔNG cộng vào thanh xu/cấp quà Lễ Hội (energyAdd)
    if (count >= 300) {
      sideFireworks(u);
    } else if (time - lastLikeBurst > 0.35) {
      lastLikeBurst = time;
      // Bắn pháo hoa cơ bản đa sắc từ dưới lên
      const nShots = count >= 20 ? 2 : 1;
      for (let i = 0; i < nShots; i++) {
        after(i * 0.22, () => {
          const sp = spot();
          FX.rocket({
            x0: clamp(c.x + rand(-35, 35), 36, W - 36), y0: SHORE - 6,
            x: clamp(sp.x, 55, W - 55), y: H * rand(0.28, 0.46),
            type: pick(['peony', 'chrys', 'ring', 'multi']),
            color: u.color || pick(PALETTE),
            scale: 0.82
          });
        });
      }
    }
    const th = likeTh();
    while (u.likeLv < 5 && u.likes >= th[u.likeLv]) { u.likeLv++; likeFx(u, c, u.likeLv, count >= 300); }
    if (u.likeLv >= 5 && u.likes >= th[4] + 500 * (u.l5 + 1)) { u.l5++; likeFx(u, c, 5, count >= 300); }
  }
  function likeFx(u, c, lv, alreadyFiredSides = false) {
    c.bubble = { text: pick(CHIBI_WISHES), until: time + 3.6, at: time };
    if (lv === 1) {
      c.sparkler = time + 6;
      MC.say(`Tuyệt vời ${u.name} ơi! Nhân vật của bạn đã sáng rực pháo bông rồi, cảm ơn bạn đã góp lửa cho đêm hội!`, 'follow');
    }
    if (lv === 2) {
      FX.rocket({ x0: c.x, y0: SHORE - 6, x: clamp(c.x + rand(-40, 40), 50, W - 50), y: H * rand(0.32, 0.46), type: pick(['peony', 'ring', 'chrys']), color: pick(PALETTE), scale: 0.85 });
    }
    if (lv === 3) {
      c.crown = 1;
      if (!alreadyFiredSides) sideFireworks(u);
      MC.say(`Tuyệt vời ${u.name} ơi! Nhân vật của bạn đã sáng rực pháo bông rồi, cảm ơn bạn đã góp lửa cho đêm hội!`, 'follow');
    }
    if (lv === 4) {
      c.crown = 2;
      if (!alreadyFiredSides) sideFireworks(u);
      FX.fountain(c.x, 4);
      MC.say(`Hoan hô chiến thần thả tim ${u.name}! Một tràng pháo thăng thiên dành tặng riêng cho sự nhiệt tình của bạn!`, 'follow');
    }
    if (lv === 5) {
      c.crown = 3;
      sideFireworks(u);
      FX.meteors(1.4, ['#ff5fb4', '#ffd23f', '#25F4EE']);
      MC.say(`Hoan hô chiến thần thả tim ${u.name}! Một tràng pháo thăng thiên dành tặng riêng cho sự nhiệt tình của bạn!`, 'follow');
    }
    if (lv >= 3) UI.log(`❤️ ${u.name} đạt mốc ${u.likes} tim (Pháo 2 bên)`, 'sys');
  }
  const WISH_KW = ['chuc', 'tet', 'an khang', 'tai loc', 'yeu', 'vui', 'nam moi', 'phat tai', 'may man', 'hanh phuc', 'van su', 'binh an', 'suc khoe', 'thinh vuong', 'xuan', 'phuc', 'loc', '2027', 'uoc', 'giau', 'ha noi', 'sai gon', 'tp hcm', 'da nang', 'hue', 'hai phong', 'can tho', 'nghe an', 'thanh hoa', 'quang ninh', 'da lat', 'nha trang', 'vung tau', 'binh duong', 'dong nai'];
  const FUN_KW = ['haha', 'hihi', 'hehe', 'kkk', '=))', ':))', 'lol', 'buon cuoi', 'meo', 'cuoi', 'hai', 'troll', 'xiu', 'ngau', 'iu', 'hon', 'coca', 'cooca', 'pepsi', 'ruou', 'vang', 'sam panh', 'bia', 'dzo', 'nhau', 'tra sua', 'cocktail', 'nuoc', 'uong'];
  const FUN_SHAPES = ['coca', 'wink', 'wine', 'heartEyes', 'champagne', 'laugh', 'beer', 'cool', 'boba', 'starEyes', 'cocktail', 'cat', 'kiss', 'smiley'];
  let funIdx = 0;
  function pickFunShape(s) {
    if (s.includes('coca') || s.includes('cooca') || s.includes('pepsi')) return 'coca';
    if (s.includes('sam panh') || s.includes('champagne')) return 'champagne';
    if (s.includes('vang') || s.includes('ruou')) return 'wine';
    if (s.includes('bia') || s.includes('dzo') || s.includes('nhau')) return 'beer';
    if (s.includes('tra sua') || s.includes('boba')) return 'boba';
    if (s.includes('cocktail')) return 'cocktail';
    const sh = FUN_SHAPES[funIdx % FUN_SHAPES.length];
    funIdx++;
    return sh;
  }
  function shouldFireTextFw(ft, s) {
    const mode = CFG.textFwMode || 'smart';
    if (mode === 'all') return ft.length >= 2;
    const customKws = (CFG.textFwKw || '').split(',').map(x => stripVN(x.trim())).filter(Boolean);
    const hitKw = customKws.some(k => s.includes(k)) || WISH_KW.some(k => s.includes(k));
    if (mode === 'keyword') return hitKw;
    // Chế độ smart: khớp từ khóa HOẶC câu chúc/tỉnh thành/điều ước đẹp (2..maxWish ký tự)
    return hitKw || (ft.length >= 2 && ft.length <= (CFG.maxWish || 28));
  }
  function badFilter(t) {
    const s = ' ' + stripVN(t).replace(/[^a-z0-9 ]/g, ' ') + ' ';
    const words = CFG.banned.split(',').map(w => stripVN(w.trim())).filter(Boolean);
    for (const w of words) if (s.includes(' ' + w + ' ')) return 'Chúc năm mới vạn sự như ý';
    return t;
  }
  function queueSketch(u, badge, roomTotal = 0) {
    if (sketchQ.length > 8) sketchQ.shift();
    sketchQ.push({ u, badge, roomTotal });
  }
  function fireSketch(item) {
    const { u, badge, roomTotal } = item;
    const c = chibiFor(u); c.jump = time; c.wave = time + 3; c.aura = Math.max(c.aura, time + 8);
    if (!c.crown) c.crown = 1;
    const tx = W / 2, ty = H * 0.31;
    FX.rocket({
      x0: clamp(c.x, 40, W - 40), y0: FEET - 40, x: tx, y: ty,
      type: 'strobe', spiral: true, color: '#ffd27a', scale: 0.75, label: u.name,
      onBurst: (bx, by) => {
        FX.avatarSketch(u, bx, by, roomTotal ? 90 : 80, { badge, hold: roomTotal ? 6.4 : 5.4 });
        if (roomTotal) {
          FX.waterfall(3.6);
          fan(u, 7, 'rainbow');
        }
      }
    });
  }
  function onComment(raw, text) {
    touch(); const u = user(raw); let t = String(text || '').trim().slice(0, 200); if (!t) return;
    const c = chibiFor(u); const s0 = stripVN(t);
    u.comments++; stats.comments++;
    Snd.playEvent('comment', clamp((c.x / W) * 2 - 1, -1, 1) * 0.7);
    UI.log(`💬 ${u.name}: ${t}`);
    const m = s0.match(/^!mau\s+([a-z]+)/);
    if (m) {
      const k = m[1]; if (k === 'cauvong') u.color = 'rainbow'; else if (COLORS[k]) u.color = COLORS[k]; else { c.bubble = { text: 'Màu: do/cam/vang/xanh/tim/hong...', until: time + 3, at: time }; return; }
      c.bubble = { text: '🎨 Màu pháo: ' + k, until: time + 3, at: time };
      FX.rocket({ x0: c.x, y0: FEET - 40, x: clamp(c.x, 60, W - 60), y: H * 0.45, type: 'peony', color: ucolor(u), scale: 0.7 }); return;
    }
    if (Mini.active && /^\d{1,2}$/.test(t)) { Mini.guess(u, parseInt(t, 10)); c.bubble = { text: '🎯 ' + t.padStart(2, '0'), until: time + 3, at: time }; return; }
    const ft = badFilter(t), s = stripVN(ft);
    c.bubble = { text: truncate(ft, 24), until: time + 4, at: time };
    if (FUN_KW.some(k => s.includes(k)) && time - u.lastFun > 3) {
      u.lastFun = time;
      const sp = spot('mid');
      const emo = pickFunShape(s);
      FX.rocket({ x: sp.x, y: clamp(sp.y, H * 0.25, H * 0.4), type: emo, label: u.name, scale: 0.96 });
    } else if (shouldFireTextFw(ft, s) && time - u.lastWish > 6) {
      u.lastWish = time;
      if (wishQ.length >= 6) wishQ.shift();
      wishQ.push({ u, text: truncate(ft, CFG.maxWish), wish: pick(CHIBI_WISHES) });
    }
    const kws = CFG.lanternKw.split(',').map(x => stripVN(x.trim())).filter(Boolean);
    if ((!kws.length || kws.some(k => s.includes(k))) && time - u.lastLantern > 8) { u.lastLantern = time; addSkyLantern(u, ft); }

    // Mốc Comment Cá Nhân: đủ lượt -> Pháo Hoa Phác Họa Ảnh Avatar + Khắc Tên Tri Ân
    const uGoal = Math.max(2, Number(CFG.commentUserGoal) || 5);
    if (u.comments % uGoal === 0) {
      u.score += 25 * (golden > 0 ? 2 : 1);
      energyAdd(3);
      Snd.playEvent('milestone');
      queueSketch(u, `💬 TRI ÂN · ${u.comments} COMMENT`, 0);
      MC.say(`Tri ân ${u.name} đã đạt mốc ${u.comments} bình luận! Pháo hoa phác họa ảnh đại diện!`, 'comment');
      UI.log(`💬✨ Mốc cá nhân: ${u.name} đạt ${u.comments} comment → Pháo phác họa Avatar!`, 'big');
    }

    // Mốc Comment Toàn Phòng: đủ tổng lượt -> Bão Pháo Tri Ân Cộng Đồng + Năng Lượng Giờ Vàng
    const rGoal = Math.max(5, Number(CFG.commentRoomGoal) || 25);
    if (stats.comments % rGoal === 0) {
      const topC = [...users.values()].sort((a, b) => b.comments - a.comments)[0] || u;
      energyAdd(Math.max(15, Math.round(target * 0.08)));
      Snd.playEvent('milestone');
      FX.banner(`💬 MỐC ${stats.comments} COMMENT ĐÊM HỘI!`, `Tri ân ${u.name} & Top bình luận ${topC.name}`, 4.5, 'golden');
      queueSketch(topC, `🏆 TOP COMMENT · MỐC ${stats.comments}`, stats.comments);
      MC.say(`Chúc mừng phòng live đạt mốc ${stats.comments} bình luận! Bắn pháo hoa phác họa tri ân ${topC.name}!`, 'comment');
      UI.log(`🎆 MỐC PHÒNG LIVE: Đạt ${stats.comments} comment! Tri ân ${topC.name} (+năng lượng Giờ Vàng)`, 'big');
    }
  }
  function onFollow(raw, kind = 'follow') {
    touch(); const u = user(raw); const c = chibiFor(u); c.jump = time; c.wave = time + 2;
    c.bubble = { text: pick(CHIBI_WISHES), until: time + 3.6, at: time };
    Snd.playEvent('share', clamp((c.x / W) * 2 - 1, -1, 1) * 0.7);
    addSkyLantern(u, kind === 'share' ? 'Cảm ơn đã chia sẻ!' : 'Chúc Mừng Năm Mới');
    addWaterLantern();
    const isCustomTpl = CFG.thankTpl && CFG.thankTpl.trim() && CFG.thankTpl.trim() !== DEFAULT_CFG.thankTpl;
    const msg = isCustomTpl
      ? fillName(CFG.thankTpl, u.name)
      : (kind === 'share'
        ? `Cảm ơn ${u.name} đã chia sẻ phiên live! Chúc bạn năm mới bình an, may mắn gõ cửa cả năm!`
        : `Cảm ơn ${u.name} đã follow! Chúc bạn năm mới vạn sự hanh thông, tiền vào như nước!`);
    MC.say(msg, 'follow');
    energyAdd(kind === 'share' ? 3 : 2);
    UI.log(`${kind === 'share' ? '↗ Share' : '➕ Follow'}: ${u.name}`, 'sys');
  }
  function onGift(raw, gift) {
    touch(); const u = user(raw);
    const found = typeof TikTokGifts !== 'undefined' ? TikTokGifts.lookup(gift) : null;
    const gid = gift.id || found?.id || 0;
    const coins = Math.max(1, (gift.coins || found?.coins || 1) | 0), n = clamp(gift.count | 0 || 1, 1, 999), total = coins * n;
    const name = gift.name || found?.vi || found?.name || 'Quà TikTok';
    const icon = typeof TikTokGifts !== 'undefined' ? TikTokGifts.iconUrl({ id: gid, name, coins, img: gift.img }) : '';
    const eff = gift.forceEffect || (typeof TikTokGifts !== 'undefined' ? TikTokGifts.resolveEffect({ id: gid, name, coins }) : 'auto');
    const effCoins = { c1: 1, c5: 5, c20: 20, c50: 50, c99: 99, c199: 199, c300: 300, c1000: 1000 }[eff] || coins;

    const c = chibiFor(u); c.wave = time + 2; c.last = time + 30;
    c.bubble = { text: pick(CHIBI_WISHES), until: time + 3.8, at: time };
    u.coins += total; u.score += total * 10 * (golden > 0 ? 2 : 1); stats.coins += total; stats.gifts += n;
    energyAdd(total); toast(u, name, n, coins, icon);
    if (UI.popGiftBar && gid) UI.popGiftBar(gid);
    if (effCoins >= 20) c.aura = time + 12;
    if (effCoins >= 99) { c.vip = time + 60; c.crown = 3; }
    UI.log(`🎁 ${u.name} tặng ${name}${gid ? ' #' + gid : ''} x${n} (${total} xu)`, effCoins >= 99 ? 'big' : 'gift');
    MC.giftThanks(u, name, n, effCoins);
    const key = u.id + '|' + (gid || name); let cb = combos.get(key);
    if (!cb || time - cb.last > 5) cb = { count: 0, last: time }; const prev = cb.count; cb.count += n; cb.last = time; combos.set(key, cb);
    if (combos.size > 300) for (const [k, v] of combos) if (time - v.last > 10) combos.delete(k);
    if (eff === 'sketch') { Snd.playEvent('milestone'); queueSketch(u, `🎁 TRI ÂN · ${name.toUpperCase()}`, 0); return; }
    if (eff === 'rain') { Snd.playEvent('giftSmall'); queueSmallFn(() => { const sp = spot('high'); FX.rocket({ x: sp.x, y: sp.y + 40, type: 'peony', color: 'rainbow', scale: 1.2, onBurst: (x, y) => FX.avatarRain(u, x, y) }); }, 45); return; }
    if (effCoins >= 99) { Snd.playEvent('giftVip'); for (let i = 0; i < Math.min(n, 3); i++) queueBig(u, effCoins, name); return; }
    Snd.playEvent('giftSmall');
    const units = Math.min(n, effCoins < 5 ? 5 : 3);
    for (let i = 0; i < units; i++) queueSmall(u, effCoins);
    comboFx(u, prev, cb.count);
  }
  function comboFx(u, a, b) {
    const crossed = th => a < th && b >= th;
    if (crossed(10)) queueSmallFn(() => fan(u, 7, 'rainbow'), 30);
    if (crossed(20)) queueSmallFn(() => { const sp = spot('high'); FX.rocket({ x: sp.x, y: sp.y + 40, type: 'peony', color: 'rainbow', scale: 1.2, onBurst: (x, y) => FX.avatarRain(u, x, y) }); }, 35);
    if (crossed(30)) queueSmallFn(() => machineGun(u), 40);
    for (let th = 50; th <= b; th += 50) if (a < th) queueSmallFn(() => miniParty(u, th), 60);
  }
  function fan(u, k, color) {
    const types = ['peony', 'ring', 'chrys', 'multi'];
    for (let i = 0; i < k; i++) { const f = k === 1 ? 0.5 : i / (k - 1); FX.rocket({ x0: W / 2 + rand(-10, 10), y0: HORIZON + 4, x: lerp(W * 0.12, W * 0.88, f), y: H * (0.26 + Math.abs(f - 0.5) * 0.22), type: pick(types), color: color === 'rainbow' ? RAINBOW[i % 8] : color, scale: 0.85 }); }
  }
  function machineGun(u) {
    MC.say(`${u.name} combo ba mươi! Bắn liên thanh!`);
    for (let i = 0; i < 15; i++) after(i * 0.4, () => { const sp = spot(); FX.rocket({ x: sp.x, y: sp.y, type: pick(['peony', 'chrys', 'ring', 'strobe']), color: u.color || pick(PALETTE), scale: 0.85 }); });
  }
  function miniParty(u, th) {
    FX.banner(`ĐẠI TIỆC MINI x${th}`, 'Combo từ ' + u.name, 3.5, 'vip'); FX.waterfall(4.5); MC.say(`Đại tiệc mini! Cảm ơn ${u.name} combo ${th}!`);
    for (let w = 0; w < 3; w++) after(w * 2.2, () => fan(u, 5, pick(['rainbow', '#ffd23f', '#ff5fb4'])));
    after(6.6, () => FX.rocket({ x: W / 2, y: H * 0.3, type: 'text', text: u.name, color: 'rainbow' }));
  }

  /* ---------- Hàng đợi ưu tiên ---------- */
  function queueSmall(u, coins) {
    if (coins < 5 && (CFG.preset === 'peak' || CFG.quality === 'light')) { batch1++; return; }
    queueSmallFn(() => smallFx(u, coins), coins);
  }
  function queueSmallFn(fn, prio) {
    smallQ.push({ fn, prio, t: time });
    if (smallQ.length > 70) { smallQ.sort((a, b) => a.prio - b.prio); smallQ.splice(0, smallQ.length - 60); }
  }
  function smallFx(u, coins) {
    const col = ucolor(u);
    if (coins < 5) {
      const sp = spot(); FX.rocket({ x: sp.x, y: sp.y, type: pick(['peony', 'chrys', 'ring', 'strobe', 'multi', 'chameleon', 'crossette', 'willow']), color: col, label: u.name, scale: 0.85 });
    } else if (coins < 20) {
      const sp = spot('mid');
      FX.rocket({ x: sp.x, y: Math.max(sp.y, H * 0.34), type: 'heart', color: '#ff5fb4', onBurst: (x, y) => { FX.avatarHeart(u, x, y, 4); setTimeout(() => FX.textShape(u.name, x, y + 92, 0.55, { color: '#ffd27a', hold: 3, size: 40 }), 200); } });
      FX.rocket({ x: clamp(sp.x - 120, 40, W - 40), y: sp.y + 30, type: 'flower', scale: 0.7 });
      FX.rocket({ x: clamp(sp.x + 120, 40, W - 40), y: sp.y + 30, type: 'flower', scale: 0.7 });
    } else if (coins < 50) {
      FX.waterfall(4); FX.halo(u, 7);
      for (let i = 0; i < 10; i++) after(0.4 + i * 0.36, () => { const sp = spot('high'); FX.rocket({ x: sp.x, y: sp.y, type: pick(['chrys', 'peony', 'palm', 'multi']), color: col, scale: 0.95 }); });
      after(1.8, () => FX.lanternBanner(u, W / 2, H * 0.55));
    } else {
      FX.waterfall(5); FX.halo(u, 7);
      for (let i = 0; i < 10; i++) after(0.3 + i * 0.32, () => { const sp = spot('mid'); FX.rocket({ x: sp.x, y: sp.y, type: pick(['bees', 'chameleon', 'multi']), scale: 0.9 }); });
      after(1.2, () => FX.ribbon(() => { const r = FX.textShape(u.name, W / 2, H * 0.24, 1, { color: 'rainbow', hold: 4 }); FX.crown(r.x - r.w / 2 + 14, r.y - r.h * 0.75, 5); }));
    }
  }
  function queueBig(u, coins, gname) {
    const job = { u, coins, gname, exclusive: coins >= 500, dur: coins >= 500 ? 31 : coins >= 300 ? 21 : Math.max(15, CFG.spotlight + 3) };
    bigQ.push(job); if (CFG.priorityJump) bigQ.sort((a, b) => b.coins - a.coins);
  }
  function runBig(job) {
    const { u, coins, gname } = job;
    FX.spotlight(coins >= 500 ? 30 : coins >= 300 ? 20 : CFG.spotlight);
    MC.say(fillName(pick(GIFT_VIP_LINES), u.name), 'vip');
    vipAdd(u, coins);
    if (coins >= 500) return script30(job);
    // 99–499: 4 đợt rút gọn
    FX.banner('MÀN TRÌNH DIỄN ĐẶC BIỆT', 'TỪ ' + u.name.toUpperCase(), 3.5, 'gold'); FX.waterfall(3.5); FX.gate();
    [2.6, 3.8, 5].forEach((t, i) => after(t, () => fan(u, 5, ['#ff8a1f', '#ffd23f', 'rainbow'][i])));
    after(3.2, () => FX.explode('bees', W / 2, H * 0.36, { scale: 1 }));
    if (coins < 200) after(6, () => FX.dragon({ dur: 5, onEnd: (x, y) => FX.explode('lotus', W / 2, H * 0.3, { scale: 1.5 }) }));
    else after(6, () => FX.phoenix({ dur: 5, onEnd: () => [0.25, 0.5, 0.75].forEach((f, i) => setTimeout(() => FX.explode('willow', W * f, H * 0.24, { scale: 1.5 }), i * 250)) }));
    if (coins >= 300) after(12, () => FX.constellation(u, W / 2, H * 0.42, 105));
    after(coins >= 300 ? 19 : 11.5, () => {
      if (coins < 199) FX.ribbon(() => { const r = FX.textShape(u.name, W / 2, H * 0.3, 1.1, { color: 'rainbow', hold: 4.5 }); FX.crown(r.x - r.w / 2 + 14, r.y - r.h * 0.75, 5); });
      else FX.thunderName(u.name);
      FX.moonAvatar(u, 15); Snd.cheer(3.5);
    });
  }
  function script30(job) {
    const { u } = job; Snd.setMode('edm');
    // Đợt 1: Khai màn (0–4s)
    FX.state.dark = 0.9; FX.state.darkHold = 3.5; FX.waterfall(4.2, 1); FX.waterfall(4.2, -1); FX.gate(); setTimeout(FX.gate, 1600);
    FX.banner('MÀN TRÌNH DIỄN ĐẶC BIỆT', 'TỪ ' + u.name.toUpperCase(), 4.2, 'vip'); FX.wheel(30, SHORE - 30, 9); FX.wheel(W - 30, SHORE - 30, 9);
    // Đợt 2: Nhịp điệu (5–12s)
    [5, 7.4, 9.8].forEach((t, i) => after(t, () => fan(u, 7, ['#ff8a1f', '#ffd23f', 'rainbow'][i])));
    [6.2, 8.6, 11].forEach((t, i) => after(t, () => FX.explode(i % 2 ? 'crossette' : 'bees', W * (0.3 + i * 0.2), H * 0.34, { scale: 1.1 })));
    after(8, () => { FX.waterShell(W * 0.25); FX.waterShell(W * 0.75); });
    // Đợt 3: Cao trào thần thoại (13–22s)
    after(13, () => FX.dragon({ dur: 6, onEnd: () => [0.22, 0.5, 0.78].forEach((f, i) => setTimeout(() => FX.explode('willow', W * f, H * 0.2, { scale: 1.8 }), i * 300)) }));
    after(15.5, () => FX.phoenix({ dur: 5.5 }));
    after(19.5, () => FX.constellation(u, W / 2, H * 0.43, 100));
    // Đợt 4: Khắc tên kết màn (23–30s)
    after(23, () => {
      FX.vipBoard(u, 25);
      FX.rocket({ x: W / 2, y: H * 0.26, type: 'text', text: u.name, color: 'rainbow', scale: 1.25, hold: 5 });
      const wishes = ['VẠN SỰ NHƯ Ý', 'AN KHANG THỊNH VƯỢNG', 'TÀI LỘC ĐẦY NHÀ', 'XUÂN 2027'];
      wishes.forEach((w, i) => after(0.5 + i * 0.5, () => FX.rocket({ x: W / 2, y: H * (0.34 + i * 0.055), type: 'text', text: w, color: ['#ffd23f', '#ff5fb4', '#2ef2d0', '#ff8a1f'][i], scale: 0.62, hold: 4.6 })));
    });
    after(29, () => { FX.explode('peony', W * 0.2, H * 0.2, { scale: 1.6, color: '#ffd27a' }); FX.explode('peony', W * 0.8, H * 0.2, { scale: 1.6, color: '#ffd27a' }); Snd.boom(1, 0); Snd.cheer(4, 0.3); });
    after(31, () => { if (golden <= 0) Snd.setMode('tet'); });
  }
  function vipAdd(u, coins) {
    const e = vipList.find(v => v.u === u); if (e) e.coins += coins; else vipList.push({ u, coins });
    vipList.sort((a, b) => b.coins - a.coins); if (vipList.length > 20) vipList.length = 20;
  }

  /* ---------- Thông báo quà ---------- */
  function toast(u, gname, n, coins, icon = '') {
    const e = toasts.find(t => t.u === u && t.g === gname && t.until > time);
    if (e) { e.n += n; e.until = time + 4; e.pop = time; if (icon) e.icon = icon; return; }
    toasts.push({ u, g: gname, n, coins, icon, until: time + 4, pop: time, born: time });
    while (toasts.length > 4) toasts.shift();
  }

  /* ---------- MC AI + Hiệu ứng Voice Lạ + File Voice Ngoài (Khóa đơn luồng chống đọc lặp / đè giọng) ---------- */
  const MC = {
    q: [], cur: null, pend: new Map(), recent: new Map(), capText: '', capUntil: 0, ut: null, to: null,
    say(text, cat = 'welcome') {
      if (!CFG.tts && !CFG.showCaption) return;
      const clean = String(text || '').trim();
      if (!clean) return;
      // Chặn đọc lặp cùng 1 câu trong vòng 4.5 giây
      const now = Date.now();
      const prev = this.recent.get(clean);
      if (prev && now - prev < 4500) return;
      this.recent.set(clean, now);
      if (this.recent.size > 40) { for (const [k, ts] of this.recent) if (now - ts > 8000) this.recent.delete(k); }
      // Giữ hàng đợi gọn tối đa 2 câu để không bị dồn giọng trễ
      while (this.q.length >= 2) this.q.shift();
      this.q.push({ text: clean, cat: cat || 'welcome', forceAudition: false });
      this.pump();
    },
    sayNow(text, cat = 'welcome', forceAudition = true) {
      const clean = String(text || '').trim();
      if (!clean) return;
      clearTimeout(this.to);
      this.q.length = 0;
      this.cur = null;
      this.ut = null;
      Snd.stopVoice();
      this.q.push({ text: clean, cat: cat || 'welcome', forceAudition: !!forceAudition });
      this.pump();
    },
    giftThanks(u, gname, n, coins) {
      const k = u.id + '|' + gname; let p = this.pend.get(k);
      if (!p) {
        p = { u, gname, n: 0, coins };
        this.pend.set(k, p);
        setTimeout(() => {
          this.pend.delete(k);
          if (p.coins >= 99) return; // Quà lớn 99+ xu đã đọc câu chúc VIP riêng ngay khi chạy kịch bản
          let tpl;
          if (p.coins >= 20 && p.coins < 50) tpl = GIFT_SMALL_LINES[3];
          else if (p.coins >= 5 && p.coins < 20) tpl = GIFT_SMALL_LINES[1];
          else tpl = pick(GIFT_SMALL_LINES);
          this.say(fillName(tpl, p.u.name), 'gift');
        }, p.coins >= 5 ? 1600 : 2200);
      }
      p.n += n;
    },
    voice() {
      if (!('speechSynthesis' in window)) return null; const vs = speechSynthesis.getVoices();
      const vi = vs.filter(v => /^vi/i.test(v.lang));
      if (CFG.voice === 'browser:vi-male') {
        return vi.find(v => /nam|minh|an\b|male|man/i.test(v.name)) || vi[1] || vi[0] || null;
      }
      if (CFG.voice === 'browser:vi-female') {
        return vi.find(v => /hoai|my|mai|linh|lan|nu|female|woman/i.test(v.name)) || vi[0] || null;
      }
      return vs.find(v => v.name === CFG.voice) || vi[0] || null;
    },
    speakBrowser(it, preset, onFinish) {
      if (!('speechSynthesis' in window)) { this.to = setTimeout(onFinish, 1600 + it.text.length * 55); return; }
      Snd.duck(true);
      try {
        const ut = new SpeechSynthesisUtterance(it.text);
        ut.lang = 'vi-VN';
        const genderPitch = CFG.voice === 'browser:vi-male' ? 0.78 : CFG.voice === 'browser:vi-female' ? 1.12 : 1.0;
        ut.rate = clamp((CFG.ttsRate || 1.15) * preset.rate, 0.5, 2.2);
        const basePitch = (CFG.ttsPitch ?? 1.0) * preset.pitch * genderPitch;
        ut.pitch = clamp(preset.randomPitch ? basePitch * rand(0.65, 1.35) : basePitch, 0.25, 2.0);
        ut.volume = clamp((CFG.volMaster / 100) * ((CFG.volVoice ?? 95) / 100), 0, 1);
        const v = this.voice(); if (v) ut.voice = v;
        ut.onend = ut.onerror = onFinish;
        this.ut = ut;
        speechSynthesis.speak(ut);
        this.to = setTimeout(() => { try { speechSynthesis.cancel(); } catch (e) { } onFinish(); }, 4200 + it.text.length * 120);
      } catch (e) { this.to = setTimeout(onFinish, 2500); }
    },
    speakTts(it, onFinish) {
      const doneCb = onFinish || (() => this.done());
      const muted = Snd.isCtrlMuted ? Snd.isCtrlMuted(!!it.forceAudition) : (!STAGE_ONLY && CFG.muteControlAudio);
      if (!CFG.tts || !Snd.ready || muted) { this.to = setTimeout(doneCb, 1400 + it.text.length * 40); return; }
      const preset = Snd.getVoicePreset(CFG.voiceStyle);
      Snd.playVoiceCue(preset.key);
      const delay = preset.cue === 'none' ? 0 : 180;
      const rate = clamp((CFG.ttsRate || 1.02) * preset.rate, 0.7, 1.6);
      const pitch = clamp((CFG.ttsPitch ?? 1.0) * preset.pitch, 0.65, 1.5);

      setTimeout(async () => {
        if (this.cur !== it) return;
        const eng = CFG.voiceEngine || 'auto';
        // 1. Nguồn TTS ngoài (FPT.AI / URL ngoài tùy chỉnh)
        if (eng === 'fpt' || eng === 'custom_url') {
          const ok = await Snd.playExternalTts(it.text, rate, () => doneCb());
          if (ok || this.cur !== it) return;
        }
        // 2. Giọng AI Việt Bản Địa (6 giọng Piper Studio Offline + Song Ca + Microsoft Neural Việt)
        const wantAi = eng === 'ai' || (eng === 'auto' && (!CFG.voice || String(CFG.voice).startsWith('ai:')));
        if (wantAi) {
          const vKey = String(CFG.voice || '').startsWith('ai:') ? CFG.voice : 'ai:piper:duo';
          const ok = await Snd.playAiTts(it.text, vKey, rate, pitch, () => doneCb(), it.cat, !!it.forceAudition);
          if (ok || this.cur !== it) return;
        }
        // 3. Dự phòng giọng trình duyệt (Web Speech API)
        if (this.cur === it) this.speakBrowser(it, preset, doneCb);
      }, delay);
    },
    pump() {
      if (this.cur || !this.q.length) return;
      const it = this.q.shift(); this.cur = it; this.capText = it.text; this.capUntil = 1e9;
      const slot = 'voice_' + (it.cat || 'welcome');
      const hasExt = CFG.tts && Snd.hasCustomVoice(slot);
      const mode = CFG.voiceMode || 'replace';

      if (hasExt) {
        if (mode === 'random' && Math.random() < 0.5) {
          this.speakTts(it);
          return;
        }
        if (mode === 'tts_then_file') {
          this.speakTts(it, () => {
            if (this.cur !== it) return;
            if (!Snd.playCustomVoice(slot, () => this.done())) this.done();
          });
          return;
        }
        const played = Snd.playCustomVoice(slot, () => {
          if (this.cur !== it) return;
          if (mode === 'both') this.speakTts(it);
          else this.done();
        });
        if (played) return;
      }
      this.speakTts(it);
    },
    done() {
      if (!this.cur) return; clearTimeout(this.to); this.cur = null; this.ut = null; this.capUntil = time + 1.2; Snd.duck(false);
      setTimeout(() => this.pump(), 250);
    }
  };

  /* ---------- Minigame Đoán Số + Pháo miễn phí ---------- */
  const Mini = {
    active: false, left: 0, guesses: new Map(), nextAt: 15 * 60, freeAt: 7.5 * 60, freeLeft: 0,
    start() {
      if (this.active) return; this.active = true; this.left = 30; this.guesses.clear();
      FX.banner('🎯 BẮN PHÁO ĐOÁN SỐ', 'Comment 1 số từ 00 đến 99 trong 30 giây!', 5, 'mini');
      MC.say('Minigame bắn pháo đoán số! Hãy comment một số từ không đến chín mươi chín!'); UI.log('🎯 Minigame Đoán Số bắt đầu', 'sys');
    },
    guess(u, n) { if (!this.guesses.has(u.id)) this.guesses.set(u.id, { u, n }); },
    finish() {
      this.active = false; const win = randi(0, 99), ws = String(win).padStart(2, '0');
      FX.rocket({ x: W / 2, y: H * 0.3, type: 'text', text: ws, color: '#ffd23f', scale: 1.6, size: 80 });
      const arr = [...this.guesses.values()]; let winners = [];
      if (arr.length) { const best = Math.min(...arr.map(g => Math.abs(g.n - win))); winners = arr.filter(g => Math.abs(g.n - win) === best).slice(0, 3); }
      after(2.5, () => {
        if (!winners.length) { FX.banner('KẾT QUẢ: ' + ws, 'Chưa có ai đoán – hẹn lượt sau!', 4, 'mini'); return; }
        FX.banner('KẾT QUẢ: ' + ws, 'Thắng: ' + winners.map(w => w.u.name).join(', '), 5, 'mini');
        winners.forEach((w, i) => after(i * 1.4 + 1, () => { FX.rocket({ x: W / 2, y: H * (0.36 + i * 0.06), type: 'text', text: w.u.name, color: 'rainbow', scale: 0.9 }); w.u.score += 200; }));
        MC.say('Chúc mừng ' + winners.map(w => w.u.name).join(', ') + ' đã đoán gần đúng nhất!');
      });
    },
    free() { this.freeLeft = 30; FX.banner('🎆 PHÁO HOA MIỄN PHÍ TOÀN SERVER', '30 giây bắn pháo cho cả phòng live!', 4.5, 'golden'); MC.say('Ba mươi giây pháo hoa miễn phí cho toàn bộ phòng live!'); },
    update(dt) {
      if (this.active) { this.left -= dt; if (this.left <= 0) this.finish(); }
      if (CFG.minigame) {
        if (time >= this.nextAt) { this.nextAt = time + 15 * 60; this.start(); }
        if (time >= this.freeAt) { this.freeAt = time + 15 * 60; this.free(); }
      }
      if (this.freeLeft > 0) { this.freeLeft -= dt; if (Math.random() < dt * 2.2) { const sp = spot(); FX.rocket({ x: sp.x, y: sp.y, type: pick(['peony', 'chrys', 'ring', 'willow', 'chameleon', 'flower', 'heart']), scale: 0.9 }); } }
    }
  };

  /* ---------- Đợt Pháo Hoa Đặc Sắc Theo Mốc Thời Gian Live (30p / 60p / 90p / 120p+ tăng cấp dần) ---------- */
  const Timeline = {
    liveSec: 0, nextMin: 30, lastTriggered: 0,
    pickHonorees(k) {
      const ranked = [...users.values()].sort((a, b) => (b.score + b.comments * 15 + b.likes) - (a.score + a.comments * 15 + a.likes));
      const res = ranked.slice(0, k);
      while (res.length < k && chibis[res.length]) res.push(chibis[res.length].u);
      return res;
    },
    trigger(mins) {
      const m = Math.max(30, mins | 0);
      this.lastTriggered = m;
      const tier = m < 60 ? 1 : m < 90 ? 2 : m < 120 ? 3 : 4 + Math.floor((m - 120) / 30);
      const hon = this.pickHonorees(3);
      Snd.playEvent('milestone');
      FX.spotlight(tier >= 3 ? 28 : tier === 2 ? 22 : 16);

      if (tier === 1) {
        // 30 PHÚT — CHƯƠNG I: ĐÊM HỘI THĂNG HOA (18s, 3 đợt)
        FX.banner('✨ ĐẠI LỄ 30 PHÚT LIVE', 'CHƯƠNG I: ĐÊM HỘI THĂNG HOA', 4.5, 'gold');
        MC.say('Chúc mừng phòng live đã tròn ba mươi phút! Đợt pháo hoa Đêm Hội Thăng Hoa bắt đầu!', 'golden');
        UI.log('🎆 MỐC 30 PHÚT: Khai màn Chương I – Đêm Hội Thăng Hoa!', 'big');
        FX.waterfall(4.5, 1); FX.waterfall(4.5, -1); FX.wheel(32, SHORE - 30, 7); FX.wheel(W - 32, SHORE - 30, 7);
        after(1.8, () => { FX.waterShell(W * 0.28); FX.waterShell(W * 0.72); });
        after(4.2, () => fan(null, 7, 'rainbow'));
        after(6.5, () => {
          [0.25, 0.5, 0.75].forEach((f, i) => after(i * 0.35, () => FX.rocket({ x: W * f, y: H * 0.25, type: i === 1 ? 'lotus' : 'chameleon', scale: 1.25 })));
        });
        after(10.5, () => {
          FX.explode('bees', W * 0.3, H * 0.34, { scale: 1.1 }); FX.explode('crossette', W * 0.7, H * 0.34, { scale: 1.1 });
          if (hon[0]) FX.avatarSketch(hon[0], W / 2, H * 0.33, 86, { badge: '✨ VINH DANH 30 PHÚT LIVE', hold: 6 });
        });
        after(16.5, () => { Snd.cheer(3); FX.meteors(2.2, ['#ffd27a', '#ff5fb4', '#25F4EE']); });
      } else if (tier === 2) {
        // 60 PHÚT — CHƯƠNG II: LONG PHỤNG SUM VẦY (24s, 4 đợt)
        Snd.setMode('edm');
        FX.banner('🐉 ĐẠI LỄ 60 PHÚT LIVE', 'CHƯƠNG II: LONG PHỤNG SUM VẦY', 4.8, 'golden');
        MC.say('Một giờ phát sóng rực rỡ! Rồng Vàng và Phượng Hoàng Lửa chuẩn bị xuất hiện!', 'golden');
        UI.log('🐉 MỐC 60 PHÚT: Khai màn Chương II – Long Phụng Sum Vầy!', 'big');
        FX.state.dark = 0.75; FX.state.darkHold = 2.8;
        FX.waterfall(5, 1); FX.waterfall(5, -1); FX.gate(); FX.wheel(30, SHORE - 30, 10); FX.wheel(W - 30, SHORE - 30, 10);
        [3.6, 5.6, 7.6].forEach((t, i) => after(t, () => fan(null, 7, ['#ff8a1f', '#ffd23f', 'rainbow'][i])));
        after(9.5, () => FX.dragon({ dur: 5.8, onEnd: () => [0.22, 0.5, 0.78].forEach((f, i) => setTimeout(() => FX.explode('willow', W * f, H * 0.21, { scale: 1.65 }), i * 260)) }));
        after(12.2, () => FX.phoenix({ dur: 5.2 }));
        after(16.5, () => {
          FX.meteors(3, RAINBOW);
          FX.rocket({ x: W / 2, y: H * 0.22, type: 'text', text: '1 GIỜ RỰC RỠ', color: 'rainbow', scale: 1.15, hold: 4.5 });
          if (hon[0]) after(1.2, () => FX.avatarSketch(hon[0], W / 2, H * 0.42, 86, { badge: '🏆 TOP 1 · ĐẠI LỄ 60 PHÚT', hold: 6 }));
        });
        after(23.5, () => { Snd.cheer(4, 0.28); if (golden <= 0) Snd.setMode('tet'); });
      } else if (tier === 3) {
        // 90 PHÚT — CHƯƠNG III: NGÂN HÀ HỘI TỤ (28s, 4 đợt)
        Snd.setMode('edm');
        FX.banner('🌌 ĐẠI LỄ 90 PHÚT LIVE', 'CHƯƠNG III: NGÂN HÀ HỘI TỤ', 4.8, 'golden');
        MC.say('Chín mươi phút thăng hoa! Kích hoạt Vòng Xoáy Thiên Hà và Sấm Sét Khắc Chữ!', 'golden');
        UI.log('🌌 MỐC 90 PHÚT: Khai màn Chương III – Ngân Hà Hội Tụ!', 'big');
        for (let i = 0; i < 10; i++) after(i * 0.35, () => skyL.push({ u: { name: '★' }, text: 'Đêm Hội 90 Phút', x: lerp(50, W - 50, (i % 5) / 4), y: SHORE - 36, vy: -rand(26, 38), ph: rand(0, 6), t: 0 }));
        FX.waterfall(5, 1); FX.waterShell(W * 0.2); FX.waterShell(W * 0.5); FX.waterShell(W * 0.8);
        after(2.2, () => FX.ribbon(() => FX.galaxySpiral(W / 2, H * 0.33, 1.1, 6)));
        after(9.5, () => { fan(null, 9, 'rainbow'); FX.thunderName('90 PHÚT THĂNG HOA'); });
        after(15.5, () => FX.dragon({ dur: 5.5, onEnd: () => FX.explode('lotus', W / 2, H * 0.26, { scale: 1.8 }) }));
        after(21, () => {
          if (hon[0]) FX.avatarSketch(hon[0], W / 2, H * 0.36, 92, { badge: '🌌 NGÔI SAO 90 PHÚT LIVE', hold: 6.5 });
          FX.meteors(3.5, RAINBOW); Snd.cheer(4, 0.3);
        });
        after(28, () => { if (golden <= 0) Snd.setMode('tet'); });
      } else {
        // 120 PHÚT+ (2 GIỜ, 2.5 GIỜ, 3 GIỜ...) — CHƯƠNG IV+: SIÊU ĐẠI TIỆC THẦN THOẠI TĂNG CẤP VÔ HẠN
        const extra = tier - 4;
        const hrs = (m / 60).toFixed(m % 60 === 0 ? 0 : 1);
        Snd.setMode('edm');
        FX.banner(`👑 SIÊU ĐẠI TIỆC ${hrs} GIỜ LIVE!`, `CẤP ĐỘ THẦN THOẠI ${tier} · MỞ KHÓA PHÁO NHÂN ĐÔI`, 5.2, 'vip');
        MC.say(`Chúc mừng siêu đại tiệc ${hrs} giờ phát sóng! Toàn bộ dàn pháo hoa thần thoại đồng loạt khai hỏa!`, 'golden');
        UI.log(`👑 MỐC ${m} PHÚT (${hrs}h): SIÊU ĐẠI TIỆC THẦN THOẠI CẤP ${tier}!`, 'big');
        FX.state.dark = 0.85; FX.state.darkHold = 3.2;
        FX.waterfall(6, 1, 1.15); FX.waterfall(6, -1, 1.15); FX.gate(); after(1.5, FX.gate);
        FX.wheel(28, SHORE - 30, 12); FX.wheel(W - 28, SHORE - 30, 12);
        [0.18, 0.39, 0.61, 0.82].forEach((f, i) => after(1.8 + i * 0.35, () => FX.waterShell(W * f)));
        // Đợt 2: Thiên Hà + Quạt tăng cấp
        after(4.5, () => FX.galaxySpiral(W / 2, H * 0.3, 1.2 + Math.min(0.4, extra * 0.1), 6));
        for (let w = 0; w < 3 + Math.min(2, extra); w++) {
          after(6.5 + w * 2.0, () => fan(null, 7 + Math.min(4, extra), ['rainbow', '#ffd23f', '#ff5fb4', '#25F4EE'][w % 4]));
        }
        // Đợt 3: Song Vũ Thần Thoại Rồng + Phượng
        after(12.5, () => FX.dragon({ dur: 6, onEnd: () => [0.2, 0.5, 0.8].forEach((f, i) => setTimeout(() => FX.explode('willow', W * f, H * 0.2, { scale: 1.85 }), i * 240)) }));
        after(14.5, () => FX.phoenix({ dur: 5.8 }));
        // Đợt 4: Khắc chữ Sấm Sét + Phác Họa Avatar vinh danh Top 1 & Top 2
        after(20.5, () => {
          FX.thunderName(`ĐẠI LỄ ${hrs} GIỜ`);
          FX.meteors(4, RAINBOW);
        });
        after(23.5, () => {
          if (hon[0]) FX.avatarSketch(hon[0], W / 2, H * 0.35, 94, { badge: `👑 TOP 1 · ĐẠI LỄ ${hrs} GIỜ`, hold: 6.5 });
          if (hon[1]) after(3.5, () => FX.avatarSketch(hon[1], W * 0.5, H * 0.45, 76, { badge: `🥈 TOP 2 · TRI ÂN ĐÊM HỘI`, hold: 5 }));
        });
        // Đợt 5: Chốt màn + tặng 30s Pháo Hoa Miễn Phí x2
        after(31, () => {
          Snd.boom(1, 0); Snd.cheer(4.5, 0.32);
          Mini.freeLeft = Math.max(Mini.freeLeft, 30);
          if (golden <= 0) Snd.setMode('tet');
        });
      }
    },
    update(dt) {
      this.liveSec += dt;
      if (CFG.timelineShows && this.liveSec >= this.nextMin * 60) {
        const hit = this.nextMin;
        this.nextMin += 30; // 30 -> 60 -> 90 -> 120 -> 150 -> 180...
        this.trigger(hit);
      }
    },
    info() {
      const rem = Math.max(0, Math.ceil(this.nextMin * 60 - this.liveSec));
      return { liveSec: Math.floor(this.liveSec), nextMin: this.nextMin, remSec: rem, lastTriggered: this.lastTriggered };
    }
  };

  /* ---------- Cập nhật ---------- */
  function update(dt) {
    time += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (time >= timers[i].at) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { console.error(e); } }
    // chibi
    for (const c of chibis) { c.x += (c.tx - c.x) * Math.min(1, dt * 2.5); }
    // hàng đợi lớn
    if (bigActive && time >= bigActive.end) bigActive = null;
    if (!bigActive && bigQ.length && (CFG.priorityJump || !smallQ.length)) { bigActive = bigQ.shift(); bigActive.end = time + bigActive.dur; try { runBig(bigActive); } catch (e) { console.error(e); } }
    // hàng đợi nhỏ
    smallCd -= dt;
    const locked = bigActive && bigActive.exclusive && CFG.lockOnVip;
    if (!locked && smallQ.length && smallCd <= 0 && FX.rocketCount < QUAL[CFG.quality].rockets) {
      let bi = 0; if (CFG.priorityJump) for (let i = 1; i < smallQ.length; i++) if (smallQ[i].prio > smallQ[bi].prio) bi = i;
      const it = smallQ.splice(bi, 1)[0]; try { it.fn(); } catch (e) { console.error(e); }
      smallCd = CFG.quality === 'light' ? 0.22 : smallQ.length > 20 ? 0.09 : 0.14;
    }
    // hàng đợi pháo hoa chữ 100% hạt lửa (chờ chữ trước tan hết mới bắn chữ sau để KHÔNG đè chữ)
    wishCd -= dt;
    if (!locked && wishQ.length && wishCd <= 0 && sketchCd <= 0) {
      const it = wishQ.shift();
      wishCd = 5.6;
      FX.rocket({
        x: W / 2, y: H * 0.31, type: 'text',
        text: it.text, author: it.u.name, wish: it.wish || pick(CHIBI_WISHES),
        color: it.u.color || 'rainbow', label: it.u.name, scale: 1.0
      });
    }
    // hàng đợi pháo phác họa Avatar tri ân comment (mỗi người 1 khung trời riêng sắc nét)
    sketchCd -= dt;
    if (!locked && sketchQ.length && sketchCd <= 0) {
      const it = sketchQ.shift();
      sketchCd = 6.5;
      wishCd = Math.max(wishCd, 4.5);
      fireSketch(it);
    }
    batchT -= dt;
    if (batch1 > 0 && batchT <= 0 && !locked) { const k = Math.min(batch1, 7); batch1 = 0; batchT = 2; fan(null, k, pick(['rainbow', '#ffd23f', '#ff5fb4', '#2ef2d0'])); }
    // giờ vàng
    if (golden > 0) {
      golden -= dt; goldenNext -= dt;
      if (goldenNext <= 0 && !locked) { goldenNext = rand(0.9, 1.6); const sp = spot('high'); FX.rocket({ x: sp.x, y: sp.y, type: pick(['chrys', 'willow', 'peony', 'chameleon', 'flower']), scale: 0.8 }); }
      if (golden <= 0) { golden = 0; FX.state.bigMul = 1; if (!bigActive || !bigActive.exclusive) Snd.setMode('tet'); FX.banner('Kết thúc Giờ Vàng', 'Cùng nạp năng lượng cho cấp ' + (level + 1) + '!', 3, 'mini'); }
    }
    // pháo trang trí khi phòng vắng & lời hỏi thăm giữ nhịp mỗi 2–3 phút
    if (CFG.idleShow && time - lastEvent > 8 && !bigActive) {
      idleNext -= dt;
      if (idleNext <= 0) { idleNext = rand(2.5, 5.5); const sp = spot(); FX.rocket({ x: sp.x, y: sp.y, type: pick(['peony', 'chrys', 'ring', 'willow', 'flower', 'chameleon']), scale: 0.7 }); if (Math.random() < 0.3) addWaterLantern(); }
    }
    if (CFG.idleVoice && !bigActive) {
      idleVoiceNext -= dt;
      if (idleVoiceNext <= 0) {
        idleVoiceNext = rand(120, 180);
        if (time - lastEvent > 25) triggerIdlePrompt();
      }
    }
    Mini.update(dt);
    Timeline.update(dt);
    for (let i = toasts.length - 1; i >= 0; i--) if (toasts[i].until < time) toasts.splice(i, 1);
    if (MC.capUntil < time) MC.capText = '';
    // giả lập
    if (CFG.autoSim && !STAGE_ONLY) Sim.tick(dt);
  }

  /* ---------- Đếm ngược Tết Nguyên Đán 2027 (Mùng 1 Tết Đinh Mùi: 00:00 06/02/2027 giờ VN UTC+7) ---------- */
  const TET_2027_MS = Date.parse('2027-02-06T00:00:00+07:00');
  let tet2027Fired = false;

  /* ---------- HUD ---------- */
  function drawHUD(ctx, fps) {
    // Vùng an toàn TikTok LIVE: tránh cụm Header chủ phòng / mắt xem phía trên (khoảng 60px)
    const topOff = CFG.tiktokSafe ? 56 : 0;
    const cdOff = CFG.showCountdown !== false ? 48 : 0;
    // thanh năng lượng
    const x = 12, y = 10 + topOff, w = W - 24, h = 58;
    ctx.save();
    roundRect(ctx, x, y, w, h, 14); const bg = ctx.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, 'rgba(40,10,30,.82)'); bg.addColorStop(1, 'rgba(15,5,20,.85)'); ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = golden > 0 ? `hsl(${(time * 120) % 360},90%,65%)` : 'rgba(246,200,76,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = `900 15px ${FONT}`; ctx.fillStyle = '#ffd77a';
    const title = golden > 0 ? `⚡ GIỜ VÀNG ĐẠI LỄ x2 · ${Math.ceil(golden)}s` : `🎆 LỄ HỘI GIAO THỪA - CẤP ${level}`;
    ctx.fillText(title, x + 12, y + 18);
    ctx.textAlign = 'right'; ctx.font = `800 13px ${FONT}`; ctx.fillStyle = '#7dffcf';
    ctx.fillText(golden > 0 ? 'x2 ĐIỂM' : `${Math.floor(energy)} / ${target} xu`, x + w - 12, y + 18);
    const bx = x + 12, by = y + 32, bw = w - 24, bh = 16, pct = golden > 0 ? golden / 60 : clamp(energy / target, 0, 1);
    roundRect(ctx, bx, by, bw, bh, 8); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.stroke();
    if (pct > 0.005) {
      roundRect(ctx, bx, by, Math.max(bh, bw * pct), bh, 8);
      const fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (golden > 0) RAINBOW.forEach((c, i) => fg.addColorStop(((i / 8) + time * 0.2) % 1, c)); else { fg.addColorStop(0, '#d01f3c'); fg.addColorStop(0.6, '#ff7a1a'); fg.addColorStop(1, '#ffd23f'); }
      ctx.fillStyle = fg; ctx.fill();
      ctx.save(); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; const sx = bx + ((time * 120) % (bw + 80)) - 40; const sg = ctx.createLinearGradient(sx - 30, 0, sx + 30, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    }
    ctx.textAlign = 'center'; ctx.font = `800 9.5px ${FONT}`; ctx.fillStyle = '#fff'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,.6)';
    const lbl = golden > 0 ? 'PHÁO HOA NHÂN ĐÔI ĐANG DIỄN RA' : `TIẾN ĐỘ ĐẠI TIỆC PHÁO HOA (${Math.floor(pct * 100)}%)`;
    ctx.strokeText(lbl, bx + bw / 2, by + bh / 2 + 0.5); ctx.fillText(lbl, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();

    // Đồng hồ đếm ngược Tết Nguyên Đán 2027 (Đinh Mùi · 06/02/2027)
    if (CFG.showCountdown !== false) {
      const cy = y + h + 6, ch = 42;
      const diff = TET_2027_MS - Date.now();
      ctx.save();
      roundRect(ctx, x, cy, w, ch, 12);
      const cbg = ctx.createLinearGradient(x, cy, x + w, cy);
      cbg.addColorStop(0, 'rgba(62, 10, 26, 0.86)');
      cbg.addColorStop(0.5, 'rgba(34, 8, 28, 0.84)');
      cbg.addColorStop(1, 'rgba(58, 18, 12, 0.86)');
      ctx.fillStyle = cbg; ctx.fill();
      ctx.strokeStyle = 'rgba(246, 200, 76, 0.65)'; ctx.lineWidth = 1.3; ctx.stroke();

      if (diff <= 0) {
        if (!tet2027Fired) { tet2027Fired = true; try { startGolden(); } catch (e) { } }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 13.5px ${FONT}`; ctx.fillStyle = '#ffe066';
        ctx.fillText('🎆 CHÚC MỪNG NĂM MỚI TẾT ĐINH MÙI 2027! 🧧', x + w / 2, cy + ch / 2 + 0.5);
      } else {
        const totalSec = Math.floor(diff / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        const secs = totalSec % 60;
        const pad2 = n => String(n).padStart(2, '0');

        // Nhãn bên trái
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = `900 11.5px ${FONT}`; ctx.fillStyle = '#ffd77a';
        ctx.fillText('🏮 TẾT NGUYÊN ĐÁN 2027', x + 12, cy + 14);
        ctx.font = `700 9.5px ${FONT}`; ctx.fillStyle = '#ffb8c6';
        ctx.fillText('Mùng 1 Đinh Mùi · 06/02/2027', x + 12, cy + 30);

        // 4 ô đếm ngược: Ngày · Giờ · Phút · Giây
        const units = [
          [String(days).padStart(2, '0'), 'NGÀY'],
          [pad2(hours), 'GIỜ'],
          [pad2(mins), 'PHÚT'],
          [pad2(secs), 'GIÂY']
        ];
        const boxW = 54, boxH = 32, gap = 7;
        const startX = x + w - 10 - (boxW * 4 + gap * 3);
        const by0 = cy + (ch - boxH) / 2;
        units.forEach(([num, unit], idx) => {
          const ux = startX + idx * (boxW + gap);
          const isSec = idx === 3;
          roundRect(ctx, ux, by0, boxW, boxH, 8);
          ctx.fillStyle = isSec ? 'rgba(180, 32, 48, 0.72)' : 'rgba(10, 4, 16, 0.65)';
          ctx.fill();
          ctx.strokeStyle = isSec ? 'rgba(255, 224, 102, 0.9)' : 'rgba(246, 200, 76, 0.45)';
          ctx.lineWidth = isSec ? 1.3 : 1;
          ctx.stroke();

          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `900 14px ${FONT}`;
          ctx.fillStyle = isSec ? '#fff3a8' : '#ffffff';
          ctx.fillText(num, ux + boxW / 2, by0 + 12);
          ctx.font = `800 7.5px ${FONT}`;
          ctx.fillStyle = isSec ? '#ffe066' : '#7dffcf';
          ctx.fillText(unit, ux + boxW / 2, by0 + 25.5);

          if (idx < 3) {
            ctx.font = `900 12px ${FONT}`;
            ctx.fillStyle = 'rgba(255, 215, 122, 0.75)';
            ctx.fillText(':', ux + boxW + gap / 2, by0 + 14);
          }
        });
      }
      ctx.restore();
    }

    // TOP 3
    if (CFG.showTop) {
      const top = topScore(3); if (top.length) {
        const tx = W - 132, ty = 78 + topOff + cdOff; ctx.save(); roundRect(ctx, tx, ty, 120, 18 + top.length * 22, 10); ctx.fillStyle = 'rgba(20,6,24,.6)'; ctx.fill(); ctx.strokeStyle = 'rgba(246,200,76,.35)'; ctx.stroke();
        ctx.font = `800 9.5px ${FONT}`; ctx.fillStyle = '#ffd77a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('🏆 TOP ĐÊM NAY', tx + 8, ty + 10);
        top.forEach((u, i) => {
          const yy = ty + 27 + i * 22; ctx.save(); ctx.beginPath(); ctx.arc(tx + 16, yy, 8, 0, TAU); ctx.clip(); ctx.drawImage(getAvatar(u), tx + 8, yy - 8, 16, 16); ctx.restore();
          ctx.font = `800 10px ${FONT}`; ctx.fillStyle = ['#ffd23f', '#e6eef7', '#ffb37a'][i]; ctx.fillText(truncate(u.name, 9), tx + 29, yy);
          ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = `700 9px ${FONT}`; ctx.fillText(fmt(u.score), tx + 114, yy); ctx.textAlign = 'left';
        });
        ctx.restore();
      }
    }
    // Toast quà (kèm Avatar + Logo quà TikTok + Combo xN)
    if (CFG.showToast) toasts.forEach((t, i) => {
      const age = time - t.born, slide = easeOut(Math.min(1, age / 0.3)), fade = Math.min(1, (t.until - time) / 0.4);
      const yy = H * 0.62 - i * 50, xx = 10 - (1 - slide) * 200; ctx.save(); ctx.globalAlpha = fade;
      const bw = 262; roundRect(ctx, xx, yy - 20, bw, 40, 20);
      const g = ctx.createLinearGradient(xx, 0, xx + bw, 0); const vip = t.coins >= 99;
      g.addColorStop(0, vip ? 'rgba(170,110,10,.92)' : 'rgba(120,20,60,.88)'); g.addColorStop(1, 'rgba(20,6,24,.22)'); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(xx + 20, yy, 16, 0, TAU); ctx.clip(); ctx.drawImage(getAvatar(t.u), xx + 4, yy - 16, 32, 32); ctx.restore();
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(xx + 20, yy, 16, 0, TAU); ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `800 11.5px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(truncate(t.u.name, 12), xx + 42, yy - 7);
      ctx.font = `600 10px ${FONT}`; ctx.fillStyle = '#ffd9ec'; ctx.fillText('tặng ' + truncate(t.g, 13), xx + 42, yy + 8);
      const gim = t.icon && typeof TikTokGifts !== 'undefined' ? TikTokGifts.getImageEl(t.icon) : null;
      if (gim) ctx.drawImage(gim, xx + 150, yy - 16, 32, 32);
      const pp = time - t.pop, ps = pp < 0.3 ? 1 + 0.5 * Math.sin(pp / 0.3 * Math.PI) : 1;
      ctx.save(); ctx.translate(xx + 216, yy); ctx.scale(ps, ps); ctx.font = `italic 900 22px ${FONT}`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(80,0,20,.9)'; ctx.strokeText('x' + t.n, 0, 1); const gg = ctx.createLinearGradient(0, -12, 0, 12); gg.addColorStop(0, '#fff6b0'); gg.addColorStop(1, '#ff9a1f'); ctx.fillStyle = gg; ctx.fillText('x' + t.n, 0, 1);
      ctx.restore(); ctx.restore();
    });
    // Phụ đề MC
    if (CFG.showCaption && MC.capText) {
      ctx.save(); ctx.font = `700 12px ${FONT}`; const txt = '🎙 MC: ' + truncate(MC.capText, 52), tw = Math.min(W - 30, ctx.measureText(txt).width + 24), yy = H * 0.7;
      roundRect(ctx, W / 2 - tw / 2, yy - 14, tw, 28, 14); ctx.fillStyle = 'rgba(8,30,24,.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(56,230,162,.6)'; ctx.stroke();
      ctx.fillStyle = '#e9fff6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, W / 2, yy + 0.5, W - 44); ctx.restore();
    }
    // Minigame
    if (Mini.active) {
      ctx.save(); const yy = 80 + topOff + cdOff; roundRect(ctx, 12, yy, 150, 46, 12); ctx.fillStyle = 'rgba(6,60,50,.8)'; ctx.fill(); ctx.strokeStyle = '#7dffe0'; ctx.stroke();
      ctx.fillStyle = '#7dffe0'; ctx.font = `900 11px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('🎯 ĐOÁN SỐ 00–99', 22, yy + 14);
      ctx.fillStyle = '#fff'; ctx.font = `800 12px ${FONT}`; ctx.fillText(`Còn ${Math.ceil(Mini.left)}s · ${Mini.guesses.size} lượt`, 22, yy + 32); ctx.restore();
    }
    // Khung lưới mẫu vùng che UI TikTok LIVE (chỉ hiện khi bật để căn chỉnh)
    if (CFG.showSafeGuide && !STAGE_ONLY) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 59, 92, 0.14)';
      ctx.strokeStyle = 'rgba(255, 90, 110, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      // Header TikTok (tên phòng + mắt xem)
      ctx.fillRect(0, 0, W, 60); ctx.strokeRect(1, 1, W - 2, 58);
      // Khung chat & thanh quà TikTok phía dưới (vùng comment trái + nút tim/quà phải)
      const botH = 190;
      ctx.fillRect(0, H - botH, W, botH); ctx.strokeRect(1, H - botH, W - 2, botH - 1);
      ctx.setLineDash([]);
      ctx.font = `800 11px ${FONT}`; ctx.fillStyle = 'rgba(255,210,215,0.95)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚠ VÙNG HEADER TIKTOK LIVE (TÊN CHỦ PHÒNG · MẮT XEM)', W / 2, 30);
      ctx.fillText('⚠ VÙNG COMMENT & NÚT QUÀ / TIM CỦA TIKTOK LIVE', W / 2, H - botH / 2);
      ctx.restore();
    }
    if (CFG.showFps) { ctx.save(); ctx.font = `700 10px Consolas,monospace`; ctx.fillStyle = '#7dffcf'; ctx.textAlign = 'left'; ctx.fillText(`${fps|0} FPS · ${FX.count} hạt · Q:${smallQ.length}/${bigQ.length}`, 14, H - 8); ctx.restore(); }
  }
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
  function topScore(k) { return [...users.values()].filter(u => u.score > 0).sort((a, b) => b.score - a.score).slice(0, k); }
  function topLike(k) { return [...users.values()].filter(u => u.likes > 0).sort((a, b) => b.likes - a.likes).slice(0, k); }
  function resetBoard() { users.forEach(u => { u.score = 0; u.coins = 0; u.likes = 0; u.likeLv = 0; u.l5 = 0; u.comments = 0; }); stats.comments = 0; vipList.length = 0; chibis.forEach(c => { c.crown = 0; }); energy = 0; level = 1; target = CFG.levelBase; }
  function setBase(v) { if (level === 1 && golden <= 0) target = v; }

  /* ---------- Giả lập phòng live ---------- */
  const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
  const TEN = ['Ngọc Hân', 'Quốc Bảo', 'Minh Anh', 'Gia Huy', 'Thảo Vy', 'Khánh Linh', 'Đức Anh', 'Bảo Ngọc', 'Tuấn Kiệt', 'Mai Chi', 'Hoàng Nam', 'Phương Thảo', 'Anh Thư', 'Thành Long', 'Diệu Linh', 'Hải Đăng', 'Yến Nhi', 'Trung Kiên', 'Lan Anh', 'Xuân Mai'];
  const WISHES = ['Chúc mừng năm mới!', 'An khang thịnh vượng', 'Chúc cả nhà tết vui', 'Vạn sự như ý 2027', 'Tài lộc đầy nhà', 'Yêu idol nhiều lắm', 'Chúc sức khỏe dồi dào', 'Năm mới phát tài', 'Xuân an lành', 'Chúc mọi người hạnh phúc'];
  const FUNS = ['hahaha', 'hihi đẹp quá', 'kkk pháo to ghê =))', 'meo meo thần tài'];
  const Sim = {
    pool: [], acc: 0,
    person() { if (this.pool.length < 40 || Math.random() < 0.08) { const name = Math.random() < 0.5 ? pick(TEN) : pick(HO) + ' ' + pick(TEN).split(' ')[1]; const p = { id: 'sim_' + Math.random().toString(36).slice(2, 8), name }; this.pool.push(p); if (this.pool.length > 60) this.pool.shift(); return p; } return pick(this.pool); },
    tick(dt) {
      this.acc += dt * (0.4 + CFG.simRate / 100 * 6);
      while (this.acc >= 1) { this.acc--; this.event(); }
    },
    event() {
      const r = Math.random(), p = this.person();
      if (r < 0.5) onLike(p, randi(1, 15));
      else if (r < 0.64) onComment(p, pick(WISHES));
      else if (r < 0.67) onComment(p, pick(FUNS));
      else if (r < 0.7) onFollow(p, 'follow');
      else if (r < 0.72) onFollow(p, 'share');
      else if (r < 0.9) onGift(p, { id: 5655, name: 'Hoa Hồng', coins: 1, count: randi(1, 3) });
      else if (r < 0.95) onGift(p, { id: 5487, name: 'Bắn Tim', coins: 5, count: 1 });
      else if (r < 0.975) onGift(p, { id: 5658, name: 'Nước Hoa', coins: 20, count: 1 });
      else if (r < 0.988) onGift(p, { id: 5879, name: 'Bánh Donut', coins: 30, count: 1 });
      else if (r < 0.996) onGift(p, { id: 5659, name: 'Hạc giấy', coins: 99, count: 1 });
      else onGift(p, { id: 11046, name: 'Thiên hà', coins: 1000, count: 1 });
    }
  };

  return {
    onJoin, onLike, onComment, onFollow, onGift, startGolden, triggerIdlePrompt, Mini, Timeline, MC, Sim, update, drawHUD, drawChibis, drawSkyLanterns, drawWaterLanterns,
    topScore, topLike, resetBoard, setBase, refreshChibiSprites, user, chibiFor, stats,
    get vipList() { return vipList; }, get time() { return time; }, get golden() { return golden; },
    demoCrowd() { ['Ngọc Hân', 'Quốc Bảo', 'Minh Anh', 'Gia Huy'].forEach((n, i) => { const c = chibiFor(user({ id: 'npc' + i, name: n })); c.x = c.tx; }); }
  };
})();
