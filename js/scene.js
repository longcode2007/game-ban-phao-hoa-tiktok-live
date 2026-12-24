'use strict';
/* ===== Bối cảnh: vẽ thủ tục (không cần ảnh) – bầu trời, kiến trúc, mặt nước, đèn lồng, hoa mai/đào, chibi ===== */
const THEMES = {
  hoankiem:  { key: 'hoankiem',  sky: ['#04071a', '#0b1236', '#231a4c', '#4a2a55'], glow: '#ff9a5a', water: ['#1a1733', '#05060f'], deco: 'dao', petals: ['#ff9ec7', '#ffc1db', '#ffe27a'] },
  songhuong: { key: 'songhuong', sky: ['#07031a', '#170c3a', '#36195c', '#5f2c66'], glow: '#ffb35a', water: ['#1d1236', '#06040f'], deco: 'mai', petals: ['#ffe066', '#ffd23f', '#ffb3d1'] },
  choxuan:   { key: 'choxuan',   sky: ['#0d0309', '#260814', '#4a1220', '#7a2a1c'], glow: '#ffb347', water: ['#2a0f16', '#0a0306'], deco: 'mai', petals: ['#ffe066', '#ff8a8a', '#ffd23f'] },
  thanglong: { key: 'thanglong', sky: ['#03040c', '#0b1128', '#1b2146', '#3d2a3c'], glow: '#ffc35a', water: ['#151a33', '#04050c'], deco: 'dao', petals: ['#ff9ec7', '#ffd23f', '#ffffff'] },
  edm:       { key: 'edm',       sky: ['#02010a', '#090432', '#1c0a4a', '#3d0f5e'], glow: '#ff3fd2', water: ['#120a2e', '#03020a'], deco: 'none', petals: ['#3ff6ff', '#ff3fd2', '#b25bff'] }
};

const Scene = (() => {
  let S = 1, theme = THEMES.hoankiem, bg = null, deco = null, lanternSpr = null, aurora = null, glowSpr = null;
  const chibiCache = new Map();
  let twinkles = [], petals = [], hanging = [], glints = [];
  const moon = { x: W * 0.8, y: H * 0.235, r: 22 };

  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

  function build(scale, key) {
    S = scale; theme = THEMES[key] || THEMES.hoankiem;
    glowSpr = makeGlow();
    bg = paintBg(); deco = paintDeco(); lanternSpr = paintLantern(); aurora = paintAurora();
    chibiCache.clear(); initDynamic();
  }
  function makeGlow() {
    const c = mk(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
  }

  /* ---------- helpers vẽ kiến trúc ---------- */
  function windows(g, r, x, y, w, h, col, dens) {
    for (let yy = y + 5; yy < y + h - 4; yy += 7) for (let xx = x + 3; xx < x + w - 3; xx += 6) if (r() < dens) { g.fillStyle = rgba(col, 0.4 + r() * 0.6); g.fillRect(xx, yy, 2.4, 3); }
  }
  function treeMass(g, r, x, base, w, h, col, lights) {
    g.fillStyle = col;
    for (let i = 0; i < 46; i++) {
      const u = r(), cx = x + u * w, prof = Math.sin(u * Math.PI) * 0.7 + 0.3, cy = base - r() * h * prof, rr = 10 + r() * 22;
      g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill();
    }
    g.fillRect(x, base - 12, w, 14);
    if (lights) for (let i = 0; i < 36; i++) { const cx = x + r() * w, cy = base - r() * h * 0.8; glowDot(g, cx, cy, 5, '#ffd37a', 0.5); }
  }
  function glowDot(g, x, y, s, col, a) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
    const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.3, rgba(col, 0.5)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); g.restore();
  }
  function roof(g, cx, y, w, h, col, curl) {
    g.fillStyle = col; g.beginPath(); g.moveTo(cx - w / 2 - curl, y - curl * 0.8); g.quadraticCurveTo(cx - w / 2, y, cx - w / 2 + 6, y);
    g.lineTo(cx + w / 2 - 6, y); g.quadraticCurveTo(cx + w / 2, y, cx + w / 2 + curl, y - curl * 0.8); g.lineTo(cx + w * 0.3, y - h); g.lineTo(cx - w * 0.3, y - h); g.closePath(); g.fill();
  }
  function arches(g, x, y, w, h, n, col) {
    const aw = w / n; g.fillStyle = col;
    for (let i = 0; i < n; i++) { const ax = x + aw * i + aw * 0.22, ww = aw * 0.56; g.beginPath(); g.moveTo(ax, y + h); g.lineTo(ax, y + ww / 2); g.arc(ax + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(ax + ww, y + h); g.fill(); }
  }
  function lanternString(g, r, x1, y1, x2, y2, sag, n) {
    g.strokeStyle = 'rgba(40,20,20,.9)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2); g.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n, x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2, y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ((y1 + y2) / 2 + sag) + t * t * y2;
      const col = r() < 0.75 ? '#ff3b2f' : '#ffcf3a'; glowDot(g, x, y + 4, 9, col, 0.55);
      g.fillStyle = col; g.beginPath(); g.ellipse(x, y + 4, 2.6, 3.4, 0, 0, TAU); g.fill();
    }
  }

  /* ---------- Kiến trúc từng chủ đề ---------- */
  const SKY = {
    hoankiem(g, r) {
      const hy = HORIZON;
      for (let x = -10; x < W;) { const w = 16 + r() * 34, h = 26 + r() * 64; g.fillStyle = '#181333'; g.fillRect(x, hy - h, w, h + 2); windows(g, r, x, hy - h, w, h, '#ffcf7a', 0.18); x += w + r() * 3; }
      // Tháp Bưu Điện & toà nhà xa
      g.fillStyle = '#1c1638'; g.fillRect(W * 0.78, hy - 110, 18, 110); g.fillRect(W * 0.78 - 4, hy - 116, 26, 8); glowDot(g, W * 0.78 + 9, hy - 100, 10, '#fff1c4', 0.8);
      treeMass(g, r, -30, hy, 210, 92, '#09130f', true); treeMass(g, r, W - 175, hy, 215, 100, '#09130f', true);
      // Cầu Thê Húc + Đền Ngọc Sơn
      g.fillStyle = '#1a1022'; roof(g, 52, hy - 30, 54, 14, '#2a1420', 6); g.fillRect(34, hy - 30, 36, 24);
      glowDot(g, 52, hy - 20, 22, '#ffb347', 0.5);
      g.strokeStyle = '#e8343c'; g.lineWidth = 3; g.beginPath(); g.moveTo(74, hy - 6); g.quadraticCurveTo(122, hy - 32, 172, hy - 4); g.stroke();
      for (let i = 0; i <= 10; i++) { const t = i / 10, x = lerp(74, 172, t), y = (1 - t) * (1 - t) * (hy - 6) + 2 * (1 - t) * t * (hy - 32) + t * t * (hy - 4); glowDot(g, x, y - 2, 6, '#ffd37a', 0.7); }
      // Đảo + Tháp Rùa
      const cx = W * 0.5, by = hy - 2;
      glowDot(g, cx, by - 40, 120, '#ffb347', 0.35);
      g.fillStyle = '#0a120e'; g.beginPath(); g.ellipse(cx, by + 2, 70, 9, 0, 0, TAU); g.fill();
      for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(cx + rand(-62, 62), by - rand(0, 8), rand(5, 11), 0, TAU); g.fill(); }
      const tiers = [[56, 30], [42, 24], [30, 20], [18, 14]]; let y = by - 4;
      tiers.forEach(([w, h], i) => {
        const gr = g.createLinearGradient(0, y - h, 0, y); gr.addColorStop(0, '#6d5a4a'); gr.addColorStop(1, '#c79a5d');
        g.fillStyle = gr; g.fillRect(cx - w / 2, y - h, w, h);
        arches(g, cx - w / 2, y - h + 4, w, h - 6, i === 0 ? 4 : i === 3 ? 1 : 3, '#ffd889');
        g.fillStyle = '#4a3a30'; g.fillRect(cx - w / 2 - 3, y - h - 2, w + 6, 3);
        y -= h + 2;
      });
      roof(g, cx, y + 1, 22, 10, '#4a3a30', 3);
      for (let i = 0; i < 6; i++) glowDot(g, cx + rand(-30, 30), by - rand(4, 70), 14, '#ffd889', 0.35);
    },
    songhuong(g, r) {
      const hy = HORIZON;
      g.fillStyle = '#20123e'; g.beginPath(); g.moveTo(0, hy - 40); for (let x = 0; x <= W; x += 20) g.lineTo(x, hy - 46 - Math.sin(x / 90) * 18 - (x > 300 && x < 420 ? Math.sin((x - 300) / 120 * Math.PI) * 30 : 0)); g.lineTo(W, hy); g.lineTo(0, hy); g.fill();
      treeMass(g, r, -20, hy, W + 40, 30, '#0e0a1c', false);
      // Phú Văn Lâu
      const px = 80, py = hy - 12; g.fillStyle = '#3a1e2c'; g.fillRect(px - 26, py - 24, 52, 24);
      arches(g, px - 26, py - 20, 52, 18, 3, '#ffd27a'); roof(g, px, py - 24, 70, 12, '#5a2a1a', 8); g.fillStyle = '#4a2418'; g.fillRect(px - 16, py - 50, 32, 14); roof(g, px, py - 48, 48, 12, '#5a2a1a', 6);
      glowDot(g, px, py - 25, 60, '#ffb347', 0.45);
      // Ngọ Môn xa
      g.fillStyle = '#2a1636'; g.fillRect(W * 0.62, hy - 40, 90, 28); roof(g, W * 0.62 + 45, hy - 40, 70, 10, '#3d1d3d', 6); arches(g, W * 0.62, hy - 34, 90, 22, 3, '#ffcf7a');
      // Cầu Trường Tiền: 6 nhịp vòm
      const by = hy - 8, spans = 6, sw = (W + 80) / spans;
      g.strokeStyle = '#2b2350'; g.lineWidth = 2; g.beginPath(); g.moveTo(-40, by); g.lineTo(W + 40, by); g.stroke();
      for (let i = 0; i < spans; i++) {
        const x0 = -40 + i * sw, x1 = x0 + sw;
        for (let k = 0; k <= 16; k++) {
          const t = k / 16, x = lerp(x0, x1, t), y = by - Math.sin(t * Math.PI) * 26, col = k % 2 ? '#ffd27a' : '#c58bff';
          glowDot(g, x, y, 6, col, 0.9);
          if (k % 4 === 0) { g.strokeStyle = 'rgba(200,150,255,.25)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, by); g.stroke(); }
        }
        for (let k = 0; k <= 8; k++) glowDot(g, lerp(x0, x1, k / 8), by + 1, 4, '#fff1c4', 0.7);
      }
    },
    choxuan(g, r) {
      const hy = HORIZON;
      for (let x = -10; x < W;) {
        const w = 40 + r() * 34, h = 50 + r() * 60;
        g.fillStyle = r() < 0.5 ? '#2a1418' : '#22101a'; g.fillRect(x, hy - h, w, h);
        g.fillStyle = '#3a1a14'; g.beginPath(); g.moveTo(x - 4, hy - h); g.lineTo(x + w / 2, hy - h - 18); g.lineTo(x + w + 4, hy - h); g.fill();
        for (let k = 0; k < 2; k++) { const wx = x + 8 + k * (w / 2 - 4); g.fillStyle = '#ffcf7a'; g.globalAlpha = 0.7; g.fillRect(wx, hy - h + 14, w / 2 - 14, 12); g.globalAlpha = 1; }
        g.fillStyle = '#ffb347'; g.globalAlpha = 0.5; g.fillRect(x + 6, hy - 22, w - 12, 20); g.globalAlpha = 1;
        x += w + 2;
      }
      for (let i = 0; i < 4; i++) lanternString(g, r, -10, hy - 120 + i * 18, W + 10, hy - 110 + i * 22, 30, 14);
      glowDot(g, W / 2, hy - 20, 220, '#ff7a3a', 0.25);
    },
    thanglong(g, r) {
      const hy = HORIZON, cx = W / 2;
      treeMass(g, r, -30, hy, 180, 70, '#0a0e14', true); treeMass(g, r, W - 150, hy, 190, 74, '#0a0e14', true);
      // Đoan Môn
      g.fillStyle = '#3a2a2a'; g.fillRect(cx - 120, hy - 54, 240, 54);
      arches(g, cx - 120, hy - 44, 240, 44, 5, '#ffcf7a');
      g.fillStyle = '#52201e'; g.fillRect(cx - 50, hy - 84, 100, 30); roof(g, cx, hy - 84, 130, 16, '#2a1414', 10); roof(g, cx, hy - 54, 250, 8, '#2a1414', 8);
      arches(g, cx - 50, hy - 80, 100, 22, 5, '#ffd889');
      glowDot(g, cx, hy - 50, 170, '#ffc35a', 0.4);
      // Cột cờ
      g.fillStyle = '#2c2430'; g.fillRect(W * 0.86, hy - 150, 12, 150); g.fillRect(W * 0.86 - 8, hy - 40, 28, 40);
      g.fillStyle = '#e8262c'; g.fillRect(W * 0.86 + 12, hy - 150, 30, 20); g.fillStyle = '#ffd23f'; g.font = '12px serif'; g.fillText('★', W * 0.86 + 21, hy - 136);
      for (let i = 0; i < 2; i++) lanternString(g, r, cx - 120, hy - 54 - i * 6, cx + 120, hy - 54 - i * 6, 12, 10);
    },
    edm(g, r) {
      const hy = HORIZON;
      for (let x = -10; x < W;) {
        const w = 22 + r() * 40, h = 60 + r() * 190, col = pick(['#3ff6ff', '#ff3fd2', '#b25bff']);
        g.fillStyle = '#0c0820'; g.fillRect(x, hy - h, w, h);
        g.strokeStyle = rgba(col, 0.8); g.lineWidth = 1.2; g.strokeRect(x + 0.5, hy - h + 0.5, w - 1, h);
        windows(g, r, x, hy - h, w, h, col, 0.22);
        x += w + 4 + r() * 6;
      }
      // sân khấu
      g.fillStyle = '#140a2c'; g.beginPath(); g.moveTo(W * 0.2, hy); g.lineTo(W * 0.3, hy - 40); g.lineTo(W * 0.7, hy - 40); g.lineTo(W * 0.8, hy); g.fill();
      g.strokeStyle = '#ff3fd2'; g.lineWidth = 2; g.stroke(); glowDot(g, W / 2, hy - 30, 150, '#ff3fd2', 0.35);
    }
  };
  const SHOREP = (g, r) => {
    const gr = g.createLinearGradient(0, SHORE, 0, H); gr.addColorStop(0, '#1d1726'); gr.addColorStop(1, '#09070d');
    g.fillStyle = gr; g.fillRect(0, SHORE, W, H - SHORE);
    g.fillStyle = 'rgba(255,200,140,.35)'; g.fillRect(0, SHORE, W, 1.5);
    g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 1;
    for (let y = SHORE + 10; y < H; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let x = 0; x < W; x += 36) { g.beginPath(); g.moveTo(x + ((x / 36) % 2) * 18, SHORE); g.lineTo(x - 30, H); g.stroke(); }
    // đèn đường 2 bên
    [18, W - 18].forEach(x => {
      g.fillStyle = '#2a2230'; g.fillRect(x - 2, SHORE - 64, 4, 66); g.fillRect(x - 7, SHORE - 70, 14, 6);
      glowDot(g, x, SHORE - 74, 46, '#ffd99a', 0.7); g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(x, SHORE - 74, 4, 0, TAU); g.fill();
    });
    // chậu mai / đào
    [[48, '#ffd23f'], [W - 48, '#ff8ec0']].forEach(([x, col]) => {
      g.fillStyle = '#7a2a18'; g.beginPath(); g.moveTo(x - 12, SHORE + 2); g.lineTo(x + 12, SHORE + 2); g.lineTo(x + 9, SHORE + 18); g.lineTo(x - 9, SHORE + 18); g.fill();
      g.strokeStyle = '#3a2418'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x, SHORE + 2); g.lineTo(x + rand(-22, 22), SHORE - rand(20, 42)); g.stroke(); }
      for (let i = 0; i < 26; i++) { const bx = x + rand(-24, 24), by = SHORE - rand(8, 44); g.fillStyle = col; g.beginPath(); g.arc(bx, by, 2.2, 0, TAU); g.fill(); }
    });
  };

  function paintBg() {
    const c = mk(W * S, H * S), g = c.getContext('2d'); g.scale(S, S);
    const r = mulberry(hash(theme.key));
    let gr = g.createLinearGradient(0, 0, 0, HORIZON);
    theme.sky.forEach((col, i) => gr.addColorStop(i / (theme.sky.length - 1), col));
    g.fillStyle = gr; g.fillRect(0, 0, W, HORIZON + 2);
    gr = g.createRadialGradient(W / 2, HORIZON, 10, W / 2, HORIZON, W * 0.95);
    gr.addColorStop(0, rgba(theme.glow, 0.4)); gr.addColorStop(1, rgba(theme.glow, 0));
    g.fillStyle = gr; g.fillRect(0, 0, W, HORIZON);
    for (let i = 0; i < 200; i++) { const x = r() * W, y = r() * HORIZON * 0.85, a = (r() * 0.6 + 0.15) * (1 - y / HORIZON); g.fillStyle = `rgba(255,255,255,${a})`; const s = r() < 0.07 ? 1.7 : 0.9; g.fillRect(x, y, s, s); }
    // kiến trúc vẽ riêng để làm bóng phản chiếu
    const sk = mk(W * S, H * S), sg = sk.getContext('2d'); sg.scale(S, S);
    SKY[theme.key](sg, r);
    g.drawImage(sk, 0, 0, W, H);
    // mặt nước
    gr = g.createLinearGradient(0, HORIZON, 0, SHORE); gr.addColorStop(0, theme.water[0]); gr.addColorStop(1, theme.water[1]);
    g.fillStyle = gr; g.fillRect(0, HORIZON, W, SHORE - HORIZON);
    g.save(); g.beginPath(); g.rect(0, HORIZON, W, SHORE - HORIZON); g.clip(); g.globalAlpha = 0.6;
    try { g.filter = 'blur(1.2px)'; } catch (e) { }
    g.translate(0, HORIZON); g.scale(1, -0.6); g.translate(0, -HORIZON); g.drawImage(sk, 0, 0, W, H);
    g.restore(); try { g.filter = 'none'; } catch (e) { }
    // vệt sáng dọc phản chiếu
    for (let i = 0; i < 26; i++) {
      const x = r() * W, len = 20 + r() * 70; const gg = g.createLinearGradient(0, HORIZON, 0, HORIZON + len);
      gg.addColorStop(0, rgba(theme.glow, 0.25)); gg.addColorStop(1, rgba(theme.glow, 0));
      g.fillStyle = gg; g.fillRect(x, HORIZON, 1.5 + r() * 2, len);
    }
    gr = g.createLinearGradient(0, HORIZON, 0, SHORE); gr.addColorStop(0, 'rgba(0,0,10,.1)'); gr.addColorStop(1, 'rgba(0,0,10,.62)');
    g.fillStyle = gr; g.fillRect(0, HORIZON, W, SHORE - HORIZON);
    for (let i = 0; i < 80; i++) { const y = HORIZON + Math.pow(r(), 1.5) * (SHORE - HORIZON), x = r() * W, l = 8 + r() * 46; g.strokeStyle = `rgba(255,220,170,${0.04 + r() * 0.1})`; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); }
    SHOREP(g, r);
    return c;
  }

  /* ---------- Cành mai/đào phía trên ---------- */
  function blossom(g, x, y, s, col) {
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.5, 0, TAU); g.fill(); }
    g.fillStyle = '#fff1a8'; g.beginPath(); g.arc(x, y, s * 0.28, 0, TAU); g.fill();
  }
  function branch(g, r, x, y, ang, len, w, depth, col) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.strokeStyle = '#3b2216'; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * len * 0.3, (y + y2) / 2 + (r() - 0.5) * len * 0.3, x2, y2); g.stroke();
    const nb = depth < 2 ? 4 : 2;
    for (let i = 0; i < nb; i++) { const t = r(); blossom(g, lerp(x, x2, t) + (r() - 0.5) * 6, lerp(y, y2, t) + (r() - 0.5) * 6, 2.6 + r() * 2.2, r() < 0.2 ? '#fff' : col); }
    if (depth > 0) { const k = 2 + (r() < 0.35 ? 1 : 0); for (let i = 0; i < k; i++) branch(g, r, x2, y2, ang + (r() - 0.5) * 1.3, len * (0.58 + r() * 0.2), w * 0.62, depth - 1, col); }
    else blossom(g, x2, y2, 3.4, col);
  }
  function paintDeco() {
    const c = mk(W * S, H * 0.3 * S), g = c.getContext('2d'); g.scale(S, S);
    if (theme.deco === 'none') {
      g.strokeStyle = 'rgba(63,246,255,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 84); g.quadraticCurveTo(W / 2, 120, W, 84); g.stroke();
      return c;
    }
    const r = mulberry(7 + hash(theme.key)), col = theme.deco === 'mai' ? '#ffd23f' : '#ff8ec0';
    g.save(); g.shadowColor = rgba(col, 0.6); g.shadowBlur = 6;
    branch(g, r, -10, 70, -0.15, 110, 6, 4, col);
    branch(g, r, W + 10, 64, Math.PI + 0.12, 110, 6, 4, col);
    branch(g, r, W * 0.35, -8, 1.9, 60, 4, 2, col);
    branch(g, r, W * 0.68, -8, 1.2, 55, 4, 2, col);
    g.restore();
    return c;
  }
  function paintLantern() {
    const c = mk(70 * 2, 110 * 2), g = c.getContext('2d'); g.scale(2, 2);
    const cx = 35, cy = 50;
    g.strokeStyle = '#ffcf3a'; g.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * 2, cy + 34); g.lineTo(cx + i * 3, cy + 56); g.stroke(); }
    const gr = g.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 32);
    gr.addColorStop(0, '#ffb070'); gr.addColorStop(0.35, '#ff3a2a'); gr.addColorStop(0.8, '#b3121a'); gr.addColorStop(1, '#6a070c');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, 30, 28, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(90,0,0,.55)'; g.lineWidth = 1;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(cx, cy, Math.abs(i) * 7 + 2, 28, 0, 0, TAU); g.stroke(); }
    g.fillStyle = '#ffcf3a'; g.fillRect(cx - 13, cy - 32, 26, 7); g.fillRect(cx - 13, cy + 25, 26, 7);
    g.fillStyle = '#ffe9a8'; g.font = `900 16px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('福', cx, cy + 1);
    return c;
  }
  function paintAurora() {
    const c = mk(W, 260), g = c.getContext('2d');
    for (let x = 0; x < W; x += 2) {
      const h = 120 + Math.sin(x / 40) * 40 + Math.sin(x / 13) * 15, y0 = 70 + Math.sin(x / 70) * 30;
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      const hue = 140 + Math.sin(x / 90) * 60;
      gr.addColorStop(0, `hsla(${hue + 120},90%,60%,0)`); gr.addColorStop(0.4, `hsla(${hue},95%,60%,.5)`); gr.addColorStop(1, `hsla(${hue - 20},90%,55%,0)`);
      g.fillStyle = gr; g.fillRect(x, y0, 2, h);
    }
    return c;
  }

  function initDynamic() {
    const q = QUAL[CFG.quality];
    twinkles = []; for (let i = 0; i < 36; i++) twinkles.push({ x: rand(0, W), y: rand(0, HORIZON * 0.7), p: rand(0, TAU), s: rand(0.8, 2) });
    petals = []; for (let i = 0; i < q.petals; i++) petals.push(newPetal(true));
    hanging = [
      { x: W * 0.085, len: 120, s: 0.95, p: 0 }, { x: W * 0.93, len: 112, s: 0.95, p: 1.3 },
      { x: W * 0.29, len: 48, s: 0.55, p: 2.1 }, { x: W * 0.72, len: 56, s: 0.6, p: 0.7 }
    ];
    glints = []; for (let i = 0; i < 26; i++) glints.push({ x: rand(0, W), y: rand(HORIZON + 4, SHORE - 4), p: rand(0, TAU), l: rand(6, 26) });
  }
  function newPetal(any) { return { x: rand(-20, W + 20), y: any ? rand(-20, H) : rand(-40, -10), vx: rand(-14, 4), vy: rand(16, 34), a: rand(0, TAU), va: rand(-2, 2), s: rand(2, 4.2), c: pick(theme.petals), w: rand(0, TAU) }; }

  /* ---------- Vẽ mỗi khung hình ---------- */
  function drawBack(ctx, t, golden, skyLight, skyCol) {
    ctx.drawImage(bg, 0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const s of twinkles) { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.s + s.p)); ctx.globalAlpha = a * 0.8; ctx.drawImage(glowSpr, s.x - 3, s.y - 3, 6, 6); }
    if (golden > 0) {
      const a = Math.min(1, golden) * (0.55 + 0.2 * Math.sin(t * 0.9));
      ctx.globalAlpha = a; ctx.drawImage(aurora, Math.sin(t * 0.2) * 30 - 30, 30, W + 60, 300);
      ctx.globalAlpha = a * 0.6; ctx.drawImage(aurora, Math.cos(t * 0.15) * 40 - 40, 120, W + 80, 240);
    }
    if (skyLight > 0.01) { ctx.globalAlpha = Math.min(0.5, skyLight * 0.22); ctx.fillStyle = skyCol; ctx.fillRect(0, 0, W, SHORE); }
    if (theme.key === 'edm') { // laser
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + Math.sin(t * (0.6 + i * 0.2) + i) * 0.7, x0 = W * (0.3 + i * 0.13), y0 = HORIZON - 36;
        ctx.globalAlpha = 0.25; ctx.strokeStyle = i % 2 ? '#3ff6ff' : '#ff3fd2'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a) * 900, y0 + Math.sin(a) * 900); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function drawMoon(ctx, t, hidden) {
    if (hidden) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(glowSpr, moon.x - 70, moon.y - 70, 140, 140); ctx.restore();
    const gr = ctx.createRadialGradient(moon.x - 6, moon.y - 6, 2, moon.x, moon.y, moon.r);
    gr.addColorStop(0, '#fffbe6'); gr.addColorStop(1, '#ffe08a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(moon.x, moon.y, moon.r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(200,160,80,.25)'; ctx.beginPath(); ctx.arc(moon.x + 6, moon.y - 4, 5, 0, TAU); ctx.arc(moon.x - 7, moon.y + 6, 3.5, 0, TAU); ctx.fill();
  }
  function reflect(ctx, src, t) {
    const q = QUAL[CFG.quality], k = 0.24, top = HORIZON, hgt = SHORE - HORIZON, n = q.strips, dh = hgt / n;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const yd0 = top + i * dh; let sy0 = top - (yd0 + dh - top) / k, sh = dh / k;
      if (sy0 < 0) { sh += sy0; sy0 = 0; } if (sh <= 0) continue;
      const off = n > 1 ? Math.sin(t * 2.3 + i * 0.85) * (0.8 + i * 0.45) : 0;
      ctx.globalAlpha = 0.5 * (1 - (i / n) * 0.55);
      ctx.save(); ctx.translate(off, yd0 + dh); ctx.scale(1, -1);
      ctx.drawImage(src, 0, sy0 * S, W * S, sh * S, 0, 0, W, dh);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawWater(ctx, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const gl of glints) { const a = Math.max(0, Math.sin(t * 1.4 + gl.p)); ctx.globalAlpha = a * 0.35; ctx.fillStyle = '#ffe0a8'; ctx.fillRect(gl.x + Math.sin(t + gl.p) * 6, gl.y, gl.l, 1); }
    ctx.restore();
    if (theme.key === 'songhuong' || theme.key === 'hoankiem') drawBoat(ctx, t);
  }
  function drawBoat(ctx, t) {
    const span = W + 260, x = ((t * 14) % span) - 130, y = HORIZON + 30 + Math.sin(t * 1.2) * 1.5;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#3a1410'; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.quadraticCurveTo(0, 12, 60, 0); ctx.lineTo(54, -6); ctx.lineTo(-56, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-56, -5); ctx.quadraticCurveTo(0, 6, 54, -5); ctx.stroke();
    // đầu rồng
    ctx.fillStyle = '#ffb02a'; ctx.beginPath(); ctx.moveTo(56, -6); ctx.quadraticCurveTo(70, -22, 64, -30); ctx.quadraticCurveTo(76, -28, 74, -18); ctx.quadraticCurveTo(70, -10, 60, -4); ctx.fill();
    ctx.fillStyle = '#ffb02a'; ctx.beginPath(); ctx.moveTo(-56, -6); ctx.quadraticCurveTo(-68, -16, -62, -24); ctx.lineTo(-58, -8); ctx.fill();
    ctx.fillStyle = '#5a1e14'; ctx.fillRect(-26, -20, 40, 14); ctx.fillStyle = '#8a2a18'; ctx.beginPath(); ctx.moveTo(-32, -20); ctx.lineTo(20, -20); ctx.lineTo(12, -28); ctx.lineTo(-24, -28); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const lx = -40 + i * 20, ly = -14 - (i % 2) * 6; ctx.globalAlpha = 0.9; ctx.drawImage(glowSpr, lx - 8, ly - 8, 16, 16); ctx.globalAlpha = 0.6; ctx.drawImage(glowSpr, lx - 3, 14, 6, 18); }
    ctx.restore();
  }
  function drawFront(ctx, t, dt) {
    // đèn lồng treo + cành hoa
    for (const l of hanging) {
      const ang = Math.sin(t * 1.1 + l.p) * 0.06, w = 70 * l.s, h = 110 * l.s;
      ctx.save(); ctx.translate(l.x, 0); ctx.rotate(ang);
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, l.len); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + 0.1 * Math.sin(t * 3 + l.p);
      ctx.drawImage(glowSpr, -w * 1.1, l.len + h * 0.45 - w * 1.1, w * 2.2, w * 2.2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(lanternSpr, -w / 2, l.len - h * 0.0, w, h);
      ctx.restore();
    }
    ctx.drawImage(deco, 0, 0, W, H * 0.3);
    // cánh hoa rơi
    for (const p of petals) {
      p.w += dt; p.x += (p.vx + Math.sin(p.w * 1.5) * 12) * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y > H + 10 || p.x < -30) Object.assign(p, newPetal(false));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(1, Math.abs(Math.sin(p.w * 2)) * 0.6 + 0.4);
      ctx.fillStyle = p.c; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  }

  /* ---------- 8 Bộ Trang Phục Tết Chibi Việt Nam (Áo Dài Gấm, Nhật Bình, Khăn Đóng, Mũ Thần Tài, Nón Lá, Mấn Ngọc) ---------- */
  const TET_OUTFITS = [
    { girl: true,  top: '#e81f38', bot: '#9e0b22', pants: '#fff5d6', trim: '#ffd86b', pat: 'mai',     hat: 'man',      hatCol: '#d4162c', hairStyle: 'long',  prop: 'lixi' },
    { girl: true,  top: '#f7c427', bot: '#d48c0f', pants: '#ffffff', trim: '#ff4d6d', pat: 'dao',     hat: 'nonla',    hatCol: '#f5d487', hairStyle: 'braid', prop: 'fan' },
    { girl: true,  top: '#f05497', bot: '#b52264', pants: '#fff0f7', trim: '#ffe08a', pat: 'lotus',   hat: 'buns',     hatCol: '#ff5f8a', hairStyle: 'buns',  prop: 'lantern' },
    { girl: true,  top: '#18b895', bot: '#0b7361', pants: '#eafff8', trim: '#ffd86b', pat: 'coin',    hat: 'man',      hatCol: '#128a70', hairStyle: 'long',  prop: 'branch' },
    { girl: false, top: '#d92232', bot: '#8c0d1c', pants: '#fff7e8', trim: '#ffd23f', pat: 'tho',     hat: 'khandong', hatCol: '#b31222', hairStyle: 'short', prop: 'lixi' },
    { girl: false, top: '#2468d6', bot: '#123882', pants: '#eef5ff', trim: '#ffd86b', pat: 'cloud',   hat: 'khandong', hatCol: '#17439c', hairStyle: 'short', prop: 'fan' },
    { girl: false, top: '#e02424', bot: '#941111', pants: '#ffe9a8', trim: '#ffd23f', pat: 'thantai', hat: 'thantai',  hatCol: '#d41919', hairStyle: 'short', prop: 'lantern' },
    { girl: true,  top: '#8c4be0', bot: '#512299', pants: '#f5ecff', trim: '#ffd86b', pat: 'mai',     hat: 'man',      hatCol: '#6b2ec4', hairStyle: 'braid', prop: 'branch' }
  ];
  function miniFlower(g, x, y, r, col) {
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, 0, TAU); g.fill(); }
    g.fillStyle = '#fff5b8'; g.beginPath(); g.arc(x, y, r * 0.45, 0, TAU); g.fill();
  }
  function chibi(seed) {
    if (chibiCache.has(seed)) return chibiCache.get(seed);
    const r = mulberry(seed), sc = Math.max(2, S * 1.5), cw = 64, ch = 94;
    const c = mk(cw * sc, ch * sc), g = c.getContext('2d'); g.scale(sc, sc);
    const of = TET_OUTFITS[Math.abs(seed) % TET_OUTFITS.length];
    const cx = 32, foot = 91, skin = '#ffe0c8', ink = '#2b130e';
    const hair = of.girl ? (r() < 0.35 ? '#3b2116' : '#21130e') : '#1d120d';

    // 0. Bóng chân
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(cx, foot, 16, 3.6, 0, 0, TAU); g.fill();

    // 1. Tóc sau lưng (VẼ TRƯỚC ÁO DÀI để KHÔNG BAO GIỜ che ngực áo!)
    if (of.girl) {
      g.fillStyle = hair; g.strokeStyle = ink; g.lineWidth = 1.2;
      if (of.hairStyle === 'long') {
        g.beginPath(); g.moveTo(cx - 17, 30); g.quadraticCurveTo(cx - 21, 56, cx - 15, 72);
        g.lineTo(cx + 15, 72); g.quadraticCurveTo(cx + 21, 56, cx + 17, 30); g.closePath(); g.fill(); g.stroke();
      } else if (of.hairStyle === 'braid') {
        [-1, 1].forEach(s => {
          for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx + s * (14 + k * 0.6), 44 + k * 6.5, 4.4 - k * 0.3, 0, TAU); g.fill(); g.stroke(); }
          g.fillStyle = '#ff3b5c'; g.beginPath(); g.arc(cx + s * 16, 67, 2.6, 0, TAU); g.fill(); g.fillStyle = hair;
        });
      }
    }

    // 2. Quần lụa ống rộng & hài thêu
    g.fillStyle = of.pants; g.strokeStyle = ink; g.lineWidth = 1.1;
    g.beginPath(); g.roundRect ? g.roundRect(cx - 10, foot - 18, 8.5, 16, 2) : g.rect(cx - 10, foot - 18, 8.5, 16); g.fill(); g.stroke();
    g.beginPath(); g.roundRect ? g.roundRect(cx + 1.5, foot - 18, 8.5, 16, 2) : g.rect(cx + 1.5, foot - 18, 8.5, 16); g.fill(); g.stroke();
    g.fillStyle = of.bot;
    g.beginPath(); g.ellipse(cx - 5.5, foot - 1.8, 5, 2.7, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(cx + 5.5, foot - 1.8, 5, 2.7, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ffd86b'; g.fillRect(cx - 7, foot - 2.6, 3, 1.3); g.fillRect(cx + 4, foot - 2.6, 3, 1.3);

    // 3. Thân Áo Dài / Cổ Phục Tết (tạo khối mượt + viền tối nổi bật + hoa văn gấm vàng)
    const gr = g.createLinearGradient(cx, 48, cx, foot - 6);
    gr.addColorStop(0, of.top); gr.addColorStop(1, of.bot);
    g.fillStyle = gr; g.strokeStyle = ink; g.lineWidth = 1.35;
    if (of.pat === 'thantai') {
      // Áo gấm Thần Tài viền lông trắng & đai vàng
      g.beginPath(); g.moveTo(cx - 12, 49); g.lineTo(cx + 12, 49); g.lineTo(cx + 16, foot - 11); g.lineTo(cx - 16, foot - 11); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff9ee'; g.fillRect(cx - 16, foot - 14, 32, 4);
      g.fillStyle = '#ffd23f'; g.fillRect(cx - 13, 62, 26, 4.2);
      g.fillStyle = '#20d69a'; g.beginPath(); g.arc(cx, 64, 3.2, 0, TAU); g.fill(); g.strokeStyle = '#fff5b8'; g.lineWidth = 0.9; g.stroke();
    } else {
      // Tà áo dài truyền thống xẻ 2 tà mềm mại
      g.beginPath();
      g.moveTo(cx - 10.5, 49); g.lineTo(cx + 10.5, 49);
      g.quadraticCurveTo(cx + 12, 60, cx + 16, foot - 10);
      g.lineTo(cx + 3, foot - 11.5); g.lineTo(cx + 1.5, 65);
      g.lineTo(cx - 1.5, 65); g.lineTo(cx - 3, foot - 11.5);
      g.lineTo(cx - 16, foot - 10); g.quadraticCurveTo(cx - 12, 60, cx - 10.5, 49);
      g.closePath(); g.fill(); g.stroke();
      // Viền tà áo & đường khuy chéo chỉ vàng
      g.strokeStyle = of.trim; g.lineWidth = 1.25;
      g.beginPath(); g.moveTo(cx - 3, 50); g.quadraticCurveTo(cx + 5, 53, cx + 10.5, 58); g.stroke();
      g.beginPath(); g.moveTo(cx - 15, foot - 11); g.lineTo(cx - 3.5, foot - 12.2); g.moveTo(cx + 3.5, foot - 12.2); g.lineTo(cx + 15, foot - 11); g.stroke();
      // Họa tiết gấm Tết đặc trưng
      if (of.pat === 'mai') { miniFlower(g, cx - 7, 72, 2.2, '#ffd23f'); miniFlower(g, cx + 7, 68, 2.0, '#ffd23f'); miniFlower(g, cx + 9, 76, 1.7, '#ffe98a'); }
      else if (of.pat === 'dao') { miniFlower(g, cx - 7, 71, 2.2, '#ff6ea6'); miniFlower(g, cx + 7, 68, 2.0, '#ff8ec0'); miniFlower(g, cx + 8, 76, 1.7, '#ffb8d8'); }
      else if (of.pat === 'lotus') { miniFlower(g, cx - 6, 73, 2.2, '#ffe08a'); miniFlower(g, cx + 6.5, 70, 2.1, '#fff3c4'); g.strokeStyle = '#ffe08a'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 10, 61); g.quadraticCurveTo(cx, 63, cx + 10, 61); g.stroke(); }
      else if (of.pat === 'tho' || of.pat === 'coin') {
        g.strokeStyle = '#ffd86b'; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, 58, 5.2, 0, TAU); g.stroke();
        g.fillStyle = '#ffd86b'; g.fillRect(cx - 1.6, 56.4, 3.2, 3.2);
        miniFlower(g, cx - 8, 74, 1.8, '#ffd86b'); miniFlower(g, cx + 8, 74, 1.8, '#ffd86b');
      } else if (of.pat === 'cloud') {
        g.strokeStyle = '#ffd86b'; g.lineWidth = 1.1;
        for (let k = -1; k <= 1; k += 2) { g.beginPath(); g.arc(cx + k * 7, 72, 3, Math.PI, TAU); g.arc(cx + k * 10, 72, 2, Math.PI, TAU); g.stroke(); }
        g.beginPath(); g.arc(cx, 57, 4.5, 0, TAU); g.stroke();
      }
    }
    // Cổ áo trụ + vòng ngọc trai cho nữ
    g.fillStyle = of.bot; g.strokeStyle = of.trim; g.lineWidth = 1.1;
    g.fillRect(cx - 5.5, 46.5, 11, 4.2); g.strokeRect(cx - 5.5, 46.5, 11, 4.2);
    if (of.girl) {
      g.fillStyle = '#ffffff';
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(cx + i * 2.5, 52 + Math.abs(i) * 0.4, 1.05, 0, TAU); g.fill(); }
    }

    // 4. Khuôn mặt Chibi hồng hào + mắt to long lanh
    g.fillStyle = skin; g.strokeStyle = ink; g.lineWidth = 1.35;
    g.beginPath(); g.arc(cx, 32, 16.5, 0, TAU); g.fill(); g.stroke();
    // Tai nhỏ 2 bên
    g.beginPath(); g.arc(cx - 16.5, 33, 2.8, 0, TAU); g.arc(cx + 16.5, 33, 2.8, 0, TAU); g.fill(); g.stroke();

    // 5. Tóc mái + kiểu tóc
    g.fillStyle = hair; g.strokeStyle = ink; g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, 29, 17.2, Math.PI * 0.98, Math.PI * 2.02); g.closePath(); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(cx - 17, 29); g.quadraticCurveTo(cx - 9, 27, cx - 5, 22);
    g.quadraticCurveTo(cx, 28, cx + 5, 22); g.quadraticCurveTo(cx + 10, 27, cx + 17, 29);
    g.lineTo(cx + 16, 21); g.lineTo(cx - 16, 21); g.closePath(); g.fill();

    // 6. Mấn đội đầu / Khăn đóng / Nón lá / Mũ Thần Tài / Búi Na Tra cài hoa
    g.strokeStyle = ink; g.lineWidth = 1.2;
    if (of.hat === 'man') {
      // Mấn đội đầu Tết sang trọng + hạt ngọc vàng + hoa mai/đào cài lệch
      g.fillStyle = of.hatCol; g.beginPath(); g.ellipse(cx, 16.5, 18.5, 6.2, 0, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = '#ffd86b'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(cx, 16.5, 15.5, 3.6, 0, 0, TAU); g.stroke();
      g.fillStyle = '#fff5c0'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(cx + i * 4.5, 16.5, 1.1, 0, TAU); g.fill(); }
      miniFlower(g, cx + 14, 15, 2.6, of.pat === 'dao' ? '#ff8ec0' : '#ffd23f');
    } else if (of.hat === 'nonla') {
      // Nón lá bài thơ chóp nhọn + quai lụa hồng
      g.fillStyle = '#f5d78c'; g.beginPath(); g.moveTo(cx - 24, 21); g.lineTo(cx, 5); g.lineTo(cx + 24, 21); g.quadraticCurveTo(cx, 24, cx - 24, 21); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#c99738'; g.lineWidth = 0.8;
      for (let i = 1; i <= 3; i++) { const y = lerp(8, 20, i / 3.4), hw = lerp(4, 22, i / 3.4); g.beginPath(); g.moveTo(cx - hw, y); g.quadraticCurveTo(cx, y + 2, cx + hw, y); g.stroke(); }
      miniFlower(g, cx - 10, 18, 2.2, '#ff6ea6');
    } else if (of.hat === 'buns') {
      // 2 búi tóc tròn 2 bên buộc dây lụa đỏ & hoa vàng
      [-1, 1].forEach(s => {
        g.fillStyle = hair; g.beginPath(); g.arc(cx + s * 14, 14, 6.5, 0, TAU); g.fill(); g.stroke();
        g.strokeStyle = '#ff3b5c'; g.lineWidth = 1.8; g.beginPath(); g.arc(cx + s * 12, 16, 4.5, 0, TAU); g.stroke();
        miniFlower(g, cx + s * 16.5, 13, 2.4, '#ffd23f');
      });
    } else if (of.hat === 'khandong') {
      // Khăn đóng gấm truyền thống nhiều nếp xếp + ngọc giữa trán
      g.fillStyle = of.hatCol; g.beginPath(); g.ellipse(cx, 17, 17.5, 8, 0, Math.PI, TAU); g.lineTo(cx + 17.5, 21); g.quadraticCurveTo(cx, 18.5, cx - 17.5, 21); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#ffd86b'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - 16, 17.5); g.quadraticCurveTo(cx, 14.5, cx + 16, 17.5); g.stroke();
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(cx, 16.5, 2.6, 0, TAU); g.fill();
    } else if (of.hat === 'thantai') {
      // Mũ cánh chuồn Thần Tài đón Tết cực đáng yêu
      g.fillStyle = '#ffd23f';
      g.beginPath(); g.ellipse(cx - 21, 16, 7.5, 3.2, -0.2, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(cx + 21, 16, 7.5, 3.2, 0.2, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#d41919'; g.beginPath(); g.roundRect ? g.roundRect(cx - 14, 8, 28, 13, 5) : g.rect(cx - 14, 8, 28, 13); g.fill(); g.stroke();
      g.fillStyle = '#ffd23f'; g.fillRect(cx - 14, 17, 28, 3.2);
      g.beginPath(); g.arc(cx, 13, 3.2, 0, TAU); g.fill();
    }

    // 7. Mắt to long lanh, má hồng & nụ cười tươi
    g.fillStyle = '#1f0e08';
    g.beginPath(); g.ellipse(cx - 6, 34, 2.9, 3.7, 0, 0, TAU); g.ellipse(cx + 6, 34, 2.9, 3.7, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(cx - 5.1, 32.5, 1.25, 0, TAU); g.arc(cx + 6.9, 32.5, 1.25, 0, TAU); g.fill();
    g.beginPath(); g.arc(cx - 6.7, 35.4, 0.65, 0, TAU); g.arc(cx + 5.3, 35.4, 0.65, 0, TAU); g.fill();
    if (of.girl) {
      g.strokeStyle = '#1f0e08'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(cx - 8.8, 32); g.lineTo(cx - 10.4, 30.8); g.moveTo(cx + 8.8, 32); g.lineTo(cx + 10.4, 30.8); g.stroke();
    }
    g.fillStyle = 'rgba(255,105,135,.52)';
    g.beginPath(); g.ellipse(cx - 10.5, 38.5, 3.3, 1.9, 0, 0, TAU); g.ellipse(cx + 10.5, 38.5, 3.3, 1.9, 0, 0, TAU); g.fill();
    g.fillStyle = '#d9485b'; g.strokeStyle = '#7a222e'; g.lineWidth = 1;
    g.beginPath(); g.arc(cx, 39, 3.1, 0.1, Math.PI - 0.1); g.closePath(); g.fill(); g.stroke();

    const o = { c, w: cw, h: ch, dress: of.top, arm: of.top, trim: of.trim, prop: of.prop };
    chibiCache.set(seed, o); return o;
  }
  function shade(hex, k) { const [r, g, b] = hexToRgb(hex); const f = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return rgbHex(f(r), f(g), f(b)); }

  return { build, drawBack, drawMoon, reflect, drawWater, drawFront, chibi, get glow() { return glowSpr; }, get lantern() { return lanternSpr; }, moon, get theme() { return theme; } };
})();
