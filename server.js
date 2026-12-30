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

const GAUGE_MS = 7500;          // 行動ゲージ満タンまで（全員一律）
const IMPACT_MS = 4000;         // 攻撃の着弾カウントダウン
const FREEZE_MS = 4000;         // 凍結でゲージが止まる時間
const AMBUSH_MS = 15000;        // 不意打ち状態の持続時間
const AMBUSH_IMPACT_MS = 800;   // 不意打ち状態の相手への攻撃の着弾時間
const GOD_MS = 20000;           // 隠しバフ「唯一神」の持続時間（全ての攻撃を無効化）
const GOD_GAUGE_MS = 12000;     // 全知全能使用後の行動間隔（その試合中ずっと。再戦で戻る）
const OMNISCIENT_CHANCE = 0.0005; // 隠しカード「全知全能」を引く確率（1枚ごとに0.05%）
const MAX_HP = 40;
const HAND_SIZE = 10;
const MAX_PLAYERS = 8;
const GAME_TTL_MS = 2 * 60 * 60 * 1000;

// ---------------------------------------------------------------- カード定義
// type: weapon(攻撃) / armor(防具) / heal(回復) / miracle(奇跡) / god(隠し)
// target: enemy / ally / self / allEnemies / allAllies
// weight: 抽選ウェイト（合計200）。種類比は武器35%・防具30%・回復15%・奇跡20%で、
// 防具は手札10枚に平均3枚。強力なカードほど出にくい。
const CARDS = [
  // 武器 3
  { id: 'w01', name: '剣',       type: 'weapon', power: 8,  weight: 40, icon: '🗡️', keyword: '攻撃',       target: 'enemy',      desc: '敵1人に攻撃。威力8。' },
  { id: 'w02', name: '大槌',     type: 'weapon', power: 13, weight: 15, icon: '🔨', keyword: '強攻撃',     target: 'enemy',      desc: '敵1人に強攻撃。威力13。' },
  { id: 'w03', name: '嵐',       type: 'weapon', power: 6,  weight: 15, icon: '🌪️', keyword: '全体攻撃',   target: 'allEnemies', desc: '敵全員に攻撃。威力6。' },
  // 防具 2（出現率高め・重ねがけ可）
  { id: 'a01', name: '盾',       type: 'armor',  power: 6,  weight: 40, icon: '🛡️', keyword: '軽減6',      target: 'self',       desc: '迫る攻撃のダメージを6軽減。重ねがけ可。' },
  { id: 'a02', name: '大盾',     type: 'armor',  power: 10, weight: 20, icon: '🛡️', keyword: '軽減10',     target: 'self',       desc: '迫る攻撃のダメージを10軽減。重ねがけ可。' },
  // 回復 3
  { id: 'h01', name: '回復薬',   type: 'heal',   power: 10, weight: 18, icon: '🧪', keyword: '回復10',     target: 'ally',       desc: '自分か味方を10回復。' },
  { id: 'h02', name: '大回復',   type: 'heal',   power: 18, weight: 6,  icon: '❤️', keyword: '回復18',     target: 'ally',       desc: '自分か味方を18回復。' },
  { id: 'h03', name: '恵みの雨', type: 'heal',   power: 7,  weight: 6,  icon: '🌧️', keyword: '全体回復',   target: 'allAllies',  effect: 'healAll', desc: '自分と味方全員を7回復。' },
  // 奇跡 5（カテゴリ合計40=20%を5種で等分）
  { id: 'm01', name: '毒',       type: 'miracle', power: 0, weight: 8, icon: '☠️', keyword: '継続2',         target: 'enemy',      effect: 'poison', desc: '敵1人を毒状態にする（5秒ごとに2ダメージ）。' },
  { id: 'm02', name: '凍結',     type: 'miracle', power: 0, weight: 8, icon: '🧊', keyword: 'ゲージ停止', target: 'enemy',      effect: 'freeze', desc: '敵1人の行動ゲージを4秒止める。' },
  { id: 'm03', name: '浄化',     type: 'miracle', power: 0, weight: 8, icon: '🕊️', keyword: '状態異常',   target: 'ally',       effect: 'cleanse', desc: '自分か味方の状態異常をすべて治す。' },
  { id: 'm04', name: '結界',     type: 'miracle', power: 6, weight: 8, icon: '🔮', keyword: '障壁6',     target: 'ally',       effect: 'shield', desc: '自分か味方に障壁6（攻撃1発を最大6まで肩代わりして壊れる）。' },
  { id: 'm05', name: '不意打ち', type: 'miracle', power: 0, weight: 8, icon: '⚡', keyword: '着弾0.8秒',  target: 'enemy',      effect: 'ambush', desc: '敵1人を不意打ち状態にする（15秒間、その相手への攻撃が0.8秒で着弾）。' },
  // 隠しカード（カード一覧・遊び方には載せない。抽選はウェイトではなく0.05%の独立判定）
  { id: 'x01', name: '全知全能', type: 'god', power: 35, weight: 0, icon: '👁️', keyword: '防御不能', target: 'enemy', effect: 'omniscient', hidden: true,
    desc: '敵1人に防御不能の35ダメージ（即時・防具も結界も無視）。自分は20秒間「唯一神」となり全ての攻撃を無効化するが、代償として行動間隔が12秒になる。' },
];
const CARD_BY_ID = new Map(CARDS.map(c => [c.id, c]));
const TOTAL_WEIGHT = CARDS.reduce((sum, c) => sum + c.weight, 0);

let uidSeq = 1;
function drawCardDef() {
  // 隠しカードは1枚ごとに0.05%の独立判定。外れた場合は従来13種のウェイト比のまま引く
  // （13種の出現比は全体の99.95%に収まる形でほぼ維持される）
  if (Math.random() < OMNISCIENT_CHANCE) return CARD_BY_ID.get('x01');
  let r = Math.random() * TOTAL_WEIGHT;
  let def = CARDS[CARDS.length - 2]; // ウェイト0の隠しカードには落ちない
  for (const c of CARDS) { if (r < c.weight) { def = c; break; } r -= c.weight; }
  return def;
}
function drawCard() {
  return { uid: uidSeq++, defId: drawCardDef().id };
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
    gaugeMs: 0, gaugeUpdatedAt: Date.now(), frozenUntil: 0, gaugeIntervalMs: GAUGE_MS,
    poisonUntil: 0, nextDotAt: 0, ambushUntil: 0, godUntil: 0,
    shield: 0,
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
// 満タンまでの時間はプレイヤーごと（通常7.5秒、全知全能使用後は12秒）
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
  game.startedAt = now;
  for (const p of game.players) {
    p.hp = MAX_HP; p.alive = true; p.hand = drawHand();
    p.gaugeMs = Math.floor(Math.random() * 4800);
    p.gaugeUpdatedAt = now; p.frozenUntil = 0; p.gaugeIntervalMs = GAUGE_MS;
    p.poisonUntil = 0; p.ambushUntil = 0; p.godUntil = 0; p.shield = 0;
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

// source: 'attack'(攻撃カードの着弾) / 'poison'(毒の継続) / 'omniscient'(全知全能)
// - 唯一神中は全ての攻撃（毒含む）が無効化され、障壁も減らない
// - 結界の障壁は攻撃カードの着弾1発で全て壊れる（吸収しきれても残量は残らない）
// - 毒は障壁を消費・破壊しない（そのままHPへ）
// - 全知全能は障壁を無視して通り、障壁は壊れない
function applyDamage(game, target, amount, opts) {
  if (!target.alive || amount <= 0) return;
  const { now = Date.now(), source = 'attack' } = opts || {};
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
  const healed = Math.min(MAX_HP - target.hp, amount);
  target.hp += healed;
  pushEvent(game, 'heal', target.id, healed, healed > 0 ? `+${healed}` : '全快');
}

function launchAttack(game, attacker, target, def, power, now) {
  // 不意打ち状態の相手への攻撃は着弾が極端に速い（全体攻撃でも対象ごとに判定）
  const fast = target.ambushUntil > now;
  const atk = {
    id: rid(), attackerId: attacker.id, targetId: target.id,
    cardName: def.name, icon: def.icon,
    power, impactAt: now + (fast ? AMBUSH_IMPACT_MS : IMPACT_MS), fast,
    defenses: [], // {playerId, cardName, reduction}
  };
  game.pending.push(atk);
  pushEvent(game, 'attack', target.id, power, `${def.icon}${power}`);
  if (target.isCpu) planCpuDefense(target, atk, now);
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
  targets[0].defenses.push({ playerId: player.id, cardName: def.name, reduction: def.power });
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
    if (target.godUntil > now) { pushEvent(game, 'god', target.id, 0, '無効化！'); continue; }
    if (s.expected === 0) { pushEvent(game, 'block', target.id, 0, '完全防御！'); continue; }
    applyDamage(game, target, s.expected, { now, source: 'attack' });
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
    }
  } else if (def.type === 'god') {
    // 全知全能: 即時・防御不能35ダメージ＋使用者に「唯一神」（20秒・全攻撃無効化）
    // 対象が唯一神中なら35ダメージも無効化されるが、使用者への付与は通常通り
    player.godUntil = now + GOD_MS; // 重ねがけは残り時間更新
    player.gaugeIntervalMs = GOD_GAUGE_MS; // 代償: その試合中ずっと行動間隔12秒（再戦で戻る）
    pushEvent(game, 'god', player.id, 0, '唯一神！');
    applyDamage(game, target, def.power, { now, source: 'omniscient' });
  }
  refillHand(player);
  game.updatedAt = now;
  return null;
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
  cpu.cpuPlans.set(atk.id, { at: now + 300 + Math.random() * 1900, willDefend });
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
        .sort((a, b) => b.def.power - a.def.power);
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

  // 0) 隠しカードを引いたら使う（HPの高い敵を狙う。唯一神中の敵は避ける）
  const godCards = hand.filter(x => x.def.type === 'god');
  if (godCards.length) {
    const candidates = enemies.filter(e => e.godUntil <= now);
    const target = (candidates.length ? candidates : enemies).slice().sort((a, b) => b.hp - a.hp)[0];
    playCard(game, cpu, godCards[0].c.uid, target.id, now); return;
  }
  // 1) 味方・自分の回復／浄化を優先
  const hurt = allies.filter(p => p.hp <= MAX_HP * 0.45).sort((a, b) => a.hp - b.hp)[0];
  const heals = hand.filter(x => x.def.type === 'heal');
  if (hurt && heals.length && Math.random() < 0.85) {
    const best = heals.sort((a, b) => b.def.power - a.def.power)[0];
    playCard(game, cpu, best.c.uid, hurt.id, now); return;
  }
  const afflicted = allies.find(p => p.poisonUntil > now || p.frozenUntil > now || p.ambushUntil > now);
  const cleanses = hand.filter(x => x.def.effect === 'cleanse');
  if (afflicted && cleanses.length && Math.random() < 0.8) {
    playCard(game, cpu, cleanses[0].c.uid, afflicted.id, now); return;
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
  // 4) 武器で一番弱っている敵を攻撃
  const weapons = hand.filter(x => x.def.type === 'weapon');
  if (weapons.length) {
    const best = weapons.sort((a, b) => b.def.power - a.def.power)[0];
    // 唯一神中の相手への攻撃は無駄なので避け、不意打ち状態の相手を優先して狙う
    const target = enemies.sort((a, b) =>
      ((a.godUntil > now) - (b.godUntil > now)) ||
      ((b.ambushUntil > now) - (a.ambushUntil > now)) || (a.hp - b.hp))[0];
    playCard(game, cpu, best.c.uid, target.id, now); return;
  }
  // 5) 回復・結界など使えるもの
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
function snapshot(game, me) {
  const now = Date.now();
  return {
    code: game.code, mode: game.mode, status: game.status,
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
const gameLoop = setInterval(() => {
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
      // 毒の継続ダメージ
      if (p.poisonUntil > now && now >= p.nextDotAt) {
        p.nextDotAt = now + 5000;
        applyDamage(game, p, 2, { now, source: 'poison' }); // 毒は障壁を消費しない・唯一神で無効
      }
      if (p.isCpu) { cpuDefend(game, p, now); cpuAct(game, p, now); }
    }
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

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ルーンアリーナ listening on http://0.0.0.0:${PORT}`);
  });
}

// テスト用（npm test のユニット検証から使う）
module.exports = {
  CARDS, GAUGE_MS, IMPACT_MS, FREEZE_MS, AMBUSH_MS, AMBUSH_IMPACT_MS,
  GOD_MS, GOD_GAUGE_MS, OMNISCIENT_CHANCE,
  createGame, makePlayer, startBattle, playCard, applyStatus, cleansePlayer, snapshot,
  drawCardDef, applyDamage, resolveImpacts, gaugeReady, useArmor, launchAttack,
};
