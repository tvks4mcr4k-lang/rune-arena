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

const GAUGE_MS = 9000;          // 行動ゲージ満タンまで（全員一律）
const IMPACT_MS = 4500;         // 攻撃の着弾カウントダウン
const FREEZE_MS = 4000;         // 凍結でゲージが止まる時間
const AMBUSH_MS = 15000;        // 不意打ち状態の持続時間
const AMBUSH_IMPACT_MS = 800;   // 不意打ち状態の相手への攻撃の着弾時間
const GOD_MS = 20000;           // 隠しバフ「唯一神」の持続時間（全ての攻撃を無効化）
const GOD_GAUGE_MS = 12000;     // 全知全能使用後の行動間隔（次の1ターンだけ。その後は通常に戻る）
const OMNISCIENT_CHANCE = 0.0005; // 隠しカード「全知全能」を引く確率（1枚ごとに0.05%）
const MAX_HP = 50;
const MIN_MAX_HP = 10;          // 「退化」で下げられる最大HPの下限
const HAND_SIZE = 10;
const MAX_PLAYERS = 8;
const GAME_TTL_MS = 2 * 60 * 60 * 1000;
const MATCH_SIZE = 4;           // ランダムマッチの定員（個人戦4人 / チーム戦2対2）
let MATCH_WAIT_MS = Number(process.env.RA_MATCH_WAIT_MS) || 30000; // 2人以上でCPU補充開始までの待ち
const MATCH_STALE_MS = 15000;   // マッチング待機中にポーリングが途絶えたらキューから外す
const CHAT_MAX_LEN = 60;
const CHAT_HISTORY = 30;
const CHAT_INTERVAL_MS = 2000;  // 連投制限（1人あたり2秒に1件）
const CHAT_STAMPS = ['よろしく！', 'ありがとう', 'すごい！', 'ごめん', 'がんばろう', 'GG'];
// チュートリアル: 練習相手1体との台本対戦。手札は固定配布＋武器/防具/回復だけの補充で、
// 奇跡・隠しカードは出ない。敵HPは低め、プレイヤーは倒れない（HP下限1）。
const TUTORIAL_ENEMY_HP = 30;
const TUTORIAL_HAND = ['w01', 'a01', 'h01', 'w05', 'a04', 'h01', 'w04', 'a03', 'w01', 'a01'];
const TUTORIAL_REFILL = ['w05', 'a04', 'h01', 'w01', 'a01', 'w04', 'h01', 'a03'];

// ---------------------------------------------------------------- カード定義
// type: weapon(攻撃) / armor(防具) / heal(回復) / miracle(奇跡) / god(隠し)
// target: enemy / ally / self / allEnemies / allAllies
// weight: 抽選ウェイト（合計1000）。種類比は武器35%・防具30%・回復15%・奇跡20%で、
// 防具は手札10枚に平均3枚。強力なカードほど出にくい。
const CARDS = [
  // 武器 8（合計350=35%）
  { id: 'w04', name: '短剣',     type: 'weapon', power: 5,  weight: 60, icon: '🔪', keyword: '着弾2.5秒',  target: 'enemy',      impactMs: 2500, desc: '敵1人に攻撃。威力5、着弾まで2.5秒と速い。' },
  { id: 'w01', name: '剣',       type: 'weapon', power: 8,  weight: 65, icon: '🗡️', keyword: '攻撃',       target: 'enemy',      desc: '敵1人に攻撃。威力8。' },
  { id: 'w05', name: '槍',       type: 'weapon', power: 10, weight: 60, icon: '🔱', keyword: '攻撃10',     target: 'enemy',      desc: '敵1人に攻撃。威力10。' },
  { id: 'w06', name: '弓',       type: 'weapon', power: 7,  weight: 40, icon: '🏹', keyword: '不意打ち+5', target: 'enemy',      ambushBonus: 5, desc: '敵1人に攻撃。威力7、不意打ち状態の相手には+5（合計12）。' },
  { id: 'w07', name: '鎌',       type: 'weapon', power: 9,  weight: 40, icon: '🌙', keyword: '吸収3',      target: 'enemy',      drain: 3, desc: '敵1人に攻撃。威力9、着弾時に自分を3回復（吸収）。' },
  { id: 'w02', name: '大槌',     type: 'weapon', power: 13, weight: 25, icon: '🔨', keyword: '強攻撃',     target: 'enemy',      desc: '敵1人に強攻撃。威力13。' },
  { id: 'w08', name: '大剣',     type: 'weapon', power: 16, weight: 25, icon: '⚔️', keyword: '着弾7秒',    target: 'enemy',      impactMs: 7000, desc: '敵1人に大攻撃。威力16、着弾まで7秒と遅い。' },
  { id: 'w03', name: '嵐',       type: 'weapon', power: 6,  weight: 35, icon: '🌪️', keyword: '全体攻撃',   target: 'allEnemies', desc: '敵全員に攻撃。威力6。' },
  // 防具 7（合計300=30%・重ねがけ可）
  { id: 'a03', name: '布の服',   type: 'armor',  power: 3,  weight: 60, icon: '👕', keyword: '軽減3',      target: 'self',       desc: '迫る攻撃のダメージを3軽減。重ねがけ可。' },
  { id: 'a04', name: '革鎧',     type: 'armor',  power: 5,  weight: 60, icon: '🧥', keyword: '軽減5',      target: 'self',       desc: '迫る攻撃のダメージを5軽減。重ねがけ可。' },
  { id: 'a01', name: '盾',       type: 'armor',  power: 6,  weight: 60, icon: '🛡️', keyword: '軽減6',      target: 'self',       desc: '迫る攻撃のダメージを6軽減。重ねがけ可。' },
  { id: 'a05', name: '鏡の盾',   type: 'armor',  power: 4,  weight: 30, icon: '🪞', keyword: '反射3',      target: 'self',       reflect: 3, desc: '迫る攻撃のダメージを4軽減し、着弾時に攻撃者へ3ダメージ反射。重ねがけ可（反射も重なる）。' },
  { id: 'a06', name: '鎖帷子',   type: 'armor',  power: 8,  weight: 45, icon: '⛓️', keyword: '軽減8',      target: 'self',       desc: '迫る攻撃のダメージを8軽減。重ねがけ可。' },
  { id: 'a02', name: '大盾',     type: 'armor',  power: 10, weight: 25, icon: '🛡️', keyword: '軽減10',     target: 'self',       desc: '迫る攻撃のダメージを10軽減。重ねがけ可。' },
  { id: 'a07', name: '鉄鎧',     type: 'armor',  power: 12, weight: 20, icon: '🦾', keyword: '軽減12',     target: 'self',       desc: '迫る攻撃のダメージを12軽減。重ねがけ可。' },
  // 回復 3（合計150=15%）
  { id: 'h01', name: '回復薬',   type: 'heal',   power: 10, weight: 90, icon: '🧪', keyword: '回復10',     target: 'ally',       desc: '自分か味方を10回復。' },
  { id: 'h02', name: '大回復',   type: 'heal',   power: 18, weight: 30, icon: '❤️', keyword: '回復18',     target: 'ally',       desc: '自分か味方を18回復。' },
  { id: 'h03', name: '恵みの雨', type: 'heal',   power: 7,  weight: 30, icon: '🌧️', keyword: '全体回復',   target: 'allAllies',  effect: 'healAll', desc: '自分と味方全員を7回復。' },
  // 奇跡 7（合計200=20%を7種でほぼ等分）
  { id: 'm01', name: '毒',       type: 'miracle', power: 0, weight: 29, icon: '☠️', keyword: '継続2',         target: 'enemy',      effect: 'poison', desc: '敵1人を毒状態にする（5秒ごとに2ダメージ）。' },
  { id: 'm02', name: '凍結',     type: 'miracle', power: 0, weight: 29, icon: '🧊', keyword: 'ゲージ停止', target: 'enemy',      effect: 'freeze', desc: '敵1人の行動ゲージを4秒止める。' },
  { id: 'm03', name: '浄化',     type: 'miracle', power: 0, weight: 29, icon: '🕊️', keyword: '状態異常',   target: 'ally',       effect: 'cleanse', desc: '自分か味方の状態異常をすべて治す。' },
  { id: 'm04', name: '結界',     type: 'miracle', power: 6, weight: 29, icon: '🔮', keyword: '障壁6',     target: 'ally',       effect: 'shield', desc: '自分か味方に障壁6（攻撃1発を最大6まで肩代わりして壊れる）。' },
  { id: 'm05', name: '不意打ち', type: 'miracle', power: 0, weight: 28, icon: '⚡', keyword: '着弾0.8秒',  target: 'enemy',      effect: 'ambush', desc: '敵1人を不意打ち状態にする（15秒間、その相手への攻撃が0.8秒で着弾）。' },
  { id: 'm06', name: '進化',     type: 'miracle', power: 10, weight: 28, icon: '🧬', keyword: '最大HP+10', target: 'self',       effect: 'evolve', desc: '自分の最大HP+10、現在HPも10回復。重ねがけ可。' },
  { id: 'm07', name: '退化',     type: 'miracle', power: 10, powerLabel: '-10', weight: 28, icon: '🥀', keyword: '最大HP低下', target: 'enemy',    effect: 'devolve', desc: '敵1人の最大HP-10（現在HPが新しい最大HPを超えていたらそこまで下がる。下限10・重ねがけ可・浄化では戻らない）。' },
  // 隠しカード（カード一覧・遊び方には載せない。抽選はウェイトではなく0.05%の独立判定）
  { id: 'x01', name: '全知全能', type: 'god', power: 90, powerLabel: '90%', weight: 0, icon: '👁️', keyword: '防御不能', target: 'enemy', effect: 'omniscient', hidden: true,
    desc: '敵1人の現在HPの90%を削る（即時・防御不能・防具も結界も無視。残りHPは現在HPの10%・切り上げで、単独では倒せない）。自分は20秒間「唯一神」となり全ての攻撃を無効化するが、代償として次の1ターンだけ行動間隔が12秒になる。' },
];
const CARD_BY_ID = new Map(CARDS.map(c => [c.id, c]));
const TOTAL_WEIGHT = CARDS.reduce((sum, c) => sum + c.weight, 0);

let uidSeq = 1;
function drawCardDef() {
  // 隠しカードは1枚ごとに0.05%の独立判定。外れた場合は従来25種のウェイト比のまま引く
  // （25種の出現比は全体の99.95%に収まる形でほぼ維持される）
  if (Math.random() < OMNISCIENT_CHANCE) return CARD_BY_ID.get('x01');
  let r = Math.random() * TOTAL_WEIGHT;
  let def = CARDS[CARDS.length - 2]; // ウェイト0の隠しカードには落ちない
  for (const c of CARDS) { if (r < c.weight) { def = c; break; } r -= c.weight; }
  return def;
}
function makeCard(defId) { return { uid: uidSeq++, defId }; }
function drawCard() {
  return makeCard(drawCardDef().id);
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
    hp: MAX_HP, maxHp: MAX_HP, alive: true, hand: Array(HAND_SIZE).fill(null), // 固定10スロット（空きはnull）
    gaugeMs: 0, gaugeUpdatedAt: Date.now(), frozenUntil: 0, gaugeIntervalMs: GAUGE_MS,
    poisonUntil: 0, nextDotAt: 0, ambushUntil: 0, godUntil: 0,
    shield: 0,
    cpuReadyAt: 0, cpuPlans: new Map(), lastChatAt: 0,
  };
}

function createGame(mode, kind) {
  const game = {
    code: newCode(), mode: mode === 'team' ? 'team' : 'solo', kind: kind || 'room',
    chat: [], chatSeq: 0,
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
// 満タンまでの時間はプレイヤーごと（通常9秒、全知全能使用後の次の1ターンだけ12秒）
function gaugeInterval(p) { return p.gaugeIntervalMs || GAUGE_MS; }
function settleGauge(p, now) {
  const cap = gaugeInterval(p);
  if (p.frozenUntil > now) { p.gaugeUpdatedAt = now; return; }
  if (p.frozenUntil && p.frozenUntil <= now) {
    p.gaugeMs = Math.min(cap, p.gaugeMs + (now - Math.max(p.gaugeUpdatedAt, p.frozenUntil)));
    p.frozenUntil = 0;
  } else {
    p.gaugeMs = Math.min(cap, p.gaugeMs + (now - p.gaugeUpdatedAt));
  }
  p.gaugeUpdatedAt = now;
}
function gaugeReady(p, now) { settleGauge(p, now); return p.gaugeMs >= gaugeInterval(p); }
// ゲージを消費する行動（カード使用・捨てて引き直し）で1ターンが終わる。
// 全知全能の代償（間隔12秒）は次の1ターンだけなので、消費時に通常間隔へ戻す。
// 全知全能自体の使用時は、消費の後に効果側で12秒へ延ばすため影響しない。
function consumeGauge(p, now) {
  p.gaugeMs = 0; p.gaugeUpdatedAt = now; p.cpuReadyAt = 0;
  p.gaugeIntervalMs = GAUGE_MS;
}

// 手札は固定10スロット。使われたスロットだけがその位置で補充され、他のカードは動かない。
function handCards(p) { return p.hand.filter(Boolean); }
function refillHand(p) {
  while (p.hand.length < HAND_SIZE) p.hand.push(null);
  for (let i = 0; i < HAND_SIZE; i++) {
    if (p.hand[i]) continue;
    // チュートリアル中は武器・防具・回復だけを決まった順で補充する（詰み防止）
    p.hand[i] = p.tutorialDeck
      ? makeCard(p.tutorialDeck[p.tutorialDeckIdx++ % p.tutorialDeck.length])
      : drawCard();
  }
}
// チュートリアルの各ステップで必要な種類のカードが手札に無ければ、最後のスロットに配る
function ensureTutorialCard(p, type, defId) {
  if (p.hand.some(c => c && CARD_BY_ID.get(c.defId).type === type)) return;
  p.hand[HAND_SIZE - 1] = makeCard(defId);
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
  game.startedAt = now;
  for (const p of game.players) {
    p.hp = MAX_HP; p.maxHp = MAX_HP; p.alive = true; p.hand = drawHand();
    p.gaugeMs = Math.floor(Math.random() * 5760);
    p.gaugeUpdatedAt = now; p.frozenUntil = 0; p.gaugeIntervalMs = GAUGE_MS;
    p.poisonUntil = 0; p.ambushUntil = 0; p.godUntil = 0; p.shield = 0;
    p.cpuReadyAt = 0; p.cpuPlans = new Map();
    p.tutorialDeck = null; p.tutorialDeckIdx = 0;
  }
  if (game.kind === 'tutorial') {
    const human = game.players.find(p => !p.isCpu);
    const dummy = game.players.find(p => p.isCpu);
    game.tutorial = { step: 0, nextEnemyAttackAt: 0 };
    if (human) {
      human.hand = TUTORIAL_HAND.map(makeCard);
      human.gaugeMs = 5800; // まず約3秒待ってゲージ満タンを体験する
      human.tutorialDeck = TUTORIAL_REFILL;
    }
    if (dummy) {
      dummy.hp = TUTORIAL_ENEMY_HP; dummy.maxHp = TUTORIAL_ENEMY_HP;
      dummy.hand = TUTORIAL_HAND.map(makeCard);
      dummy.gaugeMs = 0;
    }
  } else {
    game.tutorial = null;
  }
  pushEvent(game, 'info', null, 0, 'バトル開始！');
}

function checkWin(game) {
  if (game.status !== 'playing') return;
  const alive = game.players.filter(p => p.alive);
  if (game.mode === 'solo') {
    if (alive.length <= 1) {
      game.status = 'finished';
      game.winnerText = game.kind === 'tutorial' && alive.length === 1 && !alive[0].isCpu
        ? 'チュートリアル完了！'
        : alive.length === 1 ? `${alive[0].name} の勝利！` : '引き分け';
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

// source: 'attack'(攻撃カードの着弾) / 'poison'(毒の継続) / 'omniscient'(全知全能)
// - 唯一神中は全ての攻撃（毒含む）が無効化され、障壁も減らない
// - 結界の障壁は攻撃カードの着弾1発で全て壊れる（吸収しきれても残量は残らない）
// - 毒は障壁を消費・破壊しない（そのままHPへ）
// - 全知全能は障壁を無視して通り、障壁は壊れない
function applyDamage(game, target, amount, opts) {
  if (!target.alive || amount <= 0) return;
  const { now = Date.now(), source = 'attack', label = null } = opts || {};
  if (target.godUntil > now) {
    pushEvent(game, 'god', target.id, 0, '無効化！');
    return;
  }
  let rest = amount;
  if (source === 'attack' && target.shield > 0) {
    const absorbed = Math.min(target.shield, rest);
    target.shield = 0; // 1発で全て破壊（残量は残らない）
    rest -= absorbed;
    pushEvent(game, 'shield', target.id, absorbed, '結界破壊！');
  }
  if (rest > 0) {
    target.hp = Math.max(game.kind === 'tutorial' && !target.isCpu ? 1 : 0, target.hp - rest); // チュートリアルでは倒れない
    pushEvent(game, 'damage', target.id, rest, label || `-${rest}`);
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
  if (effect === 'freeze') {
    settleGauge(target, now);
    target.frozenUntil = Math.max(target.frozenUntil, now + FREEZE_MS);
    pushEvent(game, 'status', target.id, 0, '凍結！');
  }
  if (effect === 'ambush') {
    // 重ねがけは残り時間を15秒に更新するだけ（着弾はさらに短くならない）
    target.ambushUntil = now + AMBUSH_MS;
    pushEvent(game, 'status', target.id, 0, '不意打ち！');
  }
}
// 浄化は状態異常のみ。隠しバフ「唯一神」はバフなので消えない
function cleansePlayer(p) { p.poisonUntil = 0; p.frozenUntil = 0; p.ambushUntil = 0; p.gaugeUpdatedAt = Date.now(); }
function healPlayer(game, target, amount) {
  if (!target.alive) return;
  const healed = Math.min((target.maxHp || MAX_HP) - target.hp, amount);
  target.hp += healed;
  pushEvent(game, 'heal', target.id, healed, healed > 0 ? `+${healed}` : '全快');
}

function launchAttack(game, attacker, target, def, power, now) {
  // 不意打ち状態の相手への攻撃は着弾が極端に速い（全体攻撃でも対象ごとに判定）。
  // 短剣（2.5秒）・大剣（7秒）など個別着弾時間より不意打ち（0.8秒）が優先される。
  const fast = target.ambushUntil > now;
  // 弓は不意打ち状態の相手に威力+5
  const finalPower = power + (fast && def.ambushBonus ? def.ambushBonus : 0);
  const atk = {
    id: rid(), attackerId: attacker.id, targetId: target.id,
    cardName: def.name, icon: def.icon,
    power: finalPower, impactAt: now + (fast ? AMBUSH_IMPACT_MS : (def.impactMs || IMPACT_MS)), fast,
    drain: def.drain || 0, // 鎌: 着弾時に使用者を回復（唯一神で無効化されたら回復なし）
    defenses: [], // {playerId, cardName, reduction, reflect}
  };
  game.pending.push(atk);
  pushEvent(game, 'attack', target.id, finalPower, `${def.icon}${finalPower}`);
  if (target.isCpu && game.kind !== 'tutorial') planCpuDefense(target, atk, now); // 練習相手は防御しない
  return atk;
}
function defenseSummary(atk) {
  const reduction = atk.defenses.reduce((s, d) => s + d.reduction, 0);
  const expected = Math.max(0, atk.power - reduction);
  return { reduction, expected, fullyBlocked: expected === 0 };
}

// 防具使用：完全に防げていない一番早い着弾の攻撃へ重ねる
function useArmor(game, player, cardUid) {
  const idx = player.hand.findIndex(c => c && c.uid === cardUid);
  if (idx < 0) return 'そのカードがありません';
  const def = CARD_BY_ID.get(player.hand[idx].defId);
  if (def.type !== 'armor') return '防具ではありません';
  // 唯一神中は攻撃が無効化されるので、防具を切る必要がない（カード温存）
  if (player.godUntil > Date.now()) return '唯一神中は攻撃が無効です（カードは温存）';
  const targets = game.pending
    .filter(a => a.targetId === player.id && !defenseSummary(a).fullyBlocked)
    .sort((a, b) => a.impactAt - b.impactAt);
  if (targets.length === 0) return '防ぐべき攻撃がありません（カードは温存）';
  player.hand[idx] = null;
  targets[0].defenses.push({ playerId: player.id, cardName: def.name, reduction: def.power, reflect: def.reflect || 0 });
  refillHand(player);
  if (game.kind === 'tutorial' && !player.isCpu && game.tutorial && game.tutorial.step === 2) {
    game.tutorial.step = 3;
    ensureTutorialCard(player, 'heal', 'h01');
  }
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
    if (target.godUntil > now) { pushEvent(game, 'god', target.id, 0, '無効化！'); continue; } // 鎌の吸収・鏡の反射も起きない
    if (s.expected === 0) pushEvent(game, 'block', target.id, 0, '完全防御！');
    else applyDamage(game, target, s.expected, { now, source: 'attack' });
    const attacker = game.players.find(p => p.id === atk.attackerId);
    // 鏡の盾の反射（重ねた分だけ重なる。防具・結界では軽減不可、攻撃者が唯一神中なら無効）
    const reflectTotal = atk.defenses.reduce((sum, d) => sum + (d.reflect || 0), 0);
    if (reflectTotal > 0 && attacker && attacker.alive) {
      applyDamage(game, attacker, reflectTotal, { now, source: 'reflect', label: `反射-${reflectTotal}` });
    }
    // 鎌の吸収（完全に防がれても着弾すれば回復。反射で倒れたら回復なし）
    if (atk.drain > 0 && attacker && attacker.alive) healPlayer(game, attacker, atk.drain);
  }
}

// カード使用（ゲージ消費）。エラー文字列 or null
function playCard(game, player, cardUid, targetId, now) {
  if (game.status !== 'playing') return 'バトル中ではありません';
  if (!player.alive) return '脱落しています';
  const idx = player.hand.findIndex(c => c && c.uid === cardUid);
  if (idx < 0) return 'そのカードがありません';
  const def = CARD_BY_ID.get(player.hand[idx].defId);
  if (def.type === 'armor') return useArmor(game, player, cardUid); // 防具はゲージ不要（チュートリアル中もいつでも可）
  if (game.kind === 'tutorial' && !player.isCpu && game.tutorial) {
    let step = game.tutorial.step;
    // ゲージ満タン直後の自動発動でも弾かれないよう、ここでもステップを進める
    if (step === 0 && gaugeReady(player, now)) { game.tutorial.step = 1; step = 1; }
    if (step === 0) return 'まずは行動ゲージが溜まるのを待とう';
    if (step === 1 && def.type !== 'weapon') return '武器カードで攻撃してみよう';
    if (step === 2) return 'まずは防具カードで防御してみよう';
    if (step === 3 && def.type !== 'heal') return '回復カードを使ってみよう';
    if (step === 4) return 'カードを選んで「捨てて引き直す」を押してみよう';
  }
  if (!gaugeReady(player, now)) return '行動ゲージが溜まっていません';

  const target = targetId ? game.players.find(p => p.id === targetId) : null;
  const needTarget = ['enemy', 'ally'].includes(def.target);
  if (needTarget) {
    if (!target || !target.alive) return '対象を選んでください';
    if (def.target === 'enemy' && !isEnemy(game, player, target)) return '味方は対象にできません';
    if (def.target === 'ally' && isEnemy(game, player, target)) return '敵は対象にできません';
    // 退化は最大HPの下限（10）に達した相手には使えない（カードもゲージも消費しない）
    if (def.effect === 'devolve' && (target.maxHp || MAX_HP) <= MIN_MAX_HP) return 'これ以上最大HPを下げられません';
  }

  player.hand[idx] = null; // 使ったスロットだけ空にする（補充は同じ位置）
  consumeGauge(player, now);

  if (def.type === 'weapon') {
    if (def.target === 'allEnemies') {
      for (const enemy of aliveEnemies(game, player)) launchAttack(game, player, enemy, def, def.power, now);
    } else {
      launchAttack(game, player, target, def, def.power, now);
    }
  } else if (def.type === 'heal') {
    if (def.effect === 'healAll') {
      for (const ally of aliveAllies(game, player)) healPlayer(game, ally, def.power);
    } else {
      healPlayer(game, target, def.power);
    }
  } else if (def.type === 'miracle') {
    switch (def.effect) {
      case 'poison': case 'freeze': case 'ambush': applyStatus(game, target, def.effect, now); break;
      case 'cleanse': cleansePlayer(target); pushEvent(game, 'status', target.id, 0, '浄化'); break;
      case 'shield': target.shield += def.power; pushEvent(game, 'shield', target.id, def.power, `障壁+${def.power}`); break;
      case 'evolve':
        player.maxHp = (player.maxHp || MAX_HP) + def.power;
        player.hp = Math.min(player.maxHp, player.hp + def.power);
        pushEvent(game, 'heal', player.id, def.power, `進化！最大HP${player.maxHp}`);
        break;
      case 'devolve':
        // 進化と対になる恒久変化（浄化では戻らない）。現在HPは新しい最大HPまで下がる
        target.maxHp = Math.max(MIN_MAX_HP, (target.maxHp || MAX_HP) - def.power);
        target.hp = Math.min(target.hp, target.maxHp);
        pushEvent(game, 'status', target.id, def.power, `退化！最大HP${target.maxHp}`);
        break;
    }
  } else if (def.type === 'god') {
    // 全知全能: 即時・防御不能で対象の現在HPの90%を削る＋使用者に「唯一神」（20秒・全攻撃無効化）
    // 残りHPは現在HPの10%（切り上げ）になる計算で、単独では倒せない（HP1なら0ダメージ）
    // 対象が唯一神中ならこのダメージも無効化されるが、使用者への付与は通常通り
    player.godUntil = now + GOD_MS; // 重ねがけは残り時間更新
    player.gaugeIntervalMs = GOD_GAUGE_MS; // 代償: 次の1ターンだけ行動間隔12秒（消費時に通常へ戻る）
    pushEvent(game, 'god', player.id, 0, '唯一神！');
    const godDamage = target.hp - Math.ceil(target.hp * 0.1);
    applyDamage(game, target, godDamage, { now, source: 'omniscient' });
  }
  refillHand(player);
  if (game.kind === 'tutorial' && !player.isCpu && game.tutorial) {
    if (game.tutorial.step === 1 && def.type === 'weapon') {
      game.tutorial.step = 2;
      game.tutorial.nextEnemyAttackAt = now + 1800; // 少し置いてから敵の攻撃が来る
      ensureTutorialCard(player, 'armor', 'a01');
    } else if (game.tutorial.step === 3 && def.type === 'heal') {
      game.tutorial.step = 4;
    }
  }
  game.updatedAt = now;
  return null;
}

// チュートリアルの台本進行（ゲームループから毎回呼ぶ）
// step: 0 ゲージ待ち → 1 攻撃 → 2 防御 → 3 回復 → 4 捨てて引き直し → 5 自由戦闘
function tutorialUpdate(game, now) {
  const t = game.tutorial;
  if (!t || game.status !== 'playing') return;
  const human = game.players.find(p => !p.isCpu);
  const dummy = game.players.find(p => p.isCpu);
  if (!human || !dummy || !human.alive || !dummy.alive) return;
  if (t.step === 0 && gaugeReady(human, now)) {
    t.step = 1;
    ensureTutorialCard(human, 'weapon', 'w01');
  }
  if (t.step < 5) { dummy.gaugeMs = 0; dummy.gaugeUpdatedAt = now; } // 自由戦闘までは敵のゲージを止める
  if (t.step === 2 && now >= t.nextEnemyAttackAt &&
      !game.pending.some(a => a.attackerId === dummy.id && a.targetId === human.id)) {
    // 防御できずに着弾したら、少し置いてもう一度攻撃してくる（成功するまで繰り返す）
    launchAttack(game, dummy, human, CARD_BY_ID.get('w01'), 8, now);
    t.nextEnemyAttackAt = now + 7000;
  }
  if (t.step >= 5 && gaugeReady(dummy, now)) {
    launchAttack(game, dummy, human, CARD_BY_ID.get('w01'), 8, now);
    consumeGauge(dummy, now);
  }
}

// ---------------------------------------------------------------- CPU
const CPU_NAMES = ['CPUアオ', 'CPUアカ', 'CPUミドリ', 'CPUキイロ', 'CPUムラサキ', 'CPUシロ', 'CPUクロ'];
function planCpuDefense(cpu, atk, now) {
  if (cpu.godUntil > now) return; // 唯一神中は無効化されるので防具を切らない
  // 完璧ではない：たまに防がない／遅れる
  // 不意打ち等で着弾が速い攻撃は、反応が間に合わず防げないことが多い
  const remainMs = atk.impactAt - now;
  if (remainMs <= AMBUSH_IMPACT_MS + 200) {
    const willDefend = Math.random() < 0.35;
    cpu.cpuPlans.set(atk.id, { at: now + 250 + Math.random() * 900, willDefend });
    return;
  }
  const willDefend = Math.random() < 0.85;
  // 短剣（2.5秒）のような速い攻撃にも間に合うよう、反応遅延は着弾までの時間に比例させる
  cpu.cpuPlans.set(atk.id, { at: now + 300 + Math.random() * Math.min(2200, remainMs * 0.55), willDefend });
}
function cpuDefend(game, cpu, now) {
  for (const [atkId, plan] of cpu.cpuPlans) {
    const atk = game.pending.find(a => a.id === atkId);
    if (!atk) { cpu.cpuPlans.delete(atkId); continue; }
    if (now < plan.at) continue;
    cpu.cpuPlans.delete(atkId);
    if (!plan.willDefend || !cpu.alive || cpu.godUntil > now) continue;
    if (atk.impactAt - now < 150) continue; // 間に合わない攻撃に防具を無駄遣いしない
    // 重ねがけするが、途中で止めることもある（温存・判断ミス）
    let guard = 0;
    while (!defenseSummary(atk).fullyBlocked && guard++ < 4) {
      const armors = handCards(cpu)
        .map(c => ({ c, def: CARD_BY_ID.get(c.defId) }))
        .filter(x => x.def.type === 'armor')
        .sort((a, b) => (b.def.power + (b.def.reflect || 0)) - (a.def.power + (a.def.reflect || 0)));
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

  // 0) 隠しカード: 現在HPの90%を削るのでHPの高い敵ほど有効。HPが低い相手には温存し、
  //    自分が危ない時だけ唯一神の無効化目的で使う（唯一神中の敵は避ける）
  const godCards = hand.filter(x => x.def.type === 'god');
  if (godCards.length) {
    const candidates = enemies.filter(e => e.godUntil <= now);
    const target = (candidates.length ? candidates : enemies).slice().sort((a, b) => b.hp - a.hp)[0];
    const worthwhile = candidates.length > 0 && target.hp >= 20; // 18ダメージ以上見込める時
    const inDanger = cpu.hp <= (cpu.maxHp || MAX_HP) * 0.35;
    if (worthwhile || inDanger) {
      playCard(game, cpu, godCards[0].c.uid, target.id, now); return;
    }
    // 温存して通常の判断へ（下の misc・捨て札でも全知全能は消費しない）
  }
  // 1) 味方・自分の回復／浄化を優先
  const hurt = allies.filter(p => p.hp <= (p.maxHp || MAX_HP) * 0.45).sort((a, b) => a.hp - b.hp)[0];
  const heals = hand.filter(x => x.def.type === 'heal');
  if (hurt && heals.length && Math.random() < 0.85) {
    const best = heals.sort((a, b) => b.def.power - a.def.power)[0];
    playCard(game, cpu, best.c.uid, hurt.id, now); return;
  }
  // 進化は最大HPも回復も増えるので、傷ついている時や手が空いた時に使う
  const evolves = hand.filter(x => x.def.effect === 'evolve');
  if (evolves.length && (cpu.hp <= (cpu.maxHp || MAX_HP) - 10 || Math.random() < 0.5)) {
    playCard(game, cpu, evolves[0].c.uid, null, now); return;
  }
  const afflicted = allies.find(p => p.poisonUntil > now || p.frozenUntil > now || p.ambushUntil > now);
  const cleanses = hand.filter(x => x.def.effect === 'cleanse');
  if (afflicted && cleanses.length && Math.random() < 0.8) {
    playCard(game, cpu, cleanses[0].c.uid, afflicted.id, now); return;
  }
  // 退化は最大HPの高い相手（進化した相手）ほど有効。下限に達した相手には使わない
  const devolves = hand.filter(x => x.def.effect === 'devolve');
  if (devolves.length && Math.random() < 0.7) {
    const candidates = enemies.filter(e => (e.maxHp || MAX_HP) > MIN_MAX_HP);
    if (candidates.length) {
      const target = candidates.sort((a, b) => (b.maxHp || MAX_HP) - (a.maxHp || MAX_HP) || b.hp - a.hp)[0];
      playCard(game, cpu, devolves[0].c.uid, target.id, now); return;
    }
  }
  // 2) 全体攻撃（敵が複数）
  const aoe = hand.filter(x => x.def.target === 'allEnemies');
  if (aoe.length && enemies.length >= 2 && enemies.some(e => e.godUntil <= now) && Math.random() < 0.8) {
    playCard(game, cpu, pick(aoe).c.uid, null, now); return;
  }
  // 3) 凍結・毒・不意打ちなどの妨害
  const tricks = hand.filter(x => ['freeze', 'poison', 'ambush'].includes(x.def.effect));
  if (tricks.length && Math.random() < 0.35) {
    const t = pick(tricks);
    // 不意打ちは、まだ付いていない相手を優先する（全員に付いていれば他の手へ）
    const candidates = t.def.effect === 'ambush'
      ? enemies.filter(e => e.ambushUntil <= now)
      : t.def.effect === 'poison'
        ? enemies.filter(e => e.godUntil <= now) // 毒は唯一神に無効化される
        : enemies;
    if (candidates.length) {
      const target = candidates.sort((a, b) => b.hp - a.hp)[0];
      playCard(game, cpu, t.c.uid, target.id, now); return;
    }
  }
  // 4) 武器で攻撃（着弾時間・弓の不意打ち相性・鎌の吸収・とどめを加味して組み合わせを選ぶ）
  const weapons = hand.filter(x => x.def.type === 'weapon' && x.def.target === 'enemy');
  if (weapons.length) {
    let bestPair = null;
    for (const w of weapons) {
      for (const e of enemies) {
        const ambushed = e.ambushUntil > now;
        const effPower = w.def.power + (ambushed && w.def.ambushBonus ? w.def.ambushBonus : 0);
        const impactSec = (ambushed ? AMBUSH_IMPACT_MS : (w.def.impactMs || IMPACT_MS)) / 1000;
        let score = effPower - impactSec * 0.6; // 大剣は遅い分を割り引く、短剣は速さが利点
        if (e.godUntil > now) score -= 100;     // 唯一神への攻撃は無駄
        if (ambushed) score += 3;               // 不意打ち中は防がれにくい
        if (e.hp <= effPower) score += 6;       // とどめを優先
        if (w.def.drain && cpu.hp <= (cpu.maxHp || MAX_HP) * 0.6) score += 3; // 鎌の吸収
        score += (1 - e.hp / (e.maxHp || MAX_HP)) * 4; // 弱っている敵を優先
        score += Math.random() * 2;
        if (!bestPair || score > bestPair.score) bestPair = { w, e, score };
      }
    }
    if (bestPair) { playCard(game, cpu, bestPair.w.c.uid, bestPair.e.id, now); return; }
  }
  // 5) 回復・結界など使えるもの（温存中の全知全能と、対象を選ぶ退化はここで使わない）
  const misc = hand.filter(x => x.def.type !== 'armor' && x.def.type !== 'god' && x.def.effect !== 'devolve');
  if (misc.length) {
    const m = pick(misc);
    const target = m.def.target === 'ally' ? cpu.id : m.def.target === 'enemy' ? enemies[0].id : null; // self/全体は対象なし
    if (!playCard(game, cpu, m.c.uid, target, now)) return;
  }
  // 6) 何もなければ捨てて引き直す（防具が多すぎる場合も）
  const armors = hand.filter(x => x.def.type === 'armor');
  const discard = armors.length > 3 ? armors[0] : (hand.find(x => x.def.type !== 'god') || hand[0]);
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
    hp: p.hp, maxHp: p.maxHp || MAX_HP, alive: p.alive,
    gauge: Math.min(1, p.gaugeMs / gaugeInterval(p)),
    gaugeIntervalMs: gaugeInterval(p),
    frozen: p.frozenUntil > now,
    poison: p.poisonUntil > now,
    ambushUntil: p.ambushUntil > now ? p.ambushUntil : 0,
    godUntil: p.godUntil > now ? p.godUntil : 0,
    shield: p.shield, handCount: handCards(p).length,
    isHost: game.hostId === p.id,
  };
}
function snapshot(game, me, opts) {
  const now = Date.now();
  return {
    code: game.code, mode: game.mode, kind: game.kind, status: game.status,
    tutorial: game.tutorial ? { step: game.tutorial.step, total: 6 } : null,
    serverTime: now, startedAt: game.startedAt || null, version: ++game.snapshotSeq, winnerText: game.winnerText,
    hostId: game.hostId, myId: me ? me.id : null,
    players: game.players.map(p => publicPlayer(game, p, now)),
    myHand: me ? me.hand.map(c => (c ? { uid: c.uid, ...CARD_BY_ID.get(c.defId) } : null)) : [], // スロット順、空きはnull
    pending: game.pending
      .slice().sort((a, b) => a.impactAt - b.impactAt)
      .map(a => {
        const s = defenseSummary(a);
        const target = game.players.find(p => p.id === a.targetId);
        const nullified = !!(target && target.godUntil > now); // 唯一神で無効化される攻撃
        return {
          id: a.id, attackerId: a.attackerId, targetId: a.targetId,
          cardName: a.cardName, icon: a.icon, power: a.power,
          impactAt: a.impactAt, fast: !!a.fast, reduction: s.reduction,
          expected: nullified ? 0 : s.expected, nullified, defenseCount: a.defenses.length,
        };
      }),
    events: game.events.slice(-30),
    // チャットは差分送信（chatAfter以降だけ。未指定なら直近30件）
    chatEnabled: game.kind === 'room' || game.kind === 'match',
    chatSeq: game.chatSeq,
    chat: (game.kind !== 'room' && game.kind !== 'match') ? [] : game.chat.filter(m =>
      opts && typeof opts.chatAfter === 'number' ? m.seq > opts.chatAfter : true).slice(-CHAT_HISTORY),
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
    const game = createGame('solo', 'cpu');
    const me = makePlayer(name, false, null, icon, body.photo);
    game.players.push(me); game.hostId = me.id;
    for (let i = 0; i < cpuCount; i++) addCpu(game);
    startBattle(game);
    return { game, me };
  }
  if (kind === 'cpu-team') {
    const size = Math.max(2, Math.min(4, Number(body.teamSize) || 2));
    const game = createGame('team', 'cpu');
    const me = makePlayer(name, false, 0, icon, body.photo);
    game.players.push(me); game.hostId = me.id;
    for (let i = 1; i < size; i++) addCpu(game, 0);
    for (let i = 0; i < size; i++) addCpu(game, 1);
    startBattle(game);
    return { game, me };
  }
  if (kind === 'tutorial') {
    const game = createGame('solo', 'tutorial');
    const me = makePlayer(name, false, null, icon, body.photo);
    game.players.push(me); game.hostId = me.id;
    const dummy = addCpu(game);
    if (dummy) dummy.name = '練習相手';
    startBattle(game);
    return { game, me };
  }
  if (kind === 'room') {
    const game = createGame(body.mode === 'team' ? 'team' : 'solo', 'room');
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
      if (game.kind === 'tutorial' && game.tutorial && game.tutorial.step < 4) {
        return '今はガイドの指示どおりに動いてみよう';
      }
      if (!gaugeReady(me, now)) return '行動ゲージが溜まっていません';
      if (!removeFromHand(me, Number(body.cardUid))) return 'そのカードがありません';
      consumeGauge(me, now);
      refillHand(me);
      if (game.kind === 'tutorial' && game.tutorial && game.tutorial.step === 4) game.tutorial.step = 5;
      return null;
    }
    case 'chat': {
      if (game.kind === 'cpu' || game.kind === 'tutorial') return 'この対戦ではチャットできません';
      let text, stamp = false;
      if (body.stamp !== undefined) {
        if (!CHAT_STAMPS.includes(body.stamp)) return 'そのスタンプはありません';
        text = body.stamp; stamp = true;
      } else {
        text = String(body.text == null ? '' : body.text).trim();
        if (!text) return 'メッセージを入れてください';
        if (text.length > CHAT_MAX_LEN) return `メッセージは${CHAT_MAX_LEN}文字までです`;
      }
      if (now - (me.lastChatAt || 0) < CHAT_INTERVAL_MS) return '少し待ってから送ってください';
      me.lastChatAt = now;
      game.chat.push({
        seq: ++game.chatSeq, playerId: me.id, name: me.name,
        icon: me.icon || null, photo: me.photoId ? `/api/avatar/${me.photoId}` : null,
        text, stamp, at: now,
      });
      if (game.chat.length > CHAT_HISTORY) game.chat.splice(0, game.chat.length - CHAT_HISTORY);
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


// ---------------------------------------------------------------- ランダムマッチング
// モードごとにキューを持ち、4人集まったら即開始。2人以上で30秒待ったらCPU補充で開始。
// 1人だけの場合は待機継続（キャンセル可）。ポーリングが途絶えた人はキューから外す。
const matchQueues = { solo: [], team: [] }; // entry: {queueId, clientId, attemptId, token, name, icon, photo, mode, joinedAt, lastSeenAt, matchedCode, matchedPlayerId, matchedAt}
function queueCount(mode) {
  return matchQueues[mode].filter(e => !e.matchedCode).length;
}
function startMatch(mode, entries, now) {
  const game = createGame(mode, 'match');
  entries.forEach((entry, i) => {
    const team = mode === 'team' ? i % 2 : null; // チームは自動振り分け（交互）
    const p = makePlayer(entry.name, false, team, entry.icon, entry.photo);
    p.token = entry.token; // キュー登録時のトークンをそのまま使う
    game.players.push(p);
    entry.matchedCode = game.code;
    entry.matchedPlayerId = p.id;
    entry.matchedAt = now;
  });
  game.hostId = game.players[0].id;
  if (mode === 'team') {
    let [r, b] = teamCounts(game);
    while (r < 2 && addCpu(game, 0)) r++;
    while (b < 2 && addCpu(game, 1)) b++;
  } else {
    while (game.players.length < MATCH_SIZE && addCpu(game)) { /* CPU補充 */ }
  }
  startBattle(game);
  return game;
}
function processMatchQueues(now) {
  for (const mode of ['solo', 'team']) {
    // 切断・離脱した待機者を外す。マッチ済みエントリは受け取り用に少し保持してから消す
    matchQueues[mode] = matchQueues[mode].filter(e =>
      e.matchedCode ? now - e.matchedAt < 120000 : now - e.lastSeenAt < MATCH_STALE_MS);
    for (;;) {
      const waiting = matchQueues[mode].filter(e => !e.matchedCode);
      if (waiting.length >= MATCH_SIZE) {
        startMatch(mode, waiting.slice(0, MATCH_SIZE), now);
        continue;
      }
      if (waiting.length >= 2 && now - waiting[0].joinedAt >= MATCH_WAIT_MS) {
        startMatch(mode, waiting.slice(), now); // CPU補充で開始
        continue;
      }
      break;
    }
  }
}
function joinMatchQueue(body, now) {
  const mode = body.mode === 'team' ? 'team' : 'solo';
  const clientId = String(body.clientId || '').slice(0, 64);
  const attemptId = String(body.attemptId || '').slice(0, 64);
  processMatchQueues(now);
  // 二重登録防止: 同じ試行（attemptId）や同じ端末（clientId）の待機中エントリがあればそれを返す
  for (const m of ['solo', 'team']) {
    const dup = matchQueues[m].find(e =>
      (attemptId && e.attemptId === attemptId) || (clientId && e.clientId === clientId && !e.matchedCode));
    if (dup) {
      if (dup.matchedCode && dup.attemptId !== attemptId) {
        // 前回のマッチ結果が残っているだけなので消して新規登録へ
        matchQueues[m] = matchQueues[m].filter(e => e !== dup);
        continue;
      }
      dup.lastSeenAt = now;
      return dup;
    }
  }
  const entry = {
    queueId: rid(), clientId, attemptId, token: rtoken(),
    name: cleanName(body.name), icon: cleanIcon(body.icon), photo: body.photo || null,
    mode, joinedAt: now, lastSeenAt: now,
    matchedCode: null, matchedPlayerId: null, matchedAt: 0,
  };
  matchQueues[mode].push(entry);
  processMatchQueues(now);
  return entry;
}
function findMatchEntry(queueId, token) {
  for (const mode of ['solo', 'team']) {
    const e = matchQueues[mode].find(x => x.queueId === queueId && x.token === token);
    if (e) return e;
  }
  return null;
}
function cancelMatch(queueId, token) {
  for (const mode of ['solo', 'team']) {
    const i = matchQueues[mode].findIndex(x => x.queueId === queueId && x.token === token && !x.matchedCode);
    if (i >= 0) { matchQueues[mode].splice(i, 1); return true; }
  }
  return false;
}
function matchStatusPayload(entry, now) {
  processMatchQueues(now);
  entry.lastSeenAt = now;
  if (entry.matchedCode) {
    const game = games.get(entry.matchedCode);
    const me = game && game.players.find(p => p.id === entry.matchedPlayerId);
    if (game && me) {
      return { status: 'matched', code: game.code, playerId: me.id, token: entry.token, snapshot: snapshot(game, me) };
    }
    return { status: 'gone' };
  }
  const waiting = matchQueues[entry.mode].filter(e => !e.matchedCode);
  return {
    status: 'waiting', queueId: entry.queueId, token: entry.token, mode: entry.mode,
    count: waiting.length, size: MATCH_SIZE,
    waitedMs: now - entry.joinedAt, waitLimitMs: MATCH_WAIT_MS,
  };
}

// ---------------------------------------------------------------- ゲームループ
const gameLoop = setInterval(() => {
  const now = Date.now();
  processMatchQueues(now);
  for (const [code, game] of games) {
    if (now - game.updatedAt > GAME_TTL_MS && now - game.createdAt > GAME_TTL_MS) {
      games.delete(code); continue;
    }
    if (game.status !== 'playing') continue;
    game.updatedAt = now;
    for (const p of game.players) {
      if (!p.alive) continue;
      settleGauge(p, now);
      // 毒の継続ダメージ
      if (p.poisonUntil > now && now >= p.nextDotAt) {
        p.nextDotAt = now + 5000;
        applyDamage(game, p, 2, { now, source: 'poison' }); // 毒は障壁を消費しない・唯一神で無効
      }
      if (p.isCpu && game.kind !== 'tutorial') { cpuDefend(game, p, now); cpuAct(game, p, now); }
    }
    if (game.kind === 'tutorial') tutorialUpdate(game, now);
    resolveImpacts(game, now);
    checkWin(game);
  }
}, 200);
if (gameLoop.unref) gameLoop.unref(); // サーバー起動中はlistenがプロセスを保持する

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
  // CORS: itch.io等の別オリジン埋め込みからも対戦できるようにする。
  // 認証は x-player-token ヘッダーのトークン方式でCookieを使わないため * でよい。
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-player-token',
      'Access-Control-Max-Age': '86400',
    });
    return res.end();
  }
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
  if (req.method === 'POST' && url.pathname === '/api/match/join') {
    const body = await readBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: '不正なリクエストです' });
    const entry = joinMatchQueue(body, Date.now());
    return sendJson(res, 200, matchStatusPayload(entry, Date.now()));
  }
  if (req.method === 'GET' && url.pathname === '/api/match/status') {
    const entry = findMatchEntry(String(url.searchParams.get('queueId') || ''), req.headers['x-player-token']);
    if (!entry) return sendJson(res, 404, { error: 'マッチングが見つかりません' });
    return sendJson(res, 200, matchStatusPayload(entry, Date.now()));
  }
  if (req.method === 'POST' && url.pathname === '/api/match/cancel') {
    const body = await readBody(req).catch(() => null);
    if (!body) return sendJson(res, 400, { error: '不正なリクエストです' });
    cancelMatch(String(body.queueId || ''), req.headers['x-player-token']);
    return sendJson(res, 200, { status: 'cancelled' });
  }
  if (req.method === 'GET' && url.pathname === '/api/state') {
    const game = games.get(String(url.searchParams.get('code') || '').toUpperCase());
    if (!game) return sendJson(res, 404, { error: 'ルームが見つかりません' });
    const me = findPlayer(game, req);
    if (!me) return sendJson(res, 401, { error: '認証エラー' });
    const chatAfterParam = url.searchParams.get('chatAfter');
    const opts = chatAfterParam != null && chatAfterParam !== '' ? { chatAfter: Number(chatAfterParam) } : null;
    return sendJson(res, 200, { snapshot: snapshot(game, me, opts) });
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
    const opts = typeof body.chatAfter === 'number' ? { chatAfter: body.chatAfter } : null;
    if (error) return sendJson(res, 400, { error, snapshot: snapshot(game, me, opts) });
    return sendJson(res, 200, { snapshot: snapshot(game, me, opts) });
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

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ルーンアリーナ listening on http://0.0.0.0:${PORT}`);
  });
}

// テスト用（npm test のユニット検証から使う）
module.exports = {
  CARDS, GAUGE_MS, IMPACT_MS, FREEZE_MS, AMBUSH_MS, AMBUSH_IMPACT_MS,
  GOD_MS, GOD_GAUGE_MS, OMNISCIENT_CHANCE, MAX_HP, MIN_MAX_HP,
  CHAT_MAX_LEN, CHAT_HISTORY, CHAT_INTERVAL_MS, CHAT_STAMPS, MATCH_SIZE,
  get MATCH_WAIT_MS() { return MATCH_WAIT_MS; },
  setMatchWaitMs(ms) { MATCH_WAIT_MS = ms; },
  createGame, makePlayer, startBattle, playCard, applyStatus, cleansePlayer, snapshot,
  drawCardDef, applyDamage, resolveImpacts, gaugeReady, useArmor, launchAttack, cpuAct,
  handleAction, handleCreate, tutorialUpdate, joinMatchQueue, processMatchQueues, cancelMatch, matchQueues, queueCount,
  matchStatusPayload, games,
};
