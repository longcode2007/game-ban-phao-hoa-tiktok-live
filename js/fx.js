'use strict';
/* ===== Hệ thống pháo hoa: hạt, tên lửa, hình khối, chữ 3D, pháo mặt đất, Rồng/Phượng, Avatar ===== */
const FX = (() => {
  let S = 1, cv = null, g = null, bloomC = null, bloomG = null, cap = 2600;
  const P = [], pool = [], rockets = [], emitters = [], ents = [], ov = [], bannerQ = [];
  const state = { bigMul: 1, skyLight: 0, skyCol: '#ffe6b0', dark: 0, darkHold: 0, spot: 0, spotT: 0, shake: 0, moonBusy: 0 };
  const spr = new Map();
  const nQ = () => QUAL[CFG.quality].n;
  const pan = x => clamp((x / W) * 2 - 1, -1, 1) * 0.8;

  function glow(col) {
    let s = spr.get(col); if (s) return s;
    const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
    const gr = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, rgba(col, 1)); gr.addColorStop(0.45, rgba(col, 0.3)); gr.addColorStop(1, rgba(col, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 48, 48);
    if (spr.size > 800) spr.clear();
    spr.set(col, c); return c;
  }
  function setup(scale) {
    S = scale; cap = QUAL[CFG.quality].cap;
    cv = cv || document.createElement('canvas'); cv.width = Math.round(W * S); cv.height = Math.round(H * S); g = cv.getContext('2d');
    bloomC = bloomC || document.createElement('canvas'); bloomC.width = W / 4; bloomC.height = H / 4; bloomG = bloomC.getContext('2d');
    bloomG.imageSmoothingEnabled = true;
  }

  /* ---------- Hạt ---------- */
  function spawn(o) {
    if (P.length >= cap) return null;
    const p = pool.length ? pool.pop() : {};
    p.x = o.x || 0; p.y = o.y || 0; p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.g = o.g === undefined ? 80 : o.g; p.drag = o.drag === undefined ? 0.965 : o.drag;
    const lj = o.lj === undefined ? 0.3 : o.lj; p.max = p.life = (o.life || 1.5) * (1 + lj * (Math.random() - 0.5));
    p.size = o.size || 3.5; p.color = o.color || '#ffffff'; p.colors = o.colors || null; p.flick = o.flick || 0;
    p.trail = o.trail || 0; p.trailColor = o.trailColor || null; p.tt = Math.random() * (o.trail || 0);
    p.gDelay = o.gDelay || 0; p.spin = o.spin || 0; p.onDie = o.onDie || null; p.cx = o.cx || 0; p.cy = o.cy || 0;
    p.pulse = o.pulse || 0; p.age = 0; p.floor = o.floor === undefined ? HORIZON + 2 : o.floor;
    P.push(p); return p;
  }
  function updateParticles(dt) {
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.age += dt; p.life -= dt;
      if (p.life <= 0 || p.y > p.floor) {
        const fn = p.onDie; P[i] = P[P.length - 1]; P.pop();
        if (fn && p.life <= 0) { try { fn(p); } catch (e) { console.error(e); } }
        p.onDie = null; pool.push(p);
        continue;
      }
      const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.vy *= d;
      if (p.age > p.gDelay) p.vy += p.g * dt;
      if (p.spin) { const a = p.spin * dt, c = Math.cos(a), s = Math.sin(a), vx = p.vx * c - p.vy * s; p.vy = p.vx * s + p.vy * c; p.vx = vx; }
      if (p.pulse && p.age >= p.pulse) { p.vx += (p.x - p.cx) * 1.2; p.vy += (p.y - p.cy) * 1.2; p.pulse = 0; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.trail) {
        p.tt -= dt;
        if (p.tt <= 0) { p.tt = p.trail; const q = spawn(TRAIL); if (q) { q.x = p.x; q.y = p.y; q.vx = p.vx * 0.05; q.vy = p.vy * 0.05; q.size = p.size * 0.55; q.color = p.trailColor || p.color; } }
      }
    }
  }
  const TRAIL = { g: 30, drag: 0.9, life: 0.55, lj: 0.6, size: 2, flick: 0.5 };

  /* ---------- Mẫu hình ---------- */
  function sphere(x, y, num, spd, base, colorFn) {
    for (let i = 0; i < num; i++) {
      const p = spawn(base); if (!p) return;
      const a = Math.random() * TAU, u = Math.random() * 2 - 1, sp = spd * Math.sqrt(1 - u * u) * (0.9 + Math.random() * 0.2);
      p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; if (colorFn) p.color = colorFn(i);
    }
  }
  function ring(x, y, num, spd, base, tilt = 1, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < num; i++) {
      const p = spawn(base); if (!p) return;
      const a = i / num * TAU, vx = Math.cos(a) * spd, vy = Math.sin(a) * spd * tilt;
      p.x = x; p.y = y; p.vx = vx * c - vy * s; p.vy = vx * s + vy * c;
    }
  }
  function shape(x, y, pts, base, colorFn, k = 5) {
    for (let i = 0; i < pts.length; i++) {
      const p = spawn(base); if (!p) return;
      p.x = x; p.y = y; p.vx = pts[i][0] * k; p.vy = pts[i][1] * k; p.cx = x; p.cy = y;
      if (colorFn) p.color = colorFn(pts[i], i);
    }
  }
  const ptsCache = new Map();
  function cached(key, fn) { let v = ptsCache.get(key); if (!v) { v = fn(); if (ptsCache.size > 80) ptsCache.clear(); ptsCache.set(key, v); } return v; }
  function heartPts(R, n) {
    return cached('h' + (R | 0) + '|' + n, () => { const k = R / 17, a = []; for (let i = 0; i < n; i++) { const t = i / n * TAU; a.push([16 * Math.pow(Math.sin(t), 3) * k, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k]); } return a; });
  }
  function rosePts(R, petals, n) {
    return cached('r' + (R | 0) + '|' + petals + '|' + n, () => {
      const odd = petals % 2 === 1, k = odd ? petals : petals / 2, span = odd ? Math.PI : TAU, a = [];
      for (let i = 0; i < n; i++) { const t = i / n * span, r = R * Math.cos(k * t); a.push([r * Math.cos(t), r * Math.sin(t)]); }
      return a;
    });
  }
  function circlePts(R, n, cx = 0, cy = 0, a0 = 0, a1 = TAU) { const a = []; for (let i = 0; i < n; i++) { const t = a0 + (a1 - a0) * i / n; a.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R]); } return a; }
  function smileyPts(R, n) {
    return cached('s' + (R | 0) + n, () => [...circlePts(R, 44 * n | 0), ...circlePts(R * 0.12, 8, -R * 0.35, -R * 0.25), ...circlePts(R * 0.12, 8, R * 0.35, -R * 0.25), ...circlePts(R * 0.55, 20 * n | 0, 0, R * 0.05, 0.2 * Math.PI, 0.8 * Math.PI)]);
  }
  function catPts(R, n) {
    return cached('c' + (R | 0) + n, () => {
      const a = circlePts(R, 40 * n | 0, 0, 0, -0.32 * Math.PI, 1.32 * Math.PI);
      const ear = (s) => { for (let i = 0; i <= 8; i++) { const t = i / 8; a.push([s * lerp(R * 0.5, R * 0.85, t), lerp(-R * 0.86, -R * 1.45, t)]); a.push([s * lerp(R * 0.85, R * 0.95, t), lerp(-R * 1.45, -R * 0.3, t)]); } };
      ear(-1); ear(1);
      a.push(...circlePts(R * 0.1, 7, -R * 0.35, -R * 0.15), ...circlePts(R * 0.1, 7, R * 0.35, -R * 0.15));
      for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, yy = (i % 3 - 1) * R * 0.12; for (let k = 0; k < 4; k++) a.push([s * (R * 0.35 + k * R * 0.17), R * 0.2 + yy + k * yy * 0.3]); }
      a.push(...circlePts(R * 0.18, 10, -R * 0.1, R * 0.3, 0, Math.PI), ...circlePts(R * 0.18, 10, R * 0.1, R * 0.3, 0, Math.PI));
      return a;
    });
  }
  function starPts(R, cx = 0, cy = 0, pts = 5) {
    const a = [];
    for (let i = 0; i < pts * 2; i++) {
      const r0 = i % 2 === 0 ? R : R * 0.42, r1 = (i + 1) % 2 === 0 ? R : R * 0.42;
      const a0 = -Math.PI / 2 + i * Math.PI / pts, a1 = -Math.PI / 2 + (i + 1) * Math.PI / pts;
      const x0 = cx + Math.cos(a0) * r0, y0 = cy + Math.sin(a0) * r0;
      const x1 = cx + Math.cos(a1) * r1, y1 = cy + Math.sin(a1) * r1;
      for (let k = 0; k < 3; k++) a.push([lerp(x0, x1, k / 3), lerp(y0, y1, k / 3)]);
    }
    return a;
  }
  function linePts(x0, y0, x1, y1, steps = 6) {
    const a = []; for (let i = 0; i <= steps; i++) a.push([lerp(x0, x1, i / steps), lerp(y0, y1, i / steps)]); return a;
  }
  function emojiFirework(kind, x, y, sc, n) {
    const R = 76 * Math.min(sc, 1.65);
    const base = { g: 28, gDelay: 2.1, drag: 0.92, life: 3.1, lj: 0.08, size: 3.3, color: '#ffd23f' };
    // Vòng mặt tròn phát sáng
    shape(x, y, circlePts(R, 44 * n | 0), base);
    if (kind === 'wink') { // 😉 Nháy mắt + thè lưỡi hồng
      shape(x, y, circlePts(R * 0.12, 8, -R * 0.34, -R * 0.22), Object.assign({}, base, { color: '#ffffff' }));
      shape(x, y, [...linePts(R * 0.18, -R * 0.24, R * 0.46, -R * 0.18, 5), ...linePts(R * 0.46, -R * 0.18, R * 0.18, -R * 0.1, 5)], Object.assign({}, base, { color: '#ffffff' }));
      shape(x, y, circlePts(R * 0.48, 18 * n | 0, 0, R * 0.04, 0.18 * Math.PI, 0.82 * Math.PI), Object.assign({}, base, { color: '#fff3b0' }));
      shape(x, y, circlePts(R * 0.16, 12, R * 0.12, R * 0.48, 0, Math.PI), Object.assign({}, base, { color: '#ff5fb4' }));
    } else if (kind === 'heartEyes') { // 😍 Mắt hình trái tim hồng rực
      const hL = heartPts(R * 0.27, 18).map(([px, py]) => [px - R * 0.36, py - R * 0.2]);
      const hR = heartPts(R * 0.27, 18).map(([px, py]) => [px + R * 0.36, py - R * 0.2]);
      shape(x, y, [...hL, ...hR], Object.assign({}, base, { color: '#ff3b7a', size: 3.5 }));
      shape(x, y, circlePts(R * 0.48, 18 * n | 0, 0, R * 0.08, 0.15 * Math.PI, 0.85 * Math.PI), Object.assign({}, base, { color: '#ffffff' }));
    } else if (kind === 'laugh') { // 😆 Cười tít mắt > < + giọt nước mắt xanh vui nhộn
      const eL = [...linePts(-R * 0.48, -R * 0.32, -R * 0.18, -R * 0.18, 5), ...linePts(-R * 0.18, -R * 0.18, -R * 0.48, -R * 0.04, 5)];
      const eR = [...linePts(R * 0.48, -R * 0.32, R * 0.18, -R * 0.18, 5), ...linePts(R * 0.18, -R * 0.18, R * 0.48, -R * 0.04, 5)];
      shape(x, y, [...eL, ...eR], Object.assign({}, base, { color: '#ffffff' }));
      shape(x, y, [...linePts(-R * 0.44, R * 0.16, R * 0.44, R * 0.16, 10), ...circlePts(R * 0.44, 18 * n | 0, 0, R * 0.16, 0, Math.PI)], Object.assign({}, base, { color: '#ff7eb6' }));
      shape(x, y, [...circlePts(R * 0.1, 7, -R * 0.72, -R * 0.02), ...circlePts(R * 0.1, 7, R * 0.72, -R * 0.02)], Object.assign({}, base, { color: '#25F4EE', size: 3.6 }));
    } else if (kind === 'cool') { // 😎 Đeo kính râm neon ngầu lòi
      const gL = [...linePts(-R * 0.62, -R * 0.28, -R * 0.08, -R * 0.28, 7), ...linePts(-R * 0.62, -R * 0.28, -R * 0.56, -R * 0.02, 4), ...linePts(-R * 0.56, -R * 0.02, -R * 0.14, -R * 0.02, 6), ...linePts(-R * 0.14, -R * 0.02, -R * 0.08, -R * 0.28, 4)];
      const gR = gL.map(([px, py]) => [-px, py]);
      const br = linePts(-R * 0.08, -R * 0.24, R * 0.08, -R * 0.24, 3);
      shape(x, y, [...gL, ...gR, ...br], Object.assign({}, base, { color: '#25F4EE', size: 3.5 }));
      shape(x, y, circlePts(R * 0.4, 14 * n | 0, 0, R * 0.18, 0.2 * Math.PI, 0.75 * Math.PI), Object.assign({}, base, { color: '#ffffff' }));
    } else if (kind === 'starEyes') { // 🤩 Mắt ngôi sao lấp lánh
      shape(x, y, [...starPts(R * 0.28, -R * 0.36, -R * 0.2), ...starPts(R * 0.28, R * 0.36, -R * 0.2)], Object.assign({}, base, { color: '#7df9ff', flick: 0.35, size: 3.4 }));
      shape(x, y, circlePts(R * 0.46, 18 * n | 0, 0, R * 0.14, 0.1 * Math.PI, 0.9 * Math.PI), Object.assign({}, base, { color: '#ff8a1f' }));
    } else if (kind === 'kiss') { // 😘 Hôn gió + tim bay bên cạnh
      shape(x, y, circlePts(R * 0.11, 8, -R * 0.34, -R * 0.22), Object.assign({}, base, { color: '#ffffff' }));
      shape(x, y, circlePts(R * 0.16, 10, R * 0.34, -R * 0.22, Math.PI, TAU), Object.assign({}, base, { color: '#ffffff' }));
      shape(x, y, circlePts(R * 0.14, 12, 0, R * 0.3), Object.assign({}, base, { color: '#ff5fb4' }));
      const kissH = heartPts(R * 0.34, 22).map(([px, py]) => [px + R * 0.95, py + R * 0.2]);
      shape(x, y, kissH, Object.assign({}, base, { color: '#ff3b7a', size: 3.6, pulse: 0.5 }));
    }
    glitter(x, y, R * 1.15, (28 * n) | 0);
  }

  /* ---------- 6 Loại Pháo Hoa Chai Nước & Đồ Uống (Coca, Rượu Vang, Sâm Panh, Bia, Trà Sữa, Cocktail) ---------- */
  function rectPts(x0, y0, x1, y1, nx = 6, ny = 6) {
    const a = [];
    for (let i = 0; i <= nx; i++) { a.push([lerp(x0, x1, i / nx), y0]); a.push([lerp(x0, x1, i / nx), y1]); }
    for (let j = 1; j < ny; j++) { a.push([x0, lerp(y0, y1, j / ny)]); a.push([x1, lerp(y0, y1, j / ny)]); }
    return a;
  }
  function drinkFirework(kind, x, y, sc, n) {
    const R = 82 * Math.min(sc, 1.6);
    const base = { g: 24, gDelay: 2.3, drag: 0.92, life: 3.3, lj: 0.08, size: 3.1 };
    const spray = (ox, oy, ang0, ang1, cnt, cols) => {
      for (let i = 0; i < (cnt * n | 0); i++) {
        const a = rand(ang0, ang1), sp = rand(95, 220) * Math.min(sc, 1.4);
        const p = spawn({ g: 130, drag: 0.96, life: rand(1.1, 1.9), lj: 0.2, size: rand(2.2, 3.4), flick: 0.45, color: pick(cols) });
        if (p) { p.x = x + ox; p.y = y + oy; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; }
      }
    };

    if (kind === 'coca') {
      // Chai Coca-Cola uốn eo đỏ rực + nhãn trắng + nắp bạc + tia ga phun phì
      const prof = [[-0.12, -1.05], [-0.12, -0.78], [-0.22, -0.52], [-0.30, -0.25], [-0.26, 0.05], [-0.31, 0.42], [-0.28, 0.88], [-0.14, 0.96]];
      const body = [];
      for (let i = 0; i < prof.length - 1; i++) {
        const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
        body.push(...linePts(x0 * R, y0 * R, x1 * R, y1 * R, 5));
        body.push(...linePts(-x0 * R, y0 * R, -x1 * R, y1 * R, 5));
      }
      body.push(...linePts(-0.14 * R, 0.96 * R, 0.14 * R, 0.96 * R, 5));
      shape(x, y, body, Object.assign({}, base, { color: '#ff2438', size: 3.3 }));
      // Nhãn trắng + sọc lượn Coca ngang thân
      const lbl = [...linePts(-0.27 * R, -0.14 * R, 0.27 * R, -0.14 * R, 9), ...linePts(-0.27 * R, 0.14 * R, 0.27 * R, 0.14 * R, 9)];
      for (let i = 0; i <= 10; i++) { const u = i / 10; lbl.push([lerp(-0.24, 0.24, u) * R, Math.sin(u * TAU) * 0.06 * R]); }
      shape(x, y, lbl, Object.assign({}, base, { color: '#ffffff', size: 3.0 }));
      shape(x, y, rectPts(-0.14 * R, -1.14 * R, 0.14 * R, -1.04 * R, 4, 2), Object.assign({}, base, { color: '#e2ecff', size: 3.0 }));
      spray(0, -1.12 * R, -Math.PI * 0.68, -Math.PI * 0.32, 34, ['#fff4d6', '#ff9a3a', '#ffffff']);
    } else if (kind === 'wine') {
      // Chai rượu vang xanh ngọc bích + nhãn vàng + bọt rượu đỏ ruby
      const prof = [[-0.10, -1.08], [-0.10, -0.58], [-0.28, -0.36], [-0.28, 0.92]];
      const body = [];
      for (let i = 0; i < prof.length - 1; i++) {
        const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
        body.push(...linePts(x0 * R, y0 * R, x1 * R, y1 * R, 6));
        body.push(...linePts(-x0 * R, y0 * R, -x1 * R, y1 * R, 6));
      }
      body.push(...linePts(-0.28 * R, 0.92 * R, 0.28 * R, 0.92 * R, 7));
      shape(x, y, body, Object.assign({}, base, { color: '#2ef29b', size: 3.2 }));
      shape(x, y, rectPts(-0.22 * R, -0.1 * R, 0.22 * R, 0.42 * R, 6, 6), Object.assign({}, base, { color: '#ffd27a', size: 2.8 }));
      shape(x, y, rectPts(-0.11 * R, -1.16 * R, 0.11 * R, -0.92 * R, 3, 3), Object.assign({}, base, { color: '#ff2a6d', size: 3.1 }));
      // Ly rượu vang bên cạnh
      const gx = 0.64 * R;
      const glass = [
        ...circlePts(0.24 * R, 16, gx, 0.08 * R, 0, Math.PI),
        ...linePts(gx - 0.24 * R, -0.14 * R, gx - 0.24 * R, 0.08 * R, 4),
        ...linePts(gx + 0.24 * R, -0.14 * R, gx + 0.24 * R, 0.08 * R, 4),
        ...linePts(gx - 0.22 * R, -0.02 * R, gx + 0.22 * R, -0.02 * R, 6),
        ...linePts(gx, 0.32 * R, gx, 0.86 * R, 6),
        ...linePts(gx - 0.18 * R, 0.88 * R, gx + 0.18 * R, 0.88 * R, 5)
      ];
      shape(x, y, glass, Object.assign({}, base, { color: '#ff4d88', size: 3.0 }));
      spray(0, -1.12 * R, -Math.PI * 0.62, -Math.PI * 0.35, 22, ['#ff4d88', '#ffd27a', '#ffffff']);
    } else if (kind === 'champagne') {
      // Chai Sâm Panh nghiêng khui nắp nổ bọt vàng tung tóe
      const rot = -0.45, cr = Math.cos(rot), sr = Math.sin(rot);
      const tr = ([px, py]) => [px * cr - py * sr, px * sr + py * cr];
      const prof = [[-0.11, -1.02], [-0.11, -0.58], [-0.30, -0.28], [-0.30, 0.88]];
      const body = [];
      for (let i = 0; i < prof.length - 1; i++) {
        const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
        body.push(...linePts(x0 * R, y0 * R, x1 * R, y1 * R, 6).map(tr));
        body.push(...linePts(-x0 * R, y0 * R, -x1 * R, y1 * R, 6).map(tr));
      }
      body.push(...linePts(-0.30 * R, 0.88 * R, 0.30 * R, 0.88 * R, 6).map(tr));
      shape(x, y, body, Object.assign({}, base, { color: '#ffd23f', size: 3.3 }));
      shape(x, y, rectPts(-0.24 * R, -0.05 * R, 0.24 * R, 0.42 * R, 5, 5).map(tr), Object.assign({}, base, { color: '#fff4d6', size: 2.9 }));
      // Nút bấc bay lên + vòi bọt sao vàng cực mạnh
      const [mx, my] = tr([0, -1.08 * R]);
      shape(x, y, circlePts(0.11 * R, 10, mx + 0.32 * R, my - 0.55 * R), Object.assign({}, base, { color: '#ff8a1f', size: 3.4 }));
      spray(mx, my, -Math.PI * 0.42, -Math.PI * 0.14, 48, ['#ffd23f', '#fff8d0', '#ff9a3a', '#ffffff']);
    } else if (kind === 'beer') {
      // Cốc Bia vàng óng + quai cầm + bọt trắng dày tràn miệng
      const mug = rectPts(-0.36 * R, -0.35 * R, 0.36 * R, 0.82 * R, 8, 9);
      const handle = circlePts(0.28 * R, 16, 0.36 * R, 0.22 * R, -Math.PI * 0.5, Math.PI * 0.5);
      shape(x, y, [...mug, ...handle], Object.assign({}, base, { color: '#ffb81c', size: 3.3 }));
      // 3 sọc dọc trong ly bia
      shape(x, y, [...linePts(-0.16 * R, -0.12 * R, -0.16 * R, 0.62 * R, 5), ...linePts(0, -0.12 * R, 0, 0.62 * R, 5), ...linePts(0.16 * R, -0.12 * R, 0.16 * R, 0.62 * R, 5)], Object.assign({}, base, { color: '#ffe066', size: 2.7 }));
      // Lớp bọt bia trắng phồng ở trên
      const foam = [...circlePts(0.2 * R, 12, -0.24 * R, -0.42 * R), ...circlePts(0.24 * R, 14, 0, -0.48 * R), ...circlePts(0.2 * R, 12, 0.24 * R, -0.42 * R)];
      shape(x, y, foam, Object.assign({}, base, { color: '#ffffff', size: 3.2, flick: 0.25 }));
      spray(0, -0.58 * R, -Math.PI * 0.85, -Math.PI * 0.15, 22, ['#ffffff', '#fff3b0']);
    } else if (kind === 'boba') {
      // Ly Trà Sữa Trân Châu hồng pastel + ống hút cyan + hạt trân châu tròn ở đáy
      const cup = [
        ...linePts(-0.42 * R, -0.44 * R, 0.42 * R, -0.44 * R, 8),
        ...linePts(-0.42 * R, -0.44 * R, -0.28 * R, 0.86 * R, 9),
        ...linePts(0.42 * R, -0.44 * R, 0.28 * R, 0.86 * R, 9),
        ...linePts(-0.28 * R, 0.86 * R, 0.28 * R, 0.86 * R, 6)
      ];
      shape(x, y, cup, Object.assign({}, base, { color: '#ff9ec7', size: 3.2 }));
      // Ống hút to chéo xanh cyan
      shape(x, y, [...linePts(0.06 * R, -0.96 * R, -0.06 * R, 0.55 * R, 11), ...linePts(0.14 * R, -0.96 * R, 0.02 * R, 0.55 * R, 11)], Object.assign({}, base, { color: '#25F4EE', size: 3.0 }));
      // Hạt trân châu lấp lánh dưới đáy ly
      const pearls = [[-0.16, 0.72], [0, 0.74], [0.16, 0.72], [-0.08, 0.56], [0.1, 0.56]].flatMap(([px, py]) => circlePts(0.075 * R, 7, px * R, py * R));
      shape(x, y, pearls, Object.assign({}, base, { color: '#ffd23f', size: 3.2 }));
    } else if (kind === 'cocktail') {
      // Ly Cocktail tam giác xanh ngọc + lát chanh vàng + ống hút hồng
      const tri = [
        ...linePts(-0.56 * R, -0.46 * R, 0.56 * R, -0.46 * R, 11),
        ...linePts(-0.56 * R, -0.46 * R, 0, 0.24 * R, 9),
        ...linePts(0.56 * R, -0.46 * R, 0, 0.24 * R, 9),
        ...linePts(0, 0.24 * R, 0, 0.86 * R, 6),
        ...linePts(-0.32 * R, 0.86 * R, 0.32 * R, 0.86 * R, 7)
      ];
      shape(x, y, tri, Object.assign({}, base, { color: '#25F4EE', size: 3.3 }));
      shape(x, y, linePts(-0.36 * R, -0.22 * R, 0.36 * R, -0.22 * R, 8), Object.assign({}, base, { color: '#7df9ff', size: 2.9 }));
      shape(x, y, circlePts(0.18 * R, 14, 0.5 * R, -0.48 * R), Object.assign({}, base, { color: '#ffe033', size: 3.2 }));
      shape(x, y, linePts(-0.08 * R, 0.08 * R, -0.46 * R, -0.92 * R, 9), Object.assign({}, base, { color: '#ff4d94', size: 3.1 }));
    }
    glitter(x, y, R * 1.15, (28 * n) | 0);
  }

  const tpCache = new Map();
  function textPoints(str, size, maxW, maxPts) {
    const key = str + '|' + (size | 0) + '|' + (maxW | 0) + '|' + (maxPts | 0);
    if (tpCache.has(key)) return tpCache.get(key);
    const c = document.createElement('canvas'), x = c.getContext('2d');
    let fs = size; x.font = `900 ${fs}px ${FONT}`; let w = x.measureText(str).width;
    if (w > maxW) { fs = size * maxW / w; w = maxW; }
    c.width = Math.ceil(w + 16); c.height = Math.ceil(fs * 1.6);
    x.font = `900 ${fs}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    x.fillText(str, c.width / 2, c.height / 2);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let step = Math.max(2, Math.round(fs / 16)), pts;
    for (; ;) {
      pts = [];
      for (let yy = 0; yy < c.height; yy += step) for (let xx = 0; xx < c.width; xx += step) if (d[(yy * c.width + xx) * 4 + 3] > 120) pts.push([xx - c.width / 2 + (Math.random() - 0.5), yy - c.height / 2]);
      if (pts.length <= maxPts || step > 14) break; step++;
    }
    const res = { pts, w: c.width, h: fs };
    if (tpCache.size > 60) tpCache.clear(); tpCache.set(key, res); return res;
  }
  function glitter(x, y, R, num) {
    for (let i = 0; i < num; i++) { const p = spawn(GLIT); if (!p) return; p.x = x + rand(-R, R); p.y = y + rand(-R, R * 0.6); p.vx = rand(-10, 10); p.vy = rand(4, 22); }
  }
  const GLIT = { g: 10, drag: 0.99, life: 3.6, lj: 0.4, size: 2.3, color: '#ffe9a0', flick: 0.75 };
  function crossDie(p) {
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + rand(-0.25, 0.25) + Math.PI / 4, q = spawn(CROSS); if (!q) return; q.x = p.x; q.y = p.y; q.vx = Math.cos(a) * 125; q.vy = Math.sin(a) * 125; q.color = p.color; }
    Snd.crackle(0.35, pan(p.x), 6);
  }
  const CROSS = { g: 70, drag: 0.95, life: 0.85, size: 3, flick: 0.3 };
  function smallPop(p) { sphere(p.x, p.y, 16 * nQ() | 0, 75, { g: 60, drag: 0.95, life: 0.8, size: 2.6, color: pick(['#ffd23f', '#ff7a1a', '#fff2c0']) }); Snd.boom(0.22, pan(p.x)); }

  /* ---------- Nổ ---------- */
  function explode(type, x, y, o = {}) {
    const sc = (o.scale || 1) * state.bigMul, n = nQ();
    const rainbow = o.color === 'rainbow', col = rainbow ? null : (o.color || pick(PALETTE)), col2 = o.color2 || pick(PALETTE);
    const cf = rainbow ? (() => pick(RAINBOW)) : null;
    const flash = spawn({ x, y, g: 0, drag: 1, life: 0.22, lj: 0, size: 24 * Math.min(sc, 2), color: col || '#ffffff', floor: H }); if (flash) { flash.x = x; flash.y = y; }
    state.skyLight = Math.min(2.5, state.skyLight + 0.3 * Math.min(sc, 2)); state.skyCol = col || '#ffe6b0';
    if (!o.silent) Snd.boom(clamp(0.28 + 0.28 * sc, 0.2, 1), pan(x));
    if (sc > 1.35 && CFG.shake) state.shake = Math.max(state.shake, 3.5 * Math.min(sc, 2.2));
    const N = v => Math.max(6, (v * n * Math.min(1.7, 0.6 + sc * 0.45)) | 0);
    switch (type) {
      case 'chrys':
        sphere(x, y, N(90), 200 * sc, { g: 60, drag: 0.965, life: 2.1, size: 3.2, color: col, trail: 0.045, trailColor: '#ffcf8a' }, cf);
        Snd.crackle(1.2, pan(x), 28); break;
      case 'ring':
        ring(x, y, N(64), 190 * sc, { g: 40, drag: 0.955, life: 1.8, size: 3.6, color: col }, rand(0.45, 1), rand(0, Math.PI));
        sphere(x, y, N(28), 70 * sc, { g: 50, drag: 0.95, life: 1.4, size: 3, color: col2 }); break;
      case 'strobe':
        sphere(x, y, N(80), 170 * sc, { g: 50, drag: 0.96, life: 2.3, size: 3, color: '#ffffff', flick: 0.9 }); Snd.crackle(1.5, pan(x), 36); break;
      case 'multi':
        sphere(x, y, N(70), 210 * sc, { g: 60, drag: 0.965, life: 2, size: 3.2, color: col, trail: 0.05, trailColor: '#ffcf8a' }, cf);
        ring(x, y, N(44), 120 * sc, { g: 40, drag: 0.955, life: 1.6, size: 3.4, color: col2 }, rand(0.5, 1), rand(0, 3));
        sphere(x, y, N(26), 60 * sc, { g: 30, drag: 0.96, life: 2.2, size: 2.4, color: '#ffffff', flick: 0.9 }); break;
      case 'heart': {
        const base = { g: 35, gDelay: 1.15, drag: 0.92, life: 2.7, lj: 0.12, size: 3.6, pulse: 0.55, color: o.color && !rainbow ? o.color : '#ff5fb4' };
        shape(x, y, heartPts(92 * Math.min(sc, 1.8), N(70)), base);
        shape(x, y, heartPts(54 * Math.min(sc, 1.8), N(44)), Object.assign({}, base, { color: '#ffd23f' })); break;
      }
      case 'smiley': shape(x, y, smileyPts(80 * Math.min(sc, 1.7), n), { g: 30, gDelay: 2, drag: 0.92, life: 3, lj: 0.1, size: 3.4, color: '#ffd23f' }); glitter(x, y, 60, N(20)); break;
      case 'cat': shape(x, y, catPts(70 * Math.min(sc, 1.7), n), { g: 30, gDelay: 2.2, drag: 0.92, life: 3.2, lj: 0.1, size: 3.3, color: '#ffcf3a' }); glitter(x, y, 70, N(26)); break;
      case 'wink': case 'heartEyes': case 'laugh': case 'cool': case 'starEyes': case 'kiss':
        emojiFirework(type, x, y, sc, n); break;
      case 'coca': case 'wine': case 'champagne': case 'beer': case 'boba': case 'cocktail':
        drinkFirework(type, x, y, sc, n); break;
      case 'flower': {
        const c1 = col || pick(['#ff8ec0', '#ffd23f']);
        shape(x, y, rosePts(100 * Math.min(sc, 1.8), 5, N(90)), { g: 25, gDelay: 1.4, drag: 0.92, life: 2.8, lj: 0.12, size: 3.4, color: c1 });
        shape(x, y, rosePts(48 * Math.min(sc, 1.8), 5, N(40)), { g: 25, gDelay: 1.4, drag: 0.92, life: 2.6, lj: 0.12, size: 3, color: col2 });
        sphere(x, y, N(18), 26, { g: 10, drag: 0.95, life: 2, size: 3, color: '#ffe9a0' });
        glitter(x, y, 90 * Math.min(sc, 1.8), N(40)); break;
      }
      case 'lotus': {
        const R = 125 * Math.min(sc, 2);
        shape(x, y, rosePts(R, 8, N(130)), { g: 18, gDelay: 2, drag: 0.92, life: 3.6, lj: 0.1, size: 3.6, color: '#ff7eb6' });
        shape(x, y, rosePts(R * 0.6, 6, N(80)), { g: 18, gDelay: 2, drag: 0.92, life: 3.4, lj: 0.1, size: 3.4, color: '#ffd27a' });
        sphere(x, y, N(40), 40, { g: 10, drag: 0.95, life: 3, size: 3.4, color: '#fff2c0' });
        glitter(x, y, R, N(80)); Snd.crackle(2, pan(x), 40); break;
      }
      case 'text': textShape(o.text || '2027', x, y, sc, o); break;
      case 'willow':
        sphere(x, y, N(64), 165 * sc, { g: 46, drag: 0.972, life: 4.3, lj: 0.25, size: 3.4, color: '#ffd27a', trail: 0.07, trailColor: '#ff9a3a', flick: 0.2 });
        Snd.crackle(2.4, pan(x), 40); break;
      case 'crossette':
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rand(-0.2, 0.2), p = spawn({ g: 60, drag: 0.97, life: 0.7, lj: 0.15, size: 4.2, color: col || '#ffd23f', trail: 0.03, onDie: crossDie }); if (p) { p.x = x; p.y = y; p.vx = Math.cos(a) * 170 * sc; p.vy = Math.sin(a) * 170 * sc; } }
        break;
      case 'bees':
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, p = spawn({ g: 18, drag: 0.985, life: 1.5, lj: 0.2, size: 3.2, color: col || '#ffd23f', trail: 0.025, spin: (i % 2 ? 1 : -1) * rand(5, 8), onDie: smallPop }); if (p) { p.x = x; p.y = y; p.vx = Math.cos(a) * 150 * sc; p.vy = Math.sin(a) * 150 * sc; } }
        break;
      case 'chameleon':
        sphere(x, y, N(110), 200 * sc, { g: 45, drag: 0.962, life: 3, lj: 0.1, size: 3.6, colors: ['#ff7a1a', '#ffd23f', '#2ef2d0'] }); break;
      case 'palm':
        for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.36 + rand(-0.08, 0.08) + (i > 6 ? Math.PI : 0) * 0, p = spawn({ g: 110, drag: 0.975, life: 1.9, size: 5, color: '#ffcf6a', trail: 0.022, trailColor: '#ff9a3a' }); if (p) { const sp = 230 * sc; p.x = x; p.y = y; p.vx = Math.cos(a + (i % 2 ? Math.PI * 0.0 : 0)) * sp * (i < 5 ? 1 : 1); p.vy = Math.sin(a) * sp; } }
        sphere(x, y, N(40), 150 * sc, { g: 90, drag: 0.97, life: 1.6, size: 3, color: '#ffcf6a' }); break;
      case 'mini': sphere(x, y, N(40), 115 * sc, { g: 70, drag: 0.955, life: 1.2, size: 2.8, color: col }, cf); break;
      case 'meteorGold':
        sphere(x, y, N(80), 150 * sc, { g: 85, drag: 0.975, life: 3, lj: 0.3, size: 3, color: '#ffd27a', trail: 0.05, trailColor: '#ff9a3a', flick: 0.3 }); Snd.crackle(2, pan(x), 40); break;
      case 'peony': default:
        sphere(x, y, N(110), 210 * sc, { g: 70, drag: 0.962, life: 1.7, size: 3.6, flick: 0.12, color: col }, cf);
        sphere(x, y, N(26), 80 * sc, { g: 60, drag: 0.95, life: 1.3, size: 3, color: col2 });
    }
  }
  /* ---------- Pháo Hoa Chữ 100% Hạt Lửa (5 phong cách: Hạt lửa vàng / Cầu vồng / Neon / Đổi màu / Kim tuyến — tự chia 2 dòng sắc nét, KHÔNG hộp khung) ---------- */
  function wrapLines(str, maxPerLine) {
    const words = String(str).trim().split(/\s+/);
    if (str.length <= maxPerLine || words.length < 2) return [str.trim()];
    const mid = Math.ceil(str.length / 2);
    let best = 1, bestDiff = 1e9;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ').length;
      const diff = Math.abs(l1 - mid);
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
  }
  function multiTextPoints(lines, size, maxW, maxPts) {
    const key = lines.join('\n') + '|' + (size | 0) + '|' + (maxW | 0) + '|' + (maxPts | 0);
    if (tpCache.has(key)) return tpCache.get(key);
    const c = document.createElement('canvas'), x = c.getContext('2d');
    let fs = size;
    const measureMax = f => { x.font = `900 ${f}px ${FONT}`; return Math.max(...lines.map(l => x.measureText(l).width)); };
    let mw = measureMax(fs);
    if (mw > maxW) { fs = Math.max(22, fs * maxW / mw); mw = measureMax(fs); }
    const lineH = fs * 1.36;
    c.width = Math.ceil(mw + 24);
    c.height = Math.ceil(lines.length * lineH + fs * 0.45);
    x.font = `900 ${fs}px ${FONT}`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    lines.forEach((l, i) => x.fillText(l, c.width / 2, fs * 0.72 + i * lineH));
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let step = Math.max(2, Math.round(fs / 19)), pts;
    for (; ;) {
      pts = [];
      for (let yy = 0; yy < c.height; yy += step) {
        for (let xx = 0; xx < c.width; xx += step) {
          if (d[(yy * c.width + xx) * 4 + 3] > 110) {
            pts.push([xx - c.width / 2, yy - c.height / 2]);
          }
        }
      }
      if (pts.length <= maxPts || step > 10) break;
      step++;
    }
    const res = { pts, w: c.width, h: c.height, fs };
    if (tpCache.size > 60) tpCache.clear();
    tpCache.set(key, res);
    return res;
  }
  let textStyleIdx = 0;
  function textShape(text, x, y, sc, o = {}) {
    const n = nQ(), raw = String(text).trim();
    const lines = wrapLines(raw, raw.length > 14 ? 14 : 20);
    const fs = (o.size || (lines.length > 1 ? 46 : 54)) * Math.min(1.35, sc);
    const maxW = W * 0.88;
    const tp = multiTextPoints(lines, fs, maxW, (o.maxPts || 620) * Math.max(0.75, n));
    x = clamp(x, tp.w / 2 + 12, W - tp.w / 2 - 12);
    y = clamp(y, tp.h / 2 + 95, HORIZON - tp.h / 2 - 48);

    const hold = o.hold || 4.6;
    const styles = ['sparkler', 'rainbow', 'neon', 'chameleon', 'strobe'];
    const style = o.textStyle || styles[(textStyleIdx++) % styles.length];
    const fixedCol = o.color && o.color !== 'rainbow' ? o.color : null;

    let base = { g: 48, gDelay: hold, drag: 0.92, life: hold + 1.45, lj: 0.05, size: clamp(tp.fs / 17, 1.9, 2.7), flick: 0.16, color: fixedCol || '#ffd27a' };
    let cf = null;

    if (fixedCol) {
      base.color = fixedCol;
      base.trail = 0;
    } else if (style === 'sparkler') {
      cf = () => pick(['#fff6cc', '#ffd23f', '#ff9a2e']);
      base.flick = 0.28;
    } else if (style === 'rainbow') {
      cf = pt => RAINBOW[clamp(((pt[0] / tp.w + 0.5) * RAINBOW.length) | 0, 0, RAINBOW.length - 1)];
    } else if (style === 'neon') {
      cf = pt => pt[1] < 0 ? pick(['#25F4EE', '#7df9ff', '#ffffff']) : pick(['#ff4d94', '#ff85c0', '#ffffff']);
      base.flick = 0.22;
    } else if (style === 'chameleon') {
      base.colors = ['#ff7a1a', '#ffd23f', '#2ef2d0'];
      base.flick = 0.12;
    } else { // strobe kim tuyến
      cf = () => pick(['#ffffff', '#ffe9a0', '#bff4ff']);
      base.flick = 0.52;
    }

    shape(x, y, tp.pts, base, cf);

    // Điểm nhẹ kim tuyến xung quanh (ít & thoáng để tôn pháo hoa chữ)
    glitter(x, y, Math.max(tp.w * 0.55, 90), Math.max(12, (22 * n) | 0));
    Snd.crackle(1.6, pan(x), 22);

    // Chỉ hiện nhẹ tên người gửi nhỏ phía trên (không đóng hộp đè vào chữ pháo hoa)
    if (o.author) {
      const topY = Math.max(82, y - tp.h / 2 - 22);
      const labelTxt = o.wish ? `✨ ${o.author} · ${o.wish}` : `✨ ${o.author}`;
      addOv({
        dur: hold + 0.4,
        draw(c) {
          const t = this.t, a = t < 0.35 ? t / 0.35 : t > hold - 0.4 ? Math.max(0, (hold + 0.4 - t) / 0.8) : 1;
          if (a <= 0.02) return;
          c.save(); c.globalAlpha = a * 0.92; c.font = `700 11px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.78)';
          c.strokeText(labelTxt, x, topY); c.fillStyle = '#ffe9a8'; c.fillText(labelTxt, x, topY);
          c.restore();
        }
      });
    }
    return { x, y, w: tp.w, h: tp.h };
  }

  /* ---------- Tên lửa ---------- */
  function rocket(o) {
    const x0 = o.x0 === undefined ? clamp(o.x + rand(-50, 50), 20, W - 20) : o.x0;
    const y0 = o.y0 === undefined ? HORIZON + rand(-2, 10) : o.y0;
    const gr = 330, dy = Math.max(60, y0 - o.y), vy = -Math.sqrt(2 * gr * dy), T = -vy / gr;
    const r = { x: x0, y: y0, vx: (o.x - x0) / T, vy, g: gr, T, age: 0, o, dx: 0, col: o.trailColor || '#ffd9a0' };
    rockets.push(r); Snd.launch(pan(x0), T); return r;
  }
  const RTRAIL = { g: 30, drag: 0.94, life: 0.5, lj: 0.5, size: 2.2, flick: 0.4, floor: H };
  function updateRockets(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.age += dt; r.vy += r.g * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      r.dx = r.o.spiral ? Math.sin(r.age * 13) * 18 * Math.min(1, r.age * 2) : 0;
      for (let k = 0; k < 2; k++) { const p = spawn(RTRAIL); if (p) { p.x = r.x + r.dx; p.y = r.y; p.vx = rand(-12, 12); p.vy = rand(10, 40); p.color = r.o.spiral ? RAINBOW[((r.age * 14) | 0) % 8] : r.col; } }
      if (r.age >= r.T) {
        rockets.splice(i, 1);
        const bx = r.x + r.dx, by = r.y;
        explode(r.o.type || 'peony', bx, by, r.o);
        if (r.o.onBurst) { try { r.o.onBurst(bx, by); } catch (e) { console.error(e); } }
      }
    }
  }

  /* ---------- Pháo mặt đất / mặt nước ---------- */
  function emitter(o) { emitters.push(Object.assign({ t: 0, acc: 0 }, o)); }
  function updateEmitters(dt) {
    for (let i = emitters.length - 1; i >= 0; i--) {
      const e = emitters[i]; e.t += dt; e.acc += e.rate * dt; let k = 0;
      while (e.acc >= 1 && k < 80) { e.acc--; e.emit(e); k++; }
      if (e.t >= e.dur) emitters.splice(i, 1);
    }
  }
  function waterfall(dur = 4, dir = 1, hMul = 1) {
    Snd.hiss(dur, 0, 0.12);
    emitter({
      dur, rate: 250 * nQ(), emit(e) {
        const front = Math.min(1, e.t / (dur * 0.45)); let x = Math.random() * front * W; if (dir < 0) x = W - x;
        const fade = e.t > dur - 0.6 ? (dur - e.t) / 0.6 : 1;
        const p = spawn(WF); if (p) { p.x = x; p.y = SHORE - 2; p.vx = rand(-8, 8); p.vy = -rand(285, 350) * hMul * (0.6 + 0.4 * fade); p.color = Math.random() < 0.5 ? '#fff4d6' : '#ffd27a'; }
      }
    });
  }
  const WF = { g: 270, drag: 0.99, life: 1.25, lj: 0.3, size: 2.6, floor: H, flick: 0.3 };
  function gate() { // 2 cột pháo sáng bắn chéo tạo cổng chào
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        rocket({ x0: 30, y0: SHORE - 6, x: W * 0.68, y: H * (0.24 + i * 0.03), type: 'mini', color: '#ffd23f', scale: 0.8 });
        rocket({ x0: W - 30, y0: SHORE - 6, x: W * 0.32, y: H * (0.24 + i * 0.03), type: 'mini', color: '#ff5fb4', scale: 0.8 });
      }, i * 260);
    }
  }
  function fountain(x, dur = 5, y = FEET - 6) {
    emitter({ dur, rate: 70 * nQ(), emit() { const p = spawn(FT); if (p) { p.x = x + rand(-3, 3); p.y = y; p.vx = rand(-32, 32); p.vy = -rand(150, 215); p.color = pick(['#ffd27a', '#fff4d6', '#ff9a3a']); } } });
  }
  const FT = { g: 260, drag: 0.985, life: 0.9, lj: 0.3, size: 2.4, floor: H, flick: 0.3 };
  function wheel(x, y, dur = 5) {
    emitter({
      dur, rate: 130 * nQ(), x, y, emit(e) {
        const a = e.t * 13 + randi(0, 2) * TAU / 3, px = x + Math.cos(a) * 15, py = y + Math.sin(a) * 15;
        const p = spawn(WH); if (p) { p.x = px; p.y = py; p.vx = -Math.sin(a) * 150 + Math.cos(a) * 20; p.vy = Math.cos(a) * 150 + Math.sin(a) * 20; p.color = pick(['#ffcf6a', '#ff8a1f', '#fff4d6']); }
      }
    });
  }
  const WH = { g: 110, drag: 0.96, life: 0.6, lj: 0.3, size: 2.6, floor: H, flick: 0.3 };
  function waterShell(x) {
    const y = HORIZON + rand(10, 26);
    for (let i = 0; i < 60 * nQ(); i++) { const a = rand(Math.PI * 1.05, Math.PI * 1.95), sp = rand(70, 175), p = spawn(WS); if (p) { p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.color = pick(['#bff4ff', '#ffffff', '#ffd27a', '#8fe3ff']); } }
    const f = spawn({ g: 0, drag: 1, life: 0.3, lj: 0, size: 30, color: '#bff4ff', floor: H }); if (f) { f.x = x; f.y = y; }
    Snd.boom(0.45, pan(x));
  }
  const WS = { g: 210, drag: 0.97, life: 1.3, lj: 0.3, size: 3, floor: H, flick: 0.2 };
  function meteors(dur = 3, colors = RAINBOW) {
    emitter({ dur, rate: 11, emit() { const p = spawn(MET); if (p) { p.x = rand(W * 0.1, W * 1.3); p.y = rand(-30, H * 0.12); p.vx = -rand(230, 330); p.vy = rand(320, 440); p.color = pick(colors); p.trailColor = p.color; } } });
  }
  const MET = { g: 0, drag: 1, life: 1.5, lj: 0.2, size: 4, trail: 0.012 };

  /* ---------- Rồng Vàng ---------- */
  function dragon(o = {}) {
    const dur = o.dur || 7, col = o.color || '#ffcf3a', hist = []; let t = 0;
    Snd.whoosh(dur * 0.8);
    const path = k => { const a = Math.PI / 2 + k * TAU * 1.05; return [W / 2 + Math.cos(a) * W * 0.36, H * 0.44 + Math.sin(a) * H * 0.27]; };
    ents.push({
      update(dt) {
        t += dt; const k = t / dur; let x, y;
        if (k < 0.72) [x, y] = path(k / 0.72);
        else { const [sx, sy] = path(1), k2 = easeInOut(Math.min(1, (k - 0.72) / 0.28)); x = lerp(sx, W / 2, k2); y = lerp(sy, H * 0.17, k2); }
        hist.unshift(x, y); if (hist.length > 900) hist.length = 900;
        if (hist.length > 4) for (let i = 0; i < 2; i++) { const j = ((Math.random() * Math.min(hist.length / 2, 220)) | 0) * 2, p = spawn(DSP); if (p) { p.x = hist[j]; p.y = hist[j + 1]; p.vx = rand(-20, 20); p.vy = rand(-10, 30); p.color = pick(['#ffd27a', '#fff2c0', '#ff9a3a']); } }
        if (t >= dur) {
          explode('meteorGold', x, y, { scale: 1.5 }); explode('peony', x, y, { color: '#fff2c0', scale: 1.3, silent: true });
          meteors(3, ['#ffd27a', '#ffe9a0', '#ff9a3a']); if (o.onEnd) o.onEnd(x, y); return false;
        }
        return true;
      },
      draw(c) {
        if (hist.length < 4) return;
        const segs = [hist[0], hist[1]]; let acc = 0, px = hist[0], py = hist[1];
        for (let i = 2; i < hist.length && segs.length < 96; i += 2) { acc += Math.hypot(hist[i] - px, hist[i + 1] - py); px = hist[i]; py = hist[i + 1]; if (acc >= 9) { segs.push(px, py); acc = 0; } }
        const N = segs.length / 2;
        for (let i = N - 1; i >= 1; i--) {
          const f = i / Math.max(1, N - 1), r = lerp(13, 3, f), x = segs[2 * i], y = segs[2 * i + 1];
          c.globalAlpha = 0.95; c.drawImage(glow(i % 3 ? col : '#ff9a3a'), x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
          if (i % 3 === 0 && i < N - 2) {
            const dx = segs[2 * i - 2] - x, dy = segs[2 * i - 1] - y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
            c.drawImage(glow('#ff6a2a'), x + nx * r * 1.7 - 5, y + ny * r * 1.7 - 5, 10, 10); c.drawImage(glow('#ff6a2a'), x - nx * r * 1.7 - 5, y - ny * r * 1.7 - 5, 10, 10);
          }
        }
        const hx = segs[0], hy = segs[1]; let dx = 1, dy = 0;
        if (N > 1) { dx = hx - segs[2]; dy = hy - segs[3]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; }
        const nx = -dy, ny = dx; c.globalAlpha = 1;
        c.drawImage(glow('#fff2c0'), hx - 28, hy - 28, 56, 56);
        c.strokeStyle = '#ffe9a0'; c.lineWidth = 2.4; c.beginPath();
        c.moveTo(hx + nx * 6, hy + ny * 6); c.lineTo(hx - dx * 17 + nx * 15, hy - dy * 17 + ny * 15);
        c.moveTo(hx - nx * 6, hy - ny * 6); c.lineTo(hx - dx * 17 - nx * 15, hy - dy * 17 - ny * 15); c.stroke();
        const wv = Math.sin(t * 8) * 6; c.strokeStyle = '#ffcf6a'; c.lineWidth = 1.5; c.beginPath();
        c.moveTo(hx + dx * 8 + nx * 4, hy + dy * 8 + ny * 4); c.quadraticCurveTo(hx + dx * 22 + nx * (14 + wv), hy + dy * 22 + ny * (14 + wv), hx + dx * 4 + nx * 32, hy + dy * 4 + ny * 32);
        c.moveTo(hx + dx * 8 - nx * 4, hy + dy * 8 - ny * 4); c.quadraticCurveTo(hx + dx * 22 - nx * (14 - wv), hy + dy * 22 - ny * (14 - wv), hx + dx * 4 - nx * 32, hy + dy * 4 - ny * 32); c.stroke();
        c.drawImage(glow('#ff2a2a'), hx + nx * 5 + dx * 3 - 4, hy + ny * 5 + dy * 3 - 4, 8, 8); c.drawImage(glow('#ff2a2a'), hx - nx * 5 + dx * 3 - 4, hy - ny * 5 + dy * 3 - 4, 8, 8);
        const pr = 9 + Math.sin(t * 6) * 2; c.drawImage(glow('#bff4ff'), hx + dx * 30 - pr * 2, hy + dy * 30 - pr * 2, pr * 4, pr * 4);
      }
    });
  }
  const DSP = { g: 40, drag: 0.95, life: 0.8, size: 2.4, floor: H, flick: 0.5 };

  /* ---------- Phượng Hoàng Lửa ---------- */
  function phoenix(o = {}) {
    const dur = o.dur || 6; let t = 0, lastFlap = 0, cx = W / 2, cy = H * 0.86, flap = 0; const span = W * 0.4;
    Snd.whoosh(dur * 0.6);
    const wing = (s, u) => [cx + s * u * span, cy - Math.sin(u * Math.PI * 0.85) * 22 - u * span * 0.5 * flap + u * u * 20];
    ents.push({
      update(dt) {
        t += dt; const k = Math.min(1, t / (dur * 0.4));
        cx = W / 2 + Math.sin(t * 0.9) * 30; cy = lerp(H * 0.86, H * 0.34, easeOut(k)) + Math.sin(t * 2) * 6; flap = Math.sin(t * 5.5);
        const prob = 0.42 * nQ();
        for (let s = -1; s <= 1; s += 2) for (let i = 1; i <= 12; i++) {
          if (Math.random() > prob) continue; const [wx, wy] = wing(s, i / 12), p = spawn(PF);
          if (p) { p.x = wx; p.y = wy; p.vx = s * rand(0, 30); p.vy = rand(10, 50); p.size = rand(3, 5); p.color = pick(['#ff4d1a', '#ff9a1f', '#ffd23f']); }
        }
        for (let i = 0; i < 3; i++) { const p = spawn(PT); if (p) { p.x = cx + rand(-6, 6); p.y = cy + 12; p.vx = Math.sin(t * 3 + i * 2) * 40; p.vy = rand(70, 130); p.color = pick(['#ff4d1a', '#ffd23f', '#ff7a1a']); } }
        if (flap < 0 && lastFlap >= 0 && k > 0.5) for (let i = 0; i < 3; i++) { const p = spawn({ g: 180, drag: 0.99, life: rand(0.7, 1.1), lj: 0, size: 4, color: '#ffd23f', floor: H, onDie: smallPop }); if (p) { p.x = cx + rand(-span, span) * 0.8; p.y = cy; p.vx = rand(-30, 30); p.vy = rand(20, 60); } }
        lastFlap = flap;
        if (t >= dur) { explode('chrys', cx, cy, { color: '#ff4d1a', scale: 1.5 }); explode('crossette', cx, cy, { color: '#ffd23f', silent: true }); if (o.onEnd) o.onEnd(cx, cy); return false; }
        return true;
      },
      draw(c) {
        c.globalAlpha = 0.9;
        for (let s = -1; s <= 1; s += 2) for (let i = 0; i <= 16; i++) { const u = i / 16, [wx, wy] = wing(s, u), r = lerp(9, 4, u); c.drawImage(glow(i % 2 ? '#ff7a1a' : '#ffd23f'), wx - r * 2, wy - r * 2, r * 4, r * 4); }
        c.globalAlpha = 1; c.drawImage(glow('#fff2c0'), cx - 22, cy - 32, 44, 44); c.drawImage(glow('#ffd23f'), cx - 14, cy - 10, 28, 40);
      }
    });
  }
  const PF = { g: -15, drag: 0.94, life: 0.6, size: 4, floor: H, flick: 0.3 };
  const PT = { g: 10, drag: 0.97, life: 1.3, size: 3.6, floor: H, flick: 0.2 };

  /* ---------- Vòng Xoáy Thiên Hà 3D (mở khóa mốc 60p / 90p / 120p+) ---------- */
  function galaxySpiral(x = W / 2, y = H * 0.34, sc = 1, dur = 5.5) {
    let t = 0, acc = 0;
    Snd.whoosh(dur * 0.7);
    ents.push({
      update(dt) {
        t += dt; acc += dt * 75 * nQ();
        const k = clamp(t / dur, 0, 1), maxR = 135 * sc * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5);
        while (acc >= 1) {
          acc--;
          for (let arm = 0; arm < 4; arm++) {
            const ang = t * 3.4 + arm * (TAU / 4) + rand(-0.08, 0.08);
            const sp = rand(45, 165) * sc;
            const p = spawn(GX);
            if (p) {
              p.x = x + Math.cos(ang) * (10 + maxR * 0.14);
              p.y = y + Math.sin(ang) * (10 + maxR * 0.14) * 0.65;
              p.vx = Math.cos(ang) * sp;
              p.vy = Math.sin(ang) * sp * 0.68;
              p.spin = 1.6;
              p.color = ['#25F4EE', '#b25bff', '#ffd23f', '#ff5fb4'][arm];
            }
          }
        }
        if (t >= dur) {
          explode('lotus', x, y, { scale: 1.35 * sc });
          meteors(2.2, ['#25F4EE', '#ffd23f', '#ff5fb4', '#ffffff']);
          return false;
        }
        return true;
      },
      draw(c) {
        const pulse = 22 + Math.sin(t * 10) * 6;
        c.globalAlpha = 0.9;
        c.drawImage(glow('#ffffff'), x - pulse, y - pulse, pulse * 2, pulse * 2);
        c.drawImage(glow('#25F4EE'), x - pulse * 1.8, y - pulse * 1.2, pulse * 3.6, pulse * 2.4);
      }
    });
  }
  const GX = { g: 8, drag: 0.96, life: 1.5, lj: 0.3, size: 3.1, floor: H, flick: 0.25 };

  /* ---------- Pháo Hoa Phác Họa Ảnh Avatar + Khắc Tên Tri Ân (Mốc Comment & Đêm Hội) ---------- */
  function avatarSketch(u, x = W / 2, y = H * 0.34, R = 84, o = {}) {
    const img = getAvatar(u), n = nQ(), hold = o.hold || 5.8;
    const badge = o.badge || '💬 TRI ÂN COMMENT';
    let sketched = false;
    if (u.avatarClean) {
      try {
        const grid = n < 1 ? 26 : n > 1 ? 42 : 34;
        const d = img.getContext('2d').getImageData(0, 0, 128, 128).data;
        const lum = (px, py) => {
          const cx = clamp(px | 0, 0, 127), cy = clamp(py | 0, 0, 127), idx = (cy * 128 + cx) * 4;
          return (d[idx] * 0.299 + d[idx + 1] * 0.587 + d[idx + 2] * 0.114);
        };
        const pts = [], cols = [], sizes = [];
        for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
          const fx = (gx + 0.5) / grid, fy = (gy + 0.5) / grid, dx = fx - 0.5, dy = fy - 0.5;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > 0.245) continue;
          const px = fx * 128 | 0, py = fy * 128 | 0, i = (py * 128 + px) * 4;
          if (d[i + 3] < 90) continue;
          // Tăng sáng đường nét (Sobel gradient) để tạo hiệu ứng phác họa bằng tia lửa pháo hoa
          const gxE = Math.abs(lum(px + 2, py) - lum(px - 2, py));
          const gyE = Math.abs(lum(px, py + 2) - lum(px, py - 2));
          const edge = Math.min(1, (gxE + gyE) / 90);
          const isRim = dist2 > 0.205;
          const boost = edge > 0.28 || isRim ? 1.45 : 1.08;
          const r = clamp(Math.round(d[i] * boost + edge * 85), 0, 255);
          const gC = clamp(Math.round(d[i + 1] * boost + edge * 70), 0, 255);
          const b = clamp(Math.round(d[i + 2] * boost + edge * 35), 0, 255);
          const q = v => clamp(((v >> 4) << 4) + 8, 0, 255);
          pts.push([dx * 2 * R, dy * 2 * R]);
          cols.push(isRim ? '#ffe08a' : rgbHex(q(r), q(gC), q(b)));
          sizes.push((edge > 0.28 || isRim ? 3.2 : 2.5) * (R / 84) * (34 / grid) * 1.35);
        }
        for (let i = 0; i < pts.length; i++) {
          const p = spawn({ g: 34, gDelay: hold, drag: 0.92, life: hold + 1.35, lj: 0.05, size: sizes[i], flick: 0.14, color: cols[i] });
          if (!p) break;
          p.x = x; p.y = y; p.vx = pts[i][0] * 5; p.vy = pts[i][1] * 5; p.cx = x; p.cy = y;
        }
        sketched = pts.length > 20;
      } catch (e) { u.avatarClean = false; }
    }

    // Vòng khung pháo hoa vàng - cyan bao quanh phác họa
    shape(x, y, circlePts(R + 11, 56 * n | 0), { g: 24, gDelay: hold, drag: 0.92, life: hold + 1.1, lj: 0.05, size: 3.1, color: '#ffd27a', flick: 0.25 });
    shape(x, y, circlePts(R + 19, 36 * n | 0), { g: 24, gDelay: hold, drag: 0.92, life: hold + 1.0, lj: 0.05, size: 2.6, color: '#25F4EE', flick: 0.35 });

    // Lớp ảnh phác họa ánh sáng mờ + bảng tên & huy hiệu tri ân
    addOv({
      dur: hold + 0.8,
      draw(c) {
        const t = this.t, a = popS(t, hold + 0.8, 0.55, 0.7);
        if (a <= 0) return;
        c.save();
        // Hiện mờ ảnh gốc hòa trộn sáng để dễ nhận diện chân dung trong làn hạt pháo hoa
        c.globalAlpha = a * (sketched ? 0.34 : 0.85);
        avatarCircle(c, img, x, y, R * 0.96, '#ffe08a');
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = a * 0.5;
        c.strokeStyle = '#ffd27a';
        c.lineWidth = 2;
        c.setLineDash([7, 6]);
        c.beginPath();
        c.arc(x, y, R + 8, t * 0.7, t * 0.7 + TAU);
        c.stroke();
        c.setLineDash([]);
        c.restore();

        // Huy hiệu phía trên & tên nổi bật phía dưới
        nameTag(c, badge, x, y - R - 24, 0.92 * Math.min(1, a), '#7df9ff');
        nameTag(c, '✨ ' + u.name + ' ✨', x, y + R + 26, 1.12 * Math.min(1, a), '#ffe08a');
      }
    });

    // Bắn tên bằng pháo chữ hạt lửa nhỏ ngay dưới khung phác họa
    setTimeout(() => textShape(u.name, x, Math.min(HORIZON - 56, y + R + 70), 0.72, { color: 'rainbow', hold: Math.max(3, hold - 1.2), size: 42 }), 260);
    Snd.boom(0.75, pan(x));
    Snd.crackle(2.2, pan(x), 36);
  }

  /* ---------- Dải Băng Ngân Hà (2 pháo phản lực xoắn chữ X) ---------- */
  function ribbon(onEnd) {
    let t = 0; const dur = 2.4;
    ents.push({
      update(dt) {
        t += dt; const k = Math.min(1, t / dur);
        for (let s = -1; s <= 1; s += 2) {
          const x = W / 2 + s * Math.cos(k * Math.PI * 3) * W * 0.3, y = lerp(H * 0.8, H * 0.24, easeOut(k));
          for (let i = 0; i < 3; i++) { const p = spawn(RB); if (p) { p.x = x + rand(-2, 2); p.y = y; p.vx = rand(-6, 6); p.vy = rand(-4, 8); p.color = RAINBOW[((t * 9 + i + (s > 0 ? 4 : 0)) | 0) % 8]; } }
        }
        if (t >= dur) { Snd.boom(0.7, 0); if (onEnd) onEnd(); return false; }
        return true;
      }, draw() { }
    });
  }
  const RB = { g: 4, drag: 0.99, life: 2.8, lj: 0.3, size: 3.2, floor: H, flick: 0.15 };

  /* ===================== OVERLAY (Avatar, tên, bảng) ===================== */
  function avatarCircle(c, img, x, y, r, ring = '#ffffff') {
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.closePath(); c.clip(); c.drawImage(img, x - r, y - r, r * 2, r * 2); c.restore();
    c.strokeStyle = ring; c.lineWidth = Math.max(1.5, r * 0.08); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function nameTag(c, text, x, y, s = 1, col = '#ffe08a') {
    c.save(); c.font = `800 ${13 * s}px ${FONT}`; const w = c.measureText(text).width + 18 * s, h = 22 * s;
    rr(c, x - w / 2, y - h / 2, w, h, h / 2); c.fillStyle = 'rgba(20,6,20,.75)'; c.fill(); c.strokeStyle = 'rgba(255,215,120,.8)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 0.5); c.restore();
  }
  function heartPath(c, R) {
    const k = R / 17; c.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, x = 16 * Math.pow(Math.sin(a), 3) * k, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.closePath();
  }
  const popS = (t, dur, a = 0.35, b = 0.45) => t < a ? easeBack(t / a) : t > dur - b ? Math.max(0, (dur - t) / b) : 1;
  function addOv(o) { o.t = 0; ov.push(o); return o; }

  function avatarHeart(u, x, y, dur = 4) {
    addOv({
      dur, draw(c) {
        const t = this.t, s = popS(t, dur); if (s <= 0) return;
        c.save(); c.translate(x, y - 6); c.rotate(Math.sin(t * 2.4) * 0.12);
        heartPath(c, 60 * s); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,95,180,.4)'; c.lineWidth = 11; c.stroke();
        c.strokeStyle = '#ffd0ea'; c.lineWidth = 2.5; c.stroke(); c.globalCompositeOperation = 'source-over';
        avatarCircle(c, getAvatar(u), 0, -2 * s, 32 * s, '#ffd0ea'); c.restore();
        nameTag(c, u.name, x, y + 50 * s, s);
      }
    });
  }
  function halo(u, dur = 7) {
    const y0 = H * 0.64, y1 = H * 0.4, x = W / 2;
    addOv({
      dur, y: y0, update(dt) {
        const t = this.t; this.y = lerp(y0, y1, easeOut(Math.min(1, t / 1.2)));
        if (t < dur - 0.5) for (let i = 0; i < 8; i++) {
          if (nQ() < 1 && i % 2) continue;
          const a = t * 5 + i * TAU / 8, px = x + Math.cos(a) * 44, py = this.y + Math.sin(a) * 44, p = spawn(HL);
          if (p) { p.x = px; p.y = py; p.vx = -Math.sin(a) * 130 + Math.cos(a) * 40; p.vy = Math.cos(a) * 130 + Math.sin(a) * 40; p.color = RAINBOW[i]; }
        }
      },
      draw(c) {
        const s = popS(this.t, dur); if (s <= 0) return;
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7; c.drawImage(Scene.glow, x - 70 * s, this.y - 70 * s, 140 * s, 140 * s); c.restore();
        avatarCircle(c, getAvatar(u), x, this.y, 30 * s, '#ffe08a'); nameTag(c, u.name, x, this.y + 48 * s, s);
      }
    });
  }
  const HL = { g: 30, drag: 0.95, life: 0.6, lj: 0.3, size: 3, floor: H };
  function moonAvatar(u, dur = 15) {
    state.moonBusy = dur; const m = Scene.moon;
    addOv({
      dur, update(dt) { state.moonBusy = Math.max(0, dur - this.t); },
      draw(c) {
        const s = popS(this.t, dur, 0.8, 1), r = 46 * s; if (s <= 0) return;
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.75; c.drawImage(Scene.glow, m.x - r * 3, m.y - r * 3, r * 6, r * 6); c.restore();
        avatarCircle(c, getAvatar(u), m.x, m.y, r, '#ffe08a');
        c.save(); c.globalAlpha = 0.28; c.fillStyle = '#ffd96a'; c.beginPath(); c.arc(m.x, m.y, r, 0, TAU); c.fill(); c.restore();
        c.strokeStyle = 'rgba(255,224,138,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(m.x, m.y, r + 6 + Math.sin(this.t * 3) * 2, 0, TAU); c.stroke();
        nameTag(c, '🌕 ' + u.name, m.x, m.y + r + 18, Math.min(1, s));
      }
    });
  }
  function constellation(u, x, y, R = 110) {
    const img = getAvatar(u), n = nQ();
    if (u.avatarClean) {
      try {
        const grid = n < 1 ? 24 : n > 1 ? 44 : 34, d = img.getContext('2d').getImageData(0, 0, 128, 128).data, pts = [], cols = [];
        for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
          const fx = (gx + 0.5) / grid, fy = (gy + 0.5) / grid, dx = fx - 0.5, dy = fy - 0.5; if (dx * dx + dy * dy > 0.25) continue;
          const i = ((fy * 128 | 0) * 128 + (fx * 128 | 0)) * 4; if (d[i + 3] < 100) continue;
          const q = v => clamp(((Math.min(255, v * 1.2 + 30) >> 5) << 5) + 16, 0, 255);
          pts.push([dx * 2 * R, dy * 2 * R]); cols.push(rgbHex(q(d[i]), q(d[i + 1]), q(d[i + 2])));
        }
        shape(x, y, pts, { g: 30, gDelay: 7, drag: 0.92, life: 8.4, lj: 0.04, size: 2.9 * (R / 110) * (34 / grid) * 1.4, flick: 0.06 }, (pt, i) => cols[i]);
      } catch (e) { u.avatarClean = false; }
    }
    if (!u.avatarClean) addOv({ dur: 8, draw(c) { const s = popS(this.t, 8, 1.2, 1); if (s > 0) { c.save(); c.globalAlpha = s; avatarCircle(c, img, x, y, R * 0.9, '#ffe08a'); c.restore(); } } });
    shape(x, y, circlePts(R + 16, 80 * n | 0), { g: 20, gDelay: 7, drag: 0.92, life: 8.2, lj: 0.04, size: 3.4, color: '#ffd27a' });
    shape(x, y, circlePts(R + 28, 64 * n | 0), { g: 20, gDelay: 7, drag: 0.92, life: 8, lj: 0.04, size: 3, color: '#ff3b3b', flick: 0.4 });
    addOv({ dur: 8, draw(c) { const s = popS(this.t, 8, 1.4, 1); if (s > 0) nameTag(c, '✨ ' + u.name + ' ✨', x, y + R + 46, 1.25 * s); } });
    Snd.crackle(3, 0, 50);
  }
  function avatarRain(u, x, y) {
    const items = []; for (let i = 0; i < 22; i++) { const a = rand(0, TAU), sp = rand(60, 200); items.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, r: rand(9, 15), ph: rand(0, 6) }); }
    explode('strobe', x, y, { scale: 1 });
    addOv({
      dur: 3.8, update(dt) { for (const it of items) { it.vy += 140 * dt; it.vx *= 0.99; it.x += it.vx * dt; it.y += it.vy * dt; } },
      draw(c) {
        const a = this.t > 3 ? (3.8 - this.t) / 0.8 : 1, img = getAvatar(u);
        c.save(); c.globalAlpha = Math.max(0, a);
        for (const it of items) { c.globalCompositeOperation = 'lighter'; c.drawImage(Scene.glow, it.x - it.r * 2, it.y - it.r * 2, it.r * 4, it.r * 4); c.globalCompositeOperation = 'source-over'; avatarCircle(c, img, it.x, it.y, it.r * (0.85 + 0.15 * Math.sin(this.t * 8 + it.ph)), '#ffe08a'); }
        c.restore();
      }
    });
  }
  function lanternBanner(u, x = W / 2, y = H * 0.5) {
    const dur = 7;
    addOv({
      dur, draw(c) {
        const t = this.t, k = easeInOut(Math.min(1, t / dur)), yy = lerp(y, H * 0.13, k), sway = Math.sin(t * 2) * 8, a = t > dur - 0.8 ? (dur - t) / 0.8 : Math.min(1, t * 3);
        c.save(); c.globalAlpha = Math.max(0, a); c.translate(x + sway, yy);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha *= 0.8; c.drawImage(Scene.glow, -70, -80, 140, 140); c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.max(0, a);
        const gr = c.createLinearGradient(0, -48, 0, 4); gr.addColorStop(0, '#ff7a1a'); gr.addColorStop(1, '#ffd27a');
        c.fillStyle = gr; c.beginPath(); c.moveTo(-26, -48); c.lineTo(26, -48); c.lineTo(20, 2); c.lineTo(-20, 2); c.closePath(); c.fill();
        c.fillStyle = '#fff6c8'; c.beginPath(); c.ellipse(0, 2, 20, 4, 0, 0, TAU); c.fill();
        c.fillStyle = '#c4161c'; c.font = `900 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', 0, -24);
        c.strokeStyle = '#ffcf3a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-14, 4); c.lineTo(-10, 18); c.moveTo(14, 4); c.lineTo(10, 18); c.stroke();
        c.font = `900 15px ${FONT}`; const w = Math.max(90, c.measureText(u.name).width + 26);
        const wave = Math.sin(t * 4) * 3;
        c.fillStyle = '#b5121b'; c.beginPath(); c.moveTo(-w / 2, 18); c.lineTo(w / 2, 18 + wave); c.lineTo(w / 2, 42 + wave); c.lineTo(-w / 2, 42); c.closePath(); c.fill();
        c.strokeStyle = '#ffcf3a'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffe08a'; c.fillText(u.name, 0, 30 + wave / 2);
        c.restore();
      }
    });
  }
  function bolt(y) {
    const pts = [[0, y + rand(-20, 20)]], segs = 18;
    for (let i = 1; i <= segs; i++) pts.push([W * i / segs, y + rand(-28, 28)]);
    addOv({
      dur: 0.6, draw(c) {
        if (Math.random() < 0.25) return;
        c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
        [[14, 'rgba(178,91,255,.35)'], [6, 'rgba(255,220,120,.7)'], [2, '#ffffff']].forEach(([w, s]) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); });
        c.restore();
      }
    });
  }
  function fireText(text, y = H * 0.33, dur = 6.5) {
    const tp = textPoints(text, 62, W * 0.86, 300); const fs = tp.h;
    addOv({
      dur, update(dt) {
        if (this.t > dur - 0.6) return;
        for (let i = 0; i < 14 * nQ(); i++) { const pt = tp.pts[(Math.random() * tp.pts.length) | 0]; if (!pt) break; const p = spawn(FL); if (p) { p.x = W / 2 + pt[0]; p.y = y + pt[1]; p.vx = rand(-8, 8); p.vy = -rand(20, 70); p.color = pick(['#ffd23f', '#ff8a1f', '#ff3b1f']); } }
      },
      draw(c) {
        const t = this.t, a = t < 0.3 ? t / 0.3 : t > dur - 0.6 ? (dur - t) / 0.6 : 1; if (a <= 0) return;
        c.save(); c.globalAlpha = a; c.font = `900 ${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        const gr = c.createLinearGradient(0, y - fs / 2, 0, y + fs / 2); gr.addColorStop(0, '#fff6b0'); gr.addColorStop(0.45, '#ffb23a'); gr.addColorStop(1, '#ff3b1f');
        c.lineWidth = 6; c.strokeStyle = 'rgba(120,10,0,.85)'; c.strokeText(text, W / 2, y); c.fillStyle = gr; c.fillText(text, W / 2, y);
        c.restore();
      }
    });
  }
  const FL = { g: -40, drag: 0.96, life: 0.7, lj: 0.4, size: 3.4, floor: H, flick: 0.3 };
  function thunderName(name) {
    state.dark = 1; state.darkHold = 0.5; Snd.thunder();
    setTimeout(() => { bolt(H * 0.33); state.skyLight = 2.5; state.skyCol = '#d9c2ff'; if (CFG.shake) state.shake = 8; }, 450);
    setTimeout(() => fireText(name, H * 0.33, 6.5), 650);
  }
  function crown(x, y, dur = 4.5) {
    addOv({
      dur, draw(c) {
        const s = popS(this.t, dur); if (s <= 0) return;
        c.save(); c.translate(x, y); c.scale(s, s); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7; c.drawImage(Scene.glow, -30, -30, 60, 60); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        const gr = c.createLinearGradient(0, -14, 0, 10); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(1, '#e8a317');
        c.fillStyle = gr; c.beginPath(); c.moveTo(-16, 10); c.lineTo(-18, -10); c.lineTo(-8, 0); c.lineTo(0, -16); c.lineTo(8, 0); c.lineTo(18, -10); c.lineTo(16, 10); c.closePath(); c.fill();
        c.fillStyle = '#ff3b6b'; c.beginPath(); c.arc(0, 3, 3, 0, TAU); c.fill(); c.restore();
      }
    });
  }
  function vipBoard(u, dur = 25) {
    addOv({
      dur, update() { if (Math.random() < 0.6 * nQ()) { const p = spawn(DSP); if (p) { p.x = rand(W * 0.1, W * 0.9); p.y = H * 0.135 + rand(-36, 36); p.vx = rand(-10, 10); p.vy = rand(-20, 10); p.color = pick(['#ffd27a', '#fff2c0']); } } },
      draw(c) {
        const t = this.t, a = t < 0.6 ? t / 0.6 : t > dur - 1 ? (dur - t) : 1; if (a <= 0) return;
        const bw = W * 0.86, bh = 78, x = (W - bw) / 2, y = H * 0.135 - bh / 2;
        c.save(); c.globalAlpha = a;
        rr(c, x, y, bw, bh, 16); const bg = c.createLinearGradient(0, y, 0, y + bh); bg.addColorStop(0, 'rgba(120,10,20,.92)'); bg.addColorStop(1, 'rgba(60,4,12,.92)'); c.fillStyle = bg; c.fill();
        const bd = c.createLinearGradient(x, 0, x + bw, 0); bd.addColorStop(0, '#a8710c'); bd.addColorStop(0.5, '#fff0a8'); bd.addColorStop(1, '#a8710c');
        c.strokeStyle = bd; c.lineWidth = 3; c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd27a'; c.font = `800 11px ${FONT}`; c.fillText('🐉  BẢNG VÀNG VIP ĐÊM HỘI  🐉', W / 2, y + 15);
        c.font = `900 30px ${FONT}`; let fs = 30; const mw = c.measureText(u.name).width; if (mw > bw - 110) fs = 30 * (bw - 110) / mw; c.font = `900 ${fs}px ${FONT}`;
        const tg = c.createLinearGradient(0, y + 30, 0, y + 66); tg.addColorStop(0, '#fff8d0'); tg.addColorStop(0.5, '#ffd23f'); tg.addColorStop(1, '#e8901a');
        c.lineWidth = 4; c.strokeStyle = 'rgba(60,0,0,.9)'; c.strokeText(u.name, W / 2 + 18, y + 48); c.fillStyle = tg; c.fillText(u.name, W / 2 + 18, y + 48);
        avatarCircle(c, getAvatar(u), x + 40, y + 46, 22, '#ffe08a');
        c.globalCompositeOperation = 'lighter'; const sh = ((t * 0.4) % 1.6) - 0.3; const sg = c.createLinearGradient(x + bw * sh - 40, 0, x + bw * sh + 40, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,240,200,.25)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; rr(c, x, y, bw, bh, 16); c.fill();
        c.restore();
      }
    });
  }
  const BANNER_STYLES = {
    gold: ['#8a0f18', '#c4161c', '#ffd27a', '#fff3c4'],
    golden: ['#3a0f6a', '#7a2ad0', '#ffd23f', '#ffffff'],
    mini: ['#06433a', '#0c8a72', '#7dffe0', '#ffffff'],
    vip: ['#5a3a06', '#a5730d', '#fff0a8', '#ffffff']
  };
  function banner(title, sub = '', dur = 4, style = 'gold') { bannerQ.push({ title, sub, dur, style }); }
  function nextBanner() {
    if (!bannerQ.length || ov.some(o => o.isBanner)) return;
    const b = bannerQ.shift(), [c1, c2, c3, c4] = BANNER_STYLES[b.style] || BANNER_STYLES.gold;
    addOv({
      isBanner: true, dur: b.dur, draw(c) {
        const t = this.t, s = popS(t, b.dur, 0.4, 0.4); if (s <= 0) return;
        const y = H * 0.27; c.save(); c.translate(W / 2, y); c.scale(s, s);
        c.font = `900 26px ${FONT}`; let fs = 26; const tw = c.measureText(b.title).width; if (tw > W * 0.82) fs = 26 * W * 0.82 / tw;
        const bw = Math.min(W * 0.94, Math.max(tw * fs / 26, 200) + 70), bh = b.sub ? 74 : 54;
        c.fillStyle = c1; c.beginPath(); c.moveTo(-bw / 2 - 22, -bh / 2 + 10); c.lineTo(-bw / 2, -bh / 2 + 10); c.lineTo(-bw / 2, bh / 2 + 6); c.lineTo(-bw / 2 - 22, bh / 2 + 6); c.lineTo(-bw / 2 - 10, bh / 4 + 8); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(bw / 2 + 22, -bh / 2 + 10); c.lineTo(bw / 2, -bh / 2 + 10); c.lineTo(bw / 2, bh / 2 + 6); c.lineTo(bw / 2 + 22, bh / 2 + 6); c.lineTo(bw / 2 + 10, bh / 4 + 8); c.closePath(); c.fill();
        rr(c, -bw / 2, -bh / 2, bw, bh, 14); const gr = c.createLinearGradient(0, -bh / 2, 0, bh / 2); gr.addColorStop(0, c2); gr.addColorStop(1, c1); c.fillStyle = gr; c.fill();
        c.strokeStyle = c3; c.lineWidth = 2.5; c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${fs}px ${FONT}`;
        c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.45)'; c.strokeText(b.title, 0, b.sub ? -12 : 0); c.fillStyle = c3; c.fillText(b.title, 0, b.sub ? -12 : 0);
        if (b.sub) { c.font = `700 14px ${FONT}`; let sw = c.measureText(b.sub).width; if (sw > bw - 20) c.font = `700 ${14 * (bw - 20) / sw}px ${FONT}`; c.fillStyle = c4; c.fillText(b.sub, 0, 18); }
        c.restore();
      }
    });
  }
  function spotlight(dur) { state.spotT = Math.max(state.spotT, dur); }

  /* ---------- Vòng lặp ---------- */
  function update(dt) {
    updateRockets(dt); updateEmitters(dt); updateParticles(dt);
    for (let i = ents.length - 1; i >= 0; i--) { let alive = false; try { alive = ents[i].update(dt); } catch (e) { console.error(e); } if (!alive) ents.splice(i, 1); }
    for (let i = ov.length - 1; i >= 0; i--) { const o = ov[i]; o.t += dt; if (o.update) { try { o.update(dt); } catch (e) { console.error(e); } } if (o.t >= o.dur) ov.splice(i, 1); }
    nextBanner();
    state.skyLight *= Math.pow(0.04, dt); state.shake *= Math.pow(0.02, dt);
    if (state.darkHold > 0) state.darkHold -= dt; else state.dark *= Math.pow(0.15, dt);
    if (state.spotT > 0) { state.spotT -= dt; state.spot = Math.min(1, state.spot + dt * 2); } else state.spot = Math.max(0, state.spot - dt);
  }
  function render() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(S, 0, 0, S, 0, 0); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < P.length; i++) {
      const p = P[i], lf = p.life / p.max; let a = lf < 0.35 ? lf / 0.35 : 1;
      if (p.flick) a *= 1 - p.flick * Math.random(); if (a <= 0.02) continue;
      const col = p.colors ? p.colors[Math.min(p.colors.length - 1, (p.age / p.max * p.colors.length) | 0)] : p.color;
      const r = p.size * (0.55 + 0.45 * lf) * 2;
      g.globalAlpha = a; g.drawImage(glow(col), p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    for (const r of rockets) { const x = r.x + r.dx; g.drawImage(glow('#fff2c0'), x - 7, r.y - 7, 14, 14); }
    for (const e of ents) { try { e.draw(g); } catch (err) { console.error(err); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (QUAL[CFG.quality].bloom) { bloomG.clearRect(0, 0, bloomC.width, bloomC.height); bloomG.drawImage(cv, 0, 0, bloomC.width, bloomC.height); }
  }
  function drawOverlay(c) {
    for (const o of ov) { try { o.draw(c); } catch (e) { console.error(e); } }
    c.save(); c.font = `700 10px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.fillStyle = '#fff';
    for (const r of rockets) if (r.o.label) { const x = r.x + r.dx; c.strokeText(r.o.label, x, r.y + 18); c.fillText(r.o.label, x, r.y + 18); }
    c.restore();
  }
  function clearAll() { P.length = 0; rockets.length = 0; emitters.length = 0; ents.length = 0; ov.length = 0; bannerQ.length = 0; state.moonBusy = 0; }

  return {
    setup, update, render, drawOverlay, spawn, rocket, explode, textShape, waterfall, gate, fountain, wheel, waterShell, meteors,
    dragon, phoenix, ribbon, galaxySpiral, avatarSketch, avatarHeart, halo, moonAvatar, constellation, avatarRain, lanternBanner, thunderName, fireText, crown,
    vipBoard, banner, spotlight, clearAll, glow, state,
    get canvas() { return cv; }, get bloom() { return bloomC; },
    get count() { return P.length; }, get rocketCount() { return rockets.length; }, get busyEnts() { return ents.length; }
  };
})();
