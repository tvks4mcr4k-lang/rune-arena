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
  // 奇跡 7（合計200=20%。進化0.5%=weight5、退化2.25%=weight22.5、他5種は各3.45%=weight34.5）
  { id: 'm01', name: '毒',       type: 'miracle', power: 0, weight: 34.5, icon: '☠️', keyword: '継続2',         target: 'enemy',      effect: 'poison', desc: '敵1人を毒状態にする（5秒ごとに2ダメージ）。' },
  { id: 'm02', name: '凍結',     type: 'miracle', power: 0, weight: 34.5, icon: '🧊', keyword: 'ゲージ停止', target: 'enemy',      effect: 'freeze', desc: '敵1人の行動ゲージを4秒止める。' },
  { id: 'm03', name: '浄化',     type: 'miracle', power: 0, weight: 34.5, icon: '🕊️', keyword: '状態異常',   target: 'ally',       effect: 'cleanse', desc: '自分か味方の状態異常をすべて治す。' },
  { id: 'm04', name: '結界',     type: 'miracle', power: 6, weight: 34.5, icon: '🔮', keyword: '障壁6',     target: 'ally',       effect: 'shield', desc: '自分か味方に障壁6（攻撃1発を最大6まで肩代わりして壊れる）。' },
  { id: 'm05', name: '不意打ち', type: 'miracle', power: 0, weight: 34.5, icon: '⚡', keyword: '着弾0.8秒',  target: 'enemy',      effect: 'ambush', desc: '敵1人を不意打ち状態にする（15秒間、その相手への攻撃が0.8秒で着弾）。' },
  { id: 'm06', name: '進化',     type: 'miracle', power: 10, weight: 5, icon: '🧬', keyword: '最大HP+10', target: 'self',       effect: 'evolve', desc: '自分の最大HP+10、現在HPも10回復。重ねがけ可。' },
  { id: 'm07', name: '退化',     type: 'miracle', power: 10, powerLabel: '-10', weight: 22.5, icon: '🥀', keyword: '最大HP低下', target: 'enemy',    effect: 'devolve', desc: '敵1人の最大HP-10（現在HPが新しい最大HPを超えていたらそこまで下がる。下限10・重ねがけ可・浄化では戻らない）。' },
  // スキル 15（ガチャで入手・3つまで編成・対戦中に低確率で手札にドロップ。通常抽選には入らない）
  // cat: buff/debuff/attack、rarity: 1〜3（ドロップ率 3%/2%/1%）
  { id: 's01', name: '守護',   type: 'skill', cat: 'buff',   rarity: 1, power: 12, weight: 0, icon: '🛡️', keyword: '障壁12',     target: 'self',       effect: 'skillShield', desc: 'スキル。自分に障壁12（攻撃1発を最大12まで肩代わりして壊れる）。' },
  { id: 's02', name: '闘志',   type: 'skill', cat: 'buff',   rarity: 1, power: 6, powerLabel: '+6', weight: 0, icon: '🔥', keyword: '武器+6', target: 'self', effect: 'attackBuff', desc: 'スキル。次に使う武器カードの威力+6。' },
  { id: 's03', name: '鉄壁',   type: 'skill', cat: 'buff',   rarity: 2, power: 0, weight: 0, icon: '🧱', keyword: '完全無効',   target: 'self',       effect: 'ironWall',   desc: 'スキル。次に受ける攻撃を1回だけ完全無効化する。' },
  { id: 's04', name: '不屈',   type: 'skill', cat: 'buff',   rarity: 3, power: 0, weight: 0, icon: '❤️', keyword: 'HP1で耐える', target: 'self',      effect: 'undying',    desc: 'スキル。HPが0になる攻撃を受けても、1回だけHP1で耐える。' },
  { id: 's05', name: '狂乱',   type: 'skill', cat: 'buff',   rarity: 3, power: 0, weight: 0, icon: '⚡', keyword: 'ゲージ1秒',  target: 'self',       effect: 'frenzy',     desc: 'スキル。10秒間、行動ゲージが1秒で溜まる（凍結中は止まる）。' },
  { id: 's06', name: '弱体',   type: 'skill', cat: 'debuff', rarity: 1, power: 6, powerLabel: '-6', weight: 0, icon: '💧', keyword: '攻撃-6', target: 'enemy', effect: 'weaken', desc: 'スキル。敵1人の次の攻撃の威力-6。' },
  { id: 's07', name: '毒霧',   type: 'skill', cat: 'debuff', rarity: 1, power: 0, weight: 0, icon: '☠️', keyword: '全体毒',     target: 'allEnemies', effect: 'poisonAll',  desc: 'スキル。敵全員を毒状態にする（5秒ごとに2ダメージ・15秒）。' },
  { id: 's08', name: '呪縛',   type: 'skill', cat: 'debuff', rarity: 2, power: 0, weight: 0, icon: '🧊', keyword: '凍結6秒+毒', target: 'enemy',      effect: 'bind',       desc: 'スキル。敵1人の行動ゲージを6秒止め、毒状態にする。' },
  { id: 's09', name: '絶望',   type: 'skill', cat: 'debuff', rarity: 3, power: 0, weight: 0, icon: '🌑', keyword: '全体凍結8秒', target: 'allEnemies', effect: 'freezeAll', desc: 'スキル。敵全員の行動ゲージを8秒止める。' },
  { id: 's10', name: '古傷',   type: 'skill', cat: 'debuff', rarity: 3, power: 0, weight: 0, icon: '🩸', keyword: '被ダメ2倍',  target: 'enemy',      effect: 'wound',      desc: 'スキル。敵1人が10秒間、受けるダメージが2倍になる（攻撃と毒。反射・全知全能には効かない）。' },
  { id: 's11', name: '雷撃',   type: 'skill', cat: 'attack', rarity: 1, power: 8, weight: 0, icon: '⚡', keyword: '防御不能',   target: 'enemy',      effect: 'thunder',    desc: 'スキル。敵1人に防御不能の8ダメージ（即時・結界も貫通）。' },
  { id: 's12', name: '斉射',   type: 'skill', cat: 'attack', rarity: 2, power: 9, weight: 0, icon: '🏹', keyword: '全体・結界貫通', target: 'allEnemies', effect: 'volley', desc: 'スキル。敵全員に9ダメージ（着弾4.5秒・防具で軽減可・結界は壊さず貫通）。' },
  { id: 's13', name: '貫通撃', type: 'skill', cat: 'attack', rarity: 2, power: 14, weight: 0, icon: '🔱', keyword: '軽減半分',  target: 'enemy',      effect: 'pierce',     desc: 'スキル。敵1人に14ダメージ。防具の軽減は半分だけ効く。' },
  { id: 's14', name: '隕石',   type: 'skill', cat: 'attack', rarity: 3, power: 20, powerLabel: '20%', weight: 0, icon: '☄️', keyword: '防御不能', target: 'allEnemies', effect: 'meteor', impactMs: 8000, desc: 'スキル。敵全員に現在HPの20%ダメージ（着弾8秒・防具で軽減不可。結界は通常どおり吸収して壊れる）。' },
  { id: 's15', name: '追い討ち', type: 'skill', cat: 'attack', rarity: 3, power: 0, weight: 0, icon: '🗡️', keyword: '即脱落',   target: 'enemy',      effect: 'execute',    desc: 'スキル。対象のHPがカードに表示された値以下なら即脱落（値は自分にだけ見える。超えていれば不発）。' },
  // スキル第2弾 15（★4含む。ドロップ率 ★1 3%/★2 2%/★3 1%/★4 0.5%）
  { id: 's16', name: '再生',   type: 'skill', cat: 'buff',   rarity: 1, power: 10, weight: 0, icon: '🌱', keyword: '継続回復',   target: 'self',       effect: 'regen',      desc: 'スキル。10秒間、2秒ごとにHP2回復（合計10）。' },
  { id: 's17', name: '反射壁', type: 'skill', cat: 'buff',   rarity: 2, power: 0, weight: 0, icon: '🪞', keyword: '半分反射',   target: 'self',       effect: 'reflectWall', desc: 'スキル。次に受ける攻撃の最終ダメージを半分にし、半分を攻撃者へ返す（防具・結界適用後）。' },
  { id: 's18', name: '覚醒',   type: 'skill', cat: 'buff',   rarity: 2, power: 15, weight: 0, icon: '🌅', keyword: '最大HP+15', target: 'self',       effect: 'awaken',     desc: 'スキル。最大HP+15、HP15回復。' },
  { id: 's19', name: '不死鳥', type: 'skill', cat: 'buff',   rarity: 3, power: 15, weight: 0, icon: '🐦‍🔥', keyword: '50%復活',   target: 'self',       effect: 'phoenix',    desc: 'スキル。HP0になったとき1回だけ50%の確率でHP15で復活する。' },
  { id: 's20', name: '封印',   type: 'skill', cat: 'debuff', rarity: 1, power: 0, weight: 0, icon: '🔒', keyword: '奇跡封じ',   target: 'enemy',      effect: 'seal',       desc: 'スキル。敵1人は10秒間、奇跡カードを使えない（浄化で解除）。' },
  { id: 's21', name: '衰弱',   type: 'skill', cat: 'debuff', rarity: 2, power: 0, weight: 0, icon: '🥀', keyword: '回復半分',   target: 'enemy',      effect: 'decay',      desc: 'スキル。敵1人は15秒間、回復効果が半分になる（浄化で解除）。' },
  { id: 's22', name: '混乱',   type: 'skill', cat: 'debuff', rarity: 2, power: 0, weight: 0, icon: '🌀', keyword: '手札入替',   target: 'enemy',      effect: 'confuse',    desc: 'スキル。敵1人の手札2枚がランダムに変わる。' },
  { id: 's23', name: '呪詛',   type: 'skill', cat: 'debuff', rarity: 3, power: 6, weight: 0, icon: '📿', keyword: '行動で-6',   target: 'enemy',      effect: 'curse',      desc: 'スキル。敵1人は20秒間、カードを使うたびHP6を失う（浄化で解除）。' },
  { id: 's24', name: '連撃',   type: 'skill', cat: 'attack', rarity: 1, power: 4, powerLabel: '4×3', weight: 0, icon: '👊', keyword: '3回攻撃',    target: 'enemy',      effect: 'chainHit',   desc: 'スキル。敵1人に4ダメージを3回（着弾4.5秒・1回ごとに防具と結界を判定）。' },
  { id: 's25', name: '吸血撃', type: 'skill', cat: 'attack', rarity: 2, power: 10, weight: 0, icon: '🧛', keyword: '与ダメ回復', target: 'enemy',      effect: 'vampire',    desc: 'スキル。敵1人に10ダメージ、与えたダメージ分だけ回復。' },
  { id: 's26', name: '天罰',   type: 'skill', cat: 'attack', rarity: 2, power: 18, weight: 0, icon: '⚖️', keyword: '最高HP狙い', target: 'auto',       effect: 'heaven', impactMs: 6000, desc: 'スキル。HPが最も高い敵1人に18ダメージ（着弾6秒・防具軽減可。対象は自動）。' },
  { id: 's27', name: '終焉',   type: 'skill', cat: 'attack', rarity: 3, power: 12, weight: 0, icon: '☠️', keyword: '全体+毒',    target: 'allEnemies', effect: 'doom', impactMs: 8000, desc: 'スキル。敵全員に12ダメージ＋毒（5秒ごと2・15秒）。着弾8秒。' },
  { id: 's28', name: '破竹',   type: 'skill', cat: 'buff',   rarity: 4, power: 15, weight: 0, icon: '🎋', keyword: '攻撃1.8倍',    target: 'self',       effect: 'bash',       desc: 'スキル。HPが15になり、30秒間「破竹」状態（攻撃力1.8倍・行動間隔1/2）。' },
  { id: 's29', name: '重篤',   type: 'skill', cat: 'debuff', rarity: 4, power: 0, weight: 0, icon: '🏥', keyword: '三重苦20秒', target: 'enemy',      effect: 'severe',     desc: 'スキル。敵1人に毒・凍結・不意打ちを20秒間与える。' },
  { id: 's30', name: '破壊の限り', type: 'skill', cat: 'attack', rarity: 4, power: 15, weight: 0, icon: '💥', keyword: '全体+手札破壊', target: 'allEnemies', effect: 'destruction', desc: 'スキル。敵全員の手札2枚を失わせ、敵全員に15ダメージ（着弾4.5秒・防具軽減可）。' },
  // 隠しカード（カード一覧・遊び方には載せない。抽選はウェイトではなく0.05%の独立判定）
  { id: 'x01', name: '全知全能', type: 'god', power: 90, powerLabel: '90%', weight: 0, icon: '👁️', keyword: '防御不能', target: 'enemy', effect: 'omniscient', hidden: true,
    desc: '敵1人の現在HPの90%を削る（即時・防御不能・防具も結界も無視。残りHPは現在HPの10%・切り上げで、単独では倒せない）。自分は20秒間「唯一神」となり全ての攻撃を無効化するが、代償として次の1ターンだけ行動間隔が12秒になる。' },
];
const CARD_BY_ID = new Map(CARDS.map(c => [c.id, c]));
const TOTAL_WEIGHT = CARDS.reduce((sum, c) => sum + c.weight, 0);
const SKILLS = CARDS.filter(c => c.type === 'skill');
const SKILL_BY_ID = new Map(SKILLS.map(c => [c.id, c]));
const SKILL_DROP_RATE = { 1: 0.03, 2: 0.02, 3: 0.01, 4: 0.005 }; // カードを引くたび、編成スキルごとのドロップ率
// 編成スキルの検証（不正ID・重複を除き最大3つ）
function cleanSkills(skills) {
  if (!Array.isArray(skills)) return [];
  const out = [];
  for (const id of skills) {
    if (SKILL_BY_ID.has(id) && !out.includes(id)) out.push(id);
    if (out.length >= 3) break;
  }
  return out;
}

// ---------------------------------------------------------------- アーティファクト
// スキル・カードとは方向性が異なるメタ効果アイテム。アクティブ／パッシブ合わせて1個だけ装備。
// パッシブは常時発動、アクティブは試合中にボタンで使い個別クールダウン（行動ゲージは消費しない）。
// 入手はガチャ（クライアント側でスキルと混ざって排出）。CPU・チュートリアルには出ない。
const ARTIFACTS = [
  // パッシブ10種
  { id: 'art01', name: '経験の宝珠',   kind: 'passive', rarity: 2, effect: 'exp15',       desc: '試合後の獲得EXPが1.5倍になる。' },
  { id: 'art02', name: '大賢者の書',   kind: 'passive', rarity: 3, effect: 'exp2',        desc: '試合後の獲得EXPが2倍になる。' },
  { id: 'art03', name: '黄金の羽根',   kind: 'passive', rarity: 2, effect: 'rune10',      desc: '試合後の獲得ルーンが+10される。' },
  { id: 'art04', name: '武器庫の鍵',   kind: 'passive', rarity: 1, effect: 'weaponRate',  desc: '武器カードの出現率が20%上がる。' },
  { id: 'art05', name: '城壁の礎',     kind: 'passive', rarity: 1, effect: 'armorRate',   desc: '防具カードの出現率が20%上がる。' },
  { id: 'art06', name: '薬師の鞄',     kind: 'passive', rarity: 1, effect: 'healRate',    desc: '回復カードの出現率が20%上がる。' },
  { id: 'art07', name: '奇跡の雫',     kind: 'passive', rarity: 2, effect: 'miracleRate', desc: '奇跡カードの出現率が15%上がる。' },
  { id: 'art08', name: '幸運のコイン', kind: 'passive', rarity: 3, effect: 'godRate',     desc: '隠しカードの出現率が25%上がる。' },
  { id: 'art09', name: '魔術士の文字', kind: 'passive', rarity: 3, effect: 'skillRate',   desc: 'スキルカードの出現率が15%上がる。' },
  { id: 'art10', name: '引き直しの札', kind: 'passive', rarity: 1, effect: 'redrawSame',  desc: '捨てて引き直すとき、同じカテゴリのカードが出やすくなる。' },
  // アクティブ7種
  { id: 'art11', name: '時の砂時計',     kind: 'active', rarity: 2, cooldownMs: 60000,  effect: 'redrawAll',    desc: '手札をすべて引き直す。' },
  { id: 'art12', name: '運命のダイス',   kind: 'active', rarity: 1, cooldownMs: 20000,  effect: 'randomOne',    desc: '手札1枚をランダムなカードに変える。' },
  { id: 'art13', name: '望遠鏡',         kind: 'active', rarity: 2, cooldownMs: 90000,  effect: 'spy',          desc: '敵1人の手札を20秒間見る。' },
  { id: 'art14', name: '命の糧',         kind: 'active', rarity: 3, cooldownMs: 120000, effect: 'sacrificeHeal', desc: '自分の手札のランダムな1枚を消費し（そのスロットは試合中使えなくなる）、体力を全回復する。' },
  { id: 'art15', name: '記録者の羽根ペン', kind: 'active', rarity: 1, cooldownMs: 60000, effect: 'predict',      desc: '今後3回に渡って引くカードを予測できる。' },
  { id: 'art16', name: 'ギャンブラー',   kind: 'active', rarity: 2, cooldownMs: 90000,  effect: 'shuffleHp',    desc: '全プレイヤーの体力をランダムに入れ替える。' },
  { id: 'art17', name: '解放の呪文',     kind: 'active', rarity: 2, cooldownMs: 90000,  effect: 'summonSkill',  desc: 'ランダムにカード0〜3枚を消費し、消費したスロットが編成スキルのスキルカードに置き換わる（手札枚数は減らない。0枚のときは1枚置き換わる）。' },
];
const ARTIFACT_BY_ID = new Map(ARTIFACTS.map(a => [a.id, a]));
function cleanArtifact(id) {
  return typeof id === 'string' && ARTIFACT_BY_ID.has(id) ? id : null;
}
function artifactOf(p) {
  return p && p.artifact ? ARTIFACT_BY_ID.get(p.artifact) || null : null;
}
// 出現率アップは相対倍率として重みに掛ける
const ARTIFACT_RATE = { weaponRate: ['weapon', 1.2], armorRate: ['armor', 1.2], healRate: ['heal', 1.2], miracleRate: ['miracle', 1.15] };

let uidSeq = 1;
function drawCardDef(p, opts) {
  const art = artifactOf(p);
  // 隠しカードは1枚ごとに0.05%の独立判定（幸運のコインで25%アップ）。
  // 外れた場合は従来25種のウェイト比のまま引く（アーティファクトでカテゴリ比が少し寄る）
  const godChance = OMNISCIENT_CHANCE * (art && art.effect === 'godRate' ? 1.25 : 1);
  if (Math.random() < godChance) return CARD_BY_ID.get('x01');
  const rate = art && ARTIFACT_RATE[art.effect];
  // 引き直しの札: 捨てたカードと同じカテゴリの重みを3倍にして出やすくする
  const sameType = opts && opts.sameType;
  const weightOf = (c) => c.weight *
    (rate && c.type === rate[0] ? rate[1] : 1) *
    (sameType && art && art.effect === 'redrawSame' && c.type === sameType ? 3 : 1);
  let total = 0;
  for (const c of CARDS) total += weightOf(c);
  let r = Math.random() * total;
  let def = CARD_BY_ID.get('m07'); // ウェイト0のスキル・隠しカードには落ちない
  for (const c of CARDS) { const w = weightOf(c); if (r < w) { def = c; break; } r -= w; }
  return def;
}
function makeCard(defId, threshold) {
  const card = { uid: uidSeq++, defId };
  if (threshold != null) card.threshold = threshold; // 追い討ちの閾値（持っている本人にだけ見える）
  return card;
}
function drawCard(p, opts) {
  return makeCard(drawCardDef(p, opts).id);
}
// カードを引くたび、編成スキルごとに低確率でスキルカードが通常カードの代わりに入る
// （魔術士の文字でドロップ率15%アップ。記録者の羽根ペンの予測分はそのまま引く）
function drawForPlayer(p, opts) {
  if (p && p.predictQueue && p.predictQueue.length) return p.predictQueue.shift();
  const art = artifactOf(p);
  const skillRateMul = art && art.effect === 'skillRate' ? 1.15 : 1;
  if (p && p.skills && p.skills.length) {
    for (const id of p.skills) {
      const def = SKILL_BY_ID.get(id);
      if (def && Math.random() < SKILL_DROP_RATE[def.rarity] * skillRateMul) {
        return def.effect === 'execute'
          ? makeCard(id, 1 + Math.floor(Math.random() * 22)) // 閾値1〜22
          : makeCard(id);
      }
    }
  }
  return drawCard(p, opts);
}
function drawHand(p) { return Array.from({ length: HAND_SIZE }, () => drawForPlayer(p)); }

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

function makePlayer(name, isCpu, team, icon, photo, skills, artifact) {
  return {
    id: rid(), token: isCpu ? null : rtoken(), name, isCpu: !!isCpu,
    icon: isCpu ? null : cleanIcon(icon),
    photoId: isCpu ? null : storePhoto(photo),
    team: team == null ? null : team,
    hp: MAX_HP, maxHp: MAX_HP, alive: true, hand: Array(HAND_SIZE).fill(null), // 固定10スロット（空きはnull）
    disabledSlots: [], // 「消費」で試合中使えなくなったスロット番号（補充されない）
    gaugeMs: 0, gaugeUpdatedAt: Date.now(), frozenUntil: 0, gaugeIntervalMs: GAUGE_MS,
    poisonUntil: 0, nextDotAt: 0, ambushUntil: 0, godUntil: 0,
    shield: 0,
    skills: isCpu ? [] : cleanSkills(skills), // CPUにはスキルなし（公平性）
    artifact: isCpu ? null : cleanArtifact(artifact), // アーティファクトは1個だけ。CPUにはなし
    artifactReadyAt: 0, spyTargetId: null, spyUntil: 0, predictQueue: [],
    attackBuff: 0, weaken: 0, ironWall: false, undying: false,
    frenzyUntil: 0, frenzyScaled: false, woundUntil: 0,
    regenUntil: 0, nextRegenAt: 0, reflectWall: false, phoenix: false,
    sealUntil: 0, decayUntil: 0, curseUntil: 0, bashUntil: 0,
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
const FRENZY_MS = 10000;        // 狂乱の持続時間
const FRENZY_GAUGE_MS = 1000;   // 狂乱中の行動間隔
function gaugeInterval(p, now) {
  const t = now == null ? Date.now() : now;
  if (p.frenzyUntil > t) return FRENZY_GAUGE_MS;
  const base = p.gaugeIntervalMs || GAUGE_MS;
  return p.bashUntil > t ? Math.floor(base / 2) : base; // 破竹中は行動間隔1/2
}
function settleGauge(p, now) {
  // 狂乱が切れたら、溜まっていた分を通常間隔の尺度へ換算し直す（満タンなら満タンのまま）
  if (p.frenzyScaled && p.frenzyUntil <= now) {
    const normalCap = p.gaugeIntervalMs || GAUGE_MS;
    p.gaugeMs = Math.min(normalCap, p.gaugeMs * normalCap / FRENZY_GAUGE_MS);
    p.frenzyScaled = false;
  }
  const cap = gaugeInterval(p, now);
  if (p.frozenUntil > now) { p.gaugeUpdatedAt = now; return; }
  if (p.frozenUntil && p.frozenUntil <= now) {
    p.gaugeMs = Math.min(cap, p.gaugeMs + (now - Math.max(p.gaugeUpdatedAt, p.frozenUntil)));
    p.frozenUntil = 0;
  } else {
    p.gaugeMs = Math.min(cap, p.gaugeMs + (now - p.gaugeUpdatedAt));
  }
  p.gaugeUpdatedAt = now;
}
function gaugeReady(p, now) { settleGauge(p, now); return p.gaugeMs >= gaugeInterval(p, now); }
// ゲージを消費する行動（カード使用・捨てて引き直し）で1ターンが終わる。
// 全知全能の代償（間隔12秒）は次の1ターンだけなので、消費時に通常間隔へ戻す。
// 全知全能自体の使用時は、消費の後に効果側で12秒へ延ばすため影響しない。
function consumeGauge(p, now) {
  p.gaugeMs = 0; p.gaugeUpdatedAt = now; p.cpuReadyAt = 0;
  // 狂乱中は間隔1秒が優先。全知全能の代償（12秒）は狂乱終了後の1ターンとして残す
  if (!(p.frenzyUntil > now)) p.gaugeIntervalMs = GAUGE_MS;
}

// 手札は固定10スロット。使われたスロットだけがその位置で補充され、他のカードは動かない。
function handCards(p) { return p.hand.filter(Boolean); }
function refillHand(p) {
  while (p.hand.length < HAND_SIZE) p.hand.push(null);
  for (let i = 0; i < HAND_SIZE; i++) {
    if (p.hand[i]) continue;
    if (p.disabledSlots && p.disabledSlots.includes(i)) continue; // 消費済みスロットは補充しない
    // チュートリアル中は武器・防具・回復だけを決まった順で補充する（詰み防止）
    p.hand[i] = p.tutorialDeck
      ? makeCard(p.tutorialDeck[p.tutorialDeckIdx++ % p.tutorialDeck.length])
      : drawForPlayer(p); // チュートリアルにはスキルを出さない
  }
}
// カードを「消費」する: そのスロットは試合中ずっと使えなくなり、補充もされない
function consumeSlot(p, slot) {
  const card = p.hand[slot] || null;
  p.hand[slot] = null;
  if (!p.disabledSlots) p.disabledSlots = [];
  if (!p.disabledSlots.includes(slot)) p.disabledSlots.push(slot);
  return card;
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
    p.artifactReadyAt = 0; p.spyTargetId = null; p.spyUntil = 0; p.predictQueue = []; p.disabledSlots = [];
    p.hp = MAX_HP; p.maxHp = MAX_HP; p.alive = true; p.hand = drawHand(p);
    p.gaugeMs = Math.floor(Math.random() * 5760);
    p.gaugeUpdatedAt = now; p.frozenUntil = 0; p.gaugeIntervalMs = GAUGE_MS;
    p.poisonUntil = 0; p.ambushUntil = 0; p.godUntil = 0; p.shield = 0;
    p.attackBuff = 0; p.weaken = 0; p.ironWall = false; p.undying = false;
    p.frenzyUntil = 0; p.frenzyScaled = false; p.woundUntil = 0;
    p.regenUntil = 0; p.nextRegenAt = 0; p.reflectWall = false; p.phoenix = false;
    p.sealUntil = 0; p.decayUntil = 0; p.curseUntil = 0; p.bashUntil = 0;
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
function killPlayer(game, target, label) {
  target.hp = 0;
  target.alive = false;
  game.pending = game.pending.filter(a => a.targetId !== target.id);
  pushEvent(game, 'down', target.id, 0, label || '脱落');
  checkWin(game);
}
// opts: pierceShield（結界を壊さず貫通）
// 古傷の2倍は攻撃と毒に適用（反射・全知全能には効かない）。鉄壁は攻撃1回を完全無効化
// （結界より先に消費され、結界は残る。毒・反射では消費されない）。
function applyDamage(game, target, amount, opts) {
  if (!target.alive || amount <= 0) return 0;
  const { now = Date.now(), source = 'attack', label = null, pierceShield = false, attackerId = null } = opts || {};
  if (source !== 'curse' && target.godUntil > now) {
    pushEvent(game, 'god', target.id, 0, '無効化！');
    return;
  }
  if (source === 'attack' && target.ironWall) {
    target.ironWall = false;
    pushEvent(game, 'block', target.id, 0, '鉄壁！');
    return 0;
  }
  let rest = amount;
  if (source === 'attack' && !pierceShield && target.shield > 0) {
    const absorbed = Math.min(target.shield, rest);
    target.shield = 0; // 1発で全て破壊（残量は残らない）
    rest -= absorbed;
    pushEvent(game, 'shield', target.id, absorbed, '結界破壊！');
  }
  if ((source === 'attack' || source === 'poison') && target.woundUntil > now) rest *= 2; // 古傷
  // 反射壁: 防具・結界適用後の最終ダメージを半分にし、半分を攻撃者へ返す（最終ダメージ1以上で発動）
  let reflected = 0;
  if (source === 'attack' && target.reflectWall && rest > 0 && attackerId) {
    target.reflectWall = false;
    reflected = Math.floor(rest / 2);
    rest -= reflected;
    pushEvent(game, 'status', target.id, reflected, '反射壁！');
  }
  let dealt = 0;
  if (rest > 0) {
    const tutorialFloor = game.kind === 'tutorial' && !target.isCpu;
    if (!tutorialFloor && target.undying && rest >= target.hp) {
      target.undying = false;
      target.hp = 1;
      pushEvent(game, 'status', target.id, 0, '不屈！');
    } else if (!tutorialFloor && target.phoenix && rest >= target.hp) {
      target.phoenix = false; // 判定は1回だけ
      if (Math.random() < 0.5) {
        target.hp = 15;
        pushEvent(game, 'status', target.id, 0, '不死鳥！復活');
      } else {
        target.hp = 0;
        pushEvent(game, 'status', target.id, 0, '不死鳥…不発');
      }
    } else {
      target.hp = Math.max(tutorialFloor ? 1 : 0, target.hp - rest); // チュートリアルでは倒れない
    }
    dealt = rest;
    pushEvent(game, 'damage', target.id, rest, label || `-${rest}`);
  } else if (amount > 0) {
    pushEvent(game, 'block', target.id, 0, '防いだ！');
  }
  if (target.hp <= 0 && target.alive) killPlayer(game, target);
  if (reflected > 0) {
    const attacker = game.players.find(q => q.id === attackerId);
    if (attacker && attacker.alive) applyDamage(game, attacker, reflected, { now, source: 'reflect', label: `反射-${reflected}` });
  }
  checkWin(game);
  return dealt;
}

function applyStatus(game, target, effect, now, durationMs) {
  if (!target.alive) return;
  if (effect === 'poison') { target.poisonUntil = now + (durationMs || 20000); target.nextDotAt = now + 5000; pushEvent(game, 'status', target.id, 0, '毒！'); }
  if (effect === 'freeze') {
    settleGauge(target, now);
    target.frozenUntil = Math.max(target.frozenUntil, now + (durationMs || FREEZE_MS));
    pushEvent(game, 'status', target.id, 0, '凍結！');
  }
  if (effect === 'ambush') {
    // 重ねがけは残り時間を15秒に更新するだけ（着弾はさらに短くならない）
    target.ambushUntil = now + (durationMs || AMBUSH_MS);
    pushEvent(game, 'status', target.id, 0, '不意打ち！');
  }
}
// 浄化は状態異常のみ。隠しバフ「唯一神」はバフなので消えない
// 浄化はデバフ（毒・凍結・不意打ち・弱体・古傷）を消す。バフ（鉄壁・不屈・闘志・狂乱・唯一神）は消えない
function cleansePlayer(p) {
  p.poisonUntil = 0; p.frozenUntil = 0; p.ambushUntil = 0;
  p.weaken = 0; p.woundUntil = 0;
  p.sealUntil = 0; p.decayUntil = 0; p.curseUntil = 0; // 封印・衰弱・呪詛も浄化で解除
  p.gaugeUpdatedAt = Date.now();
}
function healPlayer(game, target, amount) {
  if (!target.alive) return;
  if (target.decayUntil > Date.now()) amount = Math.floor(amount / 2); // 衰弱: 回復半分
  const healed = Math.min((target.maxHp || MAX_HP) - target.hp, amount);
  target.hp += healed;
  pushEvent(game, 'heal', target.id, healed, healed > 0 ? `+${healed}` : '全快');
}

function launchAttack(game, attacker, target, def, power, now, opts) {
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
    // スキル攻撃の性質: undefendable=防具で軽減不可 / pierceShield=結界貫通 /
    // armorFactor=防具軽減の倍率 / percent=着弾時の現在HP割合ダメージ
    undefendable: !!(opts && opts.undefendable),
    pierceShield: !!(opts && opts.pierceShield),
    armorFactor: (opts && opts.armorFactor) || 1,
    percent: (opts && opts.percent) || 0,
    powerLabel: (opts && opts.powerLabel) || def.powerLabel || null,
    lifeSteal: !!(opts && opts.lifeSteal), // 吸血撃: 与えたダメージ分回復
    poisonOnHit: (opts && opts.poisonOnHit) || 0, // 終焉: 着弾時に毒付与（持続ms）
    defenses: [], // {playerId, cardName, reduction, reflect}
  };
  game.pending.push(atk);
  pushEvent(game, 'attack', target.id, finalPower, `${def.icon}${atk.powerLabel || finalPower}`);
  if (target.isCpu && game.kind !== 'tutorial' && !atk.undefendable) planCpuDefense(target, atk, now); // 練習相手は防御しない
  return atk;
}
function defenseSummary(game, atk, now) {
  const at = now == null ? Date.now() : now;
  const target = game ? game.players.find(p => p.id === atk.targetId) : null;
  const rawReduction = atk.defenses.reduce((s, d) => s + d.reduction, 0);
  const reduction = Math.floor(rawReduction * (atk.armorFactor || 1)); // 貫通撃は軽減半分（切り捨て）
  const power = atk.percent && target ? Math.ceil(target.hp * atk.percent / 100) : atk.power;
  let expected = atk.undefendable ? power : Math.max(0, power - reduction);
  if (target && target.woundUntil > at) expected *= 2; // 古傷（見込みにも反映）
  return { reduction, power, expected, fullyBlocked: expected === 0 };
}

// 防具使用：完全に防げていない一番早い着弾の攻撃へ重ねる
function useArmor(game, player, cardUid) {
  const idx = player.hand.findIndex(c => c && c.uid === cardUid);
  if (idx < 0) return 'そのカードがありません';
  const def = CARD_BY_ID.get(player.hand[idx].defId);
  if (def.type !== 'armor') return '防具ではありません';
  // 唯一神中は攻撃が無効化されるので、防具を切る必要がない（カード温存）
  if (player.godUntil > Date.now()) return '唯一神中は攻撃が無効です（カードは温存）';
  const ironTarget = player.ironWall
    ? game.pending.filter(a => a.targetId === player.id && defenseSummary(game, a).expected > 0)
        .sort((a, b) => a.impactAt - b.impactAt)[0]
    : null; // 鉄壁で無効化される一番早い攻撃には防具を使わせない
  const targets = game.pending
    .filter(a => a.targetId === player.id && !a.undefendable && a !== ironTarget && !defenseSummary(game, a).fullyBlocked)
    .sort((a, b) => a.impactAt - b.impactAt);
  if (targets.length === 0) {
    const undef = game.pending.some(a => a.targetId === player.id && a.undefendable);
    return undef ? '防御不能の攻撃です（カードは温存）' : '防ぐべき攻撃がありません（カードは温存）';
  }
  player.hand[idx] = null;
  targets[0].defenses.push({ playerId: player.id, cardName: def.name, reduction: def.power, reflect: def.reflect || 0 });
  refillHand(player);
  if (game.kind === 'tutorial' && !player.isCpu && game.tutorial && game.tutorial.step === 2) {
    game.tutorial.step = 3;
    ensureTutorialCard(player, 'heal', 'h01');
  }
  const s = defenseSummary(game, targets[0]);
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
    const s = defenseSummary(game, atk, now);
    if (target.godUntil > now) { pushEvent(game, 'god', target.id, 0, '無効化！'); continue; } // 鎌の吸収・鏡の反射も起きない
    let dealt = 0;
    if (s.expected === 0) pushEvent(game, 'block', target.id, 0, '完全防御！');
    // s.expected は古傷2倍込みの見込み。applyDamage でも2倍されるため、ここでは割って渡す
    else dealt = applyDamage(game, target, target.woundUntil > now ? Math.ceil(s.expected / 2) : s.expected,
      { now, source: 'attack', pierceShield: atk.pierceShield, attackerId: atk.attackerId });
    if (atk.poisonOnHit && target.alive) applyStatus(game, target, 'poison', now, atk.poisonOnHit);
    const attacker = game.players.find(p => p.id === atk.attackerId);
    // 鏡の盾の反射（重ねた分だけ重なる。防具・結界では軽減不可、攻撃者が唯一神中なら無効）
    const reflectTotal = atk.defenses.reduce((sum, d) => sum + (d.reflect || 0), 0);
    if (reflectTotal > 0 && attacker && attacker.alive) {
      applyDamage(game, attacker, reflectTotal, { now, source: 'reflect', label: `反射-${reflectTotal}` });
    }
    // 鎌の吸収（完全に防がれても着弾すれば回復。反射で倒れたら回復なし）
    if (atk.drain > 0 && attacker && attacker.alive) healPlayer(game, attacker, atk.drain);
    // 吸血撃: 実際に与えたダメージ分だけ回復
    if (atk.lifeSteal && dealt > 0 && attacker && attacker.alive) healPlayer(game, attacker, dealt);
  }
}

// スキル攻撃の威力: 弱体を引いてから、破竹中は1.8倍（小数点以下切り捨て。割合・即脱落系には適用しない）
const BASH_MULTIPLIER = 1.8;
function bashPower(player, base, now) {
  return player.bashUntil > now ? Math.floor(base * BASH_MULTIPLIER) : base;
}
function skillPower(player, base, now) {
  const p = Math.max(0, base - player.weaken);
  player.weaken = 0;
  return bashPower(player, p, now);
}
// 手札のランダムなn枚を失わせて補充する（混乱・破壊の限り）
function loseRandomCards(game, target, n) {
  const filled = target.hand.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
  for (let k = 0; k < Math.min(n, filled.length); k++) {
    const j = Math.floor(Math.random() * filled.length);
    target.hand[filled.splice(j, 1)[0]] = null;
  }
  refillHand(target);
}

// スキル使用（ゲージ消費は playCard 側で済んでいる）
function playSkill(game, player, def, target, now, card) {
  const enemies = aliveEnemies(game, player);
  switch (def.effect) {
    case 'skillShield':
      player.shield += def.power;
      pushEvent(game, 'shield', player.id, def.power, `障壁+${def.power}`);
      break;
    case 'attackBuff':
      player.attackBuff = def.power; // 重ねがけは上書き（+6のまま）
      pushEvent(game, 'status', player.id, def.power, '闘志！');
      break;
    case 'ironWall':
      player.ironWall = true;
      pushEvent(game, 'status', player.id, 0, '鉄壁！');
      break;
    case 'undying':
      player.undying = true;
      pushEvent(game, 'status', player.id, 0, '不屈！');
      break;
    case 'frenzy': {
      settleGauge(player, now);
      if (!(player.frenzyUntil > now)) {
        // 溜まっていた分を1秒間隔の尺度へ換算（割合は維持）
        player.gaugeMs = player.gaugeMs * FRENZY_GAUGE_MS / (player.gaugeIntervalMs || GAUGE_MS);
        player.frenzyScaled = true;
      }
      player.frenzyUntil = now + FRENZY_MS; // 重ねがけは残り時間更新
      pushEvent(game, 'status', player.id, 0, '狂乱！');
      break;
    }
    case 'weaken':
      target.weaken = def.power;
      pushEvent(game, 'status', target.id, def.power, '弱体！');
      break;
    case 'poisonAll':
      for (const e of enemies) applyStatus(game, e, 'poison', now, 15000);
      break;
    case 'bind':
      applyStatus(game, target, 'freeze', now, 6000);
      applyStatus(game, target, 'poison', now);
      break;
    case 'freezeAll':
      for (const e of enemies) applyStatus(game, e, 'freeze', now, 8000);
      break;
    case 'wound':
      target.woundUntil = now + 10000;
      pushEvent(game, 'status', target.id, 0, '古傷！');
      break;
    case 'thunder': {
      const power = skillPower(player, def.power, now);
      applyDamage(game, target, power, { now, source: 'attack', pierceShield: true, attackerId: player.id, label: `雷撃-${power}` });
      break;
    }
    case 'volley': {
      const power = skillPower(player, def.power, now);
      for (const e of enemies) launchAttack(game, player, e, def, power, now, { pierceShield: true });
      break;
    }
    case 'pierce': {
      const power = skillPower(player, def.power, now);
      launchAttack(game, player, target, def, power, now, { armorFactor: 0.5 });
      break;
    }
    case 'regen':
      player.regenUntil = now + 10000;
      player.nextRegenAt = now + 2000;
      pushEvent(game, 'status', player.id, 0, '再生！');
      break;
    case 'reflectWall':
      player.reflectWall = true;
      pushEvent(game, 'status', player.id, 0, '反射壁！');
      break;
    case 'awaken':
      player.maxHp = (player.maxHp || MAX_HP) + def.power;
      player.hp = Math.min(player.maxHp, player.hp + def.power);
      pushEvent(game, 'heal', player.id, def.power, `覚醒！最大HP${player.maxHp}`);
      break;
    case 'phoenix':
      player.phoenix = true;
      pushEvent(game, 'status', player.id, 0, '不死鳥！');
      break;
    case 'seal':
      target.sealUntil = now + 10000;
      pushEvent(game, 'status', target.id, 0, '封印！');
      break;
    case 'decay':
      target.decayUntil = now + 15000;
      pushEvent(game, 'status', target.id, 0, '衰弱！');
      break;
    case 'confuse':
      loseRandomCards(game, target, 2);
      pushEvent(game, 'status', target.id, 0, '混乱！');
      break;
    case 'curse':
      target.curseUntil = now + 20000;
      pushEvent(game, 'status', target.id, 0, '呪詛！');
      break;
    case 'chainHit': {
      // 弱体は1発目にだけ適用。破竹の1.8倍は各発に適用
      const first = skillPower(player, def.power, now);
      const rest = bashPower(player, def.power, now);
      launchAttack(game, player, target, def, first, now);
      launchAttack(game, player, target, def, rest, now);
      launchAttack(game, player, target, def, rest, now);
      break;
    }
    case 'vampire': {
      const power = skillPower(player, def.power, now);
      launchAttack(game, player, target, def, power, now, { lifeSteal: true });
      break;
    }
    case 'heaven': {
      const power = skillPower(player, def.power, now);
      const top = enemies.slice().sort((a, b) => b.hp - a.hp)[0];
      if (top) launchAttack(game, player, top, def, power, now);
      break;
    }
    case 'doom': {
      const power = skillPower(player, def.power, now);
      for (const e of enemies) launchAttack(game, player, e, def, power, now, { poisonOnHit: 15000 });
      break;
    }
    case 'bash':
      player.hp = Math.min(player.maxHp || MAX_HP, 15); // HPは15になる（超えていたら下がる）
      player.bashUntil = now + 30000;
      pushEvent(game, 'status', player.id, 0, '破竹！');
      break;
    case 'severe':
      applyStatus(game, target, 'poison', now, 20000);
      applyStatus(game, target, 'freeze', now, 20000);
      applyStatus(game, target, 'ambush', now, 20000);
      pushEvent(game, 'status', target.id, 0, '重篤！');
      break;
    case 'destruction': {
      const power = skillPower(player, def.power, now);
      for (const e of enemies) {
        loseRandomCards(game, e, 2);
        launchAttack(game, player, e, def, power, now);
      }
      pushEvent(game, 'status', player.id, 0, '破壊の限り！');
      break;
    }
    case 'meteor': {
      player.weaken = 0; // 割合ダメージには弱体は効かないが「次の攻撃」として消費される
      for (const e of enemies) {
        launchAttack(game, player, e, def, Math.ceil(e.hp * 0.2), now,
          { undefendable: true, percent: 20, powerLabel: '20%' });
      }
      break;
    }
    case 'execute': {
      player.weaken = 0;
      const threshold = card && card.threshold != null ? card.threshold : 0;
      if (target.godUntil > now) {
        pushEvent(game, 'god', target.id, 0, '無効化！');
      } else if (target.ironWall) {
        target.ironWall = false;
        pushEvent(game, 'block', target.id, 0, '鉄壁！');
      } else if (target.hp <= threshold) {
        if (target.undying) {
          target.undying = false;
          target.hp = 1;
          pushEvent(game, 'status', target.id, 0, '不屈！');
        } else if (target.phoenix && Math.random() < 0.5) {
          target.phoenix = false;
          target.hp = 15;
          pushEvent(game, 'status', target.id, 0, '不死鳥！復活');
        } else {
          target.phoenix = false;
          pushEvent(game, 'damage', target.id, target.hp, '追い討ち！');
          killPlayer(game, target, '追い討ち！脱落');
        }
      } else {
        pushEvent(game, 'status', target.id, 0, '追い討ち不発'); // 閾値は明かさない
      }
      break;
    }
  }
}

// アクティブアーティファクト使用（行動ゲージは消費しない）。エラー文字列 or null
function useArtifact(game, player, targetId, now) {
  if (game.status !== 'playing') return 'バトル中ではありません';
  if (!player.alive) return '脱落しています';
  if (game.kind === 'tutorial') return 'チュートリアルでは使えません';
  const art = artifactOf(player);
  if (!art) return 'アーティファクトを装備していません';
  if (art.kind !== 'active') return 'パッシブアーティファクトは常時発動です';
  if (player.artifactReadyAt > now) {
    return `クールダウン中です（あと${Math.ceil((player.artifactReadyAt - now) / 1000)}秒）`;
  }
  const filledSlots = () => player.hand.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
  // 発動できない条件はクールダウンを消費する前に弾く
  let target = null;
  if (art.effect === 'spy') {
    target = targetId ? game.players.find(p => p.id === targetId) : null;
    if (!target || !target.alive) return '対象を選んでください';
    if (!isEnemy(game, player, target)) return '味方の手札は見られません';
  }
  if (art.effect === 'sacrificeHeal' && player.hp >= (player.maxHp || MAX_HP)) return 'すでに全快です';
  if (art.effect === 'sacrificeHeal' && !filledSlots().length) return '消費できるカードがありません';
  if (art.effect === 'summonSkill' && !filledSlots().length) return '手札にカードがありません';
  if (art.effect === 'summonSkill' && !(player.skills && player.skills.length)) {
    return '編成スキルがありません（スキル編成で3つまで編成できます）';
  }
  player.artifactReadyAt = now + art.cooldownMs;
  switch (art.effect) {
    case 'redrawAll': // 時の砂時計: 手札10枚すべて引き直し
      player.hand = player.hand.map((c, i) => (player.disabledSlots.includes(i) ? null : drawForPlayer(player)));
      break;
    case 'randomOne': { // 運命のダイス: ランダムな1枚を変換
      const filled = filledSlots();
      if (filled.length) player.hand[filled[Math.floor(Math.random() * filled.length)]] = drawForPlayer(player);
      break;
    }
    case 'spy': // 望遠鏡: 敵1人の手札を20秒間見る
      player.spyTargetId = target.id;
      player.spyUntil = now + 20000;
      break;
    case 'sacrificeHeal': { // 命の糧: ランダムな1枚を消費（スロットは試合中使えなくなる）して全回復
      const filled = filledSlots();
      const slot = filled[Math.floor(Math.random() * filled.length)];
      const consumed = consumeSlot(player, slot);
      const consumedDef = consumed ? CARD_BY_ID.get(consumed.defId) : null;
      player.hp = player.maxHp || MAX_HP;
      pushEvent(game, 'heal', player.id, 0,
        consumedDef ? `命の糧！${consumedDef.name}を消費して全回復` : '命の糧！全回復');
      break;
    }
    case 'predict': // 記録者の羽根ペン: 次に引く3枚を先に決めて予測表示する
      for (let i = 0; i < 3; i++) {
        const keep = player.predictQueue;
        player.predictQueue = [];
        keep.push(drawForPlayer(player));
        player.predictQueue = keep;
      }
      break;
    case 'shuffleHp': { // ギャンブラー: 生存者全員のHPをランダム入替（各人の最大HPで頭打ち）
      const alive = game.players.filter(p => p.alive);
      const hps = alive.map(p => p.hp);
      for (let i = hps.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [hps[i], hps[j]] = [hps[j], hps[i]];
      }
      alive.forEach((p, i) => { p.hp = Math.min(p.maxHp || MAX_HP, Math.max(1, hps[i])); });
      break;
    }
    case 'summonSkill': { // 解放の呪文: 消費したスロットがスキルカードに置き換わる（手札枚数は減らない）
      const filled = filledSlots();
      const consume = Math.min(Math.floor(Math.random() * 4), filled.length); // 0〜3枚
      const replaceCount = Math.max(1, consume); // 0枚消費でも1枚は召喚される
      const pool = filled.slice();
      const names = [];
      for (let k = 0; k < replaceCount; k++) {
        const j = Math.floor(Math.random() * pool.length);
        const slot = pool.splice(j, 1)[0];
        const skillId = player.skills[Math.floor(Math.random() * player.skills.length)];
        const skillDef = SKILL_BY_ID.get(skillId);
        player.hand[slot] = skillDef && skillDef.effect === 'execute'
          ? makeCard(skillId, 1 + Math.floor(Math.random() * 22))
          : makeCard(skillId);
        if (skillDef) names.push(skillDef.name);
      }
      pushEvent(game, 'status', player.id, consume,
        `解放の呪文！${names.join('・')}召喚（${consume}枚消費）`);
      break;
    }
  }
  pushEvent(game, 'status', player.id, 0, `${art.name}！`);
  game.updatedAt = now;
  return null;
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
  if (def.type === 'miracle' && player.sealUntil > now) return '封印中は奇跡カードを使えません';

  const target = targetId ? game.players.find(p => p.id === targetId) : null;
  const needTarget = ['enemy', 'ally'].includes(def.target);
  if (needTarget) {
    if (!target || !target.alive) return '対象を選んでください';
    if (def.target === 'enemy' && !isEnemy(game, player, target)) return '味方は対象にできません';
    if (def.target === 'ally' && isEnemy(game, player, target)) return '敵は対象にできません';
    // 退化は最大HPの下限（10）に達した相手には使えない（カードもゲージも消費しない）
    if (def.effect === 'devolve' && (target.maxHp || MAX_HP) <= MIN_MAX_HP) return 'これ以上最大HPを下げられません';
  }

  const card = player.hand[idx];
  player.hand[idx] = null; // 使ったスロットだけ空にする（補充は同じ位置）
  consumeGauge(player, now);

  if (def.type === 'weapon') {
    // 闘志（次の武器+6）と弱体（次の攻撃-6）はここで消費される
    const power = bashPower(player, Math.max(0, def.power + player.attackBuff - player.weaken), now); // 破竹中は攻撃力1.8倍
    player.attackBuff = 0; player.weaken = 0;
    if (def.target === 'allEnemies') {
      for (const enemy of aliveEnemies(game, player)) launchAttack(game, player, enemy, def, power, now);
    } else {
      launchAttack(game, player, target, def, power, now);
    }
  } else if (def.type === 'skill') {
    playSkill(game, player, def, target, now, card);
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
  if (player.curseUntil > now && player.alive) {
    applyDamage(game, player, 6, { now, source: 'curse', label: '呪詛-6' });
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
    while (!defenseSummary(game, atk, now).fullyBlocked && guard++ < 4) {
      const armors = handCards(cpu)
        .map(c => ({ c, def: CARD_BY_ID.get(c.defId) }))
        .filter(x => x.def.type === 'armor')
        .sort((a, b) => (b.def.power + (b.def.reflect || 0)) - (a.def.power + (a.def.reflect || 0)));
      if (!armors.length) break;
      const s = defenseSummary(game, atk, now);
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
  const misc = hand.filter(x => x.def.type !== 'armor' && x.def.type !== 'god' && x.def.type !== 'skill' && x.def.effect !== 'devolve');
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
    gauge: Math.min(1, p.gaugeMs / gaugeInterval(p, now)),
    gaugeIntervalMs: gaugeInterval(p, now),
    frozen: p.frozenUntil > now,
    poison: p.poisonUntil > now,
    ambushUntil: p.ambushUntil > now ? p.ambushUntil : 0,
    godUntil: p.godUntil > now ? p.godUntil : 0,
    shield: p.shield, handCount: handCards(p).length,
    attackBuff: p.attackBuff || 0, weaken: p.weaken || 0,
    ironWall: !!p.ironWall, undying: !!p.undying,
    frenzyUntil: p.frenzyUntil > now ? p.frenzyUntil : 0,
    woundUntil: p.woundUntil > now ? p.woundUntil : 0,
    regenUntil: p.regenUntil > now ? p.regenUntil : 0,
    reflectWall: !!p.reflectWall, phoenix: !!p.phoenix,
    sealUntil: p.sealUntil > now ? p.sealUntil : 0,
    decayUntil: p.decayUntil > now ? p.decayUntil : 0,
    curseUntil: p.curseUntil > now ? p.curseUntil : 0,
    bashUntil: p.bashUntil > now ? p.bashUntil : 0,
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
    // スロット順、空きはnull。追い討ちの閾値は本人の手札にだけ含める
    // 消費済みスロットはnullで送り、番号はmyDisabledSlotsで伝える（旧クライアントでも描画が壊れないように）
    myHand: me ? me.hand.map((c) => (c ? { uid: c.uid, ...CARD_BY_ID.get(c.defId), ...(c.threshold != null ? { threshold: c.threshold } : {}) } : null)) : [],
    myDisabledSlots: me && me.disabledSlots ? me.disabledSlots.slice() : [],
    pending: game.pending
      .slice().sort((a, b) => a.impactAt - b.impactAt)
      .map(a => {
        const s = defenseSummary(game, a, now);
        const target = game.players.find(p => p.id === a.targetId);
        const nullified = !!(target && target.godUntil > now); // 唯一神で無効化される攻撃
        // 鉄壁は一番早い着弾の攻撃1回だけを無効化する
        const ironWall = !nullified && !!(target && target.ironWall && s.expected > 0 &&
          !game.pending.some(x => x.targetId === a.targetId && x.impactAt < a.impactAt &&
            defenseSummary(game, x, now).expected > 0));
        return {
          id: a.id, attackerId: a.attackerId, targetId: a.targetId,
          cardName: a.cardName, icon: a.icon, power: s.power, powerLabel: a.powerLabel || null,
          impactAt: a.impactAt, fast: !!a.fast, reduction: s.reduction,
          expected: (nullified || ironWall) ? 0 : s.expected, nullified, ironWall,
          undefendable: !!a.undefendable, pierceShield: !!a.pierceShield,
          defenseCount: a.defenses.length,
        };
      }),
    events: game.events.slice(-30),
    // チャットは差分送信（chatAfter以降だけ。未指定なら直近30件）
    // 自分のアーティファクト（他人の装備は見せない。望遠鏡・予測は本人だけ）
    myArtifact: (() => {
      if (!me || !me.artifact) return null;
      const art = ARTIFACT_BY_ID.get(me.artifact);
      if (!art) return null;
      let spy = null;
      if (me.spyTargetId && me.spyUntil > now) {
        const t = game.players.find(p => p.id === me.spyTargetId);
        if (t && t.alive) {
          spy = {
            targetId: t.id, targetName: t.name, until: me.spyUntil,
            hand: t.hand.map((c, i) => (c ? CARD_BY_ID.get(c.defId).name : (t.disabledSlots && t.disabledSlots.includes(i) ? '使用不可' : null))),
          };
        }
      }
      return {
        id: art.id, name: art.name, kind: art.kind, rarity: art.rarity,
        cooldownMs: art.cooldownMs || 0, readyAt: me.artifactReadyAt || 0,
        spy,
        predictions: (me.predictQueue || []).map(c => CARD_BY_ID.get(c.defId).name),
      };
    })(),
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
    const me = makePlayer(name, false, null, icon, body.photo, body.skills, body.artifact);
    game.players.push(me); game.hostId = me.id;
    for (let i = 0; i < cpuCount; i++) addCpu(game);
    startBattle(game);
    return { game, me };
  }
  if (kind === 'cpu-team') {
    const size = Math.max(2, Math.min(4, Number(body.teamSize) || 2));
    const game = createGame('team', 'cpu');
    const me = makePlayer(name, false, 0, icon, body.photo, body.skills, body.artifact);
    game.players.push(me); game.hostId = me.id;
    for (let i = 1; i < size; i++) addCpu(game, 0);
    for (let i = 0; i < size; i++) addCpu(game, 1);
    startBattle(game);
    return { game, me };
  }
  if (kind === 'tutorial') {
    const game = createGame('solo', 'tutorial');
    const me = makePlayer(name, false, null, icon, body.photo); // チュートリアルにはスキル・アーティファクトを出さない
    game.players.push(me); game.hostId = me.id;
    const dummy = addCpu(game);
    if (dummy) dummy.name = '練習相手';
    startBattle(game);
    return { game, me };
  }
  if (kind === 'room') {
    const game = createGame(body.mode === 'team' ? 'team' : 'solo', 'room');
    const me = makePlayer(name, false, game.mode === 'team' ? 0 : null, icon, body.photo, body.skills, body.artifact);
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
    case 'artifact': return useArtifact(game, me, body.targetId || null, now);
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
      const discarded = removeFromHand(me, Number(body.cardUid));
      if (!discarded) return 'そのカードがありません';
      consumeGauge(me, now);
      // 引き直しの札: 捨てたカードと同じカテゴリが出やすくなる（通常カードのみ）
      const discardedDef = CARD_BY_ID.get(discarded.defId);
      const slot = me.hand.findIndex((c, i) => !c && !(me.disabledSlots && me.disabledSlots.includes(i)));
      if (slot >= 0 && game.kind !== 'tutorial' && discardedDef && ['weapon', 'armor', 'heal', 'miracle'].includes(discardedDef.type)) {
        me.hand[slot] = drawForPlayer(me, { sameType: discardedDef.type });
      }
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
    const p = makePlayer(entry.name, false, team, entry.icon, entry.photo, entry.skills, entry.artifact);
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
    skills: cleanSkills(body.skills), artifact: cleanArtifact(body.artifact),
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
      // 再生の継続回復（2秒ごとに2、10秒で合計10）
      if (p.regenUntil > now && now >= p.nextRegenAt) {
        p.nextRegenAt = now + 2000;
        healPlayer(game, p, 2);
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
  '.txt': 'text/plain; charset=utf-8',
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
    const me = makePlayer(cleanName(body.name), false, team, body.icon, body.photo, body.skills, body.artifact);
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
  CARDS, SKILLS, SKILL_DROP_RATE, cleanSkills, drawForPlayer, refillHand, playSkill,
  ARTIFACTS, ARTIFACT_BY_ID, cleanArtifact, useArtifact,
  GAUGE_MS, IMPACT_MS, FREEZE_MS, AMBUSH_MS, AMBUSH_IMPACT_MS,
  GOD_MS, GOD_GAUGE_MS, OMNISCIENT_CHANCE, MAX_HP, MIN_MAX_HP,
  CHAT_MAX_LEN, CHAT_HISTORY, CHAT_INTERVAL_MS, CHAT_STAMPS, MATCH_SIZE,
  get MATCH_WAIT_MS() { return MATCH_WAIT_MS; },
  setMatchWaitMs(ms) { MATCH_WAIT_MS = ms; },
  createGame, makePlayer, startBattle, playCard, applyStatus, cleansePlayer, snapshot,
  drawCardDef, applyDamage, resolveImpacts, gaugeReady, useArmor, launchAttack, cpuAct,
  handleAction, handleCreate, tutorialUpdate, joinMatchQueue, processMatchQueues, cancelMatch, matchQueues, queueCount,
  matchStatusPayload, games,
};
