'use strict';
/* ルーンアリーナ クライアント（元UI再現版） */
const $ = (id) => document.getElementById(id);
const ELEMENT_LABEL = { none: '無', fire: '炎', water: '水', wind: '風', earth: '地', light: '光', dark: '闇' };
const ELEMENT_COLOR = { none: '#b3a8dd', fire: '#ff7a4a', water: '#4ab3ff', wind: '#3ddc97', earth: '#d9a05b', light: '#ffd84a', dark: '#b06bff' };
const TYPE_LABEL = { weapon: '武器', armor: '防御', heal: '回復', miracle: '奇跡' };
const AVATAR_COLORS = ['#ff5a5a', '#4ab3ff', '#ffb84a', '#b06bff', '#3ddc97', '#ff6bb5', '#4ae3e0', '#ff8a4a'];
// プレイヤーアイコン（サーバー側と同じ許可リスト。ここに無い値は描画しない）
const PLAYER_ICONS = ['⚔️', '🛡️', '🔥', '💧', '🌪️', '✨', '🌙', '⭐', '🐺', '🦊', '🐉', '👑', '💎', '🍀', '🎲', '👁️'];

// 線画SVGアイコン（絵文字は使わない）
const ICON_PATHS = {
  sword: '<path d="M5 19 L15.5 8.5"/><path d="M13 4l7 7-3.5.5L13 8z"/><path d="M4 16l4 4"/><path d="M14 14l-3 3"/>',
  flame: '<path d="M12 3c1 3-2 4.5-2 7a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5C15.5 5 14 3.5 12 3z"/><path d="M12 21a3 3 0 0 1-3-3c0-1.5 1.5-2.5 3-4 1.5 1.5 3 2.5 3 4a3 3 0 0 1-3 3z"/>',
  droplet: '<path d="M12 3.5c3 4 6 7.2 6 10.5a6 6 0 1 1-12 0C6 10.7 9 7.5 12 3.5z"/>',
  bow: '<path d="M6 3a13 13 0 0 1 0 18"/><path d="M6 3l12 9-12 9"/><path d="M9 12h10"/><path d="M16 8l4 4-4 4"/>',
  sparkles: '<path d="M11 4l1.6 4.4L17 10l-4.4 1.6L11 16l-1.6-4.4L5 10l4.4-1.6z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  hammer: '<path d="M13 5l6 6"/><path d="M11 3l7 7-3 3-7-7z"/><path d="M10 12L4 18l2 2 6-6"/>',
  axe: '<path d="M13 4c3 0 6 2 7 5-3 1-6 0-8-2z"/><path d="M13 6L5 20"/>',
  waves: '<path d="M3 9c2.5-2.5 5-2.5 7.5 0S15.5 11.5 18 9s2.5-1.8 3-1"/><path d="M3 15c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 2.5-1.8 3-1"/>',
  zap: '<path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z"/>',
  sunrise: '<path d="M6 18a6 6 0 0 1 12 0"/><path d="M12 5V2.5M5.5 8L4 6.5M18.5 8L20 6.5"/><path d="M3 21h18M7 18H3M21 18h-4"/>',
  claw: '<path d="M6 3c0 6-1 11-3 16"/><path d="M12 3c0 6-.5 11-2 16"/><path d="M18 3c0 6 .5 11 2 16"/>',
  shield: '<path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/>',
  shieldFlame: '<path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/><path d="M12 8c.7 1.6-1.2 2.2-1.2 3.8a2.4 2.4 0 0 0 4.8 0C15.6 10 13.8 9.4 12 8z"/>',
  shieldDrop: '<path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/><path d="M12 8c1.5 2 2.7 3.4 2.7 4.8a2.7 2.7 0 1 1-5.4 0C9.3 11.4 10.5 10 12 8z"/>',
  feather: '<path d="M20 4c-6 0-12 5-13.5 12.5L5 21l4.5-1.5C17 18 20 11 20 4z"/><path d="M6.5 16.5C9 12 13 8 17 6"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.6l5.9-.8z"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  scales: '<path d="M5 5a9 9 0 0 1 14 0"/><path d="M5 11a9 9 0 0 1 14 0"/><path d="M7 17a7.5 7.5 0 0 1 10 0"/>',
  leaf: '<path d="M5 19C5 11 10 5 20 4c-.5 10-6 15-13 15"/><path d="M5 19c2-5 6-9 10-11"/>',
  flask: '<path d="M10 3h4M11 3v5.5L5.5 18a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3L13 8.5V3"/><path d="M8 15h8"/>',
  crossDrop: '<path d="M12 3.5c3 4 6 7.2 6 10.5a6 6 0 1 1-12 0C6 10.7 9 7.5 12 3.5z"/><path d="M12 11v6M9 14h6"/>',
  heart: '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
  gem: '<path d="M7 4h10l3.5 5L12 20 3.5 9z"/><path d="M3.5 9h17M12 20L8.5 9 12 4l3.5 5z"/>',
  volcano: '<path d="M9 8L4 20h16L15 8"/><path d="M9 8h6M12 8c0-2.5 2-2.5 2-5M9.5 8C9.5 5.5 8 5.5 8 3"/>',
  snow: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/><path d="M9 5l3 2 3-2M9 19l3-2 3 2"/>',
  skull: '<path d="M12 3a7.5 7.5 0 0 1 7.5 7.5c0 3-1.6 4.8-3.5 5.8V20h-8v-3.7C6.1 15.3 4.5 13.5 4.5 10.5A7.5 7.5 0 0 1 12 3z"/><circle cx="9" cy="11" r="1" fill="currentColor"/><circle cx="15" cy="11" r="1" fill="currentColor"/>',
  checkShield: '<path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
  swap: '<path d="M4 8h13M13.5 4.5L17 8l-3.5 3.5"/><path d="M20 16H7M10.5 12.5L7 16l3.5 3.5"/>',
  barrier: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
  rune: '<path d="M12 3l6 9-6 9-6-9z"/><path d="M12 8v8M9 11l3-1.5 3 1.5"/>',
  grab: '<path d="M8 12V6.5a1.8 1.8 0 0 1 3.6 0V11M11.6 10V4.8a1.8 1.8 0 0 1 3.6 0V11M15.2 10.5V6.8a1.8 1.8 0 0 1 3.6 0V14a7 7 0 0 1-7 7h-.6a7 7 0 0 1-5.6-2.8L3.4 14a1.9 1.9 0 0 1 3-2.3L8 13.5"/>',
  rain: '<path d="M7 15a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 8 3.8 3.8 0 0 1 17.5 15z"/><path d="M8 18.5l-.8 2M12.5 18.5l-.8 2M17 18.5l-.8 2"/>',
  spiral: '<path d="M12 12a2 2 0 0 1 2 2 4 4 0 0 1-4 4 6.5 6.5 0 0 1-6.5-6.5A8.5 8.5 0 0 1 12 3a9 9 0 0 1 9 9"/>',
  wind: '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M2 12.5h14a3 3 0 1 1-3 3"/><path d="M4 17h7"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  layers: '<path d="M12 3.5L21 8l-9 4.5L3 8z"/><path d="M3.5 12.5L12 16.7l8.5-4.2M3.5 16.5L12 20.7l8.5-4.2"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M9.5 2.5h5M12 2.5V5.5"/>',
  crown: '<path d="M4 18h16M4 18L3 8l5.5 4L12 5l3.5 7L21 8l-1 10z"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M15.5 5.5a3.5 3.5 0 0 1 0 6M17.5 14.8c2 .7 3.5 2.5 3.5 5.2"/>',
  bot: '<rect x="4.5" y="8" width="15" height="11" rx="2"/><path d="M12 8V4.5M8.5 4.5h7"/><circle cx="9" cy="13" r="1" fill="currentColor"/><circle cx="15" cy="13" r="1" fill="currentColor"/><path d="M9.5 16.5h5"/>',
  door: '<path d="M14 4h5v16h-5M14 4L6 6v12l8 2z"/><circle cx="11" cy="12" r="1" fill="currentColor"/>',
  sparkleHead: '<path d="M11 4l1.6 4.4L17 10l-4.4 1.6L11 16l-1.6-4.4L5 10l4.4-1.6z"/><path d="M18.5 15.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z"/>',
  swords: '<path d="M5 5l11 11M19 5L8 16"/><path d="M5 5l3 .5L7.5 8M19 5l-3 .5.5 2.5M16 16l3 3M8 16l-3 3"/>',
  bomb: '<circle cx="10" cy="14" r="6.5"/><path d="M14.5 8.5L17 6M17 6l1-2.5M17 6l2.8-.5M17 6l.5-2.8"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5.5H4a3 3 0 0 0 3.2 4M17 5.5h3a3 3 0 0 1-3.2 4"/><path d="M12 14v3M8.5 20.5h7M10 17h4l.7 3.5H9.3z"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M4.5 20h15"/>',
  share: '<path d="M12 15V4M8 7l4-4 4 4"/><path d="M5 13v7h14v-7"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><rect x="10.2" y="10.2" width="3.6" height="3.6"/><path d="M9.5 7V4M14.5 7V4M9.5 20v-3M14.5 20v-3M7 9.5H4M7 14.5H4M20 9.5h-3M20 14.5h-3"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z"/>',
};
function icon(name, size) {
  const s = size || 24;
  return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.sparkles}</svg>`;
}
const CARD_ICON = {
  w01: 'sword', w02: 'flame', w03: 'droplet', w04: 'bow', w05: 'sparkles', w06: 'moon',
  w07: 'hammer', w08: 'axe', w09: 'waves', w10: 'zap', w11: 'sunrise', w12: 'claw',
  a01: 'shield', a02: 'shieldFlame', a03: 'shieldDrop', a04: 'feather', a05: 'star',
  a06: 'moon', a07: 'gear', a08: 'scales',
  h01: 'leaf', h02: 'flask', h03: 'crossDrop', h04: 'heart', h05: 'gem',
  m01: 'volcano', m02: 'snow', m03: 'skull', m04: 'snow', m05: 'checkShield',
  m06: 'swap', m07: 'barrier', m08: 'rune', m09: 'grab', m10: 'rain', m11: 'spiral',
};
function cardIconName(c) { return CARD_ICON[c.id] || 'sparkles'; }

// カード一覧（server.jsの定義を転記）
const CATALOG = [
  ['weapon', [
    ['w01', '鉄の剣', 'none', '無属性の攻撃。威力6。'],
    ['w02', '炎の剣', 'fire', '火属性の攻撃。威力8。'],
    ['w03', '氷水の槍', 'water', '水属性の攻撃。威力8。'],
    ['w04', '疾風の弓', 'wind', '風属性の攻撃。威力7。'],
    ['w05', '聖光の杖', 'light', '光属性の攻撃。威力9。'],
    ['w06', '闇の短剣', 'dark', '闇属性の攻撃。威力7。着弾時に毒を与える。'],
    ['w07', '大槌', 'none', '無属性の強攻撃。威力11。'],
    ['w08', '爆炎斧', 'fire', '火属性の強攻撃。威力12。着弾時に火傷を与える。'],
    ['w09', '津波棍', 'water', '水属性の強攻撃。威力11。'],
    ['w10', '雷鳴弓', 'wind', '風属性の強攻撃。威力10。'],
    ['w11', '暁の槍', 'light', '光属性の最強攻撃。威力13。'],
    ['w12', '夜叉爪', 'dark', '闇属性の強攻撃。威力12。'],
  ]],
  ['armor', [
    ['a01', '木の盾', 'none', '迫る攻撃のダメージを4軽減。重ねがけ可。'],
    ['a02', '炎鱗鎧', 'fire', '軽減6。火属性攻撃を無効化。重ねがけ可。'],
    ['a03', '水鏡盾', 'water', '軽減6。水属性攻撃を無効化。重ねがけ可。'],
    ['a04', '風羽衣', 'wind', '軽減5。風属性攻撃を無効化。重ねがけ可。'],
    ['a05', '光輝鎧', 'light', '軽減7。光属性攻撃を無効化。重ねがけ可。'],
    ['a06', '闇影衣', 'dark', '軽減7。闇属性攻撃を無効化。重ねがけ可。'],
    ['a07', '鋼の盾', 'none', '迫る攻撃のダメージを8軽減。重ねがけ可。'],
    ['a08', '竜鱗鎧', 'none', '迫る攻撃のダメージを10軽減。重ねがけ可。'],
  ]],
  ['heal', [
    ['h01', '薬草', 'none', '自分か味方を6回復。'],
    ['h02', '回復薬', 'none', '自分か味方を10回復。'],
    ['h03', '聖水', 'light', '自分か味方を8回復し、状態異常を治す。'],
    ['h04', '大回復', 'none', '自分か味方を16回復。'],
    ['h05', '命の雫', 'light', '自分か味方を22回復。'],
  ]],
  ['miracle', [
    ['m01', '火炎嵐', 'fire', '敵全員に火属性攻撃。威力6。'],
    ['m02', '氷結波', 'water', '敵全員に水属性攻撃。威力5。着弾時に凍結。'],
    ['m03', '毒霧', 'dark', '敵1人を毒状態にする（5秒ごとに2ダメージ）。'],
    ['m04', '凍結', 'water', '敵1人の行動ゲージを6秒止める。'],
    ['m05', '浄化', 'light', '自分か味方の状態異常をすべて治す。'],
    ['m06', '手札交換', 'none', '敵1人と手札をまるごと交換する。'],
    ['m07', '結界', 'light', '自分か味方に障壁10（ダメージを肩代わり）。'],
    ['m08', '力のルーン', 'none', '自分の次の攻撃の威力+5。'],
    ['m09', '奪取', 'dark', '敵1人の手札からランダムに1枚奪う。'],
    ['m10', '恵みの雨', 'water', '自分と味方全員を6回復。'],
    ['m11', '暗黒波', 'dark', '敵全員に闇属性攻撃。威力7。'],
  ]],
];

let session = null;
let snap = null;
let serverOffset = 0;
let offsetReady = false;
let selectedCardUid = null;
let lockedTargetId = null;
let lastEventSeq = 0;
let homeMode = 'solo';
let battleStartedAt = null;
let battleKey = null;
const floatLabels = new Map();
const flashUntil = new Map();
let pollTimer = null;
let pollGeneration = 0;
let pollFailures = 0;
let lastSnapVersion = -1;
let lastSnapServerTime = 0;
let lastRenderSignature = null;
let actionQueue = Promise.resolve();
const pendingCardUids = new Set();
let creating = false;
const GAUGE_MS_CLIENT = 9500;

try { session = JSON.parse(localStorage.getItem('ra-session') || 'null'); } catch { session = null; }
$('name-input').value = localStorage.getItem('ra-name') || '';
let myIcon = localStorage.getItem('ra-icon');
if (!PLAYER_ICONS.includes(myIcon)) myIcon = PLAYER_ICONS[0];
// 写真アイコン（縮小済みdata URL）。設定中は絵文字より優先され、絵文字を選ぶと解除される
let myPhoto = localStorage.getItem('ra-photo');
if (!myPhoto || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(myPhoto)) myPhoto = null;
$('name-input').addEventListener('input', () => {
  localStorage.setItem('ra-name', $('name-input').value.trim());
});
function renderIconPicker() {
  $('icon-picker').innerHTML = PLAYER_ICONS.map(ic =>
    `<button type="button" class="icon-choice${!myPhoto && ic === myIcon ? ' active' : ''}" data-icon="${ic}" aria-label="アイコン ${ic}" aria-pressed="${!myPhoto && ic === myIcon}">${ic}</button>`
  ).join('');
  document.querySelectorAll('#icon-picker .icon-choice').forEach(b => {
    b.onclick = () => {
      myIcon = b.dataset.icon;
      myPhoto = null;
      localStorage.setItem('ra-icon', myIcon);
      localStorage.removeItem('ra-photo');
      renderIconPicker();
    };
  });
  $('photo-preview').innerHTML = myPhoto
    ? `<img class="photo-thumb" src="${myPhoto}" alt="設定中の写真アイコン"><button type="button" id="btn-photo-clear" class="photo-clear">写真を消す</button>`
    : '';
  const clearBtn = $('btn-photo-clear');
  if (clearBtn) clearBtn.onclick = () => {
    myPhoto = null;
    localStorage.removeItem('ra-photo');
    renderIconPicker();
  };
}
// 選んだ写真を正方形中央クロップ＋最大128px・JPEG化してから保存/送信する（原寸は送らない）
async function photoToDataUrl(file) {
  let bmp = null;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { try { bmp = await createImageBitmap(file); } catch { bmp = null; } }
  let src = bmp, w, h;
  if (bmp) { w = bmp.width; h = bmp.height; }
  else {
    const url = URL.createObjectURL(file);
    try {
      src = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });
      w = src.naturalWidth; h = src.naturalHeight;
    } finally { URL.revokeObjectURL(url); }
  }
  const side = Math.min(w, h);
  const sx = (w - side) / 2, sy = (h - side) / 2;
  for (const [size, quality] of [[128, 0.8], [96, 0.7], [64, 0.6]]) {
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2c313b'; // JPEGは透過不可なので地色で埋める
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(src, sx, sy, side, side, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= 60000) return dataUrl; // サーバー上限60KBに収める
  }
  throw new Error('写真を小さくできませんでした。別の写真を試してください');
}
$('btn-photo').onclick = () => $('photo-input').click();
$('photo-input').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = ''; // 同じ写真を選び直せるように
  if (!file) return;
  try {
    myPhoto = await photoToDataUrl(file);
    try { localStorage.setItem('ra-photo', myPhoto); }
    catch { /* 保存できなくても今回の対戦では使える */ }
    $('home-error').textContent = '';
    renderIconPicker();
  } catch {
    $('home-error').textContent = '写真を読み込めませんでした。別の写真を試してください';
  }
});

function saveSession() {
  if (session) localStorage.setItem('ra-session', JSON.stringify(session));
  else localStorage.removeItem('ra-session');
}
function myName() {
  const n = $('name-input').value.trim() || 'プレイヤー';
  localStorage.setItem('ra-name', n);
  return n;
}
async function api(path, body, timeoutMs) {
  const sentAt = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 4000);
  let res;
  try {
    res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(session ? { 'x-player-token': session.token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('通信がタイムアウトしました。もう一度試してください');
    throw e;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  data._sentAt = sentAt;
  data._recvAt = Date.now();
  if (!res.ok) {
    const err = new Error(data.error || `エラー (${res.status})`);
    err.snapshot = data.snapshot || null;
    err._sentAt = sentAt;
    err._recvAt = data._recvAt;
    throw err;
  }
  return data;
}
function resetSnapshotTracking() {
  lastSnapVersion = -1;
  lastSnapServerTime = 0;
  lastRenderSignature = null;
}
function applySnapshot(s, timing) {
  if (!s) return false;
  if (session && s.code && s.code !== session.code) return false; // 別ルームの古い応答
  // 古い応答で状態を巻き戻さない（version優先、なければserverTime）
  if (typeof s.version === 'number') {
    if (s.version <= lastSnapVersion) return false;
    lastSnapVersion = s.version;
  } else if (s.serverTime && s.serverTime < lastSnapServerTime) {
    return false;
  }
  if (s.serverTime) lastSnapServerTime = Math.max(lastSnapServerTime, s.serverTime);
  snap = s;
  // サーバー時刻との差は往復の中点で推定し、指数平滑化して跳ねを抑える
  if (s.serverTime) {
    const mid = timing && timing.sentAt
      ? (timing.sentAt + (timing.recvAt || Date.now())) / 2
      : Date.now();
    const sample = s.serverTime - mid;
    if (!offsetReady || Math.abs(sample - serverOffset) > 2000) {
      serverOffset = sample;
      offsetReady = true;
    } else {
      serverOffset += (sample - serverOffset) * 0.2;
    }
  }
  const key = s.code + ':' + s.status;
  if (s.status === 'playing' && battleKey !== key) { battleKey = key; battleStartedAt = Date.now(); }
  if (s.status === 'waiting') { battleKey = null; battleStartedAt = null; }
  for (const ev of s.events || []) {
    if (ev.seq > lastEventSeq) {
      lastEventSeq = ev.seq;
      if (ev.playerId && ev.text && ['damage', 'heal', 'block', 'defend', 'status', 'down'].includes(ev.kind)) {
        const arr = floatLabels.get(ev.playerId) || [];
        arr.push({ text: ev.text, kind: ev.kind, until: Date.now() + 1600 });
        floatLabels.set(ev.playerId, arr.slice(-3));
        if (ev.kind === 'damage') flashUntil.set(ev.playerId, Date.now() + 500);
      }
    }
  }
  render();
  return true;
}
// ポーリングは直列化する: 前の応答が返ってから次をスケジュールし、重ねない
async function pollOnce(gen) {
  if (!session || gen !== pollGeneration) return;
  const code = session.code;
  let delay;
  try {
    const data = await api(`/api/state?code=${encodeURIComponent(code)}`);
    if (gen !== pollGeneration) return;
    pollFailures = 0;
    applySnapshot(data.snapshot, { sentAt: data._sentAt, recvAt: data._recvAt });
    delay = snap && snap.status === 'playing' ? 400 : 800;
  } catch (e) {
    if (gen !== pollGeneration) return;
    if (/見つかりません|認証/.test(e.message)) {
      if (session && session.code === code) {
        session = null; snap = null; saveSession(); resetSnapshotTracking(); showScreen('home');
      }
      return;
    }
    pollFailures += 1;
    delay = Math.min(3000, 400 * Math.pow(2, pollFailures - 1));
  }
  if (document.hidden) delay = Math.max(delay, 2000);
  pollTimer = setTimeout(() => pollOnce(gen), delay);
}
function startPolling() {
  stopPolling();
  pollFailures = 0;
  pollOnce(pollGeneration);
}
function stopPolling() {
  pollGeneration += 1;
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && session) startPolling();
});
// アクションは直列キューで送り、同じカードの二重送信は捨てる
function doAction(action, extra) {
  const cardUid = extra && extra.cardUid;
  if (cardUid != null) {
    if (pendingCardUids.has(cardUid)) return Promise.resolve(null);
    pendingCardUids.add(cardUid);
  }
  const run = async () => {
    try {
      const data = await api('/api/action', { code: session.code, action, ...extra });
      applySnapshot(data.snapshot, { sentAt: data._sentAt, recvAt: data._recvAt });
      return null;
    } catch (e) {
      if (e.snapshot) applySnapshot(e.snapshot, { sentAt: e._sentAt, recvAt: e._recvAt });
      return e.message;
    } finally {
      if (cardUid != null) pendingCardUids.delete(cardUid);
    }
  };
  const result = actionQueue.then(run, run);
  actionQueue = result.catch(() => {});
  return result;
}
function showScreen(name) {
  for (const s of ['home', 'lobby', 'battle']) $('screen-' + s).classList.toggle('hidden', s !== name);
  if (name !== 'battle') $('finish-overlay').classList.add('hidden');
}
function me() { return snap ? snap.players.find(p => p.id === snap.myId) : null; }
function isEnemy(p) {
  const m = me();
  if (!m || p.id === m.id) return false;
  return snap.mode === 'team' ? p.team !== m.team : true;
}
function selectedCard() { return snap ? snap.myHand.find(c => c && c.uid === selectedCardUid) || null : null; }
function validTarget(card, p) {
  if (!p.alive) return false;
  if (card.target === 'enemy') return isEnemy(p);
  if (card.target === 'ally') return !isEnemy(p);
  return false;
}
function gaugeFull() { const m = me(); return m && estimatedGauge(m) >= 1; }
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function avatarHtml(p, cls) {
  // 写真はサーバーの参照URLだけをimg srcに入れる（HTMLとして解釈させない）
  if (p.photo && /^\/api\/avatar\/[a-f0-9]{32}$/.test(p.photo)) {
    return `<span class="${cls} has-photo" style="background:${avatarColor(p)}"><img class="avatar-img" src="${p.photo}" alt=""></span>`;
  }
  const hasIcon = p.icon && PLAYER_ICONS.includes(p.icon);
  const inner = hasIcon ? esc(p.icon) : esc((p.name || '?').slice(0, 1));
  return `<span class="${cls}${hasIcon ? ' has-icon' : ''}" style="background:${avatarColor(p)}">${inner}</span>`;
}
function avatarColor(p) {
  const i = snap ? snap.players.findIndex(q => q.id === p.id) : 0;
  return AVATAR_COLORS[Math.max(0, i) % AVATAR_COLORS.length];
}
const ZERO_WORD = { m03: '毒', m04: '凍結', m05: '浄化', m06: '交換', m09: '奪取' };

// ---------------------------------------------------------------- ホーム
function renderCardList() {
  $('card-list').innerHTML = CATALOG.map(([type, cards]) => `
    <div class="cat-head">${TYPE_LABEL[type]}</div>
    <div class="cat-grid">${cards.map(([id, name, element, desc]) => `
      <div class="cat-row type-${type}">
        <span class="cat-icon">${icon(CARD_ICON[id], 24)}</span>
        <span><span class="cat-name">${esc(name)}</span><br><span class="cat-desc">${esc(desc)}</span></span>
      </div>`).join('')}
    </div>`).join('');
}
function setHomeMode(mode) {
  homeMode = mode;
  $('tab-solo').classList.toggle('active', mode === 'solo');
  $('tab-team').classList.toggle('active', mode === 'team');
  $('mode-desc').textContent = mode === 'team'
    ? '赤チーム vs 青チーム。敵チームを全滅させれば勝利'
    : '最後の1人になるまで戦う個人戦（最大8人）';
  $('cpu-count').innerHTML = mode === 'team'
    ? '<option value="2" selected>2対2</option><option value="3">3対3</option><option value="4">4対4</option>'
    : '<option value="1">CPU 1体</option><option value="2">CPU 2体</option><option value="3" selected>CPU 3体</option><option value="5">CPU 5体</option><option value="7">CPU 7体</option>';
}
async function createGame(body) {
  if (creating) return;
  creating = true;
  const prevSession = session;
  stopPolling(); // 旧ルームのポーリング応答が新しい状態を上書きしないように止める
  $('home-error').textContent = '作成中…（サーバー起動に1分ほどかかる場合があります）';
  try {
    // Render無料枠の起床（約1分）を待てるよう、作成・参加だけ長めに待つ
    const data = await api('/api/create', { name: myName(), icon: myIcon, photo: myPhoto, ...body }, 90000);
    session = { code: data.code, playerId: data.playerId, token: data.token };
    saveSession();
    lastEventSeq = 0;
    resetSnapshotTracking();
    $('home-error').textContent = '';
    applySnapshot(data.snapshot, { sentAt: data._sentAt, recvAt: data._recvAt });
    startPolling();
  } catch (e) {
    $('home-error').textContent = e.message;
    if (prevSession && session === prevSession) startPolling(); // 元のルームへ復帰
  }
  finally { creating = false; }
}
$('tab-solo').innerHTML = icon('crown', 18) + '個人戦';
$('tab-team').innerHTML = icon('flag', 18) + 'チーム戦（赤 vs 青）';
$('btn-create-room').innerHTML = icon('users', 20) + 'ルームを作って友だちと対戦';
$('btn-cpu').innerHTML = icon('bot', 20) + 'CPUと対戦';
$('btn-join-room').innerHTML = icon('door', 18) + '参加';
document.querySelector('.howto h2').innerHTML = icon('sparkleHead', 18) + '遊び方';
$('tab-solo').onclick = () => setHomeMode('solo');
$('tab-team').onclick = () => setHomeMode('team');
$('btn-cpu').onclick = () => homeMode === 'team'
  ? createGame({ kind: 'cpu-team', teamSize: Number($('cpu-count').value) })
  : createGame({ kind: 'cpu-solo', cpuCount: Number($('cpu-count').value) });
$('btn-create-room').onclick = () => createGame({ kind: 'room', mode: homeMode });
$('btn-join-room').onclick = async () => {
  if (creating) return;
  const code = $('join-code').value.trim().toUpperCase();
  if (code.length !== 4) { $('home-error').textContent = '4文字のコードを入れてください'; return; }
  creating = true;
  const prevSession = session;
  stopPolling();
  $('home-error').textContent = '参加中…（サーバー起動に1分ほどかかる場合があります）';
  try {
    const data = await api('/api/join', { code, name: myName(), icon: myIcon, photo: myPhoto }, 90000);
    session = { code: data.code, playerId: data.playerId, token: data.token };
    saveSession();
    lastEventSeq = 0;
    resetSnapshotTracking();
    $('home-error').textContent = '';
    applySnapshot(data.snapshot, { sentAt: data._sentAt, recvAt: data._recvAt });
    startPolling();
  } catch (e) {
    $('home-error').textContent = e.message;
    if (prevSession && session === prevSession) startPolling();
  }
  finally { creating = false; }
};
setHomeMode('solo');
renderIconPicker();
renderCardList();

// ---------------------------------------------------------------- 描画
// スナップショット時点のゲージから現在値を推定する（表示専用）
function estimatedGauge(p) {
  if (!snap || !p.alive || p.frozen) return p.gauge;
  const elapsed = (Date.now() + serverOffset) - (snap.serverTime || 0);
  if (elapsed <= 0) return p.gauge;
  return Math.min(1, p.gauge + elapsed / GAUGE_MS_CLIENT);
}
// 時刻由来の値（ゲージ量・カウントダウン秒）を除いた構造シグネチャ。
// これが変わらない間は全体再描画せず、時刻要素だけを部分更新する。
function renderSignature() {
  if (!snap) return 'home';
  return JSON.stringify({
    code: snap.code, mode: snap.mode, status: snap.status,
    hostId: snap.hostId, myId: snap.myId, winnerText: snap.winnerText,
    players: snap.players.map(p => [
      p.id, p.name, p.icon, p.photo, p.isCpu, p.team, p.hp, p.alive, p.frozen, p.poison,
      p.burn, p.shield, p.buff, p.handCount, p.isHost, p.gauge >= 1,
    ]),
    hand: snap.myHand.map(c => (c ? c.uid : null)), // スロット位置込み
    pending: snap.pending.map(a => [
      a.id, a.attackerId, a.targetId, a.cardName, a.element, a.power,
      a.impactAt, a.reduction, a.nullified, a.expected, a.defenseCount,
    ]),
    selectedCardUid, lockedTargetId,
    labels: [...floatLabels.entries()].map(([pid, arr]) => [pid, arr.map(l => l.kind + ':' + l.text)]),
    flashing: [...flashUntil.keys()],
  });
}
function render(force) {
  if (!snap) { lastRenderSignature = null; showScreen('home'); return; }
  const sig = renderSignature();
  if (!force && sig === lastRenderSignature) { updateTimeElements(); return; }
  lastRenderSignature = sig;
  if (snap.status === 'waiting') { showScreen('lobby'); renderLobby(); }
  else { showScreen('battle'); renderBattle(); }
}

function lobbyPlayerRow(p, isHost) {
  return `<div class="lobby-player">
    ${avatarHtml(p, 'avatar')}
    <span class="lname">${esc(p.name)}${p.id === snap.myId ? '（自分）' : ''}</span>
    ${p.isCpu ? `<span style="color:var(--dim)">${icon('cpu', 16)}</span>` : ''}
    ${p.isHost ? `<span style="color:var(--accent)">${icon('crown', 16)}</span>` : ''}
    ${isHost && p.id !== snap.myId ? `<button class="mini-btn" data-remove="${p.id}" type="button">×</button>` : ''}
  </div>`;
}
function renderLobby() {
  $('lobby-code').textContent = snap.code;
  $('lobby-mode').textContent = snap.mode === 'team' ? '赤 vs 青 チーム戦' : '個人戦（最大8人）';
  const m = me();
  const isHost = m && snap.hostId === m.id;
  $('lobby-segment').innerHTML = `<div class="segment">
    <button id="seg-solo" class="${snap.mode === 'solo' ? 'active' : ''}" type="button" ${isHost ? '' : 'disabled'}>${icon('crown', 18)}個人戦</button>
    <button id="seg-team" class="${snap.mode === 'team' ? 'active' : ''}" type="button" ${isHost ? '' : 'disabled'}>${icon('flag', 18)}チーム戦（赤 vs 青）</button>
  </div>`;

  if (snap.mode === 'team') {
    const red = snap.players.filter(p => p.team === 0);
    const blue = snap.players.filter(p => p.team === 1);
    $('lobby-players').innerHTML = `
      <div class="team-section red"><h3>赤チーム（${red.length}人）</h3>
        ${red.map(p => lobbyPlayerRow(p, isHost)).join('') || '<p class="waiting-note">まだいません</p>'}
        ${m && m.team !== 0 ? '<button class="team-join red" id="btn-team-red" type="button">赤チームに入る</button>' : ''}
      </div>
      <div class="team-section blue"><h3>青チーム（${blue.length}人）</h3>
        ${blue.map(p => lobbyPlayerRow(p, isHost)).join('') || '<p class="waiting-note">まだいません</p>'}
        ${m && m.team !== 1 ? '<button class="team-join blue" id="btn-team-blue" type="button">青チームに入る</button>' : ''}
      </div>`;
  } else {
    $('lobby-players').innerHTML = snap.players.map(p => lobbyPlayerRow(p, isHost)).join('');
  }

  let controls = '';
  if (isHost) {
    controls += `<div class="row">
      <button class="big-btn sub" id="btn-add-cpu" type="button">${icon('bot', 18)}CPU追加</button>
      ${snap.mode === 'team' ? '<button class="big-btn sub" id="btn-fill-cpu" type="button">CPUで人数合わせ</button>' : ''}
    </div>
    <button class="big-btn start" id="btn-start" type="button">${icon('play', 22)}${snap.mode === 'team' ? 'チーム戦を開始' : 'バトル開始'}</button>`;
  } else {
    controls += '<p class="waiting-note">ホストの開始を待っています…</p>';
  }
  controls += '<button class="big-btn sub" id="btn-leave" type="button">退出</button>';
  $('lobby-controls').innerHTML = `<div class="lobby-controls">${controls}</div>`;

  const err = async (p) => { const e = await p; $('lobby-error').textContent = e || ''; };
  document.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => err(doAction('removePlayer', { playerId: b.dataset.remove })));
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on('seg-solo', () => { if (snap.mode !== 'solo') err(doAction('setMode', { mode: 'solo' })); });
  on('seg-team', () => { if (snap.mode !== 'team') err(doAction('setMode', { mode: 'team' })); });
  on('btn-team-red', () => err(doAction('setTeam', { team: 0 })));
  on('btn-team-blue', () => err(doAction('setTeam', { team: 1 })));
  on('btn-add-cpu', () => err(doAction('addCpu')));
  on('btn-fill-cpu', () => err(doAction('fillTeamCpu')));
  on('btn-start', () => err(doAction('start')));
  on('btn-leave', leaveGame);
}

async function leaveGame() {
  if (session) { try { await doAction('leave'); } catch { /* ignore */ } }
  session = null; snap = null; selectedCardUid = null; lockedTargetId = null; resetSnapshotTracking();
  saveSession(); stopPolling(); showScreen('home');
}

// ---------------------------------------------------------------- バトル描画
function incomingBand(a, now) {
  const attacker = snap.players.find(p => p.id === a.attackerId);
  const sec = Math.max(0, (a.impactAt - now) / 1000).toFixed(1);
  const state = a.nullified || a.expected <= 0 ? 'blocked' : a.defenseCount ? 'defended' : 'undef';
  const sub = a.nullified ? '属性無効！ダメージ0'
    : a.defenseCount ? `防具${a.defenseCount}枚・合計軽減${a.reduction}・着弾時ダメージ見込み${a.expected}`
    : '未防御';
  return `<div class="incoming ${state}">
    <div class="inc-top"><span>${icon('bomb', 13)} ${esc(attacker ? attacker.name : '?')}「${esc(a.cardName)}」${ELEMENT_LABEL[a.element]} ${a.power}ダメージ</span><span class="inc-sec" data-incoming-sec="${a.id}">${sec}秒</span></div>
    <div class="inc-sub">${sub}</div>
  </div>`;
}
function playerPanel(p, compact) {
  const card = selectedCard();
  const targetable = card && validTarget(card, p);
  const dim = card && ['enemy', 'ally'].includes(card.target) && !targetable && p.alive;
  const locked = lockedTargetId === p.id && !targetable;
  const now = Date.now() + serverOffset;
  const incoming = snap.pending.filter(a => a.targetId === p.id);
  const labels = (floatLabels.get(p.id) || []).filter(l => l.until > Date.now());
  const chip = (text, color) => `<span class="status-chip" style="border-color:${color};color:${color}">${text}</span>`;
  const chips = [
    p.frozen ? chip('凍結', '#7ad4ff') : '',
    p.poison ? chip('毒', '#9be15d') : '',
    p.burn ? chip('火傷', '#ff9d9d') : '',
    p.shield > 0 ? chip(`結界${p.shield}`, '#ffd84a') : '',
    p.buff > 0 ? chip(`強化+${p.buff}`, '#ffb84a') : '',
    !p.alive ? chip('脱落', '#bcc2cc') : '',
  ].filter(Boolean).join('');
  const hpClass = p.hp <= p.maxHp * 0.22 ? 'low' : p.hp <= p.maxHp * 0.45 ? 'mid' : '';
  const estGauge = estimatedGauge(p);
  const gaugeText = !p.alive ? '—' : p.frozen ? '凍結中' : estGauge >= 1 ? '行動可' : `あと${((1 - estGauge) * 9.5).toFixed(1)}秒`;
  let badge = '';
  if (targetable) badge = `<span class="tap-hint">${card.target === 'enemy' ? 'タップで攻撃' : 'タップで使う'}</span>`;
  else if (locked) badge = '<span class="lock-badge">狙い中</span>';
  else if (dim) {
    const reason = p.id === snap.myId ? '自分' : isEnemy(p) ? '敵・使えない' : '味方・攻撃できない';
    badge = `<span class="dim-badge">${reason}</span>`;
  }
  const shownIncoming = compact ? incoming.slice(0, 1) : incoming.slice(0, 2);
  const restIncoming = incoming.length - shownIncoming.length;
  return `
  <div class="player ${compact ? 'compact' : ''} ${p.id === snap.myId ? 'me' : ''} ${snap.mode === 'team' ? 'team-' + p.team : ''} ${!p.alive ? 'dead' : ''} ${targetable ? 'targetable' : ''} ${locked ? 'locked' : ''} ${dim ? 'dim' : ''} ${(flashUntil.get(p.id) || 0) > Date.now() ? 'flash' : ''}" data-player="${p.id}">
    ${badge}
    <div class="p-line1">
      ${avatarHtml(p, 'p-avatar')}
      <span class="pname">${esc(p.name.replace(/（CPU）$/, ''))}</span>
      ${p.id === snap.myId ? '<span class="you-tag">あなた</span>' : ''}
      ${snap.mode === 'team' ? `<span class="team-badge ${p.team === 0 ? 'red' : 'blue'}">${p.team === 0 ? '赤' : '青'}</span>` : ''}
      <span class="p-meta">${p.isCpu ? icon('cpu', 12) : ''}${icon('layers', 11)}${p.handCount}</span>
    </div>
    <div class="hp-row">${icon('heart', 12)}<div class="hpbar ${hpClass}"><div style="width:${(p.hp / p.maxHp) * 100}%"></div></div><span class="hp-num">${p.hp}/${p.maxHp}</span></div>
    <div class="gauge-row">${icon('zap', 12)}<div class="gaugebar ${estGauge >= 1 ? 'full' : ''}" data-gauge-wrap="${p.id}"><div data-gauge-bar="${p.id}" style="width:${estGauge * 100}%"></div></div><span class="gauge-sec ${estGauge >= 1 && p.alive ? 'full' : ''}" data-gauge-text="${p.id}">${gaugeText}</span></div>
    <div class="badges">${chips}</div>
    ${shownIncoming.map(a => incomingBand(a, now)).join('')}
    ${restIncoming > 0 ? `<div class="incoming undef"><div class="inc-sub">他${restIncoming}件の攻撃も接近中</div></div>` : ''}
    ${labels.map(l => `<div class="float-label ${l.kind}">${esc(l.text)}</div>`).join('')}
  </div>`;
}

function enemyCols(n) {
  return { 1: 1, 2: 2, 3: 3, 4: 4, 5: 3, 6: 3, 7: 4 }[n] || 4;
}
function renderBattle() {
  const m = me();
  const allies = snap.players.filter(p => !isEnemy(p));
  const enemies = snap.players.filter(p => isEnemy(p));
  allies.sort((a, b) => (b.id === snap.myId) - (a.id === snap.myId));
  const compact = enemies.length >= 4 || snap.players.length > 7;
  // 人数に応じた密度段階（7〜8人でも1画面に収める。少ない時は従来通り）
  const enemyRows = Math.ceil(enemies.length / enemyCols(enemies.length));
  const density = (snap.players.length >= 8 || (snap.players.length >= 7 && enemyRows >= 2)) ? 3
    : snap.players.length >= 6 ? 2 : 1;
  const battleEl = $('screen-battle');
  battleEl.classList.toggle('density-2', density === 2);
  battleEl.classList.toggle('density-3', density === 3);

  // ヘッダー
  const elapsed = battleStartedAt ? Math.floor((Date.now() - battleStartedAt) / 1000) : 0;
  const mmss = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const alive = snap.players.filter(p => p.alive);
  const scoreChip = snap.mode === 'team'
    ? `<span class="hchip">${icon('flag', 14)}<span class="red-t">赤 ${alive.filter(p => p.team === 0).length}/${snap.players.filter(p => p.team === 0).length}</span> vs <span class="blue-t">青 ${alive.filter(p => p.team === 1).length}/${snap.players.filter(p => p.team === 1).length}</span></span>`
    : `<span class="hchip">生存 ${alive.length}/${snap.players.length}人</span>`;
  $('battle-header').innerHTML = `
    <span class="hchip time">${icon('timer', 16)}<span data-elapsed>${mmss}</span></span>${scoreChip}
    <button class="exit-btn" id="btn-exit" type="button" aria-label="退出">×</button>`;
  $('btn-exit').onclick = leaveGame;

  const alliesEl = $('allies');
  alliesEl.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(4, allies.length))}, 1fr)`;
  alliesEl.innerHTML = allies.map(p => playerPanel(p, compact && allies.length > 2)).join('');
  const enemiesEl = $('enemies');
  enemiesEl.classList.toggle('compact', compact);
  enemiesEl.style.gridTemplateColumns = `repeat(${enemyCols(enemies.length)}, 1fr)`;
  enemiesEl.innerHTML = enemies.map(p => playerPanel(p, compact)).join('');

  // 自分のHP/ゲージ行
  const full = gaugeFull();
  if (m) {
    const estMy = estimatedGauge(m);
    const gText = !m.alive ? '脱落' : m.frozen ? '凍結中…' : estMy >= 1 ? '行動可能！' : `行動まで${((1 - estMy) * 9.5).toFixed(1)}秒`;
    $('my-status').innerHTML = `<div class="my-status-row">
      ${icon('heart', 14)}<span class="my-hp">HP ${m.hp}/${m.maxHp}</span>
      <div class="my-gauge ${estMy >= 1 ? 'full' : ''}" data-my-gauge-wrap><div data-my-gauge-bar style="width:${estMy * 100}%"></div></div>
      ${m.frozen ? `<span style="color:#7ad4ff">${icon('snow', 14)}</span>` : ''}
      <span class="my-gauge-text ${estMy >= 1 && m.alive ? 'full' : ''} ${m.frozen ? 'frozen' : ''}" data-my-gauge-text>${gText}</span>
    </div>`;
  } else $('my-status').innerHTML = '';

  // 選択状態1行
  const sel = selectedCard();
  const locked = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
  const hasIncoming = snap.pending.some(a => a.targetId === snap.myId && !a.nullified && a.expected > 0);
  if (sel) {
    $('selection-status').innerHTML = `<span class="sel-main">「${esc(sel.name)}」 → ${sel.target === 'ally' ? '対象をタップ' : '相手をタップ'}</span>
      <button class="mini-btn" id="btn-cancel-sel" type="button">やめる</button>`;
    $('btn-cancel-sel').onclick = () => { selectedCardUid = null; render(); };
  } else if (locked) {
    $('selection-status').innerHTML = `<span class="sel-center">${esc(locked.name)} を狙い中 — カードをタップで発動</span>
      <button class="mini-btn" id="btn-unlock" type="button">解除</button>`;
    $('btn-unlock').onclick = () => { lockedTargetId = null; render(); };
  } else {
    $('selection-status').innerHTML = `<span class="sel-center">${hasIncoming ? '攻撃が迫っています — 防具カードをタップで防御' : full ? 'カードをタップして選んでください' : 'ゲージが溜まるまで待機（防具はいつでも切れます）'}</span>`;
  }

  // 手札
  const handEl = $('hand');
  handEl.classList.toggle('compact', compact);
  let handHtml = snap.myHand.map(c => {
    if (!c) return `<div class="card empty">${icon('layers', 22)}補充中</div>`;
    const defendReady = c.type === 'armor' && hasIncoming;
    const usable = c.type === 'armor' ? hasIncoming : full;
    const isSel = selectedCardUid === c.uid;
    const powerHtml = c.power > 0
      ? `<span class="power">${c.power}</span>`
      : `<span class="power word">${ZERO_WORD[c.id] || c.keyword}</span>`;
    return `
    <div class="card type-${c.type} el-${c.element} ${isSel ? 'selected' : ''} ${defendReady && !isSel ? 'defend-ready' : ''} ${usable ? '' : 'notready'}" data-card="${c.uid}">
      ${isSel ? '<span class="card-badge">選択中</span>' : defendReady ? `<span class="card-badge defend">${snap.pending.filter(a => a.targetId === snap.myId && a.defenseCount).length ? '重ねられる' : '防御できる'}</span>` : ''}
      <div class="chip">${TYPE_LABEL[c.type]}・${ELEMENT_LABEL[c.element]}</div>
      <div class="icon-box">${icon(cardIconName(c), compact ? 21 : 24)}</div>
      <div class="cname">${esc(c.name)}</div>
      <div class="power-row">${powerHtml}</div>
      <div class="keyword">${esc(c.keyword)}</div>
    </div>`;
  }).join('');
  handEl.innerHTML = handHtml;

  const boardScroll = $('board').scrollTop;
  renderBoard(compact);
  $('board').scrollTop = boardScroll;
  renderFinish();

}

function boardHead(stateText, danger) {
  return `<div class="board-head">${icon('swords', 17)}<span class="board-title">戦況ボード</span>
    <span class="board-state ${danger ? 'danger' : ''}">${stateText}</span></div>`;
}
function pendingRow(a, now) {
  const attacker = snap.players.find(p => p.id === a.attackerId);
  const target = snap.players.find(p => p.id === a.targetId);
  const mine = a.targetId === snap.myId;
  const state = a.nullified || a.expected <= 0 ? 'blocked'
    : a.defenseCount ? 'defended' : mine ? 'undef' : 'other';
  const sec = Math.max(0, (a.impactAt - now) / 1000);
  const pct = Math.max(0, Math.min(100, (1 - sec / 3) * 100));
  const sub = a.nullified ? '属性無効！ダメージ0'
    : a.defenseCount ? `防具${a.defenseCount}枚・合計軽減${a.reduction}・着弾時ダメージ見込み${a.expected}`
    : '未防御';
  return `<div class="pending-row ${state}">
    <div class="pending-main">
      <div class="pending-sec"><div class="sec-num" data-pending-sec="${a.id}">${sec.toFixed(1)}</div><div class="sec-label">着弾まで</div></div>
      <div class="pending-body">
        <div class="pending-line1">${esc(attacker ? attacker.name : '?')} → ${esc(target ? (mine ? 'あなた' : target.name) : '?')}</div>
        <div class="pending-line2">「${esc(a.cardName)}」<span class="el-chip" style="background:${ELEMENT_COLOR[a.element]}">${ELEMENT_LABEL[a.element]}</span> ${a.power}ダメージ</div>
        <div class="pending-line3">${sub}</div>
      </div>
      <span style="color:var(--dim)">${icon(state === 'blocked' || state === 'defended' ? 'shield' : 'bomb', 24)}</span>
    </div>
    <div class="impact-bar"><div data-impact-bar="${a.id}" style="width:${pct}%"></div></div>
  </div>`;
}
function targetRangeText(c) {
  return { enemy: '敵1人', ally: '自分か味方1人', self: '自分', allEnemies: '敵全員', allAllies: '味方全員' }[c.target] || '';
}
function renderBoard(compact) {
  const board = $('board');
  board.classList.toggle('compact', compact);
  const m = me();
  const now = Date.now() + serverOffset;
  const pend = snap.pending;
  const card = selectedCard();
  const danger = pend.some(a => a.targetId === snap.myId && !a.nullified && a.expected > 0);

  if (snap.status === 'finished') {
    board.innerHTML = boardHead('終了', false) +
      `<div class="board-wait"><div class="wait-head">${icon('trophy', 28)}${esc(snap.winnerText || '終了')}</div></div>`;
    return;
  }

  let html = boardHead(danger ? `攻撃接近中 ${pend.filter(a => a.targetId === snap.myId).length}件` : card ? 'カード選択中' : '待機中', danger);

  if (pend.length) {
    html += pend.map(a => pendingRow(a, now)).join('');
    if (card) {
      html += `<div class="pending-line2" style="margin-top:6px">選択中: 「${esc(card.name)}」${esc(card.desc)}</div>
        <div class="board-btns"><button class="mini-btn" id="btn-discard" type="button" ${gaugeFull() ? '' : 'disabled'}>捨てて引き直す</button></div>`;
    }
  } else if (card) {
    const full = gaugeFull();
    const guide = card.type === 'armor' ? '迫る攻撃があるときにタップで防御'
      : !full ? `あと${((1 - (m ? m.gauge : 0)) * 9.5).toFixed(1)}秒で使えます。先に相手を選んで待てます`
      : card.target === 'enemy' ? '相手をタップで攻撃'
      : card.target === 'ally' ? '対象をタップで使う'
      : 'もう一度タップで発動';
    const status = card.power > 0 ? `${card.power}` : (ZERO_WORD[card.id] || card.keyword);
    html += `<div class="board-selected">
      <div class="big-card type-${card.type} el-${card.element}">
        <div class="chip">${TYPE_LABEL[card.type]}・${ELEMENT_LABEL[card.element]}属性</div>
        <div class="icon-box">${icon(cardIconName(card), 44)}</div>
        <div class="cname">${esc(card.name)}</div>
        <div class="big-status">${status}</div>
      </div>
      <div class="board-guide">
        <div class="guide-main" data-guide-main>${guide}</div>
        <div class="guide-desc">${esc(card.desc)}</div>
        <div class="chip-row">
          <span class="info-chip">対象: ${targetRangeText(card)}</span>
          <span class="info-chip">${full ? 'ゲージ満タン' : 'ゲージ充電中'}</span>
          <button class="mini-btn" id="btn-discard" type="button" ${full ? '' : 'disabled'}>捨てて引き直す</button>
        </div>
      </div>
    </div>`;
  } else {
    const full = gaugeFull();
    const locked = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
    let head, desc, headIcon, headColor;
    if (m && !m.alive) { head = '脱落しました'; desc = '観戦中です。'; headIcon = 'skull'; headColor = 'var(--dim)'; }
    else if (m && m.frozen) { head = '凍結中…'; desc = '行動ゲージが止まっています。防具は切れます。'; headIcon = 'snow'; headColor = '#7ad4ff'; }
    else if (locked) { head = `${locked.name} を狙い中`; desc = '使うカードをタップすれば発動します。'; headIcon = 'eye'; headColor = 'var(--red)'; }
    else if (full) { head = '行動可能！'; desc = 'カードをタップして選んでください。'; headIcon = 'zap'; headColor = 'var(--accent)'; }
    else { head = `行動まで${((1 - (m ? m.gauge : 0)) * 9.5).toFixed(1)}秒`; desc = 'ゲージが溜まるのを待っています。防具はいつでも切れます。'; headIcon = 'zap'; headColor = 'var(--gauge)'; }
    const alive = snap.players.filter(p => p.alive).length;
    html += `<div class="board-wait">
      <div class="wait-head"><span style="color:${headColor}">${icon(headIcon, 28)}</span><span data-wait-head>${esc(head)}</span></div>
      <div class="wait-desc">${desc}</div>
      <div class="wait-gauge ${full ? 'full' : ''}" data-wait-gauge-wrap><div data-wait-gauge-bar style="width:${(m ? estimatedGauge(m) : 0) * 100}%"></div></div>
      <div class="chip-row">
        <span class="info-chip">生存 ${alive}/${snap.players.length}人</span>
        ${m ? `<span class="info-chip">HP ${m.hp}/${m.maxHp}</span>` : ''}
      </div>
    </div>`;
  }
  board.innerHTML = html;
  const d = $('btn-discard');
  if (d) d.onclick = async () => {
    const e = await doAction('discard', { cardUid: selectedCardUid });
    if (!e) selectedCardUid = null; else showBoardError(e);
  };
}
function showBoardError(msg) {
  const board = $('board');
  board.innerHTML = `<div class="board-error">${esc(msg)}</div>` + board.innerHTML;
}

function renderFinish() {
  const overlay = $('finish-overlay');
  if (snap.status !== 'finished') { overlay.classList.add('hidden'); overlay.innerHTML = ''; return; }
  const m = me();
  const isHost = m && snap.hostId === m.id;
  const ranked = snap.players.slice().sort((a, b) => (b.alive - a.alive) || (b.hp - a.hp));
  overlay.innerHTML = `<div class="finish-box">
    <h2>${icon('trophy', 26)} ${esc(snap.winnerText || '終了')}</h2>
    ${ranked.map((p, i) => `<div class="rank-row">
      <span class="rank-num">${i === 0 ? `<span style="color:var(--accent)">${icon('crown', 18)}</span>` : i + 1}</span>
      <span class="color-dot" style="background:${avatarColor(p)}"></span>
      <span class="rname">${esc(p.name)}${p.id === snap.myId ? '（自分）' : ''}</span>
      ${snap.mode === 'team' ? `<span class="team-badge ${p.team === 0 ? 'red' : 'blue'}">${p.team === 0 ? '赤' : '青'}</span>` : ''}
      <span class="rmeta">${p.alive ? `HP ${p.hp}` : '脱落'}</span>
    </div>`).join('')}
    <div class="finish-btns">
      ${isHost ? '<button class="big-btn" id="btn-rematch" type="button">もう一度対戦</button>' : '<p class="waiting-note">ホストの再戦を待っています…</p>'}
      <button class="big-btn sub" id="btn-leave2" type="button">ホームに戻る</button>
    </div>
  </div>`;
  overlay.classList.remove('hidden');
  const r = $('btn-rematch'); if (r) r.onclick = () => doAction('rematch');
  $('btn-leave2').onclick = leaveGame;
}

// ---------------------------------------------------------------- 操作
// 手札・プレイヤーのタップは永続コンテナで委譲し、再描画で要素が差し替わっても
// タップを取りこぼさない。pointerdownで即反応させる。
for (const containerId of ['hand', 'allies', 'enemies']) {
  $(containerId).addEventListener('pointerdown', (e) => {
    const cardEl = e.target.closest('[data-card]');
    if (cardEl) { onCardTap(Number(cardEl.dataset.card)); return; }
    const playerEl = e.target.closest('[data-player]');
    if (playerEl) onPlayerTap(playerEl.dataset.player);
  });
}
async function onCardTap(uid) {
  const card = snap.myHand.find(c => c && c.uid === uid);
  if (!card || snap.status !== 'playing') return;
  if (selectedCardUid === uid) { selectedCardUid = null; render(); return; }
  if (card.type === 'armor') {
    selectedCardUid = null;
    render();
    const e = await doAction('defend', { cardUid: uid });
    if (e) { selectedCardUid = uid; render(); showBoardError(e); }
    return;
  }
  if (!gaugeFull()) {
    selectedCardUid = uid;
    render();
    showBoardError('行動ゲージが溜まっていません');
    return;
  }
  if (['self', 'allEnemies', 'allAllies'].includes(card.target)) {
    selectedCardUid = null;
    render();
    const e = await doAction('play', { cardUid: uid });
    if (e) { selectedCardUid = uid; render(); showBoardError(e); }
    return;
  }
  if (lockedTargetId) {
    const target = snap.players.find(p => p.id === lockedTargetId);
    if (target && validTarget(card, target)) {
      const targetId = lockedTargetId;
      selectedCardUid = null; lockedTargetId = null;
      render();
      const e = await doAction('play', { cardUid: uid, targetId });
      if (e) { selectedCardUid = uid; render(); showBoardError(e); }
      return;
    }
  }
  selectedCardUid = uid;
  render();
}
async function onPlayerTap(playerId) {
  if (snap.status !== 'playing') return;
  const card = selectedCard();
  const target = snap.players.find(p => p.id === playerId);
  if (card && target && validTarget(card, target)) {
    const cardUid = card.uid;
    selectedCardUid = null; lockedTargetId = null;
    render();
    const e = await doAction('play', { cardUid, targetId: playerId });
    if (e) { selectedCardUid = cardUid; render(); showBoardError(e); }
    return;
  }
  lockedTargetId = lockedTargetId === playerId ? null : playerId;
  render();
}
// 250msタイマーは時刻由来の表示だけを直接書き換える（全体再構築しない）
let renderedEstFull = false;
function updateTimeElements() {
  if (!snap || snap.status !== 'playing') return;
  const now = Date.now() + serverOffset;
  const m = me();
  // ゲージ満タンへの遷移・ラベル/フラッシュ期限切れだけ全体再描画
  const estFull = m ? estimatedGauge(m) >= 1 : false;
  let needRender = estFull !== renderedEstFull && !!m && m.alive;
  const nowMs = Date.now();
  for (const [pid, arr] of floatLabels) {
    const kept = arr.filter(l => l.until > nowMs);
    if (kept.length !== arr.length) { floatLabels.set(pid, kept); needRender = true; }
  }
  for (const [pid, until] of flashUntil) {
    if (until <= nowMs) { flashUntil.delete(pid); needRender = true; }
  }
  if (needRender) { renderedEstFull = estFull; render(true); return; }
  renderedEstFull = estFull;

  const elapsedEl = document.querySelector('[data-elapsed]');
  if (elapsedEl && battleStartedAt) {
    const elapsed = Math.floor((Date.now() - battleStartedAt) / 1000);
    elapsedEl.textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  }
  for (const p of snap.players) {
    const est = estimatedGauge(p);
    const bar = document.querySelector(`[data-gauge-bar="${p.id}"]`);
    if (bar) bar.style.width = `${est * 100}%`;
    const wrap = document.querySelector(`[data-gauge-wrap="${p.id}"]`);
    if (wrap) wrap.classList.toggle('full', est >= 1);
    const text = document.querySelector(`[data-gauge-text="${p.id}"]`);
    if (text) {
      text.textContent = !p.alive ? '—' : p.frozen ? '凍結中' : est >= 1 ? '行動可' : `あと${((1 - est) * 9.5).toFixed(1)}秒`;
      text.classList.toggle('full', est >= 1 && p.alive);
    }
  }
  if (m) {
    const est = estimatedGauge(m);
    const myBar = document.querySelector('[data-my-gauge-bar]');
    if (myBar) myBar.style.width = `${est * 100}%`;
    const myWrap = document.querySelector('[data-my-gauge-wrap]');
    if (myWrap) myWrap.classList.toggle('full', est >= 1);
    const myText = document.querySelector('[data-my-gauge-text]');
    if (myText) {
      myText.textContent = !m.alive ? '脱落' : m.frozen ? '凍結中…' : est >= 1 ? '行動可能！' : `行動まで${((1 - est) * 9.5).toFixed(1)}秒`;
      myText.classList.toggle('full', est >= 1 && m.alive);
    }
    const waitBar = document.querySelector('[data-wait-gauge-bar]');
    if (waitBar) waitBar.style.width = `${est * 100}%`;
    const waitWrap = document.querySelector('[data-wait-gauge-wrap]');
    if (waitWrap) waitWrap.classList.toggle('full', est >= 1);
    const waitHead = document.querySelector('[data-wait-head]');
    if (waitHead && m.alive && !m.frozen && !lockedTargetId && est < 1) {
      waitHead.textContent = `行動まで${((1 - est) * 9.5).toFixed(1)}秒`;
    }
    const guide = document.querySelector('[data-guide-main]');
    const card = selectedCard();
    if (guide && card && card.type !== 'armor' && est < 1) {
      guide.textContent = `あと${((1 - est) * 9.5).toFixed(1)}秒で使えます。先に相手を選んで待てます`;
    }
  }
  for (const a of snap.pending) {
    const sec = Math.max(0, (a.impactAt - now) / 1000);
    const secEl = document.querySelector(`[data-pending-sec="${a.id}"]`);
    if (secEl) secEl.textContent = sec.toFixed(1);
    const incEl = document.querySelector(`[data-incoming-sec="${a.id}"]`);
    if (incEl) incEl.textContent = `${sec.toFixed(1)}秒`;
    const bar = document.querySelector(`[data-impact-bar="${a.id}"]`);
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, (1 - sec / 3) * 100))}%`;
  }
}
setInterval(updateTimeElements, 250);

// ---------------------------------------------------------------- PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      reg.update().catch(() => {});
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            $('update-banner').classList.remove('hidden');
          }
        });
      });
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; location.reload(); } });
      $('update-btn').onclick = () => {
        if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        location.reload();
      };
    } catch { /* SW非対応環境では無視 */ }
  });
}
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
let deferredPrompt = null;
function showInstallBox(html, onInstall) {
  const banner = $('install-banner');
  banner.innerHTML = html + '<button class="install-close" id="install-close" type="button" aria-label="閉じる">×</button>';
  banner.classList.remove('hidden');
  $('install-close').onclick = () => banner.classList.add('hidden');
  const b = $('install-btn');
  if (b && onInstall) b.onclick = onInstall;
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isStandalone) {
    showInstallBox(`${icon('download', 18)}<span class="install-text">アプリとして使う</span><button class="install-btn" id="install-btn" type="button">追加する</button>`, async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => {});
      deferredPrompt = null;
      $('install-banner').classList.add('hidden');
    });
  }
});
if (!isStandalone && /iPhone|iPad|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent)) {
  showInstallBox(`${icon('share', 18)}<span class="install-text">共有ボタン →「ホーム画面に追加」で全画面で遊べます</span>`, null);
}
function updateOnline() { $('offline-banner').classList.toggle('hidden', navigator.onLine); }
window.addEventListener('online', updateOnline);
window.addEventListener('offline', updateOnline);
updateOnline();

if (session) startPolling();
else showScreen('home');
