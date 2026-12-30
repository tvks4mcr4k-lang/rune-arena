'use strict';
/*
 * ルーンアリーナ Render版サーバー
 * Node.js標準ライブラリのみ。状態はインメモリ（再起動で消える）。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const GAUGE_MS = 9500;          // 行動ゲージ満タンまで（全員一律）
const IMPACT_MS = 3000;         // 攻撃の着弾カウントダウン
const MAX_HP = 40;
const HAND_SIZE = 10;
const MAX_PLAYERS = 8;
const GAME_TTL_MS = 2 * 60 * 60 * 1000;

// ---------------------------------------------------------------- カード定義
// type: weapon(攻撃) / armor(防具) / heal(回復) / miracle(奇跡)
// element: none / fire / water / wind / light / dark
// target: enemy / ally / self / allEnemies / allAllies
const CARDS = [
  // 武器 12
  { id: 'w01', name: '鉄の剣',   type: 'weapon', element: 'none',  power: 6,  icon: '🗡️', keyword: '攻撃',       target: 'enemy', desc: '無属性の攻撃。威力6。' },
  { id: 'w02', name: '炎の剣',   type: 'weapon', element: 'fire',  power: 8,  icon: '🔥', keyword: '火攻撃',     target: 'enemy', desc: '火属性の攻撃。威力8。' },
  { id: 'w03', name: '氷水の槍', type: 'weapon', element: 'water', power: 8,  icon: '💧', keyword: '水攻撃',     target: 'enemy', desc: '水属性の攻撃。威力8。' },
  { id: 'w04', name: '疾風の弓', type: 'weapon', element: 'wind',  power: 7,  icon: '🏹', keyword: '風攻撃',     target: 'enemy', desc: '風属性の攻撃。威力7。' },
  { id: 'w05', name: '聖光の杖', type: 'weapon', element: 'light', power: 9,  icon: '✨', keyword: '光攻撃',     target: 'enemy', desc: '光属性の攻撃。威力9。' },
  { id: 'w06', name: '闇の短剣', type: 'weapon', element: 'dark',  power: 7,  icon: '🌑', keyword: '闇+毒',      target: 'enemy', desc: '闇属性の攻撃。威力7。着弾時に毒を与える。', onHit: 'poison' },
  { id: 'w07', name: '大槌',     type: 'weapon', element: 'none',  power: 11, icon: '🔨', keyword: '強攻撃',     target: 'enemy', desc: '無属性の強攻撃。威力11。' },
  { id: 'w08', name: '爆炎斧',   type: 'weapon', element: 'fire',  power: 12, icon: '🪓', keyword: '火+火傷',    target: 'enemy', desc: '火属性の強攻撃。威力12。着弾時に火傷を与える。', onHit: 'burn' },
  { id: 'w09', name: '津波棍',   type: 'weapon', element: 'water', power: 11, icon: '🌊', keyword: '水強攻撃',   target: 'enemy', desc: '水属性の強攻撃。威力11。' },
  { id: 'w10', name: '雷鳴弓',   type: 'weapon', element: 'wind',  power: 10, icon: '⚡', keyword: '風強攻撃',   target: 'enemy', desc: '風属性の強攻撃。威力10。' },
  { id: 'w11', name: '暁の槍',   type: 'weapon', element: 'light', power: 13, icon: '🌅', keyword: '光最強',     target: 'enemy', desc: '光属性の最強攻撃。威力13。' },
  { id: 'w12', name: '夜叉爪',   type: 'weapon', element: 'dark',  power: 12, icon: '🦇', keyword: '闇強攻撃',   target: 'enemy', desc: '闇属性の強攻撃。威力12。' },
  // 防具 8（出現率高め）
  { id: 'a01', name: '木の盾',   type: 'armor', element: 'none',  power: 4,  icon: '🛡️', keyword: '軽減4',      target: 'self', desc: '迫る攻撃のダメージを4軽減。重ねがけ可。' },
  { id: 'a02', name: '炎鱗鎧',   type: 'armor', element: 'fire',  power: 6,  icon: '🔥', keyword: '火無効/6',   target: 'self', desc: '軽減6。火属性攻撃を無効化。重ねがけ可。' },
  { id: 'a03', name: '水鏡盾',   type: 'armor', element: 'water', power: 6,  icon: '🪞', keyword: '水無効/6',   target: 'self', desc: '軽減6。水属性攻撃を無効化。重ねがけ可。' },
  { id: 'a04', name: '風羽衣',   type: 'armor', element: 'wind',  power: 5,  icon: '🪶', keyword: '風無効/5',   target: 'self', desc: '軽減5。風属性攻撃を無効化。重ねがけ可。' },
  { id: 'a05', name: '光輝鎧',   type: 'armor', element: 'light', power: 7,  icon: '🌟', keyword: '光無効/7',   target: 'self', desc: '軽減7。光属性攻撃を無効化。重ねがけ可。' },
  { id: 'a06', name: '闇影衣',   type: 'armor', element: 'dark',  power: 7,  icon: '🌚', keyword: '闇無効/7',   target: 'self', desc: '軽減7。闇属性攻撃を無効化。重ねがけ可。' },
  { id: 'a07', name: '鋼の盾',   type: 'armor', element: 'none',  power: 8,  icon: '⚙️', keyword: '軽減8',      target: 'self', desc: '迫る攻撃のダメージを8軽減。重ねがけ可。' },
  { id: 'a08', name: '竜鱗鎧',   type: 'armor', element: 'none',  power: 10, icon: '🐉', keyword: '軽減10',     target: 'self', desc: '迫る攻撃のダメージを10軽減。重ねがけ可。' },
  // 回復 5
  { id: 'h01', name: '薬草',     type: 'heal', element: 'none',  power: 6,  icon: '🌿', keyword: '回復6',      target: 'ally', desc: '自分か味方を6回復。' },
  { id: 'h02', name: '回復薬',   type: 'heal', element: 'none',  power: 10, icon: '🧪', keyword: '回復10',     target: 'ally', desc: '自分か味方を10回復。' },
  { id: 'h03', name: '聖水',     type: 'heal', element: 'light', power: 8,  icon: '💦', keyword: '回復+浄化',  target: 'ally', desc: '自分か味方を8回復し、状態異常を治す。', cleanse: true },
  { id: 'h04', name: '大回復',   type: 'heal', element: 'none',  power: 16, icon: '❤️', keyword: '回復16',     target: 'ally', desc: '自分か味方を16回復。' },
  { id: 'h05', name: '命の雫',   type: 'heal', element: 'light', power: 22, icon: '💎', keyword: '回復22',     target: 'ally', desc: '自分か味方を22回復。' },
  // 奇跡 11
  { id: 'm01', name: '火炎嵐',   type: 'miracle', element: 'fire',  power: 6, icon: '🌋', keyword: '全体火6',   target: 'allEnemies', desc: '敵全員に火属性攻撃。威力6。' },
  { id: 'm02', name: '氷結波',   type: 'miracle', element: 'water', power: 5, icon: '❄️', keyword: '全体水+凍結', target: 'allEnemies', desc: '敵全員に水属性攻撃。威力5。着弾時に凍結。', onHit: 'freeze' },
  { id: 'm03', name: '毒霧',     type: 'miracle', element: 'dark',  power: 0, icon: '☠️', keyword: '毒',        target: 'enemy', effect: 'poison', desc: '敵1人を毒状態にする（5秒ごとに2ダメージ）。' },
  { id: 'm04', name: '凍結',     type: 'miracle', element: 'water', power: 0, icon: '🧊', keyword: 'ゲージ停止', target: 'enemy', effect: 'freeze', desc: '敵1人の行動ゲージを6秒止める。' },
  { id: 'm05', name: '浄化',     type: 'miracle', element: 'light', power: 0, icon: '🕊️', keyword: '状態回復',  target: 'ally', effect: 'cleanse', desc: '自分か味方の状態異常をすべて治す。' },
  { id: 'm06', name: '手札交換', type: 'miracle', element: 'none',  power: 0, icon: '🔄', keyword: '手札交換',  target: 'enemy', effect: 'swap', desc: '敵1人と手札をまるごと交換する。' },
  { id: 'm07', name: '結界',     type: 'miracle', element: 'light', power: 10, icon: '🔮', keyword: '障壁10',   target: 'ally', effect: 'shield', desc: '自分か味方に障壁10（ダメージを肩代わり）。' },
  { id: 'm08', name: '力のルーン', type: 'miracle', element: 'none', power: 5, icon: '💪', keyword: '次の攻撃+5', target: 'self', effect: 'buff', desc: '自分の次の攻撃の威力+5。' },
  { id: 'm09', name: '奪取',     type: 'miracle', element: 'dark',  power: 0, icon: '🖐️', keyword: 'カード奪取', target: 'enemy', effect: 'steal', desc: '敵1人の手札からランダムに1枚奪う。' },
  { id: 'm10', name: '恵みの雨', type: 'miracle', element: 'water', power: 6, icon: '🌧️', keyword: '味方全体回復', target: 'allAllies', effect: 'healAll', desc: '自分と味方全員を6回復。' },
  { id: 'm11', name: '暗黒波',   type: 'miracle', element: 'dark',  power: 7, icon: '🌀', keyword: '全体闇7',   target: 'allEnemies', desc: '敵全員に闇属性攻撃。威力7。' },
];
const CARD_BY_ID = new Map(CARDS.map(c => [c.id, c]));
// 種類ごとの出現率（防具高め：手札10枚で平均3枚）
const TYPE_WEIGHTS = [['weapon', 0.35], ['armor', 0.30], ['heal', 0.15], ['miracle', 0.20]];
const BY_TYPE = {};
for (const c of CARDS) (BY_TYPE[c.type] = BY_TYPE[c.type] || []).push(c);

let uidSeq = 1;
function drawCard() {
  let r = Math.random();
  let type = 'weapon';
  for (const [t, w] of TYPE_WEIGHTS) { if (r < w) { type = t; break; } r -= w; }
  const pool = BY_TYPE[type];
  const def = pool[Math.floor(Math.random() * pool.length)];
  return { uid: uidSeq++, defId: def.id };
}
function drawHand() { return Array.from({ length: HAND_SIZE }, drawCard); }

// ---------------------------------------------------------------- ゲーム状態
const games = new Map(); // code -> game
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() {
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!games.has(code)) return code;
  }
}
const rid = () => crypto.randomBytes(8).toString('hex');
const rtoken = () => crypto.randomBytes(24).toString('hex');

// プレイヤーアイコンは許可リスト方式（任意文字列を描画に渡さない）
const PLAYER_ICONS = ['⚔️', '🛡️', '🔥', '💧', '🌪️', '✨', '🌙', '⭐', '🐺', '🦊', '🐉', '👑', '💎', '🍀', '🎲', '👁️'];
function cleanIcon(icon) {
  return PLAYER_ICONS.includes(icon) ? icon : null;
}

// 写真アイコン: data URLを受け取り、内容ハッシュをIDとしてサーバー側に保持する。
// スナップショットには /api/avatar/<id> の参照だけ入れるので、
// ポーリングで写真データを毎回送ることはない（取得はブラウザキャッシュ任せ）。
const PHOTO_MAX_BYTES = 60 * 1024;
const avatarStore = new Map(); // id -> { type, data:Buffer }
function storePhoto(photo) {
  if (typeof photo !== 'string') return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo);
  if (!m) return null;
  if (m[2].length > Math.ceil(PHOTO_MAX_BYTES / 3) * 4 + 4) return null;
  let buf;
  try { buf = Buffer.from(m[2], 'base64'); } catch { return null; }
  if (!buf.length || buf.length > PHOTO_MAX_BYTES) return null;
  // 申告MIMEと実データ（マジックバイト）の一致を確認
  const magicOk =
    m[1] === 'image/jpeg' ? (buf[0] === 0xff && buf[1] === 0xd8) :
    m[1] === 'image/png' ? (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) :
    (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP');
  if (!magicOk) return null;
  const id = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  if (!avatarStore.has(id)) {
    avatarStore.set(id, { type: m[1], data: buf });
    while (avatarStore.size > 500) avatarStore.delete(avatarStore.keys().next().value);
  }
  return id;
}

function makePlayer(name, isCpu, team, icon, photo) {
  return {
    id: rid(), token: isCpu ? null : rtoken(), name, isCpu: !!isCpu,
    icon: isCpu ? null : cleanIcon(icon),
    photoId: isCpu ? null : storePhoto(photo),
    team: team == null ? null : team,
    hp: MAX_HP, alive: true, hand: Array(HAND_SIZE).fill(null), // 固定10スロット（空きはnull）
    gaugeMs: 0, gaugeUpdatedAt: Date.now(), frozenUntil: 0,
    poisonUntil: 0, burnUntil: 0, nextDotAt: 0,
    shield: 0, buff: 0,
    cpuReadyAt: 0, cpuPlans: new Map(),
  };
}

function createGame(mode) {
  const game = {
    code: newCode(), mode: mode === 'team' ? 'team' : 'solo',
    status: 'waiting', players: [], hostId: null,
    pending: [], events: [], eventSeq: 0, snapshotSeq: 0,
    winnerText: null, createdAt: Date.now(), updatedAt: Date.now(),
  };
  games.set(game.code, game);
  return game;
}

function pushEvent(game, kind, playerId, amount, text) {
  game.events.push({ seq: ++game.eventSeq, at: Date.now(), kind, playerId, amount: amount || 0, text: text || '' });
  if (game.events.length > 60) game.events.splice(0, game.events.length - 60);
}

function isEnemy(game, a, b) {
  if (a.id === b.id) return false;
  if (game.mode === 'team') return a.team !== b.team;
  return true;
}
function aliveEnemies(game, p) { return game.players.filter(q => q.alive && isEnemy(game, p, q)); }
function aliveAllies(game, p) { return game.players.filter(q => q.alive && !isEnemy(game, p, q)); }

// ゲージ精算：凍結中は溜まらない。それ以外は経過分を加算。
function settleGauge(p, now) {
  if (p.frozenUntil > now) { p.gaugeUpdatedAt = now; return; }
  if (p.frozenUntil && p.frozenUntil <= now) {
    p.gaugeMs = Math.min(GAUGE_MS, p.gaugeMs + (now - Math.max(p.gaugeUpdatedAt, p.frozenUntil)));
    p.frozenUntil = 0;
  } else {
    p.gaugeMs = Math.min(GAUGE_MS, p.gaugeMs + (now - p.gaugeUpdatedAt));
  }
  p.gaugeUpdatedAt = now;
}
function gaugeReady(p, now) { settleGauge(p, now); return p.gaugeMs >= GAUGE_MS; }
function consumeGauge(p, now) { p.gaugeMs = 0; p.gaugeUpdatedAt = now; p.cpuReadyAt = 0; }

// 手札は固定10スロット。使われたスロットだけがその位置で補充され、他のカードは動かない。
function handCards(p) { return p.hand.filter(Boolean); }
function refillHand(p) {
  while (p.hand.length < HAND_SIZE) p.hand.push(null);
  for (let i = 0; i < HAND_SIZE; i++) if (!p.hand[i]) p.hand[i] = drawCard();
}
function removeFromHand(p, uid) {
  const i = p.hand.findIndex(c => c && c.uid === uid);
  if (i < 0) return null;
  const card = p.hand[i];
  p.hand[i] = null;
  return card;
}

function startBattle(game) {
  const now = Date.now();
  game.status = 'playing';
  game.pending = [];
  game.winnerText = null;
  for (const p of game.players) {
    p.hp = MAX_HP; p.alive = true; p.hand = drawHand();
    p.gaugeMs = Math.floor(Math.random() * 6000);
    p.gaugeUpdatedAt = now; p.frozenUntil = 0;
    p.poisonUntil = 0; p.burnUntil = 0; p.shield = 0; p.buff = 0;
    p.cpuReadyAt = 0; p.cpuPlans = new Map();
  }
  pushEvent(game, 'info', null, 0, 'バトル開始！');
}

function checkWin(game) {
  if (game.status !== 'playing') return;
  const alive = game.players.filter(p => p.alive);
  if (game.mode === 'solo') {
    if (alive.length <= 1) {
      game.status = 'finished';
      game.winnerText = alive.length === 1 ? `${alive[0].name} の勝利！` : '引き分け';
      pushEvent(game, 'info', alive[0] ? alive[0].id : null, 0, game.winnerText);
    }
  } else {
    const red = alive.filter(p => p.team === 0).length;
    const blue = alive.filter(p => p.team === 1).length;
    if (red === 0 || blue === 0) {
      game.status = 'finished';
      game.winnerText = red > 0 ? '赤チームの勝利！' : blue > 0 ? '青チームの勝利！' : '引き分け';
      pushEvent(game, 'info', null, 0, game.winnerText);
    }
  }
}

function applyDamage(game, target, amount, label) {
  if (!target.alive || amount <= 0) return;
  let rest = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, rest);
    target.shield -= absorbed; rest -= absorbed;
    if (absorbed > 0) pushEvent(game, 'shield', target.id, absorbed, `障壁-${absorbed}`);
  }
  if (rest > 0) {
    target.hp = Math.max(0, target.hp - rest);
    pushEvent(game, 'damage', target.id, rest, `-${rest}`);
  } else if (amount > 0) {
    pushEvent(game, 'block', target.id, 0, '防いだ！');
  }
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    game.pending = game.pending.filter(a => a.targetId !== target.id);
    pushEvent(game, 'down', target.id, 0, '脱落');
  }
  checkWin(game);
}

function applyStatus(game, target, effect, now) {
  if (!target.alive) return;
  if (effect === 'poison') { target.poisonUntil = now + 20000; target.nextDotAt = now + 5000; pushEvent(game, 'status', target.id, 0, '毒！'); }
  if (effect === 'burn') { target.burnUntil = now + 20000; target.nextDotAt = now + 5000; pushEvent(game, 'status', target.id, 0, '火傷！'); }
  if (effect === 'freeze') {
    settleGauge(target, now);
    target.frozenUntil = Math.max(target.frozenUntil, now + 6000);
    pushEvent(game, 'status', target.id, 0, '凍結！');
  }
}
function cleansePlayer(p) { p.poisonUntil = 0; p.burnUntil = 0; p.frozenUntil = 0; p.gaugeUpdatedAt = Date.now(); }
function healPlayer(game, target, amount) {
  if (!target.alive) return;
  const healed = Math.min(MAX_HP - target.hp, amount);
  target.hp += healed;
  pushEvent(game, 'heal', target.id, healed, healed > 0 ? `+${healed}` : '全快');
}

function launchAttack(game, attacker, target, def, power, now) {
  const atk = {
    id: rid(), attackerId: attacker.id, targetId: target.id,
    cardName: def.name, icon: def.icon, element: def.element,
    power, impactAt: now + IMPACT_MS, onHit: def.onHit || null,
    defenses: [], // {playerId, cardName, element, reduction}
  };
  game.pending.push(atk);
  pushEvent(game, 'attack', target.id, power, `${def.icon}${power}`);
  if (target.isCpu) planCpuDefense(target, atk, now);
  return atk;
}
function defenseSummary(atk) {
  const reduction = atk.defenses.reduce((s, d) => s + d.reduction, 0);
  const nullified = atk.element !== 'none' && atk.defenses.some(d => d.element === atk.element);
  const expected = nullified ? 0 : Math.max(0, atk.power - reduction);
  return { reduction, nullified, expected, fullyBlocked: nullified || expected === 0 };
}

// 防具使用：完全に防げていない一番早い着弾の攻撃へ重ねる
function useArmor(game, player, cardUid) {
  const idx = player.hand.findIndex(c => c && c.uid === cardUid);
  if (idx < 0) return 'そのカードがありません';
  const def = CARD_BY_ID.get(player.hand[idx].defId);
  if (def.type !== 'armor') return '防具ではありません';
  const targets = game.pending
    .filter(a => a.targetId === player.id && !defenseSummary(a).fullyBlocked)
    .sort((a, b) => a.impactAt - b.impactAt);
  if (targets.length === 0) return '防ぐべき攻撃がありません（カードは温存）';
  player.hand[idx] = null;
  targets[0].defenses.push({ playerId: player.id, cardName: def.name, element: def.element, reduction: def.power });
  refillHand(player);
  const s = defenseSummary(targets[0]);
  pushEvent(game, 'defend', player.id, def.power, s.fullyBlocked ? '完全防御！' : `軽減${s.reduction}`);
  return null;
}

function resolveImpacts(game, now) {
  const due = game.pending.filter(a => a.impactAt <= now);
  if (!due.length) return;
  game.pending = game.pending.filter(a => a.impactAt > now);
  for (const atk of due) {
    const target = game.players.find(p => p.id === atk.targetId);
    if (!target || !target.alive) continue;
    const s = defenseSummary(atk);
    if (s.nullified) { pushEvent(game, 'block', target.id, 0, '属性無効！'); continue; }
    if (s.expected === 0) { pushEvent(game, 'block', target.id, 0, '完全防御！'); continue; }
    applyDamage(game, target, s.expected);
    if (atk.onHit && target.alive) {
      if (atk.onHit === 'freeze') {
        settleGauge(target, now);
        target.frozenUntil = Math.max(target.frozenUntil, now + 4000);
        pushEvent(game, 'status', target.id, 0, '凍結！');
      } else applyStatus(game, target, atk.onHit, now);
    }
  }
}

// カード使用（ゲージ消費）。エラー文字列 or null
function playCard(game, player, cardUid, targetId, now) {
  if (game.status !== 'playing') return 'バトル中ではありません';
  if (!player.alive) return '脱落しています';
  const idx = player.hand.findIndex(c => c && c.uid === cardUid);
  if (idx < 0) return 'そのカードがありません';
  const def = CARD_BY_ID.get(player.hand[idx].defId);
  if (def.type === 'armor') return useArmor(game, player, cardUid); // 防具はゲージ不要
  if (!gaugeReady(player, now)) return '行動ゲージが溜まっていません';

  const target = targetId ? game.players.find(p => p.id === targetId) : null;
  const needTarget = ['enemy', 'ally'].includes(def.target);
  if (needTarget) {
    if (!target || !target.alive) return '対象を選んでください';
    if (def.target === 'enemy' && !isEnemy(game, player, target)) return '味方は対象にできません';
    if (def.target === 'ally' && isEnemy(game, player, target)) return '敵は対象にできません';
  }

  player.hand[idx] = null; // 使ったスロットだけ空にする（補充は同じ位置）
  consumeGauge(player, now);

  if (def.type === 'weapon') {
    const power = def.power + player.buff;
    player.buff = 0;
    launchAttack(game, player, target, def, power, now);
  } else if (def.type === 'heal') {
    healPlayer(game, target, def.power);
    if (def.cleanse) { cleansePlayer(target); pushEvent(game, 'status', target.id, 0, '浄化'); }
  } else if (def.type === 'miracle') {
    switch (def.effect) {
      case 'poison': case 'freeze': applyStatus(game, target, def.effect, now); break;
      case 'cleanse': cleansePlayer(target); pushEvent(game, 'status', target.id, 0, '浄化'); break;
      case 'shield': target.shield += def.power; pushEvent(game, 'shield', target.id, def.power, `障壁+${def.power}`); break;
      case 'buff': player.buff += def.power; pushEvent(game, 'status', player.id, def.power, `攻撃+${def.power}`); break;
      case 'swap': {
        // スロットごと入れ替え（使った交換カードのスロットは相手側で補充される）
        const mine = player.hand; player.hand = target.hand; target.hand = mine;
        refillHand(player); refillHand(target);
        pushEvent(game, 'status', target.id, 0, '手札交換！');
        break;
      }
      case 'steal': {
        const filled = target.hand.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
        if (filled.length) {
          const i = filled[Math.floor(Math.random() * filled.length)];
          const stolen = target.hand[i];
          target.hand[i] = null;
          refillHand(target); // 相手は奪われたスロットだけ補充
          const empty = player.hand.findIndex(c => !c);
          if (empty >= 0) player.hand[empty] = stolen; // 使った奪取カードのスロットへ
        }
        pushEvent(game, 'status', target.id, 0, '奪われた！');
        break;
      }
      case 'healAll': for (const ally of aliveAllies(game, player)) healPlayer(game, ally, def.power); break;
      default: { // 全体攻撃
        const power = def.power + player.buff;
        player.buff = 0;
        for (const enemy of aliveEnemies(game, player)) launchAttack(game, player, enemy, def, power, now);
      }
    }
  }
  refillHand(player);
  game.updatedAt = now;
  return null;
}

// ---------------------------------------------------------------- CPU
const CPU_NAMES = ['CPUアオ', 'CPUアカ', 'CPUミドリ', 'CPUキイロ', 'CPUムラサキ', 'CPUシロ', 'CPUクロ'];
function planCpuDefense(cpu, atk, now) {
  // 完璧ではない：たまに防がない／遅れる
  const willDefend = Math.random() < 0.85;
  cpu.cpuPlans.set(atk.id, { at: now + 300 + Math.random() * 1900, willDefend });
}
function cpuDefend(game, cpu, now) {
  for (const [atkId, plan] of cpu.cpuPlans) {
    const atk = game.pending.find(a => a.id === atkId);
    if (!atk) { cpu.cpuPlans.delete(atkId); continue; }
    if (now < plan.at) continue;
    cpu.cpuPlans.delete(atkId);
    if (!plan.willDefend || !cpu.alive) continue;
    // 重ねがけするが、途中で止めることもある（温存・判断ミス）
    let guard = 0;
    while (!defenseSummary(atk).fullyBlocked && guard++ < 4) {
      const armors = handCards(cpu)
        .map(c => ({ c, def: CARD_BY_ID.get(c.defId) }))
        .filter(x => x.def.type === 'armor')
        .sort((a, b) => {
          const am = a.def.element === atk.element && atk.element !== 'none' ? 1 : 0;
          const bm = b.def.element === atk.element && atk.element !== 'none' ? 1 : 0;
          return bm - am || b.def.power - a.def.power;
        });
      if (!armors.length) break;
      const s = defenseSummary(atk);
      // 予想ダメージが小さければ温存しがち
      if (s.expected <= 3 && Math.random() < 0.6) break;
      if (guard > 1 && Math.random() < 0.25) break;
      useArmor(game, cpu, armors[0].c.uid);
    }
  }
}
function cpuAct(game, cpu, now) {
  if (!cpu.alive || game.status !== 'playing') return;
  if (!gaugeReady(cpu, now)) { cpu.cpuReadyAt = 0; return; }
  if (!cpu.cpuReadyAt) cpu.cpuReadyAt = now + Math.random() * 1500;
  if (now < cpu.cpuReadyAt) return;

  const enemies = aliveEnemies(game, cpu);
  const allies = aliveAllies(game, cpu);
  if (!enemies.length) return;
  const hand = handCards(cpu).map(c => ({ c, def: CARD_BY_ID.get(c.defId) }));
  const pick = (list) => list.length ? list[Math.floor(Math.random() * list.length)] : null;

  // 1) 味方・自分の回復／浄化を優先
  const hurt = allies.filter(p => p.hp <= MAX_HP * 0.45).sort((a, b) => a.hp - b.hp)[0];
  const heals = hand.filter(x => x.def.type === 'heal');
  if (hurt && heals.length && Math.random() < 0.85) {
    const best = heals.sort((a, b) => b.def.power - a.def.power)[0];
    playCard(game, cpu, best.c.uid, hurt.id, now); return;
  }
  const afflicted = allies.find(p => p.poisonUntil > now || p.burnUntil > now || p.frozenUntil > now);
  const cleanses = hand.filter(x => x.def.effect === 'cleanse' || x.def.cleanse);
  if (afflicted && cleanses.length && Math.random() < 0.8) {
    playCard(game, cpu, cleanses[0].c.uid, afflicted.id, now); return;
  }
  // 2) 全体攻撃（敵が複数）
  const aoe = hand.filter(x => x.def.target === 'allEnemies');
  if (aoe.length && enemies.length >= 2 && Math.random() < 0.8) {
    playCard(game, cpu, pick(aoe).c.uid, null, now); return;
  }
  // 3) 凍結・毒などの妨害
  const tricks = hand.filter(x => ['freeze', 'poison', 'steal', 'swap'].includes(x.def.effect));
  if (tricks.length && Math.random() < 0.35) {
    const t = pick(tricks);
    const target = enemies.sort((a, b) => b.hp - a.hp)[0];
    playCard(game, cpu, t.c.uid, target.id, now); return;
  }
  // 4) 武器で一番弱っている敵を攻撃
  const weapons = hand.filter(x => x.def.type === 'weapon');
  if (weapons.length) {
    const best = weapons.sort((a, b) => b.def.power - a.def.power)[0];
    const target = enemies.sort((a, b) => a.hp - b.hp)[0];
    playCard(game, cpu, best.c.uid, target.id, now); return;
  }
  // 5) 回復・結界・強化など使えるもの
  const misc = hand.filter(x => x.def.type !== 'armor');
  if (misc.length) {
    const m = pick(misc);
    const target = m.def.target === 'ally' ? cpu.id : m.def.target === 'enemy' ? enemies[0].id : null;
    if (!playCard(game, cpu, m.c.uid, target, now)) return;
  }
  // 6) 何もなければ捨てて引き直す（防具が多すぎる場合も）
  const armors = hand.filter(x => x.def.type === 'armor');
  const discard = armors.length > 3 ? armors[0] : hand[0];
  removeFromHand(cpu, discard.c.uid);
  consumeGauge(cpu, now);
  refillHand(cpu);
}

// ---------------------------------------------------------------- スナップショット
function publicPlayer(game, p, now) {
  settleGauge(p, now);
  return {
    id: p.id, name: p.name, icon: p.icon || null,
    photo: p.photoId ? `/api/avatar/${p.photoId}` : null,
    isCpu: p.isCpu, team: p.team,
    hp: p.hp, maxHp: MAX_HP, alive: p.alive,
    gauge: Math.min(1, p.gaugeMs / GAUGE_MS),
    frozen: p.frozenUntil > now,
    poison: p.poisonUntil > now, burn: p.burnUntil > now,
    shield: p.shield, buff: p.buff, handCount: handCards(p).length,
    isHost: game.hostId === p.id,
  };
}
function snapshot(game, me) {
  const now = Date.now();
  return {
    code: game.code, mode: game.mode, status: game.status,
    serverTime: now, version: ++game.snapshotSeq, winnerText: game.winnerText,
    hostId: game.hostId, myId: me ? me.id : null,
    players: game.players.map(p => publicPlayer(game, p, now)),
    myHand: me ? me.hand.map(c => (c ? { uid: c.uid, ...CARD_BY_ID.get(c.defId) } : null)) : [], // スロット順、空きはnull
    pending: game.pending
      .slice().sort((a, b) => a.impactAt - b.impactAt)
      .map(a => {
        const s = defenseSummary(a);
        return {
          id: a.id, attackerId: a.attackerId, targetId: a.targetId,
          cardName: a.cardName, icon: a.icon, element: a.element, power: a.power,
          impactAt: a.impactAt, reduction: s.reduction, nullified: s.nullified,
          expected: s.expected, defenseCount: a.defenses.length,
        };
      }),
    events: game.events.slice(-30),
  };
}

// ---------------------------------------------------------------- アクション処理
function cleanName(name) {
  const n = String(name == null ? '' : name).trim().slice(0, 12);
  return n || 'プレイヤー';
}
function addCpu(game, team) {
  if (game.players.length >= MAX_PLAYERS) return null;
  const used = new Set(game.players.map(p => p.name));
  const name = CPU_NAMES.find(n => !used.has(n)) || `CPU${game.players.length}`;
  let t = team;
  if (game.mode === 'team' && t == null) {
    const red = game.players.filter(p => p.team === 0).length;
    const blue = game.players.filter(p => p.team === 1).length;
    t = red <= blue ? 0 : 1;
  }
  const cpu = makePlayer(name, true, game.mode === 'team' ? t : null);
  game.players.push(cpu);
  return cpu;
}
function teamCounts(game) {
  return [0, 1].map(t => game.players.filter(p => p.team === t).length);
}

function handleCreate(body) {
  const kind = body.kind;
  const name = cleanName(body.name);
  const icon = cleanIcon(body.icon);
  if (kind === 'cpu-solo') {
    const cpuCount = Math.max(1, Math.min(7, Number(body.cpuCount) || 3));
    const game = createGame('solo');
    const me = makePlayer(name, false, null, icon, body.photo);
    game.players.push(me); game.hostId = me.id;
    for (let i = 0; i < cpuCount; i++) addCpu(game);
    startBattle(game);
    return { game, me };
  }
  if (kind === 'cpu-team') {
    const size = Math.max(2, Math.min(4, Number(body.teamSize) || 2));
    const game = createGame('team');
    const me = makePlayer(name, false, 0, icon, body.photo);
    game.players.push(me); game.hostId = me.id;
    for (let i = 1; i < size; i++) addCpu(game, 0);
    for (let i = 0; i < size; i++) addCpu(game, 1);
    startBattle(game);
    return { game, me };
  }
  if (kind === 'room') {
    const game = createGame(body.mode === 'team' ? 'team' : 'solo');
    const me = makePlayer(name, false, game.mode === 'team' ? 0 : null, icon, body.photo);
    game.players.push(me); game.hostId = me.id;
    return { game, me };
  }
  return { error: '不正なリクエストです' };
}

function handleAction(game, me, body) {
  const now = Date.now();
  const action = body.action;
  const isHost = game.hostId === me.id;
  switch (action) {
    case 'start': {
      if (!isHost) return 'ホストだけが開始できます';
      if (game.status === 'playing') return 'すでに開始しています';
      if (game.players.length < 2) return '2人以上必要です';
      if (game.mode === 'team') {
        const [r, b] = teamCounts(game);
        if (r < 2 || b < 2) return 'チーム戦は最低2対2です（CPUでそろえてください）';
        if (r !== b) return '両チームの人数をそろえてください';
      }
      startBattle(game);
      return null;
    }
    case 'rematch': {
      if (!isHost) return 'ホストだけが再戦できます';
      if (game.status !== 'finished') return 'まだ終わっていません';
      startBattle(game);
      return null;
    }
    case 'addCpu': {
      if (!isHost) return 'ホストだけがCPUを追加できます';
      if (game.status === 'playing') return 'バトル中は追加できません';
      if (!addCpu(game)) return '満員です';
      return null;
    }
    case 'fillTeamCpu': {
      if (!isHost) return 'ホストだけが操作できます';
      if (game.mode !== 'team') return 'チーム戦ではありません';
      if (game.status === 'playing') return 'バトル中は変更できません';
      let [r, b] = teamCounts(game);
      const target = Math.max(2, r, b);
      while (r < target && addCpu(game, 0)) r++;
      while (b < target && addCpu(game, 1)) b++;
      return null;
    }
    case 'setMode': {
      if (!isHost) return 'ホストだけが変更できます';
      if (game.status === 'playing') return 'バトル中は変更できません';
      game.mode = body.mode === 'team' ? 'team' : 'solo';
      game.players.forEach((p, i) => { p.team = game.mode === 'team' ? i % 2 : null; });
      return null;
    }
    case 'setTeam': {
      if (game.mode !== 'team') return 'チーム戦ではありません';
      if (game.status === 'playing') return 'バトル中は変更できません';
      me.team = body.team === 1 ? 1 : 0;
      return null;
    }
    case 'setName':
    case 'setProfile': {
      if (game.status === 'playing') return 'バトル中は変更できません';
      me.name = cleanName(body.name);
      if (body.icon !== undefined) me.icon = cleanIcon(body.icon);
      if (body.photo !== undefined) me.photoId = storePhoto(body.photo);
      return null;
    }
    case 'removePlayer': {
      if (!isHost) return 'ホストだけが外せます';
      if (game.status === 'playing') return 'バトル中は外せません';
      const i = game.players.findIndex(p => p.id === body.playerId);
      if (i < 0 || game.players[i].id === me.id) return '対象が不正です';
      game.players.splice(i, 1);
      return null;
    }
    case 'play': return playCard(game, me, Number(body.cardUid), body.targetId || null, now);
    case 'defend': {
      if (game.status !== 'playing' || !me.alive) return '今は防御できません';
      return useArmor(game, me, Number(body.cardUid));
    }
    case 'discard': {
      if (game.status !== 'playing' || !me.alive) return '今は捨てられません';
      if (!gaugeReady(me, now)) return '行動ゲージが溜まっていません';
      if (!removeFromHand(me, Number(body.cardUid))) return 'そのカードがありません';
      consumeGauge(me, now);
      refillHand(me);
      return null;
    }
    case 'leave': {
      const i = game.players.findIndex(p => p.id === me.id);
      if (i >= 0) {
        const wasHost = game.hostId === me.id;
        if (game.status === 'playing' && me.alive) {
          me.alive = false; me.hp = 0;
          game.pending = game.pending.filter(a => a.targetId !== me.id);
          pushEvent(game, 'down', me.id, 0, '退出');
          checkWin(game);
        }
        game.players.splice(i, 1);
        if (wasHost) {
          const next = game.players.find(p => !p.isCpu) || game.players[0];
          game.hostId = next ? next.id : null;
        }
        if (!game.players.some(p => !p.isCpu)) games.delete(game.code);
      }
      return null;
    }
    default: return '不明なアクションです';
  }
}

// ---------------------------------------------------------------- ゲームループ
setInterval(() => {
  const now = Date.now();
  for (const [code, game] of games) {
    if (now - game.updatedAt > GAME_TTL_MS && now - game.createdAt > GAME_TTL_MS) {
      games.delete(code); continue;
    }
    if (game.status !== 'playing') continue;
    game.updatedAt = now;
    for (const p of game.players) {
      if (!p.alive) continue;
      settleGauge(p, now);
      // 毒・火傷の継続ダメージ
      if ((p.poisonUntil > now || p.burnUntil > now) && now >= p.nextDotAt) {
        p.nextDotAt = now + 5000;
        applyDamage(game, p, 2);
      }
      if (p.isCpu) { cpuDefend(game, p, now); cpuAct(game, p, now); }
    }
    resolveImpacts(game, now);
    checkWin(game);
  }
}, 200);

// ---------------------------------------------------------------- HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

// 簡易レート制限（IPごと 60秒に900リクエスト）
const rateMap = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (rateMap.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now);
  rateMap.set(ip, arr);
  if (rateMap.size > 5000) rateMap.clear();
  return arr.length > 900;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      // 写真アイコン（最大60KB→base64約80KB）込みでも通る上限
      if (size > 131072) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

function findPlayer(game, req) {
  const token = req.headers['x-player-token'];
  if (!token || typeof token !== 'string') return null;
  return game.players.find(p => p.token && p.token === token) || null;
}

async function handleApi(req, res, url) {
  const ip = req.socket.remoteAddress || 'unknown';
  if (rateLimited(ip)) return sendJson(res, 429, { error: 'リクエストが多すぎます' });

  // 写真アイコン取得（内容ハッシュIDなのでimmutableキャッシュ可。SWは/api/をキャッシュしない）
  const avatarMatch = req.method === 'GET' && /^\/api\/avatar\/([a-f0-9]{32})$/.exec(url.pathname);
  if (avatarMatch) {
    const entry = avatarStore.get(avatarMatch[1]);
    if (!entry) return sendJson(res, 404, { error: '見つかりません' });
    res.writeHead(200, {
      'Content-Type': entry.type,
      'Content-Length': entry.data.length,
      'Cache-Control': 'public, max-age=86400, immutable',
    });
    return res.end(entry.data);
  }

  if (req.method === 'POST' && url.pathname === '/api/create') {
    const body = await readBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: '不正なリクエストです' });
    const { game, me, error } = handleCreate(body);
    if (error) return sendJson(res, 400, { error });
    return sendJson(res, 200, { code: game.code, playerId: me.id, token: me.token, snapshot: snapshot(game, me) });
  }
  if (req.method === 'POST' && url.pathname === '/api/join') {
    const body = await readBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: '不正なリクエストです' });
    const code = String(body.code || '').trim().toUpperCase();
    const game = games.get(code);
    if (!game) return sendJson(res, 404, { error: 'ルームが見つかりません' });
    if (game.status === 'playing') return sendJson(res, 409, { error: 'すでにバトル中です' });
    if (game.players.length >= MAX_PLAYERS) return sendJson(res, 409, { error: '満員です' });
    let team = null;
    if (game.mode === 'team') { const [r, b] = teamCounts(game); team = r <= b ? 0 : 1; }
    const me = makePlayer(cleanName(body.name), false, team, body.icon, body.photo);
    game.players.push(me);
    game.updatedAt = Date.now();
    return sendJson(res, 200, { code: game.code, playerId: me.id, token: me.token, snapshot: snapshot(game, me) });
  }
  if (req.method === 'GET' && url.pathname === '/api/state') {
    const game = games.get(String(url.searchParams.get('code') || '').toUpperCase());
    if (!game) return sendJson(res, 404, { error: 'ルームが見つかりません' });
    const me = findPlayer(game, req);
    if (!me) return sendJson(res, 401, { error: '認証エラー' });
    return sendJson(res, 200, { snapshot: snapshot(game, me) });
  }
  if (req.method === 'POST' && url.pathname === '/api/action') {
    const body = await readBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: '不正なリクエストです' });
    const game = games.get(String(body.code || '').toUpperCase());
    if (!game) return sendJson(res, 404, { error: 'ルームが見つかりません' });
    const me = findPlayer(game, req);
    if (!me) return sendJson(res, 401, { error: '認証エラー' });
    const error = handleAction(game, me, body);
    game.updatedAt = Date.now();
    if (error) return sendJson(res, 400, { error, snapshot: snapshot(game, me) });
    return sendJson(res, 200, { snapshot: snapshot(game, me) });
  }
  return sendJson(res, 404, { error: '見つかりません' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end('ok');
    }
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);

    // 静的配信
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
    if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('forbidden'); }
    fs.readFile(filePath, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('not found'); }
      const ext = path.extname(filePath);
      const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
      if (pathname === '/sw.js' || pathname === '/index.html' || ext === '.webmanifest' || ext === '.css' || ext === '.js') {
        headers['Cache-Control'] = 'no-cache';
      } else {
        headers['Cache-Control'] = 'public, max-age=86400';
      }
      if (pathname === '/sw.js') headers['Service-Worker-Allowed'] = '/';
      res.writeHead(200, headers);
      res.end(data);
    });
  } catch (e) {
    if (!res.headersSent) sendJson(res, 500, { error: 'サーバーエラー' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ルーンアリーナ listening on http://0.0.0.0:${PORT}`);
});
