'use strict';
/* ===== Vòng lặp chính, quản lý canvas 9:16, zoom/shake/bloom & tương tác trực tiếp ===== */
const App = (() => {
  const cv = document.getElementById('stage');
  const wrap = document.getElementById('stageWrap');
  const center = document.getElementById('center');
  const ctx = cv.getContext('2d');
  let S = 1.5, last = performance.now(), fps = 60, fpsAcc = 0, fpsFrames = 0;

  function resize() {
    if (STAGE_ONLY) {
      const cw = Math.max(180, window.innerWidth || center.clientWidth);
      const ch = Math.max(280, window.innerHeight || center.clientHeight);
      const fit = FIT_QS || CFG.obsFit || 'contain';
      let w, h;
      if (fit === 'stretch') {
        w = cw; h = ch;
      } else if (fit === 'cover') {
        h = ch; w = h * (W / H);
        if (w < cw) { w = cw; h = w * (H / W); }
      } else {
        h = ch; w = h * (W / H);
        if (w > cw) { w = cw; h = w * (H / W); }
      }
      wrap.style.width = Math.ceil(w) + 'px';
      wrap.style.height = Math.ceil(h) + 'px';
      return;
    }
    const padH = document.body.classList.contains('hide-ui') ? 16 : 54;
    const padW = 28;
    const cw = Math.max(200, center.clientWidth - padW);
    const ch = Math.max(300, center.clientHeight - padH);
    let h = ch, w = h * (W / H);
    if (w > cw) { w = cw; h = w * (H / W); }
    wrap.style.width = Math.floor(w) + 'px';
    wrap.style.height = Math.floor(h) + 'px';
  }

  function rebuild() {
    S = QUAL[CFG.quality]?.scale || 1.5;
    cv.width = Math.round(W * S);
    cv.height = Math.round(H * S);
    Scene.build(S, CFG.theme);
    FX.setup(S);
    Game.refreshChibiSprites();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.4) { fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }

    Game.update(dt);
    FX.update(dt);
    FX.render();

    const t = Game.time;
    const st = FX.state;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);

    // Camera zoom nhẹ (Spotlight VIP) + rung màn hình
    const zoom = 1 + st.spot * 0.045;
    const sx = st.shake > 0.1 ? (Math.random() - 0.5) * 2 * st.shake : 0;
    const sy = st.shake > 0.1 ? (Math.random() - 0.5) * 2 * st.shake : 0;

    ctx.save();
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.translate(W / 2 + sx, H * 0.42 + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H * 0.42);

    if (!ALPHA) {
      Scene.drawBack(ctx, t, Game.golden, st.skyLight, st.skyCol);
      Scene.drawMoon(ctx, t, st.moonBusy > 0);

      // Làm tối nền khi Sấm Sét / Khai màn / Spotlight VIP
      const dim = clamp(st.dark * 0.58 + st.spot * 0.24, 0, 0.72);
      if (dim > 0.01) {
        ctx.fillStyle = `rgba(2, 2, 10, ${dim})`;
        ctx.fillRect(-30, -30, W + 60, SHORE + 30);
      }

      // Phản chiếu pháo hoa xuống mặt hồ / sông
      Scene.reflect(ctx, FX.canvas, t);
      Scene.drawWater(ctx, t);
      Game.drawWaterLanterns(ctx, dt);
    }

    // Lớp pháo hoa + Bloom phát sáng
    ctx.save();
    ctx.globalCompositeOperation = ALPHA ? 'source-over' : 'lighter';
    ctx.drawImage(FX.canvas, 0, 0, W, H);
    const bloomA = QUAL[CFG.quality].bloom;
    if (bloomA > 0 && !ALPHA) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = bloomA;
      ctx.drawImage(FX.bloom, 0, 0, W, H);
    }
    ctx.restore();

    Game.drawSkyLanterns(ctx, dt);
    if (!ALPHA) Scene.drawFront(ctx, t, dt);
    Game.drawChibis(ctx);
    FX.drawOverlay(ctx);
    ctx.restore();

    // HUD luôn cố định không bị rung/zoom
    ctx.setTransform(S, 0, 0, S, 0, 0);
    Game.drawHUD(ctx, fps);
  }

  // Click trực tiếp lên bầu trời hoặc mặt nước để bắn pháo thử & bật âm thanh
  cv.addEventListener('pointerdown', e => {
    UI.unlockAudio();
    if (OBS) return;
    const r = cv.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width * W, 24, W - 24);
    const y = clamp((e.clientY - r.top) / r.height * H, 70, SHORE);
    if (y > HORIZON) {
      FX.waterShell(x);
    } else {
      FX.rocket({
        x, y: clamp(y, H * 0.14, HORIZON - 40),
        type: pick(['peony', 'chrys', 'heart', 'flower', 'willow', 'chameleon', 'crossette', 'multi']),
        color: pick(PALETTE),
        scale: 0.95
      });
    }
  });

  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', () => setTimeout(resize, 60));

  function boot() {
    UI.init();
    rebuild();
    resize();
    Game.demoCrowd();

    // Màn chào sân nhẹ nhàng ngay khi mở demo
    setTimeout(() => {
      FX.rocket({ x: W * 0.28, y: H * 0.28, type: 'flower', color: '#ffd23f', scale: 0.9 });
      setTimeout(() => FX.rocket({ x: W * 0.72, y: H * 0.24, type: 'heart', color: '#ff5fb4', scale: 0.95 }), 350);
      setTimeout(() => FX.rocket({ x: W * 0.5, y: H * 0.2, type: 'willow', color: '#ffd27a', scale: 1.05 }), 750);
    }, 350);

    if (CFG.autoConnect) Bridge.connect(true);
    Bridge.startAutoSync();
    requestAnimationFrame(frame);
  }

  window.App = { rebuild, resize };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return { rebuild, resize };
})();
