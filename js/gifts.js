'use strict';
/* ===== Bộ Logo TikTok LIVE & Danh mục / API Quà TikTok (Gift ID, Xu, Icon SVG + Ảnh API thật, Mapping hiệu ứng) ===== */
const TikTokGifts = (() => {
  /* Logo thương hiệu TikTok LIVE (SVG data URI & inline) */
  const BRAND_SVG = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ttbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#141824"/><stop offset="100%" stop-color="#070a12"/></linearGradient>
    </defs>
    <rect width="40" height="40" rx="11" fill="url(#ttbg)"/>
    <path d="M23.5 9.5v13.2a5.8 5.8 0 1 1-4.2-5.55v3.5a2.4 2.4 0 1 0 1.4 2.2V8.2h2.8a6.7 6.7 0 0 0 6.2 5.6v3.1a9.5 9.5 0 0 1-6.2-2.2z" fill="#25F4EE" transform="translate(-1.3,-1)"/>
    <path d="M23.5 9.5v13.2a5.8 5.8 0 1 1-4.2-5.55v3.5a2.4 2.4 0 1 0 1.4 2.2V8.2h2.8a6.7 6.7 0 0 0 6.2 5.6v3.1a9.5 9.5 0 0 1-6.2-2.2z" fill="#FE2C55" transform="translate(1.3,1)"/>
    <path d="M23.5 9.5v13.2a5.8 5.8 0 1 1-4.2-5.55v3.5a2.4 2.4 0 1 0 1.4 2.2V8.2h2.8a6.7 6.7 0 0 0 6.2 5.6v3.1a9.5 9.5 0 0 1-6.2-2.2z" fill="#FFFFFF"/>
    <circle cx="31.5" cy="9.5" r="2.1" fill="#FFD23F"/>
    <path d="M31.5 5.5v1.6M31.5 11.9v1.6M27.5 9.5h1.6M33.9 9.5h1.6" stroke="#FFD23F" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;

  const FIREWORK_LOGO_SVG = `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="fwg" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff6b8"/><stop offset="45%" stop-color="#ff9a2e"/><stop offset="100%" stop-color="#b8142c" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="40" height="40" rx="11" fill="#180b18"/>
    <circle cx="20" cy="20" r="16" fill="url(#fwg)" opacity=".55"/>
    <g stroke-linecap="round" stroke-width="2">
      <line x1="20" y1="7" x2="20" y2="14" stroke="#ffd23f"/><line x1="20" y1="26" x2="20" y2="33" stroke="#ff5fb4"/>
      <line x1="7" y1="20" x2="14" y2="20" stroke="#25F4EE"/><line x1="26" y1="20" x2="33" y2="20" stroke="#ffd23f"/>
      <line x1="10.8" y1="10.8" x2="15.5" y2="15.5" stroke="#ff5fb4"/><line x1="24.5" y1="24.5" x2="29.2" y2="29.2" stroke="#25F4EE"/>
      <line x1="29.2" y1="10.8" x2="24.5" y2="15.5" stroke="#ffd23f"/><line x1="15.5" y1="24.5" x2="10.8" y2="29.2" stroke="#ff8a1f"/>
    </g>
    <circle cx="20" cy="20" r="4.2" fill="#fff7cc"/>
    <circle cx="20" cy="7" r="1.5" fill="#fff"/><circle cx="33" cy="20" r="1.5" fill="#fff"/><circle cx="10.8" cy="10.8" r="1.5" fill="#fff"/><circle cx="29.2" cy="29.2" r="1.5" fill="#fff"/>
  </svg>`;

  /* Icon SVG sắc nét riêng cho từng loại quà TikTok (hiển thị ngay cả khi offline) */
  const svgUri = body => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`);

  const ICONS = {
    rose: svgUri(`<defs><radialGradient id="g" cx="45%" cy="35%" r="60%"><stop offset="0%" stop-color="#ff85a8"/><stop offset="60%" stop-color="#e81d48"/><stop offset="100%" stop-color="#8a0624"/></radialGradient></defs><path d="M32 34v22" stroke="#27c46b" stroke-width="4" stroke-linecap="round"/><path d="M32 45c-9-1-13-6-13-11 7 0 12 3 13 11z" fill="#2bd67a"/><path d="M32 49c8-1 12-5 12-10-6 0-11 3-12 10z" fill="#1aa85c"/><circle cx="32" cy="24" r="15" fill="url(#g)"/><path d="M22 23c2-7 18-7 20 0-3 6-17 6-20 0z" fill="#ff547d" opacity=".8"/><path d="M27 21c2-4 8-4 10 0-2 4-8 4-10 0z" fill="#ffb8cc"/>`),
    tiktok: svgUri(`<rect x="6" y="6" width="52" height="52" rx="16" fill="#0d111a" stroke="#25F4EE" stroke-width="2"/><path d="M36 16v20a9 9 0 1 1-6.5-8.6v5.4a3.7 3.7 0 1 0 2.2 3.4V14h4.3a10 10 0 0 0 9.5 8.6v4.8A14.5 14.5 0 0 1 36 24z" fill="#25F4EE" transform="translate(-2,-1.5)"/><path d="M36 16v20a9 9 0 1 1-6.5-8.6v5.4a3.7 3.7 0 1 0 2.2 3.4V14h4.3a10 10 0 0 0 9.5 8.6v4.8A14.5 14.5 0 0 1 36 24z" fill="#FE2C55" transform="translate(2,1.5)"/><path d="M36 16v20a9 9 0 1 1-6.5-8.6v5.4a3.7 3.7 0 1 0 2.2 3.4V14h4.3a10 10 0 0 0 9.5 8.6v4.8A14.5 14.5 0 0 1 36 24z" fill="#fff"/>`),
    icecream: svgUri(`<polygon points="21,34 43,34 32,58" fill="#f0a848"/><path d="M24 38l14 4M26 45l10 3" stroke="#c97b24" stroke-width="2"/><circle cx="32" cy="24" r="12" fill="#ff85b3"/><circle cx="24" cy="30" r="8" fill="#ffd966"/><circle cx="40" cy="30" r="8" fill="#7be8ff"/><circle cx="32" cy="14" r="4" fill="#ff2e54"/>`),
    fingerheart: svgUri(`<defs><radialGradient id="h" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#ff99c8"/><stop offset="65%" stop-color="#fe2c55"/><stop offset="100%" stop-color="#a8082a"/></radialGradient></defs><path d="M32 28c-6-10-18-6-18 3 0 8 10 14 18 19 8-5 18-11 18-19 0-9-12-13-18-3z" fill="url(#h)"/><path d="M24 54c0-7 4-11 9-11h3c4 0 7 3 7 7v5H24z" fill="#ffd2b0"/><path d="M31 37l8 8" stroke="#f0a882" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="25" r="3" fill="#fff" opacity=".45"/>`),
    rosa: svgUri(`<circle cx="32" cy="32" r="24" fill="#3a0a24" stroke="#ff7eb6" stroke-width="2"/><path d="M32 16c9 0 16 7 16 16s-7 16-16 16-16-7-16-16 7-16 16-16z" fill="#ff3b78"/><path d="M32 21c6 0 11 5 11 11s-5 11-11 11-11-5-11-11 5-11 11-11z" fill="#ff8ab3"/><circle cx="32" cy="32" r="5" fill="#ffe08a"/>`),
    perfume: svgUri(`<rect x="26" y="10" width="12" height="8" rx="3" fill="#ffd23f"/><rect x="29" y="18" width="6" height="5" fill="#e6b022"/><rect x="16" y="23" width="32" height="31" rx="10" fill="#ff66a8" stroke="#ffd8ec" stroke-width="2.5"/><rect x="22" y="31" width="20" height="14" rx="4" fill="#fff0f6" opacity=".85"/><circle cx="32" cy="38" r="4" fill="#fe2c55"/>`),
    doughnut: svgUri(`<defs><radialGradient id="d" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffb8d9"/><stop offset="65%" stop-color="#ff4d94"/><stop offset="100%" stop-color="#d41e66"/></radialGradient></defs><circle cx="32" cy="34" r="22" fill="#e39c4b"/><circle cx="32" cy="31" r="21" fill="url(#d)"/><circle cx="32" cy="32" r="8" fill="#0d1713"/><rect x="20" y="19" width="6" height="2.6" rx="1.3" fill="#ffe066" transform="rotate(25 20 19)"/><rect x="38" y="18" width="6" height="2.6" rx="1.3" fill="#3ff6ff" transform="rotate(-30 38 18)"/><rect x="44" y="34" width="6" height="2.6" rx="1.3" fill="#fff" transform="rotate(40 44 34)"/><rect x="18" y="38" width="6" height="2.6" rx="1.3" fill="#6cff9b" transform="rotate(-20 18 38)"/>`),
    handheart: svgUri(`<circle cx="32" cy="32" r="24" fill="#2a0c26" stroke="#ffd27a" stroke-width="2"/><path d="M32 23c-5-8-15-5-15 3 0 8 9 14 15 19 6-5 15-11 15-19 0-8-10-11-15-3z" fill="#ff3b7a"/><path d="M32 27c-3-4-8-3-8 2 0 4 4 7 8 10 4-3 8-6 8-10 0-5-5-6-8-2z" fill="#ffd23f"/>`),
    crane: svgUri(`<defs><linearGradient id="c1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7df9ff"/><stop offset="100%" stop-color="#3b82f6"/></linearGradient></defs><polygon points="8,24 34,30 28,46" fill="#25F4EE"/><polygon points="56,16 34,30 42,46" fill="url(#c1)"/><polygon points="28,46 34,30 42,46 32,54" fill="#e0f7ff"/><polygon points="34,30 50,10 56,16" fill="#fff"/><circle cx="32" cy="34" r="3" fill="#ffd23f"/>`),
    cap: svgUri(`<ellipse cx="32" cy="44" rx="24" ry="8" fill="#1e40af"/><path d="M12 42c0-14 9-24 20-24s20 10 20 24z" fill="#3b82f6"/><path d="M12 42h40v4H12z" fill="#ffd23f"/><circle cx="32" cy="29" r="5" fill="#fff"/><path d="M30 29l2 2 3-4" stroke="#fe2c55" stroke-width="2" fill="none"/>`),
    sunglasses: svgUri(`<rect x="7" y="24" width="22" height="16" rx="7" fill="#18122b" stroke="#ffd23f" stroke-width="2.5"/><rect x="35" y="24" width="22" height="16" rx="7" fill="#18122b" stroke="#ffd23f" stroke-width="2.5"/><path d="M29 30h6" stroke="#ffd23f" stroke-width="3"/><path d="M12 28l6 8M40 28l6 8" stroke="#25F4EE" stroke-width="2" stroke-linecap="round"/>`),
    corgi: svgUri(`<polygon points="14,14 26,22 14,32" fill="#f59e0b"/><polygon points="50,14 38,22 50,32" fill="#f59e0b"/><circle cx="32" cy="35" r="18" fill="#fbbf24"/><ellipse cx="32" cy="40" rx="12" ry="10" fill="#fff7ed"/><circle cx="25" cy="33" r="2.6" fill="#1f2937"/><circle cx="39" cy="33" r="2.6" fill="#1f2937"/><ellipse cx="32" cy="39" rx="3.5" ry="2.5" fill="#1f2937"/><path d="M29 44q3 3 6 0" stroke="#ef4444" stroke-width="2" fill="none"/>`),
    moneygun: svgUri(`<rect x="10" y="20" width="38" height="18" rx="5" fill="#ef4444" stroke="#ffd23f" stroke-width="2"/><rect x="18" y="38" width="12" height="16" rx="3" fill="#b91c1c"/><rect x="44" y="14" width="14" height="9" rx="2" fill="#22c55e" transform="rotate(-12 44 14)"/><text x="29" y="33" font-size="12" font-weight="900" fill="#ffd23f" text-anchor="middle">$</text>`),
    galaxy: svgUri(`<defs><radialGradient id="gx" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff6cc"/><stop offset="35%" stop-color="#a855f7"/><stop offset="70%" stop-color="#2563eb"/><stop offset="100%" stop-color="#090418"/></radialGradient></defs><circle cx="32" cy="32" r="25" fill="url(#gx)"/><ellipse cx="32" cy="32" rx="25" ry="9" fill="none" stroke="#38bdf8" stroke-width="2.5" transform="rotate(-24 32 32)"/><ellipse cx="32" cy="32" rx="18" ry="6" fill="none" stroke="#f472b6" stroke-width="2" transform="rotate(24 32 32)"/><circle cx="32" cy="32" r="5" fill="#fff"/><circle cx="18" cy="18" r="2" fill="#ffd23f"/><circle cx="48" cy="22" r="2" fill="#25F4EE"/>`),
    fireworks: svgUri(`<circle cx="32" cy="32" r="24" fill="#1a0924"/><g stroke-linecap="round" stroke-width="3"><line x1="32" y1="10" x2="32" y2="20" stroke="#ffd23f"/><line x1="32" y1="44" x2="32" y2="54" stroke="#ff5fb4"/><line x1="10" y1="32" x2="20" y2="32" stroke="#25F4EE"/><line x1="44" y1="32" x2="54" y2="32" stroke="#ffd23f"/><line x1="16" y1="16" x2="24" y2="24" stroke="#ff8a1f"/><line x1="40" y1="40" x2="48" y2="48" stroke="#3dff7a"/><line x1="48" y1="16" x2="40" y2="24" stroke="#ff5fb4"/><line x1="24" y1="40" x2="16" y2="48" stroke="#25F4EE"/></g><circle cx="32" cy="32" r="6" fill="#fff"/>`),
    whale: svgUri(`<circle cx="32" cy="32" r="24" fill="#0c2444"/><path d="M12 36c0-11 9-18 22-18 11 0 18 6 18 15 0 7-6 12-16 12H20c-5 0-8-4-8-9z" fill="#38bdf8"/><path d="M18 40c8 2 18 2 26-2-2 5-8 7-16 7-5 0-8-2-10-5z" fill="#e0f2fe"/><circle cx="42" cy="29" r="2.2" fill="#0f172a"/><path d="M30 17c-2-5-6-6-8-4M30 17c2-5 6-6 8-4" stroke="#7dd3fc" stroke-width="2" fill="none" stroke-linecap="round"/>`),
    lion: svgUri(`<defs><radialGradient id="ln" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#fde047"/><stop offset="65%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#9a3412"/></radialGradient></defs><circle cx="32" cy="32" r="25" fill="#b45309" stroke="#fde047" stroke-width="2.5"/><circle cx="32" cy="33" r="17" fill="url(#ln)"/><polygon points="22,12 27,20 32,10 37,20 42,12 40,22 24,22" fill="#fff099"/><circle cx="26" cy="31" r="2.5" fill="#1c1917"/><circle cx="38" cy="31" r="2.5" fill="#1c1917"/><polygon points="29,36 35,36 32,40" fill="#7c2d12"/><path d="M27 42q5 4 10 0" stroke="#7c2d12" stroke-width="2" fill="none"/>`),
    universe: svgUri(`<defs><linearGradient id="uv" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#25F4EE"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#FE2C55"/></linearGradient></defs><circle cx="32" cy="32" r="25" fill="#0b061d" stroke="url(#uv)" stroke-width="3"/><circle cx="32" cy="32" r="13" fill="url(#uv)"/><ellipse cx="32" cy="32" rx="24" ry="8" fill="none" stroke="#ffd23f" stroke-width="2.5" transform="rotate(-20 32 32)"/><circle cx="17" cy="18" r="2.5" fill="#fff"/><circle cx="48" cy="46" r="2.5" fill="#25F4EE"/>`)
  };

  /* Các kịch bản pháo có thể gán cho từng món quà */
  const EFFECTS = [
    { key: 'auto', label: 'Tự động theo xu' },
    { key: 'c1', label: 'Pháo Thăng Thiên / Cúc (1 xu)' },
    { key: 'c5', label: 'Trái Tim + Avatar + Chữ Hạt Lửa (5 xu)' },
    { key: 'c20', label: 'Thác Lửa + Chong Chóng Avatar (20 xu)' },
    { key: 'c50', label: 'Dải Băng Ngân Hà + Vương Miện (50 xu)' },
    { key: 'c99', label: 'Rồng Lửa → Sen Vàng + Trăng Avatar (99 xu)' },
    { key: 'c199', label: 'Phượng Hoàng + Sấm Sét Khắc Tên (199 xu)' },
    { key: 'c300', label: 'Chòm Sao Đại Gia + Chân Dung Hạt (300 xu)' },
    { key: 'c1000', label: 'Đại Tiệc 30s · 4 Đợt · Rồng Vàng (1000+ xu)' },
    { key: 'sketch', label: 'Pháo Phác Họa Ảnh Avatar + Tên 3D' },
    { key: 'rain', label: 'Mưa Avatar Tri Ân' }
  ];

  /* Danh mục quà TikTok LIVE chính thức (100% Gift ID & giá xu đối chiếu trực tiếp từ TikTok Webcast API) */
  const DEFAULT_CATALOG = [
    { id: 5655, en: 'Rose', vi: 'Hoa hồng', coins: 1, iconKey: 'rose', label: 'PHÁO CÚC' },
    { id: 5269, en: 'TikTok', vi: 'TikTok', coins: 1, iconKey: 'tiktok', label: 'PHÁO TIKTOK' },
    { id: 5827, en: 'Ice Cream Cone', vi: 'Kem ốc quế', coins: 1, iconKey: 'icecream', label: 'PHÁO KEM' },
    { id: 5487, en: 'Finger Heart', vi: 'Bắn tim', coins: 5, iconKey: 'fingerheart', label: 'PHÁO TRÁI TIM' },
    { id: 8913, en: 'Rosa', vi: 'Rosa', coins: 10, iconKey: 'rosa', label: 'PHÁO HOA ĐĂNG' },
    { id: 5658, en: 'Perfume', vi: 'Nước hoa', coins: 20, iconKey: 'perfume', label: 'THÁC LỬA' },
    { id: 5879, en: 'Doughnut', vi: 'Bánh vòng', coins: 30, iconKey: 'doughnut', label: 'PHÁO LIỄU VÀNG' },
    { id: 5659, en: 'Paper Crane', vi: 'Hạc giấy', coins: 99, iconKey: 'crane', label: 'PHÁO VẼ TÊN' },
    { id: 6104, en: 'Cap', vi: 'Mũ lưỡi trai', coins: 99, iconKey: 'cap', label: 'RỒNG LỬA' },
    { id: 5660, en: 'Hand Heart', vi: 'Thả tim', coins: 100, iconKey: 'handheart', label: 'PHÁO TIM VIP' },
    { id: 5509, en: 'Sunglasses', vi: 'Kính râm', coins: 199, iconKey: 'sunglasses', label: 'SẤM SÉT TÊN' },
    { id: 6267, en: 'Corgi', vi: 'Chó Corgi', coins: 299, iconKey: 'corgi', label: 'CHÒM SAO VIP' },
    { id: 7168, en: 'Money Gun', vi: 'Súng bắn tiền', coins: 500, iconKey: 'moneygun', label: 'ĐẠI TIỆC 30S' },
    { id: 11046, en: 'Galaxy', vi: 'Thiên hà', coins: 1000, iconKey: 'galaxy', label: 'ĐẠI TIỆC 30S' },
    { id: 6090, en: 'Fireworks', vi: 'Pháo hoa', coins: 1088, iconKey: 'fireworks', label: 'PHÁO ĐẠI LỄ' },
    { id: 6820, en: 'Whale Diving', vi: 'Lặn cùng cá voi', coins: 2150, iconKey: 'whale', label: 'THỦY LÔI VIP' },
    { id: 6369, en: 'Lion', vi: 'Sư tử', coins: 29999, iconKey: 'lion', label: 'SƯ TỬ ĐẠI GIA' },
    { id: 9072, en: 'TikTok Universe', vi: 'TikTok Universe', coins: 44999, iconKey: 'universe', label: 'VŨ TRỤ VIP' }
  ].map(g => ({
    id: g.id,
    name: g.vi,
    en: g.en,
    vi: g.vi,
    coins: g.coins,
    label: g.label,
    icon: ICONS[g.iconKey] || ICONS.tiktok,
    img: '',
    source: 'builtin'
  }));

  const DEFAULT_BAR_IDS = [5655, 5487, 5879, 5659, 11046]; // Hoa hồng 1, Bắn tim 5, Bánh vòng 30, Hạc giấy 99, Thiên hà 1000

  const byId = new Map();
  const byName = new Map();
  const imgCache = new Map();
  let apiCount = 0;
  let lastSync = '';
  const listeners = [];

  function normKey(s) { return stripVN(String(s || '')).replace(/[^a-z0-9]/g, ''); }

  function register(g, fromApi = false) {
    const id = Number(g.id) || 0;
    const prev = id ? byId.get(id) : null;
    const item = {
      id: id || (prev ? prev.id : hash(g.name || 'gift') % 999999),
      name: g.name || (prev ? prev.name : 'Quà TikTok'),
      en: g.en || (prev ? prev.en : ''),
      vi: g.vi || (prev ? prev.vi : (g.name || 'Quà TikTok')),
      coins: Math.max(1, Number(g.coins ?? g.diamond_count ?? g.diamondCount ?? prev?.coins ?? 1) || 1),
      label: g.label || (prev ? prev.label : ''),
      icon: prev ? prev.icon : (g.icon || fallbackIcon(Number(g.coins) || 1)),
      img: g.img || g.giftPictureUrl || (prev ? prev.img : ''),
      source: fromApi ? 'api' : (prev ? prev.source : 'builtin')
    };
    byId.set(item.id, item);
    if (item.name) byName.set(normKey(item.name), item);
    if (item.vi) byName.set(normKey(item.vi), item);
    if (item.en) byName.set(normKey(item.en), item);
    return item;
  }

  function fallbackIcon(coins) {
    if (coins >= 1000) return ICONS.galaxy;
    if (coins >= 200) return ICONS.fireworks;
    if (coins >= 99) return ICONS.crane;
    if (coins >= 20) return ICONS.doughnut;
    if (coins >= 5) return ICONS.fingerheart;
    return ICONS.rose;
  }

  DEFAULT_CATALOG.forEach(g => register(g, false));

  function syncFromApi(list, sourceLabel = 'TikTok LIVE API') {
    if (!Array.isArray(list) || !list.length) return 0;
    let count = 0;
    for (const raw of list) {
      const id = Number(raw.id ?? raw.giftId ?? raw.gift_id);
      const name = raw.name || raw.giftName || raw.describe;
      const coins = Number(raw.diamond_count ?? raw.diamondCount ?? raw.coins ?? 0);
      const img = raw.img || raw.giftPictureUrl || raw.image?.url_list?.[0] || raw.icon?.url_list?.[0] || '';
      if (!name || coins <= 0) continue;
      register({ id, name, coins, img }, true);
      count++;
    }
    if (count > 0) {
      apiCount = count;
      const now = new Date();
      lastSync = `${sourceLabel} (${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')})`;
      notify();
    }
    return count;
  }

  function lookup(gift) {
    if (!gift) return null;
    if (gift.id && byId.has(Number(gift.id))) {
      const it = byId.get(Number(gift.id));
      if (gift.img && !it.img) { it.img = gift.img; notify(); }
      return it;
    }
    if (gift.name) {
      const k = normKey(gift.name);
      if (byName.has(k)) {
        const it = byName.get(k);
        if (gift.img && !it.img) { it.img = gift.img; notify(); }
        return it;
      }
    }
    return null;
  }

  function iconUrl(gift) {
    if (!gift) return ICONS.rose;
    const found = lookup(gift);
    if (gift.img) return gift.img;
    if (found) return found.img || found.icon;
    return fallbackIcon(Number(gift.coins) || 1);
  }

  function getImageEl(url) {
    if (!url) return null;
    let im = imgCache.get(url);
    if (im) return im.complete && im.naturalWidth > 0 ? im : null;
    im = new Image();
    im.crossOrigin = 'anonymous';
    im.src = url;
    imgCache.set(url, im);
    return null;
  }

  /* Chuẩn hóa & tra cứu mốc quà động (có thể thay đổi số xu & hiệu ứng tùy ý) */
  const DEFAULT_TIERS = [
    { key: 'c1',    min: 1,   name: 'Pháo Thăng Thiên / Cúc' },
    { key: 'c5',    min: 5,   name: 'Trái Tim + Avatar + Chữ Lửa' },
    { key: 'c20',   min: 20,  name: 'Thác Lửa + Chong Chóng AVT' },
    { key: 'c50',   min: 50,  name: 'Dải Băng Ngân Hà + Vương Miện' },
    { key: 'c99',   min: 99,  name: 'Rồng Lửa → Sen Vàng + Trăng AVT' },
    { key: 'c199',  min: 199, name: 'Phượng Hoàng + Sấm Sét Tên' },
    { key: 'c300',  min: 300, name: 'Chòm Sao Đại Gia (Chân dung)' },
    { key: 'c1000', min: 500, name: 'Đại Tiệc 30s · Rồng Vàng VIP' }
  ];

  function getTiers() {
    if (!Array.isArray(CFG.giftTiers) || !CFG.giftTiers.length) {
      CFG.giftTiers = DEFAULT_TIERS.map(t => Object.assign({}, t));
    }
    return CFG.giftTiers;
  }

  function setTier(index, patch) {
    const tiers = getTiers();
    if (!tiers[index]) return;
    if (patch.min !== undefined) tiers[index].min = Math.max(1, Number(patch.min) || 1);
    if (patch.key !== undefined) tiers[index].key = patch.key;
    if (patch.name !== undefined) tiers[index].name = patch.name;
    notify();
  }

  function resetTiers() {
    CFG.giftTiers = DEFAULT_TIERS.map(t => Object.assign({}, t));
    notify();
  }

  function resolveEffect(gift) {
    const mapped = getEffect(gift);
    if (mapped && mapped !== 'auto') return mapped;
    const coins = Math.max(1, Number(gift?.coins || lookup(gift)?.coins || 1));
    const sorted = [...getTiers()].sort((a, b) => a.min - b.min);
    let chosen = sorted[0]?.key || 'c1';
    for (const t of sorted) {
      if (coins >= t.min) chosen = t.key;
    }
    return chosen;
  }

  function getEffect(gift) {
    const map = CFG.giftMap || {};
    const id = gift?.id || lookup(gift)?.id;
    if (id && map[id] && map[id] !== 'auto') return map[id];
    return 'auto';
  }

  function setEffect(id, effectKey) {
    CFG.giftMap = CFG.giftMap || {};
    if (!effectKey || effectKey === 'auto') delete CFG.giftMap[id];
    else CFG.giftMap[id] = effectKey;
  }

  const DEFAULT_BAR_SLOTS = [
    { id: 5655,  label: 'PHÁO CÚC',       show: true },
    { id: 5487,  label: 'PHÁO TRÁI TIM',  show: true },
    { id: 5879,  label: 'PHÁO LIỄU VÀNG', show: true },
    { id: 5659,  label: 'PHÁO VẼ TÊN',    show: true },
    { id: 11046, label: 'ĐẠI TIỆC 30S',   show: true }
  ];

  function getBarSlots() {
    if (!Array.isArray(CFG.giftBarSlots) || !CFG.giftBarSlots.length) {
      if (Array.isArray(CFG.giftBarIds) && CFG.giftBarIds.length) {
        CFG.giftBarSlots = CFG.giftBarIds.map(id => {
          const g = byId.get(Number(id));
          return { id: Number(id), label: (g?.label || g?.vi || g?.name || 'QUÀ').toUpperCase(), show: true };
        });
      } else {
        CFG.giftBarSlots = DEFAULT_BAR_SLOTS.map(s => Object.assign({}, s));
      }
    }
    return CFG.giftBarSlots;
  }

  function getBarGifts(onlyVisible = false) {
    const slots = getBarSlots();
    const out = [];
    slots.forEach((s, idx) => {
      if (onlyVisible && s.show === false) return;
      const g = byId.get(Number(s.id)) || byId.get(DEFAULT_BAR_IDS[idx % DEFAULT_BAR_IDS.length]);
      if (!g) return;
      out.push(Object.assign({}, g, { _slotIdx: idx, _label: s.label || g.label || g.vi || g.name, _show: s.show !== false }));
    });
    return out;
  }

  function setBarSlot(slotIdx, giftId, customLabel) {
    const slots = getBarSlots();
    const g = byId.get(Number(giftId));
    if (!slots[slotIdx]) return;
    slots[slotIdx].id = Number(giftId);
    if (customLabel !== undefined) slots[slotIdx].label = customLabel;
    else if (g) slots[slotIdx].label = (g.label || g.vi || g.name || 'QUÀ').toUpperCase();
    CFG.giftBarIds = slots.map(s => s.id);
    notify();
  }

  function updateBarSlot(slotIdx, patch) {
    const slots = getBarSlots();
    if (!slots[slotIdx]) return;
    if (patch.show !== undefined) slots[slotIdx].show = !!patch.show;
    if (patch.label !== undefined) slots[slotIdx].label = String(patch.label);
    if (patch.id !== undefined) slots[slotIdx].id = Number(patch.id);
    CFG.giftBarIds = slots.map(s => s.id);
    notify();
  }

  function addBarSlot(giftId = 5658) {
    const slots = getBarSlots();
    if (slots.length >= 6) return false;
    const g = byId.get(Number(giftId)) || byId.get(5655);
    slots.push({ id: g.id, label: (g.label || g.vi || g.name || 'QUÀ').toUpperCase(), show: true });
    CFG.giftBarIds = slots.map(s => s.id);
    notify();
    return true;
  }

  function removeBarSlot(slotIdx) {
    const slots = getBarSlots();
    if (slots.length <= 1 || !slots[slotIdx]) return false;
    slots.splice(slotIdx, 1);
    CFG.giftBarIds = slots.map(s => s.id);
    notify();
    return true;
  }

  function moveBarSlot(slotIdx, dir) {
    const slots = getBarSlots();
    const ni = slotIdx + dir;
    if (ni < 0 || ni >= slots.length) return false;
    const tmp = slots[slotIdx]; slots[slotIdx] = slots[ni]; slots[ni] = tmp;
    CFG.giftBarIds = slots.map(s => s.id);
    notify();
    return true;
  }

  function resetBarSlots() {
    CFG.giftBarSlots = DEFAULT_BAR_SLOTS.map(s => Object.assign({}, s));
    CFG.giftBarIds = CFG.giftBarSlots.map(s => s.id);
    notify();
  }

  function listAll() {
    return [...byId.values()].sort((a, b) => a.coins - b.coins || a.id - b.id);
  }

  function onChange(fn) { listeners.push(fn); }
  function notify() { listeners.forEach(fn => { try { fn(); } catch (e) { } }); }

  // Tải trước ảnh icon SVG để vẽ ngay trên Canvas Toast
  DEFAULT_CATALOG.forEach(g => getImageEl(g.icon));

  return {
    BRAND_SVG, FIREWORK_LOGO_SVG, ICONS, EFFECTS, DEFAULT_BAR_IDS, DEFAULT_BAR_SLOTS, DEFAULT_TIERS,
    listAll, lookup, register, syncFromApi, iconUrl, getImageEl,
    getEffect, setEffect, resolveEffect, getTiers, setTier, resetTiers,
    getBarSlots, getBarGifts, setBarSlot, updateBarSlot, addBarSlot, removeBarSlot, moveBarSlot, resetBarSlots, onChange,
    get apiCount() { return apiCount; }, get lastSync() { return lastSync; },
    byId
  };
})();
