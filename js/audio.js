'use strict';
/* ===== Studio Âm Thanh & Voice: Web Audio đa phong cách + Gắn File Ngoài (SFX, BGM, Voice) lưu IndexedDB ===== */
const Snd = (() => {
  let ctx = null, master, sfxG, bgmG, voiceG, voiceBus, voiceWarm, voiceRevG, rev, noise, ready = false, ducked = false;
  let lastBoom = 0, lastLaunch = 0, lastCrackle = 0, activeBooms = 0, lastEvt = {};
  let likeComboStep = 0, likeComboAt = 0;
  let activeVoiceEl = null, activeVoiceSrc = null, duoTurn = 0, voiceGen = 0, liveStageActive = false;

  // Lưu metadata & buffer/url cho các file âm thanh/voice ngoài
  const customMeta = {};    // slot -> { name, blob, url }
  const customBufs = {};    // slot -> AudioBuffer (cho SFX phát tức thì không trễ)
  const clipListeners = [];
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  /* Danh mục tùy chọn âm thanh có sẵn cho từng sự kiện */
  const SFX_CATALOG = [
    { key: 'firework',  cfg: 'sfxFirework',  slot: 'sfx_firework',  label: 'Pháo hoa nổ',         opts: [['classic','Truyền thống (5 kiểu trầm/bổng)'], ['cannon','Đại bác Bass rền vang'], ['crystal','Pha lê chuông ngân'], ['retro','8-bit Arcade vui nhộn'], ['drum','Trống hội Lân Sư Rồng']] },
    { key: 'comment',   cfg: 'sfxComment',   slot: 'sfx_comment',   label: 'Bình luận (Comment)',  opts: [['pop','Bong bóng Pop êm tai'], ['type','Gõ mõ Tết / Phím cơ'], ['bell','Chuông gió đàn tranh'], ['boing','Lò xo Boing hài hước'], ['off','Tắt âm bình luận']] },
    { key: 'share',     cfg: 'sfxShare',     slot: 'sfx_share',     label: 'Chia sẻ & Follow',     opts: [['fanfare','Kèn chúc mừng rực rỡ'], ['chime','Chuông thả hoa đăng'], ['coin','Xu thưởng leng keng'], ['magic','Phép thuật lấp lánh'], ['off','Tắt âm chia sẻ']] },
    { key: 'like',      cfg: 'sfxLike',      slot: 'sfx_like',      label: 'Thả Tim (Like)',       opts: [['heart','Bóp tim (tăng cao độ dần)'], ['kalimba','Đàn Kalimba trong trẻo'], ['bubble','Bọt nước lách tách'], ['off','Tắt âm thả tim']] },
    { key: 'giftSmall', cfg: 'sfxGiftSmall', slot: 'sfx_giftSmall', label: 'Quà nhỏ & Combo',      opts: [['sparkle','Sao băng & chuông thưởng'], ['coins','Mưa tiền xu leng keng'], ['gong','Thanh la / Chiêng hội'], ['levelup','Âm thanh lên cấp game'], ['off','Tắt âm quà nhỏ']] },
    { key: 'giftVip',   cfg: 'sfxGiftVip',   slot: 'sfx_giftVip',   label: 'Quà VIP & Đại Tiệc',   opts: [['imperial','Chiêng trống cung đình'], ['epic','Kèn đồng Epic + Bass drop'], ['dragon','Rồng gầm gió lốc + sấm'], ['off','Tắt âm quà VIP']] },
    { key: 'milestone', cfg: 'sfxMilestone', slot: 'sfx_milestone', label: 'Mốc Comment & Đại Lễ', opts: [['magic','Thần tiên lấp lánh'], ['cheer','Pháo giấy + reo hò'], ['gong','Trống chiêng khai hội'], ['off','Tắt âm mốc']] }
  ];

  const VOICE_STYLES = [
    { key: 'normal', label: 'MC Lễ Hội Tự Nhiên',           pitch: 1.0,  rate: 1.0,  cue: 'none' },
    { key: 'hype',   label: 'MC Hoạt Náo / Đấu Trường',     pitch: 1.15, rate: 1.15, cue: 'horn' },
    { key: 'chibi',  label: 'Giọng Chibi / Sóc Con Siêu Hài', pitch: 1.75, rate: 1.18, cue: 'squeak' },
    { key: 'deep',   label: 'Giọng Đại Tướng Trầm Hùng',    pitch: 0.52, rate: 0.88, cue: 'gong' },
    { key: 'robot',  label: 'Giọng Robot AI Tương Lai',     pitch: 0.82, rate: 1.05, cue: 'robot' },
    { key: 'ghost',  label: 'Giọng Thần Thoại Huyền Bí',    pitch: 0.68, rate: 0.84, cue: 'mystic' },
    { key: 'funny',  label: 'Giọng Hoạt Hình Biến Hóa',     pitch: 1.35, rate: 1.12, cue: 'boing', randomPitch: true },
    { key: 'radio',  label: 'Bản Tin Phát Thanh Giao Thừa', pitch: 0.96, rate: 1.04, cue: 'radio' }
  ];

  const AI_VOICES = [
    // Nhóm 1: MC Song Ca & Đa Giọng Việt Bản Địa (100% giọng người Việt thật, tự luân phiên cực hay)
    { key: 'ai:piper:duo',        group: 'duo',   voice: 'piper:duo',        label: '🎭 Song Ca MC Việt (Nữ & Nam Việt luân phiên · Hay nhất)', rMul: 1.0, pMul: 1.0, warm: 2.2, rev: 0.05 },
    { key: 'ai:piper:female_mix', group: 'duo',   voice: 'piper:female_mix', label: '👩 Đa Giọng Nữ Việt (Ngọc Lan · Minh Anh · Thu Hà · Yến Nhi)', rMul: 1.0, pMul: 1.0, warm: 1.8, rev: 0.04 },
    { key: 'ai:piper:male_mix',   group: 'duo',   voice: 'piper:male_mix',   label: '👨 Đa Giọng Nam Việt (Quang Huy · Trầm Vang luân phiên)',   rMul: 1.0, pMul: 1.0, warm: 3.0, rev: 0.06 },
    // Nhóm 2: 6 Giọng Việt Bản Địa Chuẩn Studio (Chạy trực tiếp siêu nhanh 0.15s, 0% ngọng Tây)
    { key: 'ai:piper:ngoclan',    group: 'piper', voice: 'piper:ngoclan',    label: '👩 Ngọc Lan · Nữ Việt Chuẩn Studio (Ngọt ngào, rõ nét)', rMul: 1.0,  pMul: 1.0, warm: 1.8, rev: 0.04 },
    { key: 'ai:piper:minhanh',    group: 'piper', voice: 'piper:minhanh',    label: '👩 Minh Anh · Nữ Việt Trẻ Trung Hoạt Náo',                rMul: 1.04, pMul: 1.0, warm: 1.4, rev: 0.03 },
    { key: 'ai:piper:thuha',      group: 'piper', voice: 'piper:thuha',      label: '👩 Thu Hà · Nữ Việt Truyền Cảm Sân Khấu',                 rMul: 0.98, pMul: 1.0, warm: 2.2, rev: 0.06 },
    { key: 'ai:piper:yennhi',     group: 'piper', voice: 'piper:yennhi',     label: '👩 Yến Nhi · Nữ Việt Tươi Vui Dễ Thương',                 rMul: 1.03, pMul: 1.0, warm: 1.4, rev: 0.03 },
    { key: 'ai:piper:quanghuy',   group: 'piper', voice: 'piper:quanghuy',   label: '👨 Quang Huy · Nam Việt Trầm Ấm Tự Nhiên',                rMul: 1.0,  pMul: 1.0, warm: 2.8, rev: 0.05 },
    { key: 'ai:piper:tramvang',   group: 'piper', voice: 'piper:tramvang',   label: '👨 Trầm Vang · Nam Miền Bắc Vang Rền Đại Lễ',             rMul: 0.98, pMul: 1.0, warm: 3.4, rev: 0.08 },
    // Nhóm 3: Giọng Microsoft Neural Việt & Dự phòng Cloud
    { key: 'ai:vi-VN-HoaiMyNeural',  group: 'vn', voice: 'vi-VN-HoaiMyNeural',  label: '👩 Hoài My · Nữ Việt Microsoft Neural (Cloud)',  rMul: 1.0, pMul: 1.0, warm: 1.8, rev: 0.04 },
    { key: 'ai:vi-VN-NamMinhNeural', group: 'vn', voice: 'vi-VN-NamMinhNeural', label: '👨 Nam Minh · Nam Việt Microsoft Neural (Cloud)', rMul: 1.0, pMul: 1.0, warm: 2.8, rev: 0.05 },
    { key: 'ai:google:vi',           group: 'vn', voice: 'google:vi',           label: '👩 Google Tiếng Việt (Dự phòng)',                 rMul: 1.0, pMul: 1.0, warm: 1.5, rev: 0.04 }
  ];

  const FPT_VOICES = [
    ['banmai',    '👩 Ban Mai (Nữ Miền Bắc)'],
    ['leminh',    '👨 Lê Minh (Nam Miền Bắc)'],
    ['lannhi',    '👩 Lan Nhi (Nữ Miền Nam)'],
    ['minhquang', '👨 Minh Quang (Nam Miền Nam)'],
    ['thuminh',   '👩 Thu Minh (Nữ Miền Bắc)'],
    ['myan',      '👩 Mỹ An (Nữ Miền Trung)'],
    ['giahuy',    '👨 Gia Huy (Nam Miền Trung)']
  ];

  const VOICE_SLOTS = [
    { slot: 'voice_welcome', cat: 'welcome', label: 'Voice Chào / Nghe thử' },
    { slot: 'voice_follow',  cat: 'follow',  label: 'Voice Follow & Share' },
    { slot: 'voice_gift',    cat: 'gift',    label: 'Voice Cảm ơn Quà Tặng' },
    { slot: 'voice_vip',     cat: 'vip',     label: 'Voice Quà VIP / Đại Tiệc' },
    { slot: 'voice_comment', cat: 'comment', label: 'Voice Mốc Comment AVT' },
    { slot: 'voice_golden',  cat: 'golden',  label: 'Voice Giờ Vàng / Đại Lễ' }
  ];

  function notifyClips() { clipListeners.forEach(fn => { try { fn(); } catch (e) { } }); }
  function onClipsChange(fn) { clipListeners.push(fn); }

  function impulse(sec) {
    const r = ctx.sampleRate, len = Math.floor(r * sec), b = ctx.createBuffer(2, len, r);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return b;
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.25;
    master = ctx.createGain(); master.connect(comp); comp.connect(ctx.destination);
    sfxG = ctx.createGain(); sfxG.connect(master);
    bgmG = ctx.createGain(); bgmG.connect(master);
    voiceG = ctx.createGain(); voiceG.connect(master);
    rev = ctx.createConvolver(); rev.buffer = impulse(2.4);
    const rg = ctx.createGain(); rg.gain.value = 0.45; rev.connect(rg); rg.connect(sfxG);
    // Chuỗi xử lý Broadcast Studio cho giọng MC AI (lọc ù + ấm giọng + rõ nét xuyên pháo hoa + nén âm phòng thu)
    const vHp = ctx.createBiquadFilter(); vHp.type = 'highpass'; vHp.frequency.value = 85;
    voiceWarm = ctx.createBiquadFilter(); voiceWarm.type = 'lowshelf'; voiceWarm.frequency.value = 210; voiceWarm.gain.value = 2.2;
    const vPres = ctx.createBiquadFilter(); vPres.type = 'peaking'; vPres.frequency.value = 3100; vPres.Q.value = 1.1; vPres.gain.value = 2.8;
    const vAir = ctx.createBiquadFilter(); vAir.type = 'highshelf'; vAir.frequency.value = 8500; vAir.gain.value = 1.8;
    const vComp = ctx.createDynamicsCompressor();
    vComp.threshold.value = -20; vComp.knee.value = 10; vComp.ratio.value = 4; vComp.attack.value = 0.006; vComp.release.value = 0.16;
    vHp.connect(voiceWarm); voiceWarm.connect(vPres); vPres.connect(vAir); vAir.connect(vComp); vComp.connect(voiceG);
    voiceRevG = ctx.createGain(); voiceRevG.gain.value = 0.05; vComp.connect(voiceRevG); voiceRevG.connect(rev);
    voiceBus = vHp;
    const len = ctx.sampleRate * 2; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    ready = true; setVolumes(); Music.start();
    // Giải mã sẵn các file SFX đã nạp từ IndexedDB
    Object.keys(customMeta).forEach(slot => {
      if (slot.startsWith('sfx_')) decodeSlot(slot);
      if (slot === 'bgm' && customMeta.bgm) attachBgmUrl(customMeta.bgm.url);
    });
  }

  function isCtrlMuted(forceAudition = false) {
    if (STAGE_ONLY || forceAudition) return false;
    return !!(CFG.muteControlAudio || liveStageActive);
  }
  function setLiveStageActive(on) {
    const next = !!on;
    if (liveStageActive === next) return;
    liveStageActive = next;
    setVolumes();
    if (next && !STAGE_ONLY) stopVoice();
  }

  function setVolumes() {
    if (!ready) return; const t = ctx.currentTime;
    const mVol = isCtrlMuted(false) ? 0 : (CFG.volMaster / 100);
    master.gain.setTargetAtTime(mVol, t, 0.05);
    sfxG.gain.setTargetAtTime(CFG.volSfx / 100, t, 0.05);
    bgmG.gain.setTargetAtTime((CFG.volBgm / 100) * (ducked ? 0.35 : 1), t, 0.22);
    voiceG.gain.setTargetAtTime((CFG.volVoice ?? 95) / 100, t, 0.05);
    if (activeVoiceEl) activeVoiceEl.volume = clamp(mVol * ((CFG.volVoice ?? 95) / 100), 0, 1);
  }
  function duck(on) { ducked = on; setVolumes(); }
  function out(pan = 0, wet = 0.2) {
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = clamp(pan, -1, 1);
    p.connect(sfxG);
    if (wet > 0) { const w = ctx.createGain(); w.gain.value = wet; p.connect(w); w.connect(rev); }
    return p;
  }
  function nsrc() { const s = ctx.createBufferSource(); s.buffer = noise; return s; }
  function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(t, f0, f1, type, peak, a, d, dest) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
    const g = ctx.createGain(); env(g, t, peak, a, d); o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + a + d + 0.05); return o;
  }

  /* ---------- Quản lý file âm thanh & voice ngoài (IndexedDB) ---------- */
  async function decodeSlot(slot) {
    if (!ctx || !customMeta[slot]?.blob) return;
    try {
      const ab = await customMeta[slot].blob.arrayBuffer();
      customBufs[slot] = await ctx.decodeAudioData(ab.slice(0));
    } catch (e) { console.warn('Không giải mã được âm thanh:', slot, e); }
  }

  async function hydrate() {
    if (typeof SoundStore === 'undefined') return;
    const all = await SoundStore.loadAll();
    Object.entries(all).forEach(([slot, rec]) => {
      if (!rec?.blob) return;
      customMeta[slot] = { name: rec.name || slot, blob: rec.blob, url: URL.createObjectURL(rec.blob) };
      if (ready && slot.startsWith('sfx_')) decodeSlot(slot);
      if (ready && slot === 'bgm') attachBgmUrl(customMeta[slot].url);
    });
    notifyClips();
  }

  async function setCustomClip(slot, file) {
    if (!file) return;
    if (customMeta[slot]?.url) { try { URL.revokeObjectURL(customMeta[slot].url); } catch (e) { } }
    const rec = typeof SoundStore !== 'undefined' ? await SoundStore.save(slot, file) : { name: file.name, blob: file };
    customMeta[slot] = { name: rec.name, blob: file, url: URL.createObjectURL(file) };
    if (slot === 'bgm') { init(); attachBgmUrl(customMeta[slot].url); }
    else if (slot.startsWith('sfx_')) { init(); await decodeSlot(slot); }
    notifyClips();
  }

  async function clearCustomClip(slot) {
    if (slot === 'bgm') clearMp3();
    if (customMeta[slot]?.url) { try { URL.revokeObjectURL(customMeta[slot].url); } catch (e) { } }
    delete customMeta[slot]; delete customBufs[slot];
    if (typeof SoundStore !== 'undefined') await SoundStore.remove(slot);
    notifyClips();
  }

  function getClipName(slot) { return customMeta[slot]?.name || ''; }

  function playCustomBuffer(slot, pan = 0, vol = 0.85, rate = 1) {
    if (!ready || !customBufs[slot]) return false;
    const src = ctx.createBufferSource(); src.buffer = customBufs[slot]; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(g); g.connect(out(pan, 0.08)); src.start(ctx.currentTime);
    return true;
  }

  function stopActiveVoice() {
    if (activeVoiceEl) { try { activeVoiceEl.pause(); } catch (e) { } activeVoiceEl = null; }
    if (activeVoiceSrc) { try { activeVoiceSrc.stop(); } catch (e) { } activeVoiceSrc = null; }
    if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) { } }
  }
  function stopVoice() {
    voiceGen++;
    stopActiveVoice();
    duck(false);
  }

  function playVoiceUrl(url, onDone, playbackRate = 1, forceAudition = false) {
    if (!url) return false;
    init();
    try {
      voiceGen++;
      const myGen = voiceGen;
      stopActiveVoice();
      if (isCtrlMuted(forceAudition)) { if (onDone) setTimeout(() => onDone(true), 250); return true; }
      const a = new Audio(url);
      a.volume = clamp((CFG.volMaster / 100) * ((CFG.volVoice ?? 95) / 100), 0, 1);
      a.playbackRate = clamp(playbackRate || 1, 0.6, 1.8);
      activeVoiceEl = a;
      duck(true);
      let ended = false;
      const finish = ok => { if (ended) return; ended = true; if (activeVoiceEl === a) activeVoiceEl = null; if (myGen === voiceGen) duck(false); if (onDone) onDone(ok); };
      a.onended = () => finish(true);
      a.onerror = () => finish(false);
      a.play().catch(() => finish(false));
      setTimeout(() => finish(true), 28000);
      return true;
    } catch (e) { return false; }
  }

  async function playVoiceBuffer(arrayBuf, onDone, opts = {}) {
    if (!arrayBuf || arrayBuf.byteLength < 256) return false;
    init();
    const myGen = opts.gen ?? (++voiceGen);
    if (myGen !== voiceGen) return false;
    if (isCtrlMuted(!!opts.forceAudition)) { if (onDone) setTimeout(() => onDone(true), 250); return true; }
    try {
      if (ctx && voiceBus) {
        const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (myGen !== voiceGen) return false;
        stopActiveVoice();
        if (voiceWarm) voiceWarm.gain.setTargetAtTime(opts.warm ?? 2.2, ctx.currentTime, 0.03);
        if (voiceRevG) voiceRevG.gain.setTargetAtTime(opts.rev ?? 0.05, ctx.currentTime, 0.03);
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.playbackRate.value = clamp(opts.playbackRate || 1, 0.7, 1.6);
        const boost = ctx.createGain();
        boost.gain.value = 1.25;
        src.connect(boost);
        if (opts.forceAudition && isCtrlMuted(false)) {
          // Nghe thử cục bộ trên bảng điều khiển ngay cả khi bảng đang tự động tắt tiếng chống vang
          boost.connect(ctx.destination);
        } else {
          boost.connect(voiceBus);
        }
        activeVoiceSrc = src;
        duck(true);
        let ended = false;
        const finish = ok => {
          if (ended) return; ended = true;
          if (activeVoiceSrc === src) activeVoiceSrc = null;
          if (myGen === voiceGen) duck(false);
          if (onDone) onDone(ok);
        };
        src.onended = () => finish(true);
        src.start(ctx.currentTime);
        setTimeout(() => finish(true), Math.min(30000, Math.ceil((audioBuf.duration / src.playbackRate.value) * 1000) + 1200));
        return true;
      }
    } catch (e) { }
    if (myGen !== voiceGen) return false;
    try {
      const bUrl = URL.createObjectURL(new Blob([arrayBuf], { type: opts.mime || 'audio/wav' }));
      const started = playVoiceUrl(bUrl, ok => {
        try { URL.revokeObjectURL(bUrl); } catch (e) { }
        if (onDone) onDone(ok);
      }, opts.playbackRate || 1, !!opts.forceAudition);
      if (!started) { try { URL.revokeObjectURL(bUrl); } catch (e) { } }
      return started;
    } catch (e) { return false; }
  }

  const FEMALE_POOL = ['ai:piper:ngoclan', 'ai:piper:minhanh', 'ai:piper:thuha', 'ai:piper:yennhi'];
  const MALE_POOL = ['ai:piper:quanghuy', 'ai:piper:tramvang'];

  function resolveAiVoice(voiceKey, cat = '') {
    let def = AI_VOICES.find(v => v.key === voiceKey) || AI_VOICES[0];
    if (def.voice === 'piper:duo') {
      let targetKey;
      if (cat === 'vip' || cat === 'golden') {
        targetKey = MALE_POOL[duoTurn++ % MALE_POOL.length];
      } else {
        const useMale = (duoTurn % 3 === 2);
        targetKey = useMale ? MALE_POOL[Math.floor(duoTurn / 3) % MALE_POOL.length] : FEMALE_POOL[duoTurn % FEMALE_POOL.length];
        duoTurn++;
      }
      def = AI_VOICES.find(v => v.key === targetKey) || def;
    } else if (def.voice === 'piper:female_mix') {
      const targetKey = FEMALE_POOL[duoTurn++ % FEMALE_POOL.length];
      def = AI_VOICES.find(v => v.key === targetKey) || def;
    } else if (def.voice === 'piper:male_mix') {
      const targetKey = MALE_POOL[duoTurn++ % MALE_POOL.length];
      def = AI_VOICES.find(v => v.key === targetKey) || def;
    }
    return def;
  }

  function playCustomVoice(slot, onDone) {
    const rec = customMeta[slot];
    if (rec?.url) return playVoiceUrl(rec.url, () => onDone && onDone(true));
    const extUrl = (CFG.voiceUrls && CFG.voiceUrls[slot] || '').trim();
    if (extUrl && /^https?:\/\//i.test(extUrl)) {
      const apiProxy = apiUrl('/api/audio-proxy');
      const proxied = apiProxy ? apiProxy + '?url=' + encodeURIComponent(extUrl) : extUrl;
      return playVoiceUrl(proxied, ok => onDone && onDone(ok));
    }
    return false;
  }

  function hasCustomVoice(slot) {
    return !!(customMeta[slot]?.url || (CFG.voiceUrls && (CFG.voiceUrls[slot] || '').trim()));
  }

  async function playAiTts(text, voiceKey, rate, pitch, onDone, cat = '', forceAudition = false) {
    if (isCtrlMuted(forceAudition)) { if (onDone) setTimeout(() => onDone(true), 200); return true; }
    voiceGen++;
    const myGen = voiceGen;
    const def = resolveAiVoice(voiceKey, cat);
    const r = clamp((rate || 1.02) * def.rMul, 0.72, 1.5);
    const p = clamp((pitch || 1.0) * def.pMul, 0.75, 1.35);
    const playOpts = { gen: myGen, forceAudition, warm: def.warm ?? 2.2, rev: def.rev ?? 0.05, playbackRate: def.voice === 'google:vi' ? r : 1 };

    // 1. Ưu tiên gọi Studio AI TTS trực tiếp qua WebSocket Bridge (chạy ngay trên GitHub Pages & TikTok LIVE Studio!)
    if (typeof Bridge !== 'undefined' && Bridge.connected && Bridge.requestTts) {
      const res = await Bridge.requestTts({ text, voice: def.voice, rate: r, pitch: p });
      if (myGen !== voiceGen) return true; // Đã có câu mới đè lên → bỏ qua, không bao giờ phát chồng!
      if (res && res.buf && res.buf.byteLength > 256) {
        const ok = await playVoiceBuffer(res.buf, onDone, Object.assign({}, playOpts, { mime: res.mime }));
        if (ok) return true;
      }
    }

    // 2. Fallback gọi HTTP /api/tts qua server.py (local hoặc Server API URL)
    const base = apiUrl('/api/tts');
    if (!base) return false;
    const url = `${base}?voice=${encodeURIComponent(def.voice)}&rate=${r.toFixed(2)}&pitch=${p.toFixed(2)}&text=${encodeURIComponent(text)}`;
    try {
      const resp = await fetch(url);
      if (myGen !== voiceGen) return true;
      if (!resp.ok) return false;
      const mime = resp.headers.get('Content-Type') || 'audio/wav';
      const ab = await resp.arrayBuffer();
      if (myGen !== voiceGen) return true;
      if (!ab || ab.byteLength < 256) return false;
      return await playVoiceBuffer(ab, onDone, Object.assign({}, playOpts, { mime }));
    } catch (e) { return false; }
  }

  async function playExternalTts(text, rate, onDone) {
    try {
      if (CFG.voiceEngine === 'fpt' && (CFG.extTtsKey || '').trim()) {
        const fptApi = apiUrl('/api/fpt-tts');
        if (!fptApi) return false;
        const speed = clamp(Math.round((rate - 1.0) * 5), -3, 3);
        const resp = await fetch(fptApi, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: CFG.extTtsKey.trim(), voice: CFG.extTtsVoice || 'banmai', speed, text })
        });
        if (!resp.ok) return false;
        const blob = await resp.blob();
        if (!blob || blob.size < 200) return false;
        const bUrl = URL.createObjectURL(blob);
        return playVoiceUrl(bUrl, ok => { try { URL.revokeObjectURL(bUrl); } catch (e) { } if (onDone) onDone(ok); });
      }
      if (CFG.voiceEngine === 'custom_url' && (CFG.extTtsUrl || '').trim()) {
        const raw = CFG.extTtsUrl.trim().replace(/\{text\}/g, encodeURIComponent(text));
        const apiProxy = apiUrl('/api/audio-proxy');
        const proxied = apiProxy ? apiProxy + '?url=' + encodeURIComponent(raw) : raw;
        return playVoiceUrl(proxied, ok => onDone && onDone(ok));
      }
    } catch (e) { }
    return false;
  }

  /* ---------- Tiếng nổ pháo hoa (đa phong cách + file ngoài) ---------- */
  function boom(size = 0.6, pan = 0) {
    if (!ready) return; const t = ctx.currentTime;
    if (t - lastBoom < 0.045 || activeBooms > 12) return; lastBoom = t; activeBooms++; setTimeout(() => activeBooms--, 1400);
    if (playCustomBuffer('sfx_firework', pan, clamp(0.45 + size * 0.55, 0.3, 1), rand(0.92, 1.08))) return;

    const style = CFG.sfxFirework || 'classic', v = randi(0, 4), o = out(pan, 0.25 + size * 0.35);
    if (style === 'cannon') {
      const s = nsrc(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(360 + size * 700, t); lp.frequency.exponentialRampToValueAtTime(48, t + 1.1);
      const g = ctx.createGain(); env(g, t, 0.55 + size * 0.65, 0.005, 1.1 + size); s.connect(lp); lp.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + 2.5);
      osc(t, 52, 22, 'sine', 0.8 + size * 0.5, 0.008, 0.75, o);
    } else if (style === 'crystal') {
      const base = [72, 74, 76, 79, 81][v];
      [0, 7, 12, 19].forEach((iv, i) => osc(t + i * 0.02, midi(base + iv), midi(base + iv), 'sine', 0.14 + size * 0.08, 0.004, 1.1, o));
      const s = nsrc(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3800;
      const g = ctx.createGain(); env(g, t, 0.14 + size * 0.15, 0.005, 0.45); s.connect(hp); hp.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + 0.6);
    } else if (style === 'retro') {
      osc(t, 520 + v * 60, 75, 'square', 0.18 + size * 0.12, 0.004, 0.28 + size * 0.15, o);
      osc(t + 0.03, 280, 55, 'sawtooth', 0.16, 0.005, 0.32, o);
    } else if (style === 'drum') {
      osc(t, 145 + v * 10, 44, 'triangle', 0.75 + size * 0.4, 0.004, 0.5, o);
      const s = nsrc(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.4;
      const g = ctx.createGain(); env(g, t, 0.35 + size * 0.3, 0.003, 0.22); s.connect(bp); bp.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + 0.35);
    } else {
      const s = nsrc(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(500 + size * 1500 + v * 280, t); lp.frequency.exponentialRampToValueAtTime(80, t + 0.6 + size);
      const g = ctx.createGain(); env(g, t, 0.35 + size * 0.6, 0.006, 0.7 + size * 1.3);
      s.connect(lp); lp.connect(g); g.connect(o); s.start(t, Math.random() * 1.2); s.stop(t + 2.4);
      osc(t, 62 + v * 14, 28, 'sine', 0.45 + size * 0.7, 0.01, 0.4 + size * 0.35, o);
    }
  }

  /* ---------- Âm thanh riêng cho từng sự kiện game ---------- */
  function playEvent(kind, pan = 0) {
    if (!ready) return;
    const now = ctx.currentTime;
    const cd = kind === 'like' ? 0.09 : kind === 'comment' ? 0.12 : 0.18;
    if (now - (lastEvt[kind] || 0) < cd) return;
    lastEvt[kind] = now;

    const meta = SFX_CATALOG.find(x => x.key === kind);
    if (!meta) return;
    const style = CFG[meta.cfg];
    if (style === 'off') return;
    if (playCustomBuffer(meta.slot, pan, 0.85, kind === 'like' ? rand(0.95, 1.15) : 1)) return;

    const o = out(pan, 0.28);
    if (kind === 'comment') {
      if (style === 'pop') osc(now, 420, 860, 'sine', 0.18, 0.004, 0.09, o);
      else if (style === 'type') { osc(now, 1050, 520, 'triangle', 0.24, 0.002, 0.06, o); osc(now + 0.045, 780, 480, 'triangle', 0.15, 0.002, 0.05, o); }
      else if (style === 'bell') { const m = pick([79, 81, 84, 86, 88]); osc(now, midi(m), midi(m), 'sine', 0.16, 0.004, 0.55, o); osc(now, midi(m + 12), midi(m + 12), 'sine', 0.06, 0.004, 0.3, o); }
      else if (style === 'boing') { const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.setValueAtTime(190, now); b.frequency.exponentialRampToValueAtTime(540, now + 0.11); b.frequency.exponentialRampToValueAtTime(320, now + 0.24); const g = ctx.createGain(); env(g, now, 0.22, 0.005, 0.26); b.connect(g); g.connect(o); b.start(now); b.stop(now + 0.3); }
    } else if (kind === 'share') {
      if (style === 'fanfare') [67, 72, 76, 79].forEach((m, i) => osc(now + i * 0.07, midi(m), midi(m), 'triangle', 0.2, 0.008, 0.42, o));
      else if (style === 'chime') [79, 81, 84, 88, 91].forEach((m, i) => osc(now + i * 0.065, midi(m), midi(m), 'sine', 0.14, 0.005, 0.9, o));
      else if (style === 'coin') { osc(now, 987.77, 987.77, 'square', 0.12, 0.003, 0.08, o); osc(now + 0.075, 1318.5, 1318.5, 'square', 0.14, 0.003, 0.35, o); }
      else if (style === 'magic') [84, 88, 91, 96, 100].forEach((m, i) => osc(now + i * 0.045, midi(m), midi(m + 2), 'sine', 0.12, 0.004, 0.48, o));
    } else if (kind === 'like') {
      if (now - likeComboAt > 2.2) likeComboStep = 0; else likeComboStep = Math.min(12, likeComboStep + 1);
      likeComboAt = now;
      const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100];
      const f = midi(scale[likeComboStep]);
      if (style === 'heart') osc(now, f * 0.82, f * 1.12, 'sine', 0.16, 0.004, 0.11, o);
      else if (style === 'kalimba') { osc(now, f, f, 'triangle', 0.18, 0.003, 0.32, o); osc(now, f * 2, f * 2, 'sine', 0.05, 0.002, 0.14, o); }
      else if (style === 'bubble') osc(now, f * 0.65, f * 1.45, 'sine', 0.15, 0.003, 0.08, o);
    } else if (kind === 'giftSmall') {
      if (style === 'sparkle') [84, 86, 91, 93, 96].forEach((m, i) => osc(now + i * 0.045, midi(m), midi(m), 'sine', 0.15, 0.004, 0.55, o));
      else if (style === 'coins') [1318, 1568, 1975, 2093].forEach((f, i) => osc(now + i * 0.055, f, f, 'triangle', 0.14, 0.003, 0.22, o));
      else if (style === 'gong') { osc(now, 330, 315, 'triangle', 0.24, 0.004, 1.0, o); osc(now, 512, 495, 'sine', 0.14, 0.004, 0.85, o); }
      else if (style === 'levelup') [60, 64, 67, 72, 76].forEach((m, i) => osc(now + i * 0.06, midi(m), midi(m), 'square', 0.11, 0.004, 0.2, o));
    } else if (kind === 'giftVip') {
      if (style === 'imperial') {
        osc(now, 110, 65, 'triangle', 0.55, 0.008, 1.4, o);
        osc(now, 220, 212, 'sawtooth', 0.14, 0.01, 1.8, o);
        [72, 76, 79, 84].forEach((m, i) => osc(now + 0.12 + i * 0.08, midi(m), midi(m), 'triangle', 0.2, 0.01, 0.9, o));
      } else if (style === 'epic') {
        [48, 55, 60, 64].forEach(m => osc(now, midi(m), midi(m), 'sawtooth', 0.12, 0.08, 1.4, o));
        osc(now + 0.25, 130, 34, 'sine', 0.75, 0.01, 0.9, o);
      } else if (style === 'dragon') { whoosh(2.2); thunder(); }
    } else if (kind === 'milestone') {
      if (style === 'magic') { chime(); [76, 81, 88, 93].forEach((m, i) => osc(now + 0.1 + i * 0.06, midi(m), midi(m), 'triangle', 0.15, 0.005, 0.8, o)); }
      else if (style === 'cheer') { chime(); cheer(2.6, 0.2); }
      else if (style === 'gong') { osc(now, 140, 90, 'triangle', 0.5, 0.006, 1.5, o); osc(now, 310, 295, 'sine', 0.22, 0.006, 1.4, o); }
    }
  }

  /* ---------- Hiệu ứng âm thanh mở đầu cho từng kiểu Voice MC AI ---------- */
  function getVoicePreset(styleKey) {
    return VOICE_STYLES.find(v => v.key === styleKey) || VOICE_STYLES[0];
  }
  function playVoiceCue(styleKey) {
    if (!ready) return;
    const p = getVoicePreset(styleKey), t = ctx.currentTime, o = out(0, 0.22);
    if (p.cue === 'horn') [67, 72, 79].forEach((m, i) => osc(t + i * 0.06, midi(m), midi(m), 'sawtooth', 0.11, 0.01, 0.24, o));
    else if (p.cue === 'squeak') { osc(t, 880, 1760, 'sine', 0.16, 0.004, 0.08, o); osc(t + 0.07, 1100, 2100, 'sine', 0.14, 0.004, 0.09, o); }
    else if (p.cue === 'gong') { osc(t, 125, 78, 'triangle', 0.42, 0.006, 1.1, o); osc(t, 260, 245, 'sine', 0.15, 0.006, 0.9, o); }
    else if (p.cue === 'robot') { [660, 880, 1320].forEach((f, i) => osc(t + i * 0.045, f, f, 'square', 0.09, 0.002, 0.04, o)); }
    else if (p.cue === 'mystic') { [69, 76, 81].forEach((m, i) => osc(t + i * 0.09, midi(m), midi(m) * 0.97, 'sine', 0.12, 0.04, 0.9, o)); }
    else if (p.cue === 'boing') { osc(t, 220, 640, 'sine', 0.2, 0.005, 0.16, o); }
    else if (p.cue === 'radio') { osc(t, 1000, 1000, 'sine', 0.14, 0.002, 0.06, o); osc(t + 0.11, 1000, 1000, 'sine', 0.14, 0.002, 0.06, o); osc(t + 0.22, 1500, 1500, 'sine', 0.16, 0.002, 0.12, o); }
  }

  function launch(pan = 0, dur = 1.4) {
    if (!ready) return; const t = ctx.currentTime; if (t - lastLaunch < 0.06) return; lastLaunch = t;
    const o = out(pan, 0.12), s = nsrc(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(1400, t); bp.frequency.linearRampToValueAtTime(4800, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    if (Math.random() < 0.45) {
      const w = ctx.createOscillator(); w.type = 'sine';
      w.frequency.setValueAtTime(rand(850, 1150), t); w.frequency.exponentialRampToValueAtTime(rand(2400, 3300), t + dur * 0.92);
      const wg = ctx.createGain(); wg.gain.setValueAtTime(0.0001, t); wg.gain.exponentialRampToValueAtTime(0.04, t + 0.12); wg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      w.connect(wg); wg.connect(o); w.start(t); w.stop(t + dur + 0.05);
    }
  }
  function crackle(dur = 1.2, pan = 0, n = 34) {
    if (!ready) return; const now = ctx.currentTime; if (now - lastCrackle < 0.25) return; lastCrackle = now;
    const t0 = now + 0.12, o = out(pan, 0.2), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400; hp.connect(o);
    for (let i = 0; i < n; i++) {
      const t = t0 + Math.random() * dur, s = nsrc(), g = ctx.createGain();
      env(g, t, 0.05 + Math.random() * 0.22, 0.002, 0.03); s.connect(g); g.connect(hp); s.start(t, Math.random() * 1.5); s.stop(t + 0.06);
    }
  }
  function hiss(dur = 3, pan = 0, vol = 0.1) {
    if (!ready) return; const t = ctx.currentTime, o = out(pan, 0.15), s = nsrc(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.25); g.gain.setValueAtTime(vol, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.loop = true; s.connect(hp); hp.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.1);
  }
  function thunder() {
    if (!ready) return; const t = ctx.currentTime, o = out(0, 0.6), s = nsrc(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(70, t + 3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.0, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.4); g.gain.exponentialRampToValueAtTime(0.6, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    s.loop = true; s.connect(lp); lp.connect(g); g.connect(o); s.start(t); s.stop(t + 3.4);
  }
  function cheer(dur = 3.5, vol = 0.22) {
    if (!ready) return; const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = out(rand(-0.6, 0.6), 0.3), s = nsrc(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rand(700, 2200); bp.Q.value = 0.6;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.5 + i * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.loop = true; s.connect(bp); bp.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + dur + 0.1);
    }
    for (let i = 0; i < 6; i++) {
      const st = t + rand(0.1, 1.2), w = ctx.createOscillator(); w.type = 'triangle';
      w.frequency.setValueAtTime(rand(350, 520), st); w.frequency.exponentialRampToValueAtTime(rand(600, 900), st + 0.6);
      const g = ctx.createGain(); env(g, st, 0.025, 0.1, 0.9); w.connect(g); g.connect(out(rand(-1, 1), 0.4)); w.start(st); w.stop(st + 1.2);
    }
  }
  function chime() {
    if (!ready) return; const t = ctx.currentTime;
    [84, 86, 91, 93, 96].forEach((m, i) => osc(t + i * 0.08, midi(m), midi(m), 'sine', 0.12, 0.005, 1.2, out(0, 0.5)));
  }
  function whoosh(dur = 2) {
    if (!ready) return; const t = ctx.currentTime, s = nsrc(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2200, t + dur * 0.6); bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.loop = true; s.connect(bp); bp.connect(g); g.connect(out(0, 0.4)); s.start(t); s.stop(t + dur + 0.1);
  }

  /* ===== Nhạc nền: 4 phong cách tự phối (Tết ngũ cung / Chill Lofi / EDM 128bpm / Trống Hội Lân) + MP3 riêng ===== */
  const MEL = [67, 69, 72, 0, 69, 67, 65, 67, 72, 0, 74, 72, 69, 0, 67, 0, 65, 67, 69, 72, 74, 0, 72, 69, 67, 0, 65, 62, 60, 0, 0, 0,
    72, 74, 77, 0, 74, 72, 69, 72, 79, 0, 77, 74, 72, 0, 74, 0, 69, 72, 74, 77, 79, 77, 74, 72, 74, 0, 72, 69, 72, 0, 0, 0];
  const CH = [[48, 0], [53, 0], [57, 1], [55, 0], [48, 0], [53, 0], [50, 1], [48, 0]];
  const Music = {
    override: null, timer: null, next: 0, step: 0, mp3: null, mp3src: null, echo: null,
    activeStyle() { return this.override || CFG.bgmStyle || 'tet'; },
    start() {
      if (this.timer) return;
      const d = ctx.createDelay(1); d.delayTime.value = 0.32; const fb = ctx.createGain(); fb.gain.value = 0.28;
      const wet = ctx.createGain(); wet.gain.value = 0.35; d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(bgmG); this.echo = d;
      this.next = ctx.currentTime + 0.15;
      this.timer = setInterval(() => this.tick(), 50);
    },
    tick() {
      if (!ready || ctx.state !== 'running') return;
      if (this.mp3 && !this.mp3.paused) return;
      const st = this.activeStyle();
      const spb = st === 'edm' ? 60 / 128 / 4 : st === 'fest' ? 60 / 118 / 2 : st === 'lofi' ? 60 / 74 / 2 : 60 / 92 / 2;
      if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
      while (this.next < ctx.currentTime + 0.3) { this.play(this.step, this.next, st); this.next += spb; this.step++; }
    },
    setMode(m) { this.override = (m === 'edm') ? 'edm' : null; this.step = 0; },
    tone(t, f, type, peak, a, d, dest, bend) {
      const o = ctx.createOscillator(); o.type = type;
      if (bend) { o.frequency.setValueAtTime(f * bend, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09); } else o.frequency.setValueAtTime(f, t);
      const g = ctx.createGain(); env(g, t, peak, a, d); o.connect(g); g.connect(dest || bgmG); o.start(t); o.stop(t + a + d + 0.05); return g;
    },
    pluck(t, m, v = 1) {
      const f = midi(m), bend = Math.random() < 0.3 ? 0.94 : 0;
      const g = this.tone(t, f, 'triangle', 0.14 * v, 0.004, 0.9, bgmG, bend);
      g.connect(this.echo);
      this.tone(t, f * 2, 'sine', 0.04 * v, 0.003, 0.4);
    },
    kick(t, p = 1) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); const g = ctx.createGain(); env(g, t, 0.55 * p, 0.003, 0.3); o.connect(g); g.connect(bgmG); o.start(t); o.stop(t + 0.4); },
    tom(t, f, p) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.25); const g = ctx.createGain(); env(g, t, p, 0.004, 0.35); o.connect(g); g.connect(bgmG); o.start(t); o.stop(t + 0.45); },
    noiseHit(t, f, type, p, d) { const s = nsrc(), fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ctx.createGain(); env(g, t, p, 0.002, d); s.connect(fl); fl.connect(g); g.connect(bgmG); s.start(t, Math.random()); s.stop(t + d + 0.05); },
    pad(t, root, minor, dur, vol) {
      [0, minor ? 3 : 4, 7, 12].forEach(iv => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(root + 12 + iv); o.detune.value = rand(-8, 8);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.4); g.gain.setValueAtTime(vol, t + dur - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(lp); lp.connect(g); g.connect(bgmG); o.start(t); o.stop(t + dur + 0.05);
      });
    },
    play(step, t, st) {
      if (st === 'lofi') {
        const s = step % 64, bar = (s / 8) | 0, [root, minor] = CH[bar];
        if (s % 8 === 0) { this.pad(t, root, minor, 60 / 74 * 4, 0.022); this.kick(t, 0.45); }
        if (s % 8 === 4) this.noiseHit(t, 1200, 'lowpass', 0.09, 0.08);
        if (s % 4 === 2) { const m = MEL[s]; if (m) this.tone(t, midi(m), 'sine', 0.11, 0.01, 0.9, this.echo); }
      } else if (st === 'fest') {
        const s = step % 64, bar = (s / 8) | 0, [root] = CH[bar], b = s % 8;
        if (b === 0 || b === 3 || b === 6) this.tom(t, 125, 0.38);
        if (b === 2 || b === 5 || b === 7) this.noiseHit(t, 3600, 'highpass', 0.11, 0.06);
        if (b === 0) this.tone(t, midi(root - 12), 'triangle', 0.24, 0.008, 0.7);
        const m = MEL[s]; if (m) this.pluck(t, m + 12, 0.95);
      } else if (st === 'tet') {
        const s = step % 64, bar = (s / 8) | 0, [root, minor] = CH[bar];
        if (s % 8 === 0) { this.pad(t, root, minor, 60 / 92 * 4, 0.018); this.tone(t, midi(root - 12), 'sine', 0.22, 0.01, 1.2); this.tom(t, 110, 0.3); }
        if (s % 8 === 4) { this.tone(t, midi(root - 5), 'sine', 0.14, 0.01, 0.8); this.tom(t, 150, 0.16); }
        if (s % 2 === 1) this.noiseHit(t, 3200, 'bandpass', 0.05, 0.04);
        const m = MEL[s]; if (m) this.pluck(t, m, 1);
      } else {
        const s = step % 128, bar = ((s / 16) | 0) % 8, [root, minor] = CH[bar], b = s % 16;
        if (b % 4 === 0) this.kick(t);
        if (b === 4 || b === 12) this.noiseHit(t, 1500, 'bandpass', 0.28, 0.16);
        if (b % 2 === 1) this.noiseHit(t, 8000, 'highpass', b % 4 === 2 ? 0.07 : 0.035, 0.05);
        if (b % 4 === 2) this.tone(t, midi(root - 12), 'sawtooth', 0.12, 0.005, 0.18);
        if (b === 0) this.pad(t, root, minor, 60 / 128 * 4, 0.03);
        if (b % 2 === 0) { const m = MEL[(s / 2 | 0) % 64]; if (m) this.pluck(t, m + 12, 0.75); }
      }
    }
  };

  function attachBgmUrl(url) {
    if (!ready || !url) return;
    clearMp3();
    const a = new Audio(url); a.loop = true; a.crossOrigin = 'anonymous';
    Music.mp3src = ctx.createMediaElementSource(a); Music.mp3src.connect(bgmG); Music.mp3 = a; a.play().catch(() => { });
  }
  function loadMp3(file) { return setCustomClip('bgm', file); }
  function clearMp3() { if (Music.mp3) { Music.mp3.pause(); try { Music.mp3src.disconnect(); } catch (e) { } Music.mp3 = null; Music.mp3src = null; } }

  return {
    init, hydrate, boom, launch, crackle, hiss, thunder, cheer, chime, whoosh,
    playEvent, playVoiceCue, getVoicePreset, setCustomClip, clearCustomClip, getClipName, playCustomVoice, hasCustomVoice, playAiTts, playExternalTts, stopVoice, setLiveStageActive, isCtrlMuted, onClipsChange,
    setVolumes, duck, loadMp3, clearMp3, setMode: m => Music.setMode(m),
    SFX_CATALOG, VOICE_STYLES, VOICE_SLOTS, AI_VOICES, FPT_VOICES,
    get ready() { return ready; }
  };
})();
