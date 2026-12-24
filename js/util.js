'use strict';
/* ===== Hằng số sân khấu (toạ độ logic 540x960 = 9:16) ===== */
const W = 540, H = 960;
const HORIZON = H * 0.72, SHORE = H * 0.875, FEET = H * 0.905;
const TAU = Math.PI * 2;
const FONT = '"Be Vietnam Pro","Segoe UI",Arial,sans-serif';

const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function hash(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgba(h, a) { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; }
function rgbHex(r, g, b) { return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); }
function stripVN(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); }
function truncate(s, n) { const a = [...String(s)]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); }
function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim() || 'Ẩn danh'; }

const COLORS = { do: '#ff3b3b', cam: '#ff8a1f', vang: '#ffd23f', vangkim: '#ffc93c', xanh: '#3dff7a', xanhla: '#3dff7a', xanhduong: '#3fa9ff', xanhngoc: '#2ef2d0', tim: '#b25bff', hong: '#ff5fb4', trang: '#ffffff', bac: '#dfe8ff' };
const PALETTE = ['#ff3b3b', '#ff8a1f', '#ffd23f', '#3dff7a', '#3fa9ff', '#2ef2d0', '#b25bff', '#ff5fb4', '#ffffff', '#ffc93c'];
const RAINBOW = ['#ff3b3b', '#ff8a1f', '#ffd23f', '#3dff7a', '#2ef2d0', '#3fa9ff', '#b25bff', '#ff5fb4'];
const GOLD = '#ffd27a';

/* ===== Chất lượng / chống lag ===== */
const QUAL = {
  light:    { scale: 1.0, cap: 900,  strips: 1,  chibis: 8,  petals: 16, rockets: 10, bloom: 0,   n: 0.5 },
  balanced: { scale: 1.5, cap: 2600, strips: 14, chibis: 12, petals: 30, rockets: 18, bloom: 0.5, n: 1 },
  ultra:    { scale: 2.0, cap: 5200, strips: 28, chibis: 16, petals: 48, rockets: 28, bloom: 0.8, n: 1.5 }
};

/* ===== Cấu hình ===== */
const DEFAULT_CFG = {
  theme: 'hoankiem', quality: 'balanced', preset: 'normal', maxLanterns: 18, levelBase: 300, spotlight: 12,
  idleShow: true, minigame: true, lockOnVip: true, priorityJump: true,
  volMaster: 85, volSfx: 80, volBgm: 35, volVoice: 95,
  bgmStyle: 'tet',
  sfxFirework: 'classic', sfxComment: 'pop', sfxShare: 'fanfare', sfxLike: 'heart',
  sfxGiftSmall: 'sparkle', sfxGiftVip: 'imperial', sfxMilestone: 'magic',
  tts: true, ttsRate: 1.15, ttsPitch: 1.0, voiceStyle: 'normal', voiceMode: 'replace',
  voiceEngine: 'auto', voice: 'ai:vi-VN-HoaiMyNeural',
  extTtsKey: '', extTtsVoice: 'banmai', extTtsUrl: '', voiceUrls: {},
  joinVoice: true, idleVoice: true,
  textFwMode: 'smart', textFwKw: 'chúc, tết, an khang, tài lộc, yêu, vui, năm mới, phát tài, vạn sự, bình an, hạnh phúc, 2027, ước, giàu',
  showToast: true, shake: true, showTop: true, showNames: true, showCaption: true, showGiftBar: true, showCountdown: true, showFps: false,
  tiktokSafe: false, showSafeGuide: false, obsFit: 'contain', apiBase: '', remoteSync: true, muteControlAudio: false,
  wsUrl: 'ws://127.0.0.1:21213', autoConnect: true, username: '', signKey: '', roomId: '',
  lanternKw: '', banned: 'đm,dm,đmm,vcl,vl,địt,lồn,cặc,buồi,óc chó,súc vật,ngu như', maxWish: 26,
  thankTpl: 'Cảm ơn {name}, chúc mừng năm mới!', autoSim: false, simRate: 45,
  commentUserGoal: 5, commentRoomGoal: 25, timelineShows: true, autoSyncGifts: true,
  giftMap: {}, giftBarIds: [5655, 5487, 5879, 5659, 11046],
  giftBarSlots: [
    { id: 5655,  label: 'PHÁO CÚC',       show: true },
    { id: 5487,  label: 'PHÁO TRÁI TIM',  show: true },
    { id: 5879,  label: 'PHÁO LIỄU VÀNG', show: true },
    { id: 5659,  label: 'PHÁO VẼ TÊN',    show: true },
    { id: 11046, label: 'ĐẠI TIỆC 30S',   show: true }
  ],
  giftTiers: [
    { key: 'c1',    min: 1,   name: 'Pháo Thăng Thiên / Cúc' },
    { key: 'c5',    min: 5,   name: 'Trái Tim + Avatar + Chữ Lửa' },
    { key: 'c20',   min: 20,  name: 'Thác Lửa + Chong Chóng AVT' },
    { key: 'c50',   min: 50,  name: 'Dải Băng Ngân Hà + Vương Miện' },
    { key: 'c99',   min: 99,  name: 'Rồng Lửa → Sen Vàng + Trăng AVT' },
    { key: 'c199',  min: 199, name: 'Phượng Hoàng + Sấm Sét Tên' },
    { key: 'c300',  min: 300, name: 'Chòm Sao Đại Gia (Chân dung)' },
    { key: 'c1000', min: 500, name: 'Đại Tiệc 30s · Rồng Vàng VIP' }
  ]
};
const QS = new URLSearchParams(location.search);
const OBS = QS.has('obs');
const PHONE = QS.has('phone') || QS.has('mobile') || QS.has('live');
const STAGE_ONLY = OBS || PHONE;
const ALPHA = QS.get('alpha') === '1';
const FIT_QS = QS.get('fit') || '';
let CFG = Object.assign({}, DEFAULT_CFG);
(function loadCfg() {
  try { const s = localStorage.getItem('phaohoa_cfg_v1'); if (s && !QS.get('cfg')) Object.assign(CFG, JSON.parse(s)); } catch (e) { }
  const c = QS.get('cfg');
  if (c) { try { Object.assign(CFG, JSON.parse(decodeURIComponent(escape(atob(c))))); } catch (e) { console.warn('cfg param lỗi', e); } }
  if (QS.has('safe')) CFG.tiktokSafe = QS.get('safe') !== '0';
  if (FIT_QS && ['contain', 'cover', 'stretch'].includes(FIT_QS)) CFG.obsFit = FIT_QS;
  if (!QUAL[CFG.quality]) CFG.quality = 'balanced';
  if (OBS) CFG.autoSim = false;
})();
function isStaticHost() {
  if (!location.protocol.startsWith('http')) return true;
  const h = (location.hostname || '').toLowerCase();
  return h.endsWith('.github.io') || h.endsWith('.pages.dev') || h.endsWith('.netlify.app') || h.endsWith('.vercel.app');
}
function apiUrl(path) {
  const custom = (CFG.apiBase || '').trim().replace(/\/+$/, '');
  if (custom) return custom + path;
  if (isStaticHost()) return '';
  return path;
}
const CLIENT_ID = 'c_' + Math.random().toString(36).slice(2, 9);
const OBS_CH = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('phaohoa_obs_sync_v1') : null;
let _saveSyncTimer = null;
function saveCfg(immediate = true) {
  try { localStorage.setItem('phaohoa_cfg_v1', JSON.stringify(CFG)); } catch (e) { }
  if (STAGE_ONLY) return;
  const push = () => {
    const mid = CLIENT_ID + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    if (OBS_CH) { try { OBS_CH.postMessage({ type: 'cfg', from: CLIENT_ID, mid, cfg: CFG }); } catch (e) { } }
    if (typeof Bridge !== 'undefined' && Bridge.sendSyncCfg) Bridge.sendSyncCfg(CFG, mid);
  };
  clearTimeout(_saveSyncTimer);
  if (immediate) push();
  else _saveSyncTimer = setTimeout(push, 120);
}
function broadcastRemote(cmd, payload = {}) {
  if (STAGE_ONLY || !CFG.remoteSync) return;
  const mid = CLIENT_ID + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  if (OBS_CH) { try { OBS_CH.postMessage({ type: 'remote', from: CLIENT_ID, mid, cmd, payload }); } catch (e) { } }
  if (typeof Bridge !== 'undefined' && Bridge.sendRemote) Bridge.sendRemote(cmd, payload, mid);
}
function cfgParam() { const o = Object.assign({}, CFG); delete o.autoSim; delete o.simRate; return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
function obsUrl(alpha) {
  const base = location.href.split('?')[0].split('#')[0];
  const fit = CFG.obsFit && CFG.obsFit !== 'contain' ? '&fit=' + encodeURIComponent(CFG.obsFit) : '';
  const safe = CFG.tiktokSafe ? '&safe=1' : '';
  return base + '?obs=1' + (alpha ? '&alpha=1' : '') + fit + safe + '&cfg=' + encodeURIComponent(cfgParam());
}
function phoneUrl(fitMode) {
  const base = location.href.split('?')[0].split('#')[0];
  const fit = fitMode || CFG.obsFit || 'cover';
  const safe = CFG.tiktokSafe ? '&safe=1' : '';
  return base + '?phone=1&fit=' + encodeURIComponent(fit) + safe + '&cfg=' + encodeURIComponent(cfgParam());
}

/* ===== Avatar: tạo avatar chữ cái + tải ảnh thật (cache bo tròn) ===== */
function makeInitialAvatar(name) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const h = hash(name) % 360;
  const gr = g.createLinearGradient(0, 0, 128, 128);
  gr.addColorStop(0, `hsl(${h},80%,60%)`); gr.addColorStop(1, `hsl(${(h + 60) % 360},85%,38%)`);
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(44, 36, 40, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.font = `900 62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(([...name.trim()][0] || '?').toUpperCase(), 64, 70);
  return c;
}
function roundAvatar(img) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 64, 64, 0, TAU); g.clip(); g.drawImage(img, 0, 0, 128, 128); return c;
}
function getAvatar(u) {
  if (u.avatarImg) return u.avatarImg;
  u.avatarImg = makeInitialAvatar(u.name); u.avatarClean = true;
  if (u.avatarUrl && !u._loading) {
    u._loading = true;
    const apiAvt = apiUrl('/api/avatar-proxy');
    const proxyUrl = apiAvt && /^https?:\/\//i.test(u.avatarUrl) ? apiAvt + '?url=' + encodeURIComponent(u.avatarUrl) : u.avatarUrl;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { const c = roundAvatar(im); try { c.getContext('2d').getImageData(0, 0, 1, 1); u.avatarClean = true; } catch (e) { u.avatarClean = false; } u.avatarImg = c; u.avatarEl = null; };
    im.onerror = () => { const im2 = new Image(); im2.onload = () => { u.avatarImg = roundAvatar(im2); u.avatarClean = false; u.avatarEl = null; }; im2.src = u.avatarUrl; };
    im.src = proxyUrl;
  }
  return u.avatarImg;
}
