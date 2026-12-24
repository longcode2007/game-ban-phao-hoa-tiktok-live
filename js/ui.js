'use strict';
/* ===== Giao diện điều khiển 3 cột, Logo TikTok LIVE, API Quà TikTok, BXH, Giả lập & OBS ===== */
const UI = (() => {
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  let flashTimer = null, logEl = null, activeSlot = 0;

  function flash(msg) {
    const el = $('#flash'); if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => el.classList.remove('on'), 2200);
  }

  function log(msg, cls = '') {
    if (STAGE_ONLY || !logEl) return;
    const d = document.createElement('div');
    if (cls) d.className = cls;
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    d.textContent = `[${ts}] ${msg}`;
    logEl.appendChild(d);
    while (logEl.children.length > 120) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function updateObsLinks() {
    const u1 = obsUrl(false), u2 = obsUrl(true), u3 = phoneUrl();
    if ($('#obsLink')) $('#obsLink').value = u1;
    if ($('#obsLinkA')) $('#obsLinkA').value = u2;
    if ($('#obsLink2')) $('#obsLink2').value = u1;
    if ($('#phoneLink')) $('#phoneLink').value = u3;
  }

  function copyText(text, label = 'Đã copy link OBS!') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => flash(label)).catch(() => fallbackCopy(text, label));
    } else fallbackCopy(text, label);
  }
  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); flash(label); } catch (e) { flash('Không thể copy tự động'); }
    document.body.removeChild(ta);
  }

  function applyCfgChange(key) {
    if (key === 'theme' || key === 'quality') {
      if (window.App && window.App.rebuild) window.App.rebuild();
    }
    if (key === 'volMaster' || key === 'volSfx' || key === 'volBgm' || key === 'volVoice' || key === 'muteControlAudio') Snd.setVolumes();
    if (key === 'voiceEngine') syncExtVoiceBoxes();
    if (key === 'levelBase') Game.setBase(CFG.levelBase);
    if (key === 'showGiftBar') { document.body.classList.toggle('nogiftbar', !CFG.showGiftBar); renderGiftBar(); }
    if (key === 'tiktokSafe') { document.body.classList.toggle('tiktok-safe', !!CFG.tiktokSafe); }
    if (key === 'obsFit') { if (window.App && window.App.resize) window.App.resize(); }
    if (key === 'wsUrl' && $('#stUrl')) $('#stUrl').textContent = `(${CFG.wsUrl.replace(/^wss?:\/\//, '')})`;
    updateObsLinks();
    if (!STAGE_ONLY && CFG.remoteSync) saveCfg(false);
  }

  function mountLogos() {
    if ($('#logoLeft')) $('#logoLeft').innerHTML = TikTokGifts.BRAND_SVG;
    if ($('#logoRight')) $('#logoRight').innerHTML = TikTokGifts.FIREWORK_LOGO_SVG;
    if ($('#logoFooter')) $('#logoFooter').innerHTML = TikTokGifts.BRAND_SVG;
  }

  /* ---------- Thanh Mốc Quà dưới sân khấu 9:16 & OBS (tự co giãn theo số mốc đang hiện) ---------- */
  function renderGiftBar() {
    const gb = $('#giftBar'); if (!gb) return;
    gb.innerHTML = '';
    const visible = TikTokGifts.getBarGifts(true);
    const total = TikTokGifts.getBarSlots().length;
    if ($('#obsSlotSummary')) $('#obsSlotSummary').textContent = `Đang hiện ${visible.length}/${total} mốc quà · bấm nút dưới để bật/tắt từng mốc`;
    if (!visible.length || !CFG.showGiftBar) {
      gb.style.display = 'none';
      return;
    }
    gb.style.display = 'grid';
    gb.style.gridTemplateColumns = `repeat(${visible.length}, 1fr)`;
    visible.forEach(item => {
      if (!item) return;
      const b = document.createElement('div');
      b.className = 'gb';
      b.dataset.gid = String(item.id);
      const shortNm = (item._label || item.label || item.vi || item.name).toUpperCase();
      b.title = `${item.vi || item.name} (#${item.id} · ${item.coins} xu) — Bấm để bắn thử`;
      const img = document.createElement('img');
      img.className = 'gic';
      img.src = item.img || item.icon;
      img.alt = item.name;
      img.onerror = () => { img.src = item.icon; };
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = shortNm;
      const xu = document.createElement('div'); xu.className = 'xu'; xu.textContent = `${item.coins.toLocaleString('vi-VN')} xu`;
      b.append(img, nm, xu);
      b.addEventListener('click', e => {
        e.stopPropagation();
        unlockAudio();
        popGiftBar(item.id);
        const giftPayload = { id: item.id, name: item.vi || item.name, coins: item.coins, count: 1, img: item.img };
        Game.onGift(Game.Sim.person(), giftPayload);
        broadcastRemote('gift', giftPayload);
      });
      gb.appendChild(b);
    });
  }

  function popGiftBar(gid) {
    const el = $(`#giftBar .gb[data-gid="${gid}"]`);
    if (!el) return;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }

  /* ---------- Tab Quà API TikTok ---------- */
  function renderGiftApi() {
    if (STAGE_ONLY) return;
    const all = TikTokGifts.listAll();
    const badge = $('#giftApiBadge');
    const sub = $('#giftApiSub');
    if (badge) badge.textContent = TikTokGifts.apiCount ? `API · ${all.length} QUÀ` : `${all.length} QUÀ CHUẨN`;
    if (sub) sub.textContent = TikTokGifts.lastSync ? `Đã đồng bộ từ ${TikTokGifts.lastSync}` : 'Chuẩn Gift ID TikTok · tự cập nhật khi nối Bridge';

    // Danh sách Mốc Quà Ẩn/Hiện trên OBS (#giftSlotRow)
    const slotRow = $('#giftSlotRow');
    const allSlots = TikTokGifts.getBarGifts(false);
    if (activeSlot >= allSlots.length) activeSlot = Math.max(0, allSlots.length - 1);
    const visCount = allSlots.filter(s => s._show).length;
    if ($('#slotCountLbl')) $('#slotCountLbl').textContent = `(hiện ${visCount}/${allSlots.length})`;

    if (slotRow) {
      slotRow.innerHTML = '';
      allSlots.forEach((g, idx) => {
        const row = document.createElement('div');
        row.className = 'oslot' + (idx === activeSlot ? ' active' : '') + (g._show ? '' : ' hidden-slot');
        row.addEventListener('click', () => { activeSlot = idx; renderGiftApi(); });

        const im = document.createElement('img'); im.src = g.img || g.icon; im.onerror = () => { im.src = g.icon; };
        const mid = document.createElement('div'); mid.className = 'omid';
        const top = document.createElement('div'); top.className = 'otop';
        top.innerHTML = `<span>S${idx + 1} · ${truncate(g.vi || g.name, 12)}</span><b>${g.coins.toLocaleString('vi-VN')} xu</b>`;

        const inp = document.createElement('input');
        inp.type = 'text'; inp.className = 'olbl'; inp.value = g._label; inp.maxLength = 18;
        inp.placeholder = 'Tên hiển thị trên OBS';
        inp.addEventListener('click', e => e.stopPropagation());
        inp.addEventListener('input', () => {
          const slots = TikTokGifts.getBarSlots();
          if (slots[idx]) slots[idx].label = inp.value;
          saveCfg(); renderGiftBar(); updateObsLinks();
        });
        mid.append(top, inp);

        const acts = document.createElement('div'); acts.className = 'oacts';
        const eyeB = document.createElement('button');
        eyeB.className = 'btn ' + (g._show ? 'mint' : 'ghost');
        eyeB.textContent = g._show ? '👁' : '🚫';
        eyeB.title = g._show ? 'Đang HIỆN trên OBS — bấm để ẨN' : 'Đang ẨN trên OBS — bấm để HIỆN';
        eyeB.addEventListener('click', e => {
          e.stopPropagation();
          TikTokGifts.updateBarSlot(idx, { show: !g._show });
          saveCfg(); updateObsLinks();
          flash(`${!g._show ? 'Đã HIỆN' : 'Đã ẨN'} mốc "${g._label}" trên OBS`);
        });

        const upB = document.createElement('button'); upB.className = 'btn ghost'; upB.textContent = '▲'; upB.title = 'Đẩy lên trước';
        upB.disabled = idx === 0;
        upB.addEventListener('click', e => {
          e.stopPropagation();
          if (TikTokGifts.moveBarSlot(idx, -1)) { activeSlot = idx - 1; saveCfg(); updateObsLinks(); }
        });

        const delB = document.createElement('button'); delB.className = 'btn danger'; delB.textContent = '✕'; delB.title = 'Xóa mốc này khỏi thanh OBS';
        delB.disabled = allSlots.length <= 1;
        delB.addEventListener('click', e => {
          e.stopPropagation();
          if (TikTokGifts.removeBarSlot(idx)) { saveCfg(); updateObsLinks(); flash('Đã xóa mốc khỏi thanh OBS'); }
        });

        acts.append(eyeB, upB, delB);
        row.append(im, mid, acts);
        slotRow.appendChild(row);
      });
    }

    // Danh sách lọc
    const listEl = $('#giftApiList'); if (!listEl) return;
    const q = stripVN(($('#giftSearch')?.value || '').trim());
    const filtered = q ? all.filter(g => stripVN(g.name).includes(q) || stripVN(g.vi).includes(q) || stripVN(g.en || '').includes(q) || String(g.id).includes(q) || String(g.coins) === q) : all;

    listEl.innerHTML = '';
    const barIds = new Set(TikTokGifts.getBarGifts().map(x => x.id));
    filtered.slice(0, 80).forEach(g => {
      const row = document.createElement('div');
      row.className = 'gitem';

      const im = document.createElement('img');
      im.src = g.img || g.icon; im.alt = g.name;
      im.onerror = () => { im.src = g.icon; };

      const meta = document.createElement('div'); meta.className = 'gmeta';
      const titleLine = document.createElement('div'); titleLine.className = 'gn';
      const dispName = g.vi || g.name;
      const tipName = g.en && g.en !== dispName ? `${dispName} (${g.en}) #${g.id}` : `${dispName} #${g.id}`;
      titleLine.innerHTML = `<span class="gtitle" title="${tipName}">${dispName}</span><span class="gid">#${g.id}</span><span class="gxu">${g.coins.toLocaleString('vi-VN')} xu</span>`;

      const sel = document.createElement('select');
      const curEff = TikTokGifts.getEffect(g);
      TikTokGifts.EFFECTS.forEach(ef => {
        const o = document.createElement('option'); o.value = ef.key; o.textContent = ef.label;
        if (ef.key === curEff) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => {
        TikTokGifts.setEffect(g.id, sel.value);
        updateObsLinks();
        flash(`Đã gán hiệu ứng cho ${g.vi || g.name}`);
      });
      meta.append(titleLine, sel);

      const acts = document.createElement('div'); acts.className = 'gacts';
      const fireBtn = document.createElement('button'); fireBtn.className = 'btn xs mint'; fireBtn.textContent = 'Bắn';
      fireBtn.addEventListener('click', () => {
        unlockAudio();
        Game.onGift(Game.Sim.person(), { id: g.id, name: g.vi || g.name, coins: g.coins, count: 1, img: g.img });
      });
      const pinBtn = document.createElement('button');
      pinBtn.className = 'btn xs ' + (barIds.has(g.id) ? 'mint' : 'ghost');
      pinBtn.textContent = `★ S${activeSlot + 1}`;
      pinBtn.title = `Thay vào Slot ${activeSlot + 1} trên sân khấu OBS`;
      pinBtn.addEventListener('click', () => {
        TikTokGifts.setBarSlot(activeSlot, g.id);
        saveCfg(); updateObsLinks();
        flash(`Đã thay Slot ${activeSlot + 1} bằng ${g.vi || g.name}`);
      });
      acts.append(fireBtn, pinBtn);

      row.append(im, meta, acts);
      listEl.appendChild(row);
    });

    // Bảng thay thế mốc quà tùy ý (#giftTierList)
    const tierEl = $('#giftTierList');
    if (tierEl) {
      tierEl.innerHTML = '';
      const effOpts = TikTokGifts.EFFECTS.filter(e => e.key !== 'auto');
      TikTokGifts.getTiers().forEach((t, idx) => {
        const row = document.createElement('div'); row.className = 'trow';
        const minWrap = document.createElement('div'); minWrap.className = 'tmin';
        const inp = document.createElement('input');
        inp.type = 'number'; inp.min = '1'; inp.max = '999999'; inp.value = t.min;
        inp.title = 'Số xu tối thiểu để kích hoạt mốc pháo này';
        inp.addEventListener('change', () => {
          const val = Math.max(1, parseInt(inp.value, 10) || 1);
          inp.value = val;
          TikTokGifts.setTier(idx, { min: val });
          saveCfg(); updateObsLinks();
          flash(`Đã đổi Mốc ${idx + 1} thành từ ${val.toLocaleString('vi-VN')} xu`);
        });
        minWrap.append(inp, document.createTextNode('xu'));

        const sel = document.createElement('select');
        effOpts.forEach(ef => {
          const o = document.createElement('option'); o.value = ef.key; o.textContent = ef.label;
          if (ef.key === t.key) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => {
          TikTokGifts.setTier(idx, { key: sel.value });
          saveCfg(); updateObsLinks();
          flash(`Đã đổi hiệu ứng Mốc ${idx + 1}`);
        });

        const testB = document.createElement('button'); testB.className = 'btn xs mint'; testB.textContent = 'Bắn';
        testB.title = `Bắn thử mốc ${t.min} xu`;
        testB.addEventListener('click', () => {
          unlockAudio();
          Game.onGift(Game.Sim.person(), { name: `Mốc ${t.min} xu`, coins: t.min, count: 1, forceEffect: t.key });
        });

        row.append(minWrap, sel, testB);
        tierEl.appendChild(row);
      });
    }
  }

  /* ---------- Bảng hành động Giả Lập & Remote Control (dùng chung cho bảng điều khiển & khung Live) ---------- */
  const simActions = {
    like: () => Game.onLike(Game.Sim.person(), 30),
    like300: () => Game.onLike(Game.Sim.person(), 300),
    wish: () => Game.onComment(Game.Sim.person(), pick(['Hà Nội đón Tết 2027!', 'Chúc cả nhà năm mới vui vẻ', 'Sài Gòn vào xem pháo hoa!', 'Năm nay phát tài mua nhà!', 'Đà Nẵng chúc idol rực rỡ!', 'Tài lộc đầy nhà nha cả phòng!'])),
    fun: () => Game.onComment(Game.Sim.person(), pick(['hahaha làm chai coca nào =))', 'hihi khui rượu vang chúc Tết!', 'kkk dzô 100% bia nào anh em!', 'cười xỉu luôn hehe', 'mời cả phòng ly trà sữa =))', 'hài quá đi khui sâm panh kkk', 'ngầu quá làm ly cocktail nào haha'])),
    follow: () => Game.onFollow(Game.Sim.person(), 'follow'),
    share: () => Game.onFollow(Game.Sim.person(), 'share'),
    join: () => Game.onJoin(Game.Sim.person()),
    idleVoice: () => Game.triggerIdlePrompt(),
    g1: () => Game.onGift(Game.Sim.person(), { id: 5655, name: 'Hoa Hồng', coins: 1, count: 1 }),
    c10: () => Game.onGift(Game.Sim.person(), { id: 5655, name: 'Hoa Hồng', coins: 1, count: 10 }),
    c30: () => Game.onGift(Game.Sim.person(), { id: 5655, name: 'Hoa Hồng', coins: 1, count: 30 }),
    c100: () => Game.onGift(Game.Sim.person(), { id: 5655, name: 'Hoa Hồng', coins: 1, count: 100 }),
    g5: () => Game.onGift(Game.Sim.person(), { id: 5487, name: 'Bắn Tim', coins: 5, count: 1 }),
    g20: () => Game.onGift(Game.Sim.person(), { id: 5879, name: 'Bánh Donut', coins: 30, count: 1 }),
    g50: () => Game.onGift(Game.Sim.person(), { id: 5658, name: 'Nước Hoa', coins: 50, count: 1 }),
    g99: () => Game.onGift(Game.Sim.person(), { id: 5659, name: 'Hạc giấy', coins: 99, count: 1 }),
    g199: () => Game.onGift(Game.Sim.person(), { id: 5509, name: 'Kính râm', coins: 199, count: 1 }),
    g300: () => Game.onGift(Game.Sim.person(), { id: 6267, name: 'Chó Corgi', coins: 299, count: 1 }),
    g1000: () => Game.onGift(Game.Sim.person(), { id: 11046, name: 'Thiên hà', coins: 1000, count: 1 }),
    golden: () => Game.startGolden(),
    mini: () => Game.Mini.start(),
    free: () => Game.Mini.free(),
    cmtGoal: () => {
      const p = Game.Sim.person();
      const goal = Math.max(2, Number(CFG.commentUserGoal) || 5);
      for (let i = 0; i < goal; i++) Game.onComment(p, pick(['Chúc mừng năm mới!', 'Pháo hoa đẹp quá!', 'An khang thịnh vượng', 'Tài lộc đầy nhà', 'Yêu phòng live lắm!']));
    },
    t30: () => Game.Timeline.trigger(30),
    t60: () => Game.Timeline.trigger(60),
    t90: () => Game.Timeline.trigger(90),
    t120: () => Game.Timeline.trigger(120)
  };

  function runRemoteCmd(cmd, payload = {}) {
    if (cmd === 'sim' && payload.key && simActions[payload.key]) {
      simActions[payload.key]();
    } else if (cmd === 'comment' && payload.text) {
      Game.onComment({ id: 'host_test', name: payload.name || 'Chủ Phòng' }, payload.text);
    } else if (cmd === 'gift' && payload.id) {
      popGiftBar(payload.id);
      Game.onGift(Game.Sim.person(), payload);
    } else if (cmd === 'resetLB') {
      Game.resetBoard();
    }
  }

  function buildSliders() {
    $$('.slider[data-cfg]').forEach(el => {
      const key = el.dataset.cfg, min = Number(el.dataset.min), max = Number(el.dataset.max), step = Number(el.dataset.step || 1);
      const unit = el.dataset.unit || '', label = el.dataset.label || key;
      el.innerHTML = `<div class="fill"></div><span class="lbl">${label}</span><span class="val"></span>`;
      const fill = $('.fill', el), valEl = $('.val', el);

      const render = () => {
        const v = clamp(Number(CFG[key]), min, max);
        const pct = ((v - min) / (max - min)) * 100;
        fill.style.width = `${clamp(pct, 6, 100)}%`;
        const txt = step < 1 ? v.toFixed(2).replace(/0$/, '') : String(Math.round(v));
        valEl.textContent = txt + unit;
      };
      el._render = render;
      render();

      const setFromX = clientX => {
        const r = el.getBoundingClientRect();
        const t = clamp((clientX - r.left) / r.width, 0, 1);
        let v = min + t * (max - min);
        v = Math.round(v / step) * step;
        v = Number(clamp(v, min, max).toFixed(4));
        if (CFG[key] !== v) {
          CFG[key] = v;
          render();
          applyCfgChange(key);
        }
      };

      el.addEventListener('pointerdown', e => {
        el.setPointerCapture(e.pointerId);
        setFromX(e.clientX);
      });
      el.addEventListener('pointermove', e => {
        if (e.buttons) setFromX(e.clientX);
      });
    });
  }

  function syncControlsFromCfg() {
    $$('[data-cfg]').forEach(el => {
      const key = el.dataset.cfg;
      if (el.classList.contains('slider')) { if (el._render) el._render(); return; }
      if (el.type === 'checkbox') el.checked = !!CFG[key];
      else el.value = CFG[key] ?? '';
    });
    document.body.classList.toggle('nogiftbar', !CFG.showGiftBar);
    if ($('#stUrl')) $('#stUrl').textContent = `(${(CFG.wsUrl || '').replace(/^wss?:\/\//, '')})`;
    updateObsLinks();
  }

  function bindControls() {
    $$('input[data-cfg], select[data-cfg]').forEach(el => {
      const key = el.dataset.cfg;
      const ev = el.type === 'text' || el.type === 'password' ? 'input' : 'change';
      el.addEventListener(ev, () => {
        CFG[key] = el.type === 'checkbox' ? el.checked : el.value;
        applyCfgChange(key);
      });
    });

    // Tabs
    $$('.tabs[data-tabs]').forEach(tabBox => {
      const panel = tabBox.closest('.panel');
      $$('button[data-tab]', tabBox).forEach(btn => {
        btn.addEventListener('click', () => {
          $$('button[data-tab]', tabBox).forEach(b => b.classList.toggle('on', b === btn));
          const id = btn.dataset.tab;
          $$('.page[data-page]', panel).forEach(p => p.classList.toggle('on', p.dataset.page === id));
        });
      });
    });

    // Gift API & OBS Slot controls
    $('#btnSyncGifts')?.addEventListener('click', () => Bridge.requestGifts(false));
    $('#btnAddSlot')?.addEventListener('click', () => {
      if (TikTokGifts.addBarSlot(5658)) {
        activeSlot = TikTokGifts.getBarSlots().length - 1;
        saveCfg(); updateObsLinks();
        flash(`Đã thêm Slot ${activeSlot + 1} trên thanh OBS`);
      } else flash('Tối đa 6 mốc trên thanh OBS để không bị chật');
    });
    $('#btnResetSlots')?.addEventListener('click', () => {
      TikTokGifts.resetBarSlots(); activeSlot = 0; saveCfg(); updateObsLinks();
      flash('Đã khôi phục 5 mốc quà mặc định trên OBS');
    });
    $('#btnEditObsSlots')?.addEventListener('click', () => {
      $$('.tabs[data-tabs="L"] button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'gift'));
      $$('#left .page').forEach(p => p.classList.toggle('on', p.dataset.page === 'gift'));
      $$('[data-subtabs="gift"] button').forEach(b => b.classList.toggle('on', b.dataset.sub === 'catalog'));
      $$('[data-page="gift"] .subpage').forEach(p => p.classList.toggle('on', p.dataset.subpage === 'catalog'));
    });
    $('#btnResetTiers')?.addEventListener('click', () => {
      TikTokGifts.resetTiers();
      saveCfg(); updateObsLinks();
      flash('Đã khôi phục 8 mốc quà mặc định');
    });
    $('#giftSearch')?.addEventListener('input', () => renderGiftApi());
    $('#btnImportGifts')?.addEventListener('click', () => {
      const raw = prompt('Dán JSON danh sách quà TikTok (mảng [{id, name, diamond_count, img}] hoặc response từ webcast/gift/list):');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? parsed : (parsed.data?.gifts || parsed.gifts || parsed.availableGifts || []);
        const n = TikTokGifts.syncFromApi(list, 'JSON thủ công');
        if (n > 0) { flash(`Đã nhập ${n} quà TikTok!`); log(`🎁 Đã nhập ${n} quà từ JSON`, 'sys'); }
        else flash('JSON không có mục quà hợp lệ');
      } catch (e) { flash('JSON không hợp lệ'); }
    });

    // Nút Giả Lập (gắn đúng ID quà TikTok thật & tự đẩy sang khung Live 9:16/OBS)
    $$('.simgrid button[data-sim]').forEach(btn => {
      btn.addEventListener('click', () => {
        unlockAudio();
        const key = btn.dataset.sim;
        const fn = simActions[key];
        if (fn) fn();
        broadcastRemote('sim', { key });
      });
    });

    // Test comment
    const sendTestCmt = () => {
      const inp = $('#testCmt'); if (!inp) return;
      const val = inp.value.trim(); if (!val) return;
      unlockAudio();
      Game.onComment({ id: 'host_test', name: 'Chủ Phòng' }, val);
      broadcastRemote('comment', { name: 'Chủ Phòng', text: val });
      inp.value = '';
    };
    $('#btnTestCmt')?.addEventListener('click', sendTestCmt);
    $('#testCmt')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendTestCmt(); });

    // Bridge buttons
    $('#btnLink')?.addEventListener('click', () => {
      saveCfg();
      if (!Bridge.linkRoom()) flash('Đang kết nối Bridge...');
      else flash('Đã gửi lệnh nối phòng LIVE');
    });
    $('#btnConnect')?.addEventListener('click', () => { saveCfg(); Bridge.connect(); });
    $('#btnDisconnect')?.addEventListener('click', () => Bridge.disconnect());

    // Copy OBS & Mở cửa sổ điện thoại 9:16
    $$('[data-copy]').forEach(btn => {
      btn.addEventListener('click', () => {
        updateObsLinks();
        const target = $('#' + btn.dataset.copy);
        if (target) copyText(target.value);
      });
    });
    $('#btnCopyObs')?.addEventListener('click', () => { updateObsLinks(); copyText(obsUrl(false)); });
    const openPhoneWin = (w, h) => {
      saveCfg();
      updateObsLinks();
      const url = phoneUrl('contain');
      const left = Math.max(20, Math.round((screen.availWidth - w) / 2));
      const top = Math.max(10, Math.round((screen.availHeight - h) / 2));
      const win = window.open(url, 'phaohoa_phone_9_16', `width=${w},height=${h},left=${left},top=${top},resizable=yes,menubar=no,toolbar=no,location=no,status=no`);
      if (!win) flash('Trình duyệt đang chặn popup — hãy copy Link Điện Thoại 9:16 để mở');
      else flash(`Đã mở khung điện thoại dọc ${w}×${h} (9:16)`);
    };
    $('#btnOpenPhone')?.addEventListener('click', () => openPhoneWin(405, 720));
    $('#btnOpenPhoneHD')?.addEventListener('click', () => openPhoneWin(540, 960));

    // Save / Default / Reset
    const doSave = () => { saveCfg(); updateObsLinks(); flash('Đã lưu & đồng bộ cấu hình OBS!'); };
    $('#btnSaveL')?.addEventListener('click', doSave);
    $('#btnSaveR')?.addEventListener('click', doSave);
    $('#btnDefault')?.addEventListener('click', () => {
      Object.assign(CFG, DEFAULT_CFG, {
        giftMap: {},
        giftBarIds: [...TikTokGifts.DEFAULT_BAR_IDS],
        giftBarSlots: TikTokGifts.DEFAULT_BAR_SLOTS.map(s => Object.assign({}, s)),
        giftTiers: TikTokGifts.DEFAULT_TIERS.map(t => Object.assign({}, t))
      });
      saveCfg();
      syncControlsFromCfg();
      renderGiftBar();
      renderGiftApi();
      renderAudioStudio();
      if (window.App && window.App.rebuild) window.App.rebuild();
      Snd.setVolumes();
      Game.setBase(CFG.levelBase);
      flash('Đã khôi phục cài đặt mặc định');
    });
    $('#btnResetLB')?.addEventListener('click', () => {
      Game.resetBoard();
      broadcastRemote('resetLB');
      renderLeaderboards();
      flash('Đã reset BXH đêm nay');
      log('↻ Đã làm mới BXH đêm nay', 'sys');
    });
    $('#btnClearLog')?.addEventListener('click', () => { if (logEl) logEl.innerHTML = ''; });

    // Ẩn hiện bảng & toàn màn hình
    const toggleUi = () => {
      document.body.classList.toggle('hide-ui');
      if (window.App && window.App.resize) setTimeout(window.App.resize, 30);
    };
    $('#btnHideL')?.addEventListener('click', toggleUi);
    $('#btnHideR')?.addEventListener('click', toggleUi);
    $('#btnHome')?.addEventListener('click', () => {
      document.body.classList.remove('hide-ui');
      if (window.App && window.App.resize) setTimeout(window.App.resize, 30);
    });
    $('#btnFull')?.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => { });
      else document.exitFullscreen?.().catch(() => { });
    });

    // Audio MP3 & Voice Style / Custom SFX & Voice Clips
    $$('.subtabs[data-subtabs]').forEach(box => {
      const page = box.closest('.page');
      $$('button[data-sub]', box).forEach(btn => {
        btn.addEventListener('click', () => {
          $$('button[data-sub]', box).forEach(b => b.classList.toggle('on', b === btn));
          const id = btn.dataset.sub;
          $$('.subpage[data-subpage]', page).forEach(p => p.classList.toggle('on', p.dataset.subpage === id));
        });
      });
    });

    $('#mp3File')?.addEventListener('change', async e => {
      const f = e.target.files?.[0]; if (!f) return;
      unlockAudio();
      await Snd.loadMp3(f);
      e.target.value = '';
      flash('Đã lưu nhạc nền: ' + truncate(f.name, 22));
    });
    $('#mp3Clear')?.addEventListener('click', async () => {
      await Snd.clearCustomClip('bgm');
      if ($('#mp3File')) $('#mp3File').value = '';
      flash('Đã quay về nhạc nền tự phối');
    });
    $('#btnTestVoice')?.addEventListener('click', () => {
      unlockAudio();
      Game.MC.sayNow('Xin chào cả nhà yêu dấu! Chúc phòng live đêm nay rực rỡ pháo hoa đón Tết Đinh Mùi 2027!', 'welcome', true);
    });
    const quickPickVoice = (key, sampleText, cat = 'welcome') => {
      unlockAudio();
      CFG.voice = key;
      CFG.voiceEngine = 'auto';
      if ($('#voiceSel')) $('#voiceSel').value = key;
      if ($('#voiceEngineSel')) $('#voiceEngineSel').value = 'auto';
      applyCfgChange('voice');
      saveCfg(true);
      Game.MC.sayNow(sampleText, cat, true);
    };
    $('#btnPreviewFemale')?.addEventListener('click', () => quickPickVoice('ai:piper:ngoclan', 'Xin chào cả nhà yêu dấu! Mình là Ngọc Lan, chúc mọi người năm mới vạn sự như ý!', 'welcome'));
    $('#btnPreviewMale')?.addEventListener('click', () => quickPickVoice('ai:piper:tramvang', 'Chào mừng quý khán giả đến với đại tiệc pháo hoa rực rỡ đêm nay! Thả tim thật mạnh nào!', 'vip'));
    $('#btnPreviewMale2')?.addEventListener('click', () => quickPickVoice('ai:piper:quanghuy', 'Cảm ơn cả nhà đã đồng hành cùng đêm hội pháo hoa đón xuân 2027!', 'gift'));
    $('#btnPreviewDuo')?.addEventListener('click', () => quickPickVoice('ai:piper:duo', 'Hoan hô đại gia đã kích hoạt đại tiệc pháo hoa đón Tết Đinh Mùi 2027!', 'gift'));

    // Modal Hướng dẫn Live & Chức năng (?)
    const helpModal = $('#helpModal');
    const openHelp = (tab = '') => {
      if (!helpModal) return;
      helpModal.classList.add('on');
      helpModal.setAttribute('aria-hidden', 'false');
      if (tab) {
        $$('#helpTabs button').forEach(b => b.classList.toggle('on', b.dataset.htab === tab));
        $$('#helpModal .hpage').forEach(p => p.classList.toggle('on', p.dataset.hpage === tab));
      }
    };
    const closeHelp = () => {
      if (!helpModal) return;
      helpModal.classList.remove('on');
      helpModal.setAttribute('aria-hidden', 'true');
    };
    $('#btnHelpL')?.addEventListener('click', () => openHelp('start'));
    $('#btnHelpR')?.addEventListener('click', () => openHelp('features'));
    $('#btnCloseHelp')?.addEventListener('click', closeHelp);
    $('#btnCloseHelp2')?.addEventListener('click', closeHelp);
    helpModal?.addEventListener('click', e => { if (e.target === helpModal) closeHelp(); });
    $$('#helpTabs button').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#helpTabs button').forEach(b => b.classList.toggle('on', b === btn));
        $$('#helpModal .hpage').forEach(p => p.classList.toggle('on', p.dataset.hpage === btn.dataset.htab));
      });
    });
    $('#btnCopyRules')?.addEventListener('click', () => {
      const rules = [
        '🎆 CÁCH CHƠI LỄ HỘI PHÁO HOA ĐÓN TẾT 🎆',
        '❤️ Thả tim: Bắn pháo hoa đa sắc (300 tim bắn pháo 2 bên!)',
        '💬 Comment lời chúc / tên tỉnh thành: Bay pháo hoa chữ lên bầu trời!',
        '🍾 Comment haha / coca / rượu vang / bia / trà sữa: Nổ pháo chai nước & biểu cảm!',
        '🎨 Đổi màu pháo: gõ !mau do / cam / vang / xanh / tim / hong / cauvong',
        '✨ Comment đủ 5 lần: Nổ pháo hoa PHÁC HỌA ĐÚNG ẢNH AVATAR + Tên 3D!',
        '🎁 Tặng quà: Kích hoạt Pháo Trái Tim, Thác Lửa, Rồng Vàng, Phượng Hoàng & Đại Tiệc 30s!'
      ].join('\n');
      copyText(rules, 'Đã copy luật chơi để dán ghim phòng LIVE!');
    });

    // Phím tắt H / F / ? / Esc
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && helpModal?.classList.contains('on')) { closeHelp(); return; }
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') toggleUi();
      if (e.key === 'f' || e.key === 'F') $('#btnFull')?.click();
      if (e.key === '?') { helpModal?.classList.contains('on') ? closeHelp() : openHelp(); }
    });
  }

  function renderAudioStudio() {
    if (STAGE_ONLY) return;
    // Cập nhật tên file nhạc nền BGM
    const bgmName = Snd.getClipName('bgm');
    if ($('#mp3Name')) $('#mp3Name').textContent = bgmName ? `🎵 ${truncate(bgmName, 24)}` : 'Đang dùng nhạc tự phối';

    // Dropdown phong cách Voice lạ
    const vsel = $('#voiceStyleSel');
    if (vsel && !vsel.options.length) {
      Snd.VOICE_STYLES.forEach(st => {
        const o = document.createElement('option');
        o.value = st.key; o.textContent = st.label;
        vsel.appendChild(o);
      });
      vsel.value = CFG.voiceStyle || 'normal';
    }

    // 7 dòng tùy chỉnh âm thanh sự kiện (SFX) + gắn file ngoài
    const sfxEl = $('#sfxList');
    if (sfxEl) {
      sfxEl.innerHTML = '';
      Snd.SFX_CATALOG.forEach(item => {
        const fname = Snd.getClipName(item.slot);
        const row = document.createElement('div'); row.className = 'srow';
        const top = document.createElement('div'); top.className = 'stop';
        top.innerHTML = `<span class="sname">${item.label}</span><span class="sfile">${fname ? '📂 ' + truncate(fname, 20) : ''}</span>`;

        const ctrl = document.createElement('div'); ctrl.className = 'sctrl';
        const sel = document.createElement('select');
        item.opts.forEach(([k, lbl]) => {
          const o = document.createElement('option'); o.value = k; o.textContent = lbl;
          if ((CFG[item.cfg] || item.opts[0][0]) === k) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => {
          CFG[item.cfg] = sel.value;
          updateObsLinks();
          unlockAudio();
          if (item.key === 'firework') Snd.boom(0.85, 0); else Snd.playEvent(item.key, 0);
        });

        const playB = document.createElement('button'); playB.className = 'btn xs ghost'; playB.textContent = '🔊'; playB.title = 'Nghe thử âm thanh này';
        playB.addEventListener('click', () => { unlockAudio(); if (item.key === 'firework') Snd.boom(0.85, 0); else Snd.playEvent(item.key, 0); });

        const upLbl = document.createElement('label'); upLbl.className = 'btn xs ' + (fname ? 'mint' : 'ghost'); upLbl.title = 'Gắn file âm thanh ngoài (.mp3 / .wav / .ogg)';
        upLbl.innerHTML = '📂<input type="file" accept="audio/*" hidden>';
        upLbl.querySelector('input').addEventListener('change', async e => {
          const f = e.target.files?.[0]; if (!f) return;
          unlockAudio();
          await Snd.setCustomClip(item.slot, f);
          flash(`Đã gắn file "${truncate(f.name, 18)}" cho ${item.label}`);
          if (item.key === 'firework') Snd.boom(0.85, 0); else Snd.playEvent(item.key, 0);
        });

        ctrl.append(sel, playB, upLbl);
        if (fname) {
          const delB = document.createElement('button'); delB.className = 'btn xs danger'; delB.textContent = '✕'; delB.title = 'Xóa file ngoài';
          delB.addEventListener('click', async () => { await Snd.clearCustomClip(item.slot); flash(`Đã xóa file ngoài của ${item.label}`); });
          ctrl.appendChild(delB);
        }
        row.append(top, ctrl);
        sfxEl.appendChild(row);
      });
    }

    // 6 dòng gắn File máy & Link Voice nguồn ngoài theo từng tình huống MC
    const vcEl = $('#voiceClipList');
    if (vcEl) {
      vcEl.innerHTML = '';
      CFG.voiceUrls = CFG.voiceUrls || {};
      Snd.VOICE_SLOTS.forEach(vs => {
        const fname = Snd.getClipName(vs.slot);
        const extUrl = (CFG.voiceUrls[vs.slot] || '').trim();
        const hasAny = !!(fname || extUrl);
        const badgeText = fname ? '📂 ' + truncate(fname, 18) : extUrl ? '🔗 ' + truncate(extUrl.replace(/^https?:\/\//, ''), 18) : 'Chưa gắn (dùng TTS)';

        const row = document.createElement('div'); row.className = 'srow';
        const top = document.createElement('div'); top.className = 'stop';
        top.innerHTML = `<span class="sname">${vs.label}</span><span class="sfile">${badgeText}</span>`;
        const ctrl = document.createElement('div'); ctrl.className = 'sctrl';

        const playB = document.createElement('button'); playB.className = 'btn xs ghost'; playB.textContent = '▶ Thử';
        playB.addEventListener('click', () => {
          unlockAudio();
          if (hasAny) Snd.playCustomVoice(vs.slot);
          else Game.MC.say(`Thử giọng cho mục ${vs.label}!`, vs.cat);
        });

        const upLbl = document.createElement('label'); upLbl.className = 'btn xs ' + (fname ? 'mint' : 'ghost'); upLbl.style.marginLeft = 'auto'; upLbl.title = 'Tải file .mp3/.wav từ máy tính';
        upLbl.innerHTML = '📂 File<input type="file" accept="audio/*" hidden>';
        upLbl.querySelector('input').addEventListener('change', async e => {
          const f = e.target.files?.[0]; if (!f) return;
          unlockAudio();
          await Snd.setCustomClip(vs.slot, f);
          flash(`Đã gắn file "${truncate(f.name, 18)}" cho ${vs.label}`);
          Snd.playCustomVoice(vs.slot);
        });

        const urlB = document.createElement('button'); urlB.className = 'btn xs ' + (extUrl ? 'mint' : 'ghost'); urlB.textContent = '🔗 Link'; urlB.title = 'Dán URL file MP3/WAV từ nguồn ngoài';
        urlB.addEventListener('click', () => {
          const cur = CFG.voiceUrls[vs.slot] || '';
          const v = prompt(`Dán link âm thanh (.mp3 / .wav / .ogg) từ nguồn ngoài cho "${vs.label}" (để trống để xóa):`, cur);
          if (v === null) return;
          const clean = v.trim();
          if (clean) CFG.voiceUrls[vs.slot] = clean;
          else delete CFG.voiceUrls[vs.slot];
          saveCfg(); updateObsLinks(); renderAudioStudio();
          if (clean) { unlockAudio(); Snd.playCustomVoice(vs.slot); flash('Đã gắn link voice nguồn ngoài!'); }
          else flash('Đã xóa link voice ngoài');
        });

        ctrl.append(playB, upLbl, urlB);
        if (hasAny) {
          const delB = document.createElement('button'); delB.className = 'btn xs danger'; delB.textContent = '✕'; delB.title = 'Xóa file / link ngoài';
          delB.addEventListener('click', async () => {
            if (fname) await Snd.clearCustomClip(vs.slot);
            if (extUrl) { delete CFG.voiceUrls[vs.slot]; saveCfg(); updateObsLinks(); renderAudioStudio(); }
            flash(`Đã xóa nguồn ngoài của ${vs.label}`);
          });
          ctrl.appendChild(delB);
        }
        row.append(top, ctrl);
        vcEl.appendChild(row);
      });
    }

    // Dropdown giọng FPT.AI
    const fptSel = $('#fptVoiceSel');
    if (fptSel && !fptSel.options.length) {
      Snd.FPT_VOICES.forEach(([k, lbl]) => {
        const o = document.createElement('option'); o.value = k; o.textContent = lbl;
        fptSel.appendChild(o);
      });
      fptSel.value = CFG.extTtsVoice || 'banmai';
    }
    syncExtVoiceBoxes();
  }

  function syncExtVoiceBoxes() {
    if ($('#extFptBox')) $('#extFptBox').style.display = CFG.voiceEngine === 'fpt' ? 'block' : 'none';
    if ($('#extUrlBox')) $('#extUrlBox').style.display = CFG.voiceEngine === 'custom_url' ? 'block' : 'none';
  }

  function populateVoices() {
    const sel = $('#voiceSel');
    if (!sel) return;
    const fill = () => {
      const cur = CFG.voice || 'ai:piper:duo';
      sel.innerHTML = '';

      // Nhóm 1: MC Song Ca & Đa Giọng Việt Bản Địa
      const gDuo = document.createElement('optgroup');
      gDuo.label = '🎭 MC Song Ca & Đa Giọng Việt (Luân phiên tự động)';
      Snd.AI_VOICES.filter(v => v.group === 'duo').forEach(v => {
        const o = document.createElement('option'); o.value = v.key; o.textContent = v.label;
        gDuo.appendChild(o);
      });
      sel.appendChild(gDuo);

      // Nhóm 2: 6 Giọng Việt Bản Địa Chuẩn Studio (Offline ONNX)
      const gPip = document.createElement('optgroup');
      gPip.label = '🇻🇳 6 Giọng Việt Bản Địa Studio (100% Người Việt · Siêu Nhanh)';
      Snd.AI_VOICES.filter(v => v.group === 'piper').forEach(v => {
        const o = document.createElement('option'); o.value = v.key; o.textContent = v.label;
        gPip.appendChild(o);
      });
      sel.appendChild(gPip);

      // Nhóm 3: Giọng Microsoft Neural Cloud & Dự phòng
      const gVn = document.createElement('optgroup');
      gVn.label = '☁️ Giọng Microsoft Neural Việt (Cloud)';
      Snd.AI_VOICES.filter(v => v.group === 'vn').forEach(v => {
        const o = document.createElement('option'); o.value = v.key; o.textContent = v.label;
        gVn.appendChild(o);
      });
      sel.appendChild(gVn);

      // Nhóm 2: Giọng Trình Duyệt (Phân loại sẵn Nam/Nữ Tiếng Việt + giọng hệ thống)
      const gBr = document.createElement('optgroup');
      gBr.label = '💻 Giọng Trình Duyệt (Web Speech)';
      [['browser:vi-female', '👩 Nữ Tiếng Việt (Trình duyệt)'], ['browser:vi-male', '👨 Nam Tiếng Việt (Trình duyệt)']].forEach(([val, txt]) => {
        const o = document.createElement('option'); o.value = val; o.textContent = txt;
        gBr.appendChild(o);
      });
      if ('speechSynthesis' in window) {
        const vs = speechSynthesis.getVoices();
        const sorted = [...vs].sort((a, b) => (/^vi/i.test(b.lang) ? 1 : 0) - (/^vi/i.test(a.lang) ? 1 : 0));
        sorted.forEach(v => {
          const o = document.createElement('option');
          const tag = /^vi/i.test(v.lang) ? (/nam|minh|an\b|male/i.test(v.name) ? '👨 ' : '👩 ') : '';
          o.value = v.name;
          o.textContent = `${tag}${v.name} (${v.lang})`;
          gBr.appendChild(o);
        });
      }
      sel.appendChild(gBr);
      sel.value = cur;
      if (!sel.value) sel.value = 'ai:vi-VN-HoaiMyNeural';
      if ($('#ttsBadge')) $('#ttsBadge').textContent = 'AI NAM/NỮ';
    };
    fill();
    if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fill;
  }

  function renderLbList(el, items, unit) {
    if (!el) return;
    if (!items.length) { el.innerHTML = '<div class="empty">Chưa có dữ liệu đêm nay</div>'; return; }
    el.innerHTML = '';
    items.forEach((it, idx) => {
      const u = it.u || it;
      const val = it.val;
      const row = document.createElement('div');
      row.className = 'it';
      const medal = ['🥇', '🥈', '🥉'][idx] || `${idx + 1}.`;
      const img = document.createElement('img');
      img.src = getAvatar(u).toDataURL();
      row.innerHTML = `<span>${medal}</span>`;
      row.appendChild(img);
      const n = document.createElement('span'); n.className = 'n'; n.textContent = u.name;
      const s = document.createElement('span'); s.className = 's'; s.textContent = `${val.toLocaleString('vi-VN')} ${unit}`;
      row.appendChild(n); row.appendChild(s);
      el.appendChild(row);
    });
  }

  function fmtClock(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p = v => String(v).padStart(2, '0');
    return h > 0 ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  }

  function renderLeaderboards() {
    if (STAGE_ONLY) return;
    if ($('#viewerBadge')) $('#viewerBadge').textContent = `👁 ${Game.stats.viewers || 0}`;
    if ($('#cmtCountBadge')) $('#cmtCountBadge').textContent = `💬 ${Game.stats.comments || 0} cmt`;
    if (Game.Timeline && $('#liveClock')) {
      const ti = Game.Timeline.info();
      $('#liveClock').textContent = `⏱ Live: ${fmtClock(ti.liveSec)}`;
      if ($('#nextShowLbl')) $('#nextShowLbl').textContent = CFG.timelineShows ? `Đợt tới: Mốc ${ti.nextMin}p (còn ${fmtClock(ti.remSec)})` : 'Đại lễ theo giờ đang tắt';
    }
    renderLbList($('#lbScore'), Game.topScore(5).map(u => ({ u, val: u.score })), 'đ');
    renderLbList($('#lbLike'), Game.topLike(5).map(u => ({ u, val: u.likes })), '♥');
    renderLbList($('#lbVip'), Game.vipList.slice(0, 5).map(v => ({ u: v.u, val: v.coins })), 'xu');
  }

  function unlockAudio() {
    Snd.init();
    const hint = $('#startHint');
    if (hint) hint.style.display = 'none';
  }

  function init() {
    logEl = $('#log');
    renderGiftBar();
    TikTokGifts.onChange(() => { renderGiftBar(); renderGiftApi(); });
    Snd.onClipsChange(() => renderAudioStudio());
    Snd.hydrate();

    if (STAGE_ONLY) {
      if (OBS) document.body.classList.add('obs');
      else document.body.classList.add('phone');
      if (ALPHA) document.body.classList.add('alpha');
      document.body.classList.toggle('nogiftbar', !CFG.showGiftBar);
      document.body.classList.toggle('tiktok-safe', !!CFG.tiktokSafe);

      // Khử trùng lặp khi nhận đồng thời qua BroadcastChannel (Cách 1) & WebSocket Bridge (Cách 2)
      const seenMid = new Set();
      const acceptMid = mid => {
        if (!mid) return true;
        if (seenMid.has(mid)) return false;
        seenMid.add(mid);
        if (seenMid.size > 160) seenMid.delete(seenMid.values().next().value);
        return true;
      };

      const applyLiveSync = (nextCfg, mid) => {
        if (!nextCfg || typeof nextCfg !== 'object' || !acceptMid(mid)) return;
        const needRebuild = nextCfg.theme !== CFG.theme || nextCfg.quality !== CFG.quality;
        Object.assign(CFG, nextCfg, { autoSim: false });
        if (FIT_QS && ['contain', 'cover', 'stretch'].includes(FIT_QS)) CFG.obsFit = FIT_QS;
        document.body.classList.toggle('nogiftbar', !CFG.showGiftBar);
        document.body.classList.toggle('tiktok-safe', !!CFG.tiktokSafe);
        renderGiftBar();
        Snd.setVolumes();
        Game.setBase(CFG.levelBase);
        if (needRebuild && window.App?.rebuild) window.App.rebuild();
        else if (window.App?.resize) window.App.resize();
      };

      const applyRemote = (cmd, payload, mid) => {
        if (!cmd || !acceptMid(mid)) return;
        runRemoteCmd(cmd, payload);
      };

      if (typeof OBS_CH !== 'undefined' && OBS_CH) {
        OBS_CH.postMessage({ type: 'stageHello', from: CLIENT_ID });
        window.addEventListener('beforeunload', () => { try { OBS_CH.postMessage({ type: 'stageBye', from: CLIENT_ID }); } catch (e) { } });
        OBS_CH.onmessage = e => {
          const d = e.data;
          if (!d || d.from === CLIENT_ID) return;
          if (d.type === 'pingStage') OBS_CH.postMessage({ type: 'stageHello', from: CLIENT_ID });
          else if (d.type === 'cfg') applyLiveSync(d.cfg, d.mid);
          else if (d.type === 'remote') applyRemote(d.cmd, d.payload, d.mid);
        };
      }
      if (typeof Bridge !== 'undefined') {
        if (Bridge.onSyncCfg) Bridge.onSyncCfg((cfg, mid) => applyLiveSync(cfg, mid));
        if (Bridge.onRemote) Bridge.onRemote((cmd, payload, mid) => applyRemote(cmd, payload, mid));
      }
      window.addEventListener('storage', e => {
        if (e.key === 'phaohoa_cfg_v1' && e.newValue) {
          try { applyLiveSync(JSON.parse(e.newValue)); } catch (err) { }
        }
      });
      return;
    }
    document.body.classList.toggle('tiktok-safe', !!CFG.tiktokSafe);
    mountLogos();
    buildSliders();
    bindControls();
    syncControlsFromCfg();
    renderGiftApi();
    renderAudioStudio();
    populateVoices();

    Bridge.onStatus((st, title, sub) => {
      if ($('#stTitle')) $('#stTitle').textContent = title;
      if ($('#stSub')) $('#stSub').textContent = sub;
      const dot = $('#stDot');
      if (dot) { dot.className = 'dot' + (st === 'on' ? ' on' : st === 'wait' ? ' wait' : ''); }
    });

    // Tự động nhận diện khi khung Live (?obs=1 / ?phone=1) đang mở → tự tắt tiếng bảng chỉnh để CHỐNG LẶP GIỌNG!
    const localStages = new Set();
    let wsStages = 0;
    const refreshStageMute = () => {
      const active = (wsStages > 0 || localStages.size > 0);
      Snd.setLiveStageActive(active);
      if ($('#autoMuteHint')) {
        $('#autoMuteHint').style.display = active ? 'block' : 'none';
      }
    };
    if (Bridge.onStageCount) Bridge.onStageCount(cnt => { wsStages = cnt; refreshStageMute(); });
    if (typeof OBS_CH !== 'undefined' && OBS_CH) {
      OBS_CH.onmessage = e => {
        const d = e.data;
        if (!d || d.from === CLIENT_ID) return;
        if (d.type === 'stageHello') { localStages.add(d.from); refreshStageMute(); }
        else if (d.type === 'stageBye') { localStages.delete(d.from); refreshStageMute(); }
      };
      OBS_CH.postMessage({ type: 'pingStage', from: CLIENT_ID });
    }

    setInterval(renderLeaderboards, 1200);
    renderLeaderboards();
    log('🎆 Khởi động TikTok LIVE – Pháo Hoa Đón Tết thành công!', 'sys');
  }

  return { init, log, flash, unlockAudio, renderLeaderboards, updateObsLinks, popGiftBar };
})();
