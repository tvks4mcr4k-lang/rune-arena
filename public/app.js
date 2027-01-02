'use strict';
/* ルーンアリーナ クライアント（元UI再現版） */
const $ = (id) => document.getElementById(id);
// 表示用バージョン表記（更新時はここだけ変える。変更のたびに上げる）
const GAME_VERSION = 'v1.31.5';
// お知らせ（新しい順。更新時は先頭に追記する）
const NEWS = [
  {
    date: '2027-01-02', version: 'v1.31.5', title: 'ホーム画面のロゴを大きくしました',
    items: [
      'ホーム画面のロゴ表示を大きくし、紋章とタイトルが見やすくなりました',
      '手札とカード一覧のカードアイコンを全体的に大きくし、カードごとの見え方のばらつきを抑えました',
    ],
  },
  {
    date: '2027-01-02', version: 'v1.31.4', title: 'ロゴと命の糧の表示を修正',
    items: [
      'ホーム画面のロゴが白く表示される不具合を修正しました',
      '命の糧を使ったときに、消費したスロットとクールダウンが正しく表示されるよう修正しました',
    ],
  },
  {
    date: '2027-01-02', version: 'v1.31.3', title: 'アーティファクトの「消費」を修正',
    items: [
      '命の糧で消費したカードのスロットは、試合中ずっと使えなくなるようになりました（手札の上限が1枚減ります）',
      '解放の呪文は、消費したスロットがスキルカードに置き換わるようになりました（手札枚数は減りません）',
      '消費したカード名が表示されるようになりました',
    ],
  },
  {
    date: '2027-01-02', version: 'v1.31.2', title: 'バランス調整・スキルカード表示を改善',
    items: [
      '★4スキル「破竹」の攻撃力倍率を3倍から1.8倍に調整しました（小数点以下切り捨て。行動間隔1/2はそのまま）',
      'スキルカードの名前・キーワード・アイコンが見切れないよう表示を調整しました',
    ],
  },
  {
    date: '2027-01-02', version: 'v1.31.1', title: 'プレゼントコードを追加',
    items: ['新しいプレゼントコードを1つ追加しました。ホーム画面の「コード入力」から入力すると40ルーンもらえます（1コードにつき1回まで）'],
  },
  {
    date: '2027-01-02', version: 'v1.31.0', title: 'ルーン指南書を追加',
    items: [
      '公式攻略書「ルーン指南書」を追加。基本の立ち回りからスキル編成・アーティファクトの選び方まで、ホームから読めます',
      'ルーン歴史書から具体的な日付表記を削除しました',
    ],
  },
  {
    date: '2027-01-02', version: 'v1.30.1', title: 'ルーン歴史書を書き直し',
    items: ['ルーン歴史書を、プレイヤーが体験してきたアリーナの歴史として書き直しました'],
  },
  {
    date: '2027-01-02', version: 'v1.30.0', title: 'アーティファクトを追加',
    items: [
      '新アイテム「アーティファクト」17種を追加（パッシブ10種・アクティブ7種）。ガチャからスキルと混ざって出ます',
      '装備は1個だけ。パッシブは常時発動、アクティブは試合中にボタンで使えて個別クールダウンがあります',
      '効果はEXP・ルーンの増加やカード出現率の調整、手札の見直しなどメタ的なもの中心です',
      '読み物「ルーン歴史書」を追加。誕生から現在までの歴史をホームから読めます',
    ],
  },
  {
    date: '2027-01-02', version: 'v1.29.1', title: 'バランス調整',
    items: ['奇跡「退化」の出現率を2.25%に調整しました（進化0.5%、毒・凍結・浄化・結界・不意打ちは各3.45%）'],
  },
  {
    date: '2027-01-02', version: 'v1.29.0', title: '結果画像の共有を追加',
    items: ['対戦結果画面に結果画像のプレビューを表示するようになりました', '「結果画像を共有する」から、勝敗・順位入りの画像を共有・保存できます'],
  },
  {
    date: '2027-01-02', version: 'v1.28.2', title: '結果共有を修正・レベルアップ緩和',
    items: ['結果を共有するとき、勝敗・順位とゲームURLを含む文面が共有されるようになりました', 'レベルアップに必要なEXPを「100＋5×現在レベル」に変更しました'],
  },
  {
    date: '2027-01-02', version: 'v1.28.1', title: 'スキル表示を整理',
    items: ['ガチャ画面のスキル全一覧を削除しました', 'スキル編成では所持スキルだけが表示されるようになりました'],
  },
  {
    date: '2027-01-02', version: 'v1.28.0', title: 'コード入力機能を追加',
    items: ['ホーム画面の「コード入力」からコードを入力すると40ルーンもらえます（1コードにつき1回まで）', 'コードは公式YouTube動画のコメント欄で配布しています'],
  },
  {
    date: '2027-01-02', version: 'v1.27.0', title: 'お知らせ機能を追加',
    items: ['ホーム画面からアップデート内容を確認できるようになりました'],
  },
  {
    date: '2027-01-02', version: 'v1.26.2', title: 'バランス調整',
    items: ['奇跡「進化」の出現率を0.5%に調整しました（他の奇跡は各3.25%）'],
  },
  {
    date: '2027-01-02', version: 'v1.26.1', title: '新スキル15種・EXPとレベル',
    items: [
      '新スキル15種を追加（全30種）。最高レアリティ★4が登場',
      'EXPとレベルを導入。レベルアップでルーンがもらえます',
      'スキルアイコンを刷新しました',
    ],
  },
];
const TYPE_LABEL = { weapon: '武器', armor: '防御', heal: '回復', miracle: '奇跡', god: '神話', skill: 'スキル' };
const AVATAR_COLORS = ['#ff5a5a', '#4ab3ff', '#ffb84a', '#b06bff', '#3ddc97', '#ff6bb5', '#4ae3e0', '#ff8a4a'];
// プレイヤーアイコン（サーバー側と同じ許可リスト。ここに無い値は描画しない）
const PLAYER_ICONS = ['⚔️', '🛡️', '🔥', '💧', '🌪️', '✨', '🌙', '⭐', '🐺', '🦊', '🐉', '👑', '💎', '🍀', '🎲', '👁️'];

// 線画SVGアイコン（絵文字は使わない）
const ICON_PATHS = {
  sword: '<path d="M4 4h3.2L16 12.8 13.2 15.6 4 6.8z"/><path d="M6.6 6.6L12.8 12.8"/><path d="M11 17.5L17.5 11"/><path d="M15.2 15.2L19 19"/><circle cx="20" cy="20" r="1.3"/>',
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
  bigShield: '<path d="M12 2.8l8 2.9v6.5c0 5-3.4 8.3-8 9.8-4.6-1.5-8-4.8-8-9.8V5.7z"/><path d="M12 6.4l4.6 1.7v4.1c0 3-1.9 5-4.6 6-2.7-1-4.6-3-4.6-6V8.1z"/>',
  leaf: '<path d="M5 19C5 11 10 5 20 4c-.5 10-6 15-13 15"/><path d="M5 19c2-5 6-9 10-11"/>',
  flask: '<path d="M10 3h4M11 3v5.5L5.5 18a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3L13 8.5V3"/><path d="M8 15h8"/>',
  crossDrop: '<path d="M12 3.5c3 4 6 7.2 6 10.5a6 6 0 1 1-12 0C6 10.7 9 7.5 12 3.5z"/><path d="M12 11v6M9 14h6"/>',
  heart: '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>',
  gem: '<path d="M7 4h10l3.5 5L12 20 3.5 9z"/><path d="M3.5 9h17M12 20L8.5 9 12 4l3.5 5z"/>',
  volcano: '<path d="M9 8L4 20h16L15 8"/><path d="M9 8h6M12 8c0-2.5 2-2.5 2-5M9.5 8C9.5 5.5 8 5.5 8 3"/>',
  snow: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/><path d="M9 5l3 2 3-2M9 19l3-2 3 2"/>',
  poison: '<path d="M9.5 3h5M10 3v3.2c-2.6 1.2-4.3 3.6-4.3 6.6a6.3 6.3 0 1 0 12.6 0c0-3-1.7-5.4-4.3-6.6V3"/><path d="M9.6 12.4l4.8 4.8M14.4 12.4l-4.8 4.8"/>',
  cleanse: '<path d="M12 3.2c2.8 3.8 5.6 6.8 5.6 10a5.6 5.6 0 1 1-11.2 0c0-3.2 2.8-6.2 5.6-10z"/><path d="M12 10.2l1.1 2.7 2.7 1.1-2.7 1.1L12 17.8l-1.1-2.7-2.7-1.1 2.7-1.1z"/>',
  swap: '<path d="M4 8h13M13.5 4.5L17 8l-3.5 3.5"/><path d="M20 16H7M10.5 12.5L7 16l3.5 3.5"/>',
  barrier: '<path d="M12 2.8l7.9 4.6v9.2L12 21.2l-7.9-4.6V7.4z"/><path d="M12 7.6l3.4 4.4L12 16.4 8.6 12z"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
  ambush: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M13.2 7.2L9.6 12.6h2.3L10.6 17.2l3.8-5.6h-2.3z"/>',
  dagger: '<path d="M5 5h2.6L15 12.4 12.4 15 5 7.6z"/><path d="M11 16.5L16.5 11"/><path d="M14.5 14.5L18 18"/><circle cx="19" cy="19" r="1.2"/>',
  spear: '<path d="M12 2.5l2.8 5.5L12 10 9.2 8z"/><path d="M12 10v11"/><path d="M9.5 13.5h5"/>',
  scythe: '<path d="M7 21L14.5 6.5"/><path d="M14.5 6.5C17 4 20 3.5 21.5 4c-1 3-3.5 5.5-7 6.5"/>',
  greatsword: '<path d="M3.5 3.5h4.8L17 12.2 13.8 15.4 3.5 6.7z"/><path d="M6.8 6.8L13 13"/><path d="M10.5 18L18 10.5"/><path d="M15.5 15.5L19.5 19.5"/><circle cx="20.3" cy="20.3" r="1.3"/>',
  cloth: '<path d="M8.5 4L4 7l2 3.5 1.5-1V20h9V9.5l1.5 1L20 7l-4.5-3a3.5 3.5 0 0 1-7 0z"/>',
  leather: '<path d="M8 3.5L5 6v14h14V6l-3-2.5a4.5 4.5 0 0 1-8 0z"/><path d="M5 11h14M5 15.5h14M12 8v12"/>',
  mirror: '<ellipse cx="12" cy="9" rx="5.5" ry="6.5"/><path d="M12 15.5V21M9.5 21h5"/><path d="M9.8 6.5l3 4"/>',
  chain: '<circle cx="8" cy="8" r="3.2"/><circle cx="16" cy="8" r="3.2"/><circle cx="8" cy="16" r="3.2"/><circle cx="16" cy="16" r="3.2"/><path d="M11.2 8h1.6M8 11.2v1.6M16 11.2v1.6M11.2 16h1.6"/>',
  ironArmor: '<path d="M7 4h10l1.5 5L17 20H7L5.5 9z"/><path d="M12 4v16M7.5 9.5h9M8 14.5h8"/>',
  evolve: '<path d="M12 21v-8"/><path d="M12 13C12 9.5 9.5 7 5.5 7c0 4 2.5 6 6.5 6z"/><path d="M12 10.5c0-3.5 2.5-6 6.5-6 0 4-2.5 6-6.5 6z"/>',
  devolve: '<path d="M12 21c0-4.5-.8-7.5-3.5-9.5"/><path d="M8.5 11.5C5.5 10.5 3.7 12 3.2 15c3 .6 5.2-.8 5.3-3.5z"/><path d="M10.8 15.2c2.8-.8 4.8.4 5.4 3.3-3 .8-5.2-.5-5.4-3.3z"/><path d="M18.5 3.5v6M15.8 7l2.7 2.7L21.2 7"/>',
  omniscient: '<ellipse cx="12" cy="4.2" rx="6.2" ry="2.1"/><path d="M2.5 14.5S6 8.8 12 8.8s9.5 5.7 9.5 5.7S18 20.2 12 20.2 2.5 14.5 2.5 14.5z"/><circle cx="12" cy="14.5" r="3"/><circle cx="12" cy="14.5" r="1" fill="currentColor" stroke="none"/>',
  rune: '<g fill="none" stroke-width="1.6" stroke-linecap="butt"><path d="M12 2.5L19.5 12L12 21.5L4.5 12z"/><path d="M12 1.8v20.4M7.8 8.4l8.6 8.4M12 12.4l4.2-4"/></g>',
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
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  // スキル専用アイコン（白＋カテゴリ色の2色・細線。通常カードと形が被らないよう個別に描画）
  skGuard: '<path stroke="#fff" d="M4 19v-5a8 8 0 0 1 16 0v5"/><path stroke="#fff" d="M2.5 19h19"/><path fill="currentColor" stroke="none" d="M12 8.5l2.6 3.5L12 15.5 9.4 12z"/>',
  skSpirit: '<path fill="currentColor" stroke="none" d="M12 1.5c.8 3.2-1.2 4.6-2.3 6.2C8.4 9.5 7.6 11 7.6 12.8a4.9 4.9 0 0 0 9.8 0c0-1.9-.9-3.4-2-4.9-.4 1.1-1.1 2-2.1 2.6C13.6 7.4 13 4.2 12 1.5z"/><path fill="#fff" stroke="none" d="M12 21.8s-4.6-2.9-4.6-6.2a2.7 2.7 0 0 1 4.6-1.9 2.7 2.7 0 0 1 4.6 1.9c0 3.3-4.6 6.2-4.6 6.2z"/>',
  skIronWall: '<path stroke="#fff" d="M3.5 5.5h17v13h-17z"/><path stroke="#fff" d="M3.5 9.8h17M3.5 14.2h17M9 5.5v4.3M15 5.5v4.3M12 9.8v4.4M9 14.2v4.3M15 14.2v4.3"/><rect fill="currentColor" stroke="none" x="10.2" y="10.8" width="3.6" height="2.4"/>',
  skEndure: '<path fill="#fff" stroke="none" d="M12 1.8l1.7 2.6v8.4h-3.4V4.4z"/><path stroke="currentColor" stroke-width="2" d="M7.8 13.2h8.4"/><path fill="currentColor" stroke="none" d="M11 13.8h2v2.6h-2z"/><path fill="#fff" stroke="none" d="M3 22.2l2.6-5.4 3.9-1.6 2.5 1.6 2.5-1.6 3.9 1.6L21 22.2z"/><path stroke="currentColor" d="M8.5 18.6l1.8 1.8M15.5 18.6l-1.8 1.8"/>',
  skFrenzy: '<path stroke="#fff" stroke-width="2.2" d="M20.8 12a8.8 8.8 0 1 1-8.8-8.8 7 7 0 1 0 7 7 5.2 5.2 0 1 1-5.2-5.2 3.4 3.4 0 1 0 3.4 3.4"/>',
  skWeaken: '<circle stroke="#fff" cx="8" cy="6" r="2.6"/><path stroke="#fff" d="M8.5 9c-.5 3-1.5 5-3.5 7M8.5 9.5c2 .8 3.2 2.3 3.8 4.5M8 12.5l-1 8.5M8 12.5l3.5 8"/><path stroke="currentColor" d="M18.5 4v11M14.8 11.5l3.7 4 3.7-4"/>',
  skPoisonMist: '<path stroke="#fff" d="M12 2.6a5.9 5.9 0 0 1 5.9 5.9c0 2.1-1 3.7-2.5 4.6v2.3H8.6v-2.3C7.1 12.2 6.1 10.6 6.1 8.5A5.9 5.9 0 0 1 12 2.6z"/><circle fill="currentColor" stroke="none" cx="9.6" cy="9.2" r="1.6"/><circle fill="currentColor" stroke="none" cx="14.4" cy="9.2" r="1.6"/><path stroke="currentColor" d="M10.2 15.4v-1.8M13.8 15.4v-1.8"/><path stroke="#fff" stroke-width="1.8" d="M2 17.6c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0 4.4-1.8 6.8 0"/><path stroke="currentColor" stroke-width="1.8" d="M2 20.2c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0 4.4-1.8 6.8 0"/><path stroke="#fff" stroke-width="1.8" d="M4.5 22.6c1.8-1.4 3.6-1.4 5.4 0s3.6 1.4 5.4 0 3.6-1.4 4.2-.9"/>',
  skBind: '<rect stroke="#fff" x="6" y="11" width="12" height="9.5" rx="1.5"/><path stroke="#fff" d="M9 11V8a3 3 0 0 1 6 0v3"/><circle fill="currentColor" stroke="none" cx="12" cy="15" r="1.7"/><path stroke="currentColor" d="M12 16.2v2"/>',
  skDespair: '<path stroke="#b06bff" stroke-width="2.1" d="M12.0 1.8 L14.1 2.5 L15.9 3.6 L17.4 4.9 L18.6 6.4 L19.5 8.0 L20.3 9.7 L20.8 11.5 L21.0 13.4 L20.6 15.4 L19.7 17.1 L18.3 18.5 L16.6 19.5 L14.7 19.8 L12.9 19.8 L11.3 19.5 L9.7 18.9 L8.3 18.3 L7.0 17.4 L5.7 16.4 L4.7 15.0 L4.1 13.4 L4.1 11.7 L4.6 10.1 L5.5 8.7 L6.7 7.7 L8.0 7.0 L9.3 6.5 L10.6 6.2 L11.9 6.0 L13.2 5.9 L14.6 6.1 L15.9 6.6 L17.0 7.5 L17.7 8.8 L18.0 10.2 L17.8 11.5 L17.4 12.7 L16.7 13.7 L16.0 14.6 L15.3 15.3 L14.6 16.0 L13.7 16.7 L12.7 17.2 L11.6 17.4 L10.4 17.2 L9.5 16.5 L8.8 15.6 L8.4 14.6 L8.4 13.6 L8.4 12.7 L8.6 11.9 L8.7 11.2 L8.8 10.4 L9.0 9.6 L9.4 8.9 L10.1 8.3 L11.0 8.1 L11.8 8.2 L12.6 8.6 L13.1 9.3 L13.5 9.9 L13.7 10.5 L13.8 10.9 L14.1 11.3 L14.4 11.8 L14.6 12.3 L14.7 12.9 L14.4 13.5 L14.0 13.9 L13.3 14.0 L12.7 13.8 L12.2 13.5 L11.9 13.1 L11.8 12.9 L11.6 12.8 L11.4 12.7 L11.0 12.7 L10.7 12.6 L10.5 12.3 L10.4 12.0"/>',
  skOldWound: '<path stroke="#fff" stroke-width="2.4" d="M4 3l3 4-2.5 3.5L8 14l-2.5 3.5L9 21"/><path stroke="currentColor" stroke-width="2.4" d="M11 3l3 4-2.5 3.5L15 14l-2.5 3.5L16 21"/><path stroke="#fff" stroke-width="2.4" d="M18 3l2.5 3.5L18 10l2.5 3.5L18 17l2 4"/>',
  skThunder: '<path fill="currentColor" stroke="none" d="M13.8 2.5L6.5 13h4.2L8.8 21.5 17.5 10h-4.4z"/><path stroke="#fff" d="M4.5 20.5l2.5-1.5M19.5 20.5L17 19"/>',
  skVolley: '<path stroke="#fff" d="M6 3v11M12 3v13M18 3v11"/><path fill="currentColor" stroke="none" d="M6 18.5L3.8 13.5h4.4zM12 20.5L9.8 15.5h4.4zM18 18.5l-2.2-5h4.4z"/><path stroke="#fff" d="M4 5.5L6 3l2 2.5M10 5.5L12 3l2 2.5M16 5.5L18 3l2 2.5"/>',
  skPierce: '<path stroke="#fff" d="M14.5 3.5l5.5 2v6c0 4-2.3 6.8-5.5 8.5-3.2-1.7-5.5-4.5-5.5-8.5v-6z"/><path stroke="currentColor" d="M2 12h15.5"/><path fill="currentColor" stroke="none" d="M22 12l-4.8-2.7v5.4z"/><path stroke="currentColor" d="M4 8.5L2 6M4 15.5L2 18"/><path stroke="#fff" d="M9 5.5v6c0 4 2.3 6.8 5.5 8.5"/>',
  skMeteor: '<path stroke="#fff" d="M14.5 10.5l4.8 1.8 1 5-3.8 3.4-5-1.2-2.3-4.6z"/><path stroke="currentColor" d="M11 11L4 4M13.5 8.5L8 3M8.5 13.5L3 8"/><circle fill="currentColor" stroke="none" cx="15" cy="15" r="1.2"/>',
  skFinish: '<circle stroke="#fff" cx="4.8" cy="17.5" r="2.3"/><path stroke="#fff" d="M7.2 18.5h8l5 1.8M10 18.5l2.5 3M14 18.5l1 3.2"/><path stroke="currentColor" d="M17.5 3.5L11 15"/><path fill="currentColor" stroke="none" d="M10.2 16.8l.2-4.4 3.8 2.2z"/><path stroke="currentColor" d="M15 3h4.5v4.5"/>',
  skRegen: '<path stroke="#fff" d="M20 12a8 8 0 1 1-2.3-5.7"/><path stroke="#fff" d="M20.5 3.5v4h-4"/><path stroke="currentColor" d="M12 8.5v7M8.5 12h7"/>',
  skReflectWall: '<ellipse stroke="#fff" cx="16.5" cy="10" rx="4.8" ry="6.8"/><path stroke="#fff" d="M16.5 16.8V21M13.8 21h5.4"/><path stroke="currentColor" d="M2.5 5.5l8 4.5-8 4.5"/><path fill="currentColor" stroke="none" d="M2.5 10.5L6.2 8.2v4.6z"/>',
  skAwaken: '<path stroke="#fff" d="M2.5 13.5S6 7.5 12 7.5s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle fill="currentColor" stroke="none" cx="12" cy="13.5" r="2.6"/><path stroke="currentColor" d="M12 2v3M5 3.8l1.8 2.4M19 3.8l-1.8 2.4"/>',
  skPhoenix: '<path fill="#ff5a5a" stroke="none" d="M3 21C3 11 9 4 21 2.5c-.5 3-1.8 5.4-3.8 7.2 1.8-.3 3.4-1 4.8-2.2-.8 3.4-2.8 6-5.8 7.6 1.6.2 3.2-.1 4.7-.9-2.4 3.6-6.4 5.8-11.2 6.3L3 21z"/><path stroke="#fff" stroke-width="1.6" d="M6 18.5C9 12 13.5 7.5 19 5M9 19.5c2.5-4.5 6-7.8 10-9.8"/>',
  skSeal: '<path stroke="#fff" d="M3.5 20.5L20.5 3.5M3.5 3.5l17 17"/><circle stroke="#fff" cx="6.5" cy="17.5" r="2.4"/><circle stroke="#fff" cx="17.5" cy="6.5" r="2.4"/><circle stroke="#fff" cx="6.5" cy="6.5" r="2.4"/><circle stroke="#fff" cx="17.5" cy="17.5" r="2.4"/><circle fill="currentColor" stroke="none" cx="12" cy="10.8" r="1.9"/><path stroke="currentColor" d="M12 12v3.8"/>',
  skDecay: '<path stroke="#fff" d="M9 21.5c0-5 1-8.5 4-11"/><path stroke="#fff" d="M13 10.5c2.8-1.8 6-1.5 8 .5-1.8 2.2-5 2.8-8 .8z"/><path stroke="#fff" d="M14.5 9.8c.5-2.8 2.3-4.8 5-5.5.3 2.8-1.2 5-4 5.8"/><path stroke="currentColor" d="M9.5 16.5c-2.5.5-4.8-.5-6-2.8 2.5-.8 5 .2 6 2.8zM4.5 21.5h13"/>',
  skConfuse: '<rect stroke="#fff" x="2.8" y="10" width="8.5" height="11.5" rx="1.2" transform="rotate(-9 7 16)"/><rect stroke="#fff" x="12.7" y="10" width="8.5" height="11.5" rx="1.2" transform="rotate(9 17 16)"/><path stroke="currentColor" stroke-width="2.4" d="M9.4 4.2a2.8 2.8 0 1 1 3.7 2.6c-.8.4-1.1 1-1.1 2"/><circle fill="currentColor" stroke="none" cx="12" cy="11.8" r="1.3"/>',
  skCurse: '<circle stroke="#fff" cx="11" cy="5.2" r="3.4"/><path stroke="#fff" d="M11 8.6L6.2 21.5h9.6z"/><path stroke="#fff" d="M4.5 12.5l13-1.6"/><path stroke="currentColor" d="M7.6 16.5h6.8M8.6 19.3h4.8"/><path stroke="currentColor" stroke-width="2" d="M19.8 4.8L12.8 13.2"/><path fill="currentColor" stroke="none" d="M12.1 14.8l-.3-4 3.8 1.3z"/><circle stroke="currentColor" stroke-width="1.6" cx="20.4" cy="4.2" r="1.2"/>',
  skChainHit: '<path stroke="#fff" d="M4.5 5l4 7-4 7M10.5 5l4 7-4 7"/><path stroke="currentColor" d="M16.5 5l4 7-4 7"/>',
  skVampire: '<path stroke="#fff" d="M4 5h16"/><path stroke="#fff" d="M6.5 5l1.8 7.5L10.5 5M13.5 5l2.2 7.5L17.5 5"/><path fill="currentColor" stroke="none" d="M12 14.5c1.4 1.8 2.2 3 2.2 4.2a2.2 2.2 0 1 1-4.4 0c0-1.2.8-2.4 2.2-4.2z"/>',
  skHeaven: '<path stroke="#fff" d="M6.5 11a4 4 0 0 1 .5-8 5.8 5.8 0 0 1 11 1.3A3.8 3.8 0 0 1 17.5 11z"/><path fill="currentColor" stroke="none" d="M13.2 11.5L9.2 17.5h2.6L10.2 22l5.3-6.8h-2.8z"/><path stroke="#fff" d="M3 21.5h5M16.5 21.5H21"/>',
  skDoom: '<path stroke="#fff" d="M12 21.5V11M12 14c-2.5-.5-4.5-2-5.5-4.5M12 12c2.5-.5 4.5-2 5.5-4.5M12 11V5.5M6.5 9.5L4 7M17.5 7.5L20 5M12 8L9.5 5M12 8l2.5-3"/><path stroke="currentColor" d="M5 21.5h14M8 18.5c.8.8 1.8 1 2.8.5M14.5 19.5c.8.6 1.8.7 2.7.2"/>',
  skBash: '<path fill="#2fae72" stroke="none" d="M11 2.5c-1 3 .8 4.5-.5 7 .9 2.3-.6 4 .2 6.5-.7 2 .3 3.5-.7 5.5H6.2V2.5z"/><path fill="#3ddc97" stroke="none" d="M13 2.5c1 3-.8 4.5.5 7-.9 2.3.6 4-.2 6.5.7 2-.3 3.5.7 5.5h3.8V2.5z"/><path stroke="#fff" stroke-width="2" d="M6.2 8h3.6M6.2 15.5h3.4M14.2 8h3.6M14.4 15.5h3.4"/><path stroke="#fff" stroke-width="1.8" d="M12 4l-1.2 3 1.8 2.5L11.4 12l1.6 2.8L11.8 18"/>',
  skSevere: '<path stroke="#fff" d="M3 18.5V10M3 15h18v3.5M3 18.5h18"/><circle stroke="#fff" cx="7" cy="12.8" r="2.1"/><path stroke="#fff" d="M9.5 15c2-1.8 5-2.2 8-1.2L21 15"/><path stroke="currentColor" d="M17.5 3.5v5M15.8 5.2h3.4"/><circle fill="currentColor" stroke="none" cx="17.5" cy="10" r="1.7"/>',
  // アーティファクト専用アイコン（白＋金の2色・細線。名前から意味が分かる絵）
  artOrb: '<circle stroke="#fff" cx="12" cy="10" r="6.5"/><path fill="currentColor" stroke="none" d="M12 5.2l1.3 3.5 3.5 1.3-3.5 1.3L12 14.8l-1.3-3.5L7.2 10l3.5-1.3z"/><path stroke="#fff" d="M7 20.5h10M9.5 16.8l-1 3.7M14.5 16.8l1 3.7"/>',
  artBook: '<path stroke="#fff" d="M12 6c-2-1.6-4.8-2-8-1.6v13c3.2-.4 6 0 8 1.6 2-1.6 4.8-2 8-1.6v-13c-3.2-.4-6 0-8 1.6z"/><path stroke="#fff" d="M12 6v13"/><path fill="currentColor" stroke="none" d="M12 8.6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>',
  artFeather: '<path fill="currentColor" stroke="none" d="M20.5 3.5c-6.5-.3-12.8 4.2-14.6 11.2L4 21l6.3-1.9c7-1.8 11.5-8.1 10.2-15.6z"/><path stroke="#fff" stroke-width="1.8" d="M6.5 17.5C9.5 12 13.5 8 18 5.5M10 13.5h4M13 10.5h4"/>',
  artKey: '<circle stroke="#fff" cx="8" cy="8" r="4.5"/><circle fill="currentColor" stroke="none" cx="8" cy="8" r="1.6"/><path stroke="#fff" d="M11.2 11.2L20 20M16.5 16.5l3-3M13.8 13.8l2.4-2.4"/>',
  artWall: '<path stroke="#fff" d="M4 21V9h3V5.5h3.5V9h3V5.5H17V9h3v12z"/><path stroke="#fff" d="M4 21h16"/><path fill="currentColor" stroke="none" d="M9.8 21v-4.2a2.2 2.2 0 0 1 4.4 0V21z"/>',
  artBag: '<path stroke="#fff" d="M9 7V5.5a3 3 0 0 1 6 0V7"/><path stroke="#fff" d="M5 9.5A2.5 2.5 0 0 1 7.5 7h9A2.5 2.5 0 0 1 19 9.5l-.8 9A2.5 2.5 0 0 1 15.7 21H8.3a2.5 2.5 0 0 1-2.5-2.5z"/><path stroke="currentColor" stroke-width="2.2" d="M12 11.5v6M9 14.5h6"/>',
  artDrop: '<path stroke="#fff" d="M12 3c3 4.2 6 7.4 6 10.8a6 6 0 1 1-12 0C6 10.4 9 7.2 12 3z"/><path fill="currentColor" stroke="none" d="M12 10.4l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/>',
  artCoin: '<circle stroke="#fff" cx="12" cy="12" r="8.5"/><circle stroke="currentColor" cx="12" cy="12" r="6.2"/><path fill="currentColor" stroke="none" d="M12 8.2c.9 1.5.9 2.9 0 4.3-.9-1.4-.9-2.8 0-4.3zM8.2 12c1.5-.9 2.9-.9 4.3 0-1.4.9-2.8.9-4.3 0zM15.8 12c-1.5.9-2.9.9-4.3 0 1.4-.9 2.8-.9 4.3 0zM12 15.8c-.9-1.5-.9-2.9 0-4.3.9 1.4.9 2.8 0 4.3z"/>',
  artRuneLetter: '<path stroke="#fff" d="M6 3.5h12v17H6z"/><path stroke="currentColor" stroke-width="2.1" d="M12 6.5v11M12 8.5l3.5-2M12 12l3.5 2.5M12 15.5L8.5 13"/>',
  artTag: '<rect stroke="#fff" x="5" y="3.5" width="14" height="17" rx="1.5"/><circle fill="currentColor" stroke="none" cx="12" cy="6.8" r="1.3"/><path stroke="currentColor" stroke-width="2" d="M15.8 13.2a4 4 0 1 1-1.2-3M15 7.2v3.4h-3.4"/>',
  artHourglass: '<path stroke="#fff" d="M6.5 3h11M6.5 21h11M8 3v3.2c0 2.6 4 3.4 4 5.8s-4 3.2-4 5.8V21M16 3v3.2c0 2.6-4 3.4-4 5.8s4 3.2 4 5.8V21"/><path fill="currentColor" stroke="none" d="M9.3 6.2h5.4c-.4 1.8-1.6 2.6-2.7 3.6-1.1-1-2.3-1.8-2.7-3.6zM9 20h6c-.6-2-1.8-3-3-3s-2.4 1-3 3z"/>',
  artDice: '<rect stroke="#fff" x="4" y="4" width="16" height="16" rx="3"/><circle fill="currentColor" stroke="none" cx="8.5" cy="8.5" r="1.7"/><circle fill="#fff" stroke="none" cx="15.5" cy="8.5" r="1.7"/><circle fill="currentColor" stroke="none" cx="12" cy="12" r="1.7"/><circle fill="#fff" stroke="none" cx="8.5" cy="15.5" r="1.7"/><circle fill="currentColor" stroke="none" cx="15.5" cy="15.5" r="1.7"/>',
  artTelescope: '<path stroke="#fff" d="M4 15.5L15.5 4l3.8 3.8L7.8 19.3z"/><path stroke="#fff" d="M13.5 6l3.8 3.8M6.5 14l3.8 3.8"/><circle fill="currentColor" stroke="none" cx="18.6" cy="5.4" r="1.8"/><path stroke="#fff" d="M9 16.5L6.5 21M11.5 18l1 3M10 17.2l-3.5 1.3"/>',
  artFood: '<path stroke="#fff" d="M3.5 13.5h17a8.5 8.5 0 0 1-17 0z"/><path stroke="#fff" d="M8 21.5h8"/><path fill="currentColor" stroke="none" d="M12 12.2S7.8 9.4 7.8 6.6a2.4 2.4 0 0 1 4.2-1.5 2.4 2.4 0 0 1 4.2 1.5c0 2.8-4.2 5.6-4.2 5.6z"/>',
  artQuill: '<path fill="#fff" stroke="none" d="M20.5 3c-6 0-11.5 4-13.5 10.5L5.5 19l5.5-1.5C17.5 15.5 20.5 9.5 20.5 3z"/><path stroke="currentColor" stroke-width="1.9" d="M7.5 16.5C10 11.5 14 7.5 18.5 5"/><path stroke="#fff" d="M3.5 21.5h9M15.5 21.5h5"/>',
  artRoulette: '<circle stroke="#fff" cx="12" cy="12.5" r="8"/><path stroke="#fff" d="M12 4.5v16M4 12.5h16M6.3 6.8l11.4 11.4M17.7 6.8L6.3 18.2"/><circle fill="currentColor" stroke="none" cx="12" cy="12.5" r="2.6"/><path fill="currentColor" stroke="none" d="M12 1.5l2 3h-4z"/>',
  artScroll: '<path stroke="#fff" d="M6 4.5h12M6 19.5h12"/><path stroke="#fff" d="M6 4.5a2 2 0 0 0 0 4h12a2 2 0 0 0 0-4M6 19.5a2 2 0 0 1 0-4h12a2 2 0 0 1 0 4"/><path stroke="#fff" d="M8 8.5v7M16 8.5v7"/><path fill="currentColor" stroke="none" d="M12 9.4l2 2.6-2 2.6-2-2.6z"/><path stroke="currentColor" d="M12 6.8V5M16.8 8.6l1.4-1.4M7.2 8.6L5.8 7.2"/>',
  skDestruction: '<rect stroke="#fff" x="6.5" y="6.5" width="11" height="15" rx="1.5" transform="rotate(-6 12 14)"/><path stroke="currentColor" d="M11 7l2 3.5-2.8 2 2.6 3.2-1.8 3.8"/><path fill="currentColor" stroke="none" d="M19.5 1.8l.8 2.2 2.3-.3-1.6 1.7 1.6 1.7-2.3-.3-.8 2.2-.8-2.2-2.3.3L18 5.4 16.4 3.7l2.3.3z"/>',
};
function icon(name, size) {
  const s = size || 24;
  // スキルアイコンは白＋カテゴリ色の2色構成なので線を細くする
  const w = name && (name.startsWith('sk') || name.startsWith('art')) ? '1.5' : '2.6';
  return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.sparkles}</svg>`;
}
const CARD_ICON = {
  w01: 'sword', w02: 'hammer', w03: 'wind', w04: 'dagger', w05: 'spear',
  w06: 'bow', w07: 'scythe', w08: 'greatsword',
  a01: 'shield', a02: 'bigShield', a03: 'cloth', a04: 'leather',
  a05: 'mirror', a06: 'chain', a07: 'ironArmor',
  h01: 'flask', h02: 'heart', h03: 'rain',
  m01: 'poison', m02: 'snow', m03: 'cleanse', m04: 'barrier', m05: 'ambush', m06: 'evolve', m07: 'devolve',
  x01: 'omniscient',
  s01: 'skGuard', s02: 'skSpirit', s03: 'skIronWall', s04: 'skEndure', s05: 'skFrenzy',
  s06: 'skWeaken', s07: 'skPoisonMist', s08: 'skBind', s09: 'skDespair', s10: 'skOldWound',
  s11: 'skThunder', s12: 'skVolley', s13: 'skPierce', s14: 'skMeteor', s15: 'skFinish',
  s16: 'skRegen', s17: 'skReflectWall', s18: 'skAwaken', s19: 'skPhoenix', s20: 'skSeal',
  s21: 'skDecay', s22: 'skConfuse', s23: 'skCurse', s24: 'skChainHit', s25: 'skVampire',
  s26: 'skHeaven', s27: 'skDoom', s28: 'skBash', s29: 'skSevere', s30: 'skDestruction',
};
function cardIconName(c) { return CARD_ICON[c.id] || 'sparkles'; }

// カード一覧（server.jsの定義を転記）
const CATALOG = [
  ['weapon', [
    ['w04', '短剣', '敵1人に攻撃。威力5、着弾まで2.5秒と速い。'],
    ['w01', '剣', '敵1人に攻撃。威力8。'],
    ['w05', '槍', '敵1人に攻撃。威力10。'],
    ['w06', '弓', '敵1人に攻撃。威力7、不意打ち状態の相手には+5（合計12）。'],
    ['w07', '鎌', '敵1人に攻撃。威力9、着弾時に自分を3回復（吸収）。'],
    ['w02', '大槌', '敵1人に強攻撃。威力13。'],
    ['w08', '大剣', '敵1人に大攻撃。威力16、着弾まで7秒と遅い。'],
    ['w03', '嵐', '敵全員に攻撃。威力6。'],
  ]],
  ['armor', [
    ['a03', '布の服', '迫る攻撃のダメージを3軽減。重ねがけ可。'],
    ['a04', '革鎧', '迫る攻撃のダメージを5軽減。重ねがけ可。'],
    ['a01', '盾', '迫る攻撃のダメージを6軽減。重ねがけ可。'],
    ['a05', '鏡の盾', '迫る攻撃のダメージを4軽減し、着弾時に攻撃者へ3ダメージ反射。重ねがけ可（反射も重なる）。'],
    ['a06', '鎖帷子', '迫る攻撃のダメージを8軽減。重ねがけ可。'],
    ['a02', '大盾', '迫る攻撃のダメージを10軽減。重ねがけ可。'],
    ['a07', '鉄鎧', '迫る攻撃のダメージを12軽減。重ねがけ可。'],
  ]],
  ['heal', [
    ['h01', '回復薬', '自分か味方を10回復。'],
    ['h02', '大回復', '自分か味方を18回復。'],
    ['h03', '恵みの雨', '自分と味方全員を7回復。'],
  ]],
  ['miracle', [
    ['m01', '毒', '敵1人を毒状態にする（5秒ごとに2ダメージ）。'],
    ['m02', '凍結', '敵1人の行動ゲージを4秒止める。'],
    ['m03', '浄化', '自分か味方の状態異常をすべて治す。'],
    ['m04', '結界', '自分か味方に障壁6（攻撃1発を最大6まで肩代わりして壊れる）。'],
    ['m05', '不意打ち', '敵1人を不意打ち状態にする（15秒間、その相手への攻撃が0.8秒で着弾）。'],
    ['m06', '進化', '自分の最大HP+10、現在HPも10回復。重ねがけ可。'],
    ['m07', '退化', '敵1人の最大HP-10（現在HPが新しい最大HPを超えていたらそこまで下がる。下限10・重ねがけ可・浄化では戻らない）。'],
  ]],
];

// ---------------------------------------------------------------- ルーン・スキル・ガチャ
// 通貨ルーンと所持/編成スキルは端末内（localStorage）に保存する
const SKILL_CATALOG = [
  { id: 's01', name: '守護', cat: 'buff', rarity: 1, desc: '自分に障壁12（攻撃1発を最大12まで肩代わりして壊れる）' },
  { id: 's02', name: '闘志', cat: 'buff', rarity: 1, desc: '次に使う武器カードの威力+6' },
  { id: 's03', name: '鉄壁', cat: 'buff', rarity: 2, desc: '次に受ける攻撃を1回だけ完全無効化' },
  { id: 's04', name: '不屈', cat: 'buff', rarity: 3, desc: 'HPが0になる攻撃を受けても、1回だけHP1で耐える' },
  { id: 's05', name: '狂乱', cat: 'buff', rarity: 3, desc: '10秒間、行動ゲージが1秒で溜まる（凍結中は止まる）' },
  { id: 's06', name: '弱体', cat: 'debuff', rarity: 1, desc: '敵1人の次の攻撃の威力-6' },
  { id: 's07', name: '毒霧', cat: 'debuff', rarity: 1, desc: '敵全員を毒状態にする（5秒ごとに2ダメージ・15秒）' },
  { id: 's08', name: '呪縛', cat: 'debuff', rarity: 2, desc: '敵1人の行動ゲージを6秒止め、毒状態にする' },
  { id: 's09', name: '絶望', cat: 'debuff', rarity: 3, desc: '敵全員の行動ゲージを8秒止める' },
  { id: 's10', name: '古傷', cat: 'debuff', rarity: 3, desc: '敵1人が10秒間、受けるダメージが2倍になる' },
  { id: 's11', name: '雷撃', cat: 'attack', rarity: 1, desc: '敵1人に防御不能の8ダメージ（即時・結界も貫通）' },
  { id: 's12', name: '斉射', cat: 'attack', rarity: 2, desc: '敵全員に9ダメージ（着弾4.5秒・防具で軽減可・結界貫通）' },
  { id: 's13', name: '貫通撃', cat: 'attack', rarity: 2, desc: '敵1人に14ダメージ。防具の軽減は半分だけ効く' },
  { id: 's14', name: '隕石', cat: 'attack', rarity: 3, desc: '敵全員に現在HPの20%ダメージ（着弾8秒・防具で軽減不可）' },
  { id: 's15', name: '追い討ち', cat: 'attack', rarity: 3, desc: '対象のHPがカードの表示値以下なら即脱落（値は自分にだけ見える）' },
  { id: 's16', name: '再生', cat: 'buff', rarity: 1, desc: '10秒間、2秒ごとにHP2回復（合計10）' },
  { id: 's17', name: '反射壁', cat: 'buff', rarity: 2, desc: '次に受ける攻撃の最終ダメージを半分にし、半分を攻撃者へ返す' },
  { id: 's18', name: '覚醒', cat: 'buff', rarity: 2, desc: '最大HP+15、HP15回復' },
  { id: 's19', name: '不死鳥', cat: 'buff', rarity: 3, desc: 'HP0になったとき1回だけ50%の確率でHP15で復活' },
  { id: 's20', name: '封印', cat: 'debuff', rarity: 1, desc: '敵1人は10秒間、奇跡カードを使えない（浄化で解除）' },
  { id: 's21', name: '衰弱', cat: 'debuff', rarity: 2, desc: '敵1人は15秒間、回復効果が半分になる（浄化で解除）' },
  { id: 's22', name: '混乱', cat: 'debuff', rarity: 2, desc: '敵1人の手札2枚がランダムに変わる' },
  { id: 's23', name: '呪詛', cat: 'debuff', rarity: 3, desc: '敵1人は20秒間、カードを使うたびHP6を失う（浄化で解除）' },
  { id: 's24', name: '連撃', cat: 'attack', rarity: 1, desc: '敵1人に4ダメージを3回（着弾4.5秒・1回ごとに防具判定）' },
  { id: 's25', name: '吸血撃', cat: 'attack', rarity: 2, desc: '敵1人に10ダメージ、与えたダメージ分だけ回復' },
  { id: 's26', name: '天罰', cat: 'attack', rarity: 2, desc: 'HPが最も高い敵1人に18ダメージ（着弾6秒・対象は自動）' },
  { id: 's27', name: '終焉', cat: 'attack', rarity: 3, desc: '敵全員に12ダメージ＋毒（5秒ごと2・15秒）。着弾8秒' },
  { id: 's28', name: '破竹', cat: 'buff', rarity: 4, desc: 'HPが15になり、30秒間攻撃力1.8倍・行動間隔1/2' },
  { id: 's29', name: '重篤', cat: 'debuff', rarity: 4, desc: '敵1人に毒・凍結・不意打ちを20秒間与える' },
  { id: 's30', name: '破壊の限り', cat: 'attack', rarity: 4, desc: '敵全員の手札2枚を失わせ、敵全員に15ダメージ（着弾4.5秒）' },
];
const SKILL_CAT_LABEL = { buff: 'バフ', debuff: 'デバフ', attack: '攻撃' };
// アーティファクト（パッシブ10・アクティブ7。装備は合わせて1個だけ。ガチャでスキルと混ざって出る）
const ARTIFACT_CATALOG = [
  { id: 'art01', name: '経験の宝珠', kind: 'passive', rarity: 2, icon: 'artOrb', desc: '試合後の獲得EXPが1.5倍' },
  { id: 'art02', name: '大賢者の書', kind: 'passive', rarity: 3, icon: 'artBook', desc: '試合後の獲得EXPが2倍' },
  { id: 'art03', name: '黄金の羽根', kind: 'passive', rarity: 2, icon: 'artFeather', desc: '試合後の獲得ルーン+10' },
  { id: 'art04', name: '武器庫の鍵', kind: 'passive', rarity: 1, icon: 'artKey', desc: '武器カードの出現率が20%上がる' },
  { id: 'art05', name: '城壁の礎', kind: 'passive', rarity: 1, icon: 'artWall', desc: '防具カードの出現率が20%上がる' },
  { id: 'art06', name: '薬師の鞄', kind: 'passive', rarity: 1, icon: 'artBag', desc: '回復カードの出現率が20%上がる' },
  { id: 'art07', name: '奇跡の雫', kind: 'passive', rarity: 2, icon: 'artDrop', desc: '奇跡カードの出現率が15%上がる' },
  { id: 'art08', name: '幸運のコイン', kind: 'passive', rarity: 3, icon: 'artCoin', desc: '隠しカードの出現率が25%上がる' },
  { id: 'art09', name: '魔術士の文字', kind: 'passive', rarity: 3, icon: 'artRuneLetter', desc: 'スキルカードの出現率が15%上がる' },
  { id: 'art10', name: '引き直しの札', kind: 'passive', rarity: 1, icon: 'artTag', desc: '捨てて引き直すとき、同じカテゴリが出やすくなる' },
  { id: 'art11', name: '時の砂時計', kind: 'active', rarity: 2, cooldownSec: 60, icon: 'artHourglass', desc: '手札をすべて引き直す（クールダウン60秒）' },
  { id: 'art12', name: '運命のダイス', kind: 'active', rarity: 1, cooldownSec: 20, icon: 'artDice', desc: '手札1枚をランダムなカードに変える（クールダウン20秒）' },
  { id: 'art13', name: '望遠鏡', kind: 'active', rarity: 2, cooldownSec: 90, icon: 'artTelescope', desc: '敵1人の手札を20秒間見る（クールダウン90秒）' },
  { id: 'art14', name: '命の糧', kind: 'active', rarity: 3, cooldownSec: 120, icon: 'artFood', desc: '手札のランダムな1枚を消費し体力を全回復。消費したスロットは試合中使えなくなる（クールダウン120秒）' },
  { id: 'art15', name: '記録者の羽根ペン', kind: 'active', rarity: 1, cooldownSec: 60, icon: 'artQuill', desc: '今後3回に渡って引くカードを予測できる（クールダウン60秒）' },
  { id: 'art16', name: 'ギャンブラー', kind: 'active', rarity: 2, cooldownSec: 90, icon: 'artRoulette', desc: '全プレイヤーの体力をランダムに入れ替える（クールダウン90秒）' },
  { id: 'art17', name: '解放の呪文', kind: 'active', rarity: 2, cooldownSec: 90, icon: 'artScroll', desc: 'カード0〜3枚を消費し、消費したスロットがスキルカードに置き換わる。手札枚数は減らない（クールダウン90秒）' },
];
const ARTIFACT_KIND_LABEL = { passive: 'パッシブ', active: 'アクティブ' };
const GACHA_COST = 50;
const GACHA_RATES = [[1, 55], [2, 30], [3, 12], [4, 3]]; // レアリティ排出率（%）
// コード入力（公式YouTube動画のコメント欄で配布。1コードにつき40ルーン、端末ごとに1回まで）
const REDEEM_CODES = ['Q9QQC2SE', '4TVYCJH9', 'QWQKV4VW', 'T60F0WZQ'];
const REDEEM_RUNES = 40;
function lsGet(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
  catch { return fallback; }
}
function lsSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } }
// 初回はスターター100ルーン（最初からガチャが引ける）
let myRunes = lsGet('ra-runes', null);
if (typeof myRunes !== 'number') { myRunes = 100; lsSet('ra-runes', myRunes); }
// EXP・レベル（端末内保存。既存プレイヤーはLv1・EXP0から）
let myLevel = lsGet('ra-level', 1);
if (!Number.isInteger(myLevel) || myLevel < 1) myLevel = 1;
let myExp = lsGet('ra-exp', 0);
if (!Number.isInteger(myExp) || myExp < 0) myExp = 0;
function expToNextLevel(level) { return 100 + 5 * level; }
// EXPを加算し、レベルアップ回数と獲得ルーンを返す（超過分は繰り越し）
function gainExp(amount) {
  let levels = 0;
  myExp += amount;
  while (myExp >= expToNextLevel(myLevel)) {
    myExp -= expToNextLevel(myLevel);
    myLevel += 1;
    levels += 1;
  }
  lsSet('ra-level', myLevel);
  lsSet('ra-exp', myExp);
  return { levels, runes: levels * 10 };
}
// 必要EXP引き下げ前に貯まっていたEXPが新基準を超えている場合は、読み込み時にレベルへ変換する
if (myExp >= expToNextLevel(myLevel)) {
  const converted = gainExp(0);
  myRunes += converted.runes;
  lsSet('ra-runes', myRunes);
}
let ownedSkills = lsGet('ra-skills-owned', []);
if (!Array.isArray(ownedSkills)) ownedSkills = [];
ownedSkills = ownedSkills.filter(id => SKILL_CATALOG.some(sk => sk.id === id));
let equippedSkills = lsGet('ra-skills-equipped', []);
if (!Array.isArray(equippedSkills)) equippedSkills = [];
equippedSkills = equippedSkills.filter(id => ownedSkills.includes(id)).slice(0, 3);
let ownedArtifacts = lsGet('ra-artifacts-owned', []);
if (!Array.isArray(ownedArtifacts)) ownedArtifacts = [];
ownedArtifacts = ownedArtifacts.filter(id => ARTIFACT_CATALOG.some(a => a.id === id));
let equippedArtifact = lsGet('ra-artifact-equipped', null);
if (!ownedArtifacts.includes(equippedArtifact)) equippedArtifact = null;
function runeMark(size) { return icon('rune', size || 16); }
function stars(rarity) { return '★'.repeat(rarity); }
function skillRowHtml(sk, opts) {
  const owned = ownedSkills.includes(sk.id);
  const equipped = equippedSkills.includes(sk.id);
  const btn = opts && opts.equip
    ? `<button class="mini-btn skill-equip-btn${equipped ? ' equipped' : ''}" data-equip="${sk.id}" type="button" ${owned ? '' : 'disabled'}>${equipped ? '編成中' : owned ? '編成する' : '未所持'}</button>`
    : `<span class="skill-owned${owned ? ' has' : ''}">${owned ? '所持' : '未所持'}</span>`;
  return `<div class="skill-row cat-${sk.cat}${equipped ? ' equipped' : ''}">
    <span class="cat-icon">${icon(CARD_ICON[sk.id], 24)}</span>
    <span class="skill-main">
      <span class="cat-name"><span class="skill-stars">${stars(sk.rarity)}</span> ${esc(sk.name)}</span>
      <span class="skill-cat">${SKILL_CAT_LABEL[sk.cat]}</span><br>
      <span class="cat-desc">${esc(sk.desc)}</span>
    </span>${btn}
  </div>`;
}
function artifactRowHtml(art) {
  const equipped = equippedArtifact === art.id;
  return `<div class="skill-row artifact-row${equipped ? ' equipped' : ''}">
    <span class="cat-icon">${icon(art.icon, 24)}</span>
    <span class="skill-main">
      <span class="cat-name"><span class="skill-stars">${stars(art.rarity)}</span> ${esc(art.name)}</span>
      <span class="skill-cat artifact-kind">${ARTIFACT_KIND_LABEL[art.kind]}</span><br>
      <span class="cat-desc">${esc(art.desc)}</span>
    </span>
    <button class="mini-btn skill-equip-btn${equipped ? ' equipped' : ''}" data-equip-artifact="${art.id}" type="button">${equipped ? '装備中' : '装備する'}</button>
  </div>`;
}
function renderNews() {
  $('news-list').innerHTML = NEWS.map(n => `<div class="news-item">
    <div class="news-head"><span class="news-date">${esc(n.date)}</span><span class="news-version">${esc(n.version)}</span><span class="news-title">${esc(n.title)}</span></div>
    <ul class="news-body">${n.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
  </div>`).join('');
}
// ルーン歴史書（プレイヤーが体験してきたアリーナの歴史を綴った読み物。具体的な日付は書かない）
const HISTORY = [
  {
    chapter: '第一章　アリーナの誕生',
    entries: [
      { title: '闘技場の門が開いた日',
        body: '最初の挑戦者たちが足を踏み入れたアリーナでは、誰も順番を待ってはいなかった。全員の行動ゲージが同時に溜まり、放たれた攻撃は数秒のカウントダウンを経て着弾する。迫る一撃を見ながら防具を重ね、間に合うかどうかの読み合いが生まれた。カードを切る一瞬と、着弾までの数秒。その両方に勝負がある場所だった。' },
      { title: '余分な荷物を置いてきた闘技場',
        body: 'この闘技場で見えるものは、体力と手札、そして行動ゲージだけだ。余計な数字や記録に目を奪われることなく、相手の体力、迫る攻撃、自分の手札を見て判断する。守りは一瞬の反射ではなく、カウントダウンの間に防具を重ねる選択になった。シンプルだからこそ、一枚の切り方が重くなった。' },
      { title: '十枚の手札と、噂の切り札',
        body: '挑戦者の手には常に十枚のカードが並び、使った場所には新しい一枚が補充される。武器で攻め、防具で受け、回復で立て直し、奇跡で戦況をひっくり返す。個人戦では全員が敵となり、赤と青のチーム戦では味方を守る一手も生まれた。そして、カード一覧には姿のない切り札が眠っているという噂も、この頃から囁かれ始めた。' },
    ],
  },
  {
    chapter: '第二章　新たな挑戦者たち',
    entries: [
      { title: '門戸が広がった日',
        body: 'アリーナの門は大きく開かれ、登録をしなくてもブラウザからすぐ戦えるようになった。入口が違っても、挑戦者たちが集う闘技場はひとつ。知らない相手とのランダムマッチや、部屋の合言葉で仲間を集める対戦もあり、少しずつ人の気配が増えていった。' },
      { title: '練習相手との最初の六手',
        body: '初めての挑戦者には、説明を読み込む前に実際に戦って覚える道が用意された。ゲージを待ち、武器で攻撃し、防具で守り、回復し、不要なカードを捨てて引き直す。最後は自由に戦う六つのステップで、アリーナの呼吸を体で覚えられるようになった。' },
    ],
  },
  {
    chapter: '第三章　ルーンとスキル',
    entries: [
      { title: '紺と金の紋章',
        body: 'アリーナの景色は、濃紺の地に金の細線、赤と青の菱形を掲げる姿に統一された。入口の紋章も、戦いで切るカードも、同じ意匠をまとうようになった。派手さよりも、静かに光る金色がこの闘技場の顔になった。' },
      { title: '招待状と観客席',
        body: '友だちを誘う招待、部屋への招待、戦いの結果を伝える共有が使えるようになった。アリーナの外では公式の動画や投稿も始まり、チュートリアルやカードの話題、残り体力10からの立て直し方などが語られるようになった。戦う場所だけでなく、戦いを語る場所も生まれた。' },
      { title: 'ルーンの輝きと金枠の切り札',
        body: '対戦を終えるたびに通貨ルーンが手に入り、ガチャでスキルを集められるようになった。編成したスキルは三つまで。戦いの中で金枠のカードとして手札に現れ、守護や狂乱、絶望、追い討ちといった通常カードにはない一手をもたらす。何を編成して門をくぐるかも、挑戦者の個性になった。' },
      { title: '経験が刻まれる',
        body: '戦いの経験はEXPとして刻まれ、レベルが上がるようになった。レベルアップではルーンも手に入る。勝っても負けても次につながり、遊ぶほど新しいスキルへ近づいていく循環が生まれた。' },
    ],
  },
  {
    chapter: '第四章　進化し続けるアリーナ',
    entries: [
      { title: '新たな切り札と★4の輝き',
        body: 'スキルはさらに15種増え、全30種になった。最高レアリティ★4の破竹、重篤、破壊の限りも姿を現し、手札に現れた瞬間の空気が変わるようになった。スキルの絵柄も、名前から意味を思い浮かべやすい姿へ磨かれ、戦いの最中でも切り札の役割を見分けやすくなった。' },
      { title: '進化は、稀な奇跡へ',
        body: '最大体力を伸ばす奇跡「進化」は、以前よりずっと稀にしか手札へ現れなくなった。その一枚を引いたときの驚きは大きくなり、他の奇跡が戦況を動かす場面も増えた。アリーナの偶然は、少しだけ姿を変えた。' },
      { title: '掲示板「お知らせ」',
        body: '入口には、アリーナで起きた変化を知らせる掲示板が置かれた。新しい切り札やルールの変化を、戦いに出る前に確かめられるようになった。挑戦者たちは変化に置いていかれることなく、次の戦いへ備えられる。' },
      { title: '動画の向こうの合言葉',
        body: '公式動画のコメント欄に、40ルーンと交換できる合言葉が残されるようになった。動画ごとに異なる言葉は全部で三つ。観客席で戦い方を学んだ挑戦者が、そのまま次のガチャへ一歩近づける仕組みになった。' },
      { title: '所持品と、戦いの伝え方',
        body: 'ガチャと編成の画面は、自分が持っているスキルを見やすく整理された。対戦結果を共有するときも、勝敗や順位が言葉として伝わるようになった。さらにレベルアップに必要な経験は少なくなり、挑戦者の成長をより早く実感できるようになった。' },
      { title: '戦いの記録を一枚絵に',
        body: '対戦の結末は、紋章と勝敗、順位を刻んだ一枚の画像として残せるようになった。勝利の余韻も、惜敗の悔しさも、そのまま仲間に見せられる。アリーナでの一戦が、戦いの後にも物語として残るようになった。' },
      { title: '退化の気配、少し薄れる',
        body: '相手の最大体力を削る奇跡「退化」は、以前より少しだけ現れにくくなった。大きな変化ではない。けれど、こうした小さな偶然の積み重ねが、毎日の戦いの手触りを作っている。' },
    ],
  },
  {
    chapter: '第五章　アーティファクトと歴史書',
    entries: [
      { title: '十七の宝物',
        body: 'カードともスキルとも異なる宝物「アーティファクト」がアリーナに現れた。身につけられるのは一つだけ。常時力を発揮して経験やルーン、カードの引きを変えるものもあれば、戦いの中で使って手札を見直したり、敵の手札を覗いたり、体力を入れ替えたりするものもある。どの宝物を携えるかで、同じ対戦でも歩き方が変わるようになった。' },
      { title: '歴史書が開かれた',
        body: '入口の一角に、ルーン歴史書が置かれた。門が開いた日から、ルーンとスキル、宝物の登場まで。挑戦者たちが目にしてきた変化を、戦いの合間に振り返れるようになった。' },
      { title: '破竹の勢い、少し静まる',
        body: '体力を15まで削る代わりに圧倒的な攻撃力を得る★4スキル「破竹」は、勢いが少しだけ静まった。攻撃力の倍率は下がったが、行動の速さはそのまま。命を賭けて畳みかける切り札であることに変わりはない。あわせて、手札の金枠スキルカードは名前やキーワードが見切れないよう姿を整えられた。' },
      { title: '命の糧、代償を刻む',
        body: '手札のランダムな1枚を捧げて体力を全回復する宝物「命の糧」は、捧げたカードの名がはっきりと刻まれるようになった。捧げた場所は試合の終わりまで空いたままとなり、手札の上限そのものが一枚減る。一方、解放の呪文で捧げた場所にはスキルカードが宿り、手札の枚数は減らない。全回復や召喚の代償として何を差し出したのか、挑戦者はその場で確かめられる。' },
      { title: '紋章の輝き、取り戻す',
        body: '入口に掲げられたアリーナの紋章が、白く霞んで見えることがあった。赤と青の宝石、金のルーン印、そして RUNE ARENA の文字。その輝きは元の姿へ戻され、挑戦者を迎える門は再びはっきりと姿を現した。あわせて、命の糧で捧げた場所と、宝物が再び使えるまでの待ち時間も、戦いの最中に正しく見えるようになった。' },
      { title: '門の紋章、大きく掲げられる',
        body: '入口に掲げられたアリーナの紋章は、挑戦者を迎える門にふさわしく大きく掲げ直された。赤と青の宝石、金のルーン印、そして RUNE ARENA の文字が、戦いに出る前の画面でひときわはっきりと目に入るようになった。あわせて、手札のカードに描かれた絵柄も大きく整えられ、戦いの最中でも一枚ごとの役割を見分けやすくなった。' },
      { title: '挑戦者たちの記憶で綴り直す',
        body: '歴史書は、作り手の記録ではなく、アリーナで戦ってきた挑戦者たちの目線で綴り直された。ここに残るのは、門をくぐり、カードを切り、敗れては戻ってきた者たちが見た世界である。次の章は、まだ白紙だ。新しい挑戦者が現れ、新しい一手が生まれるたび、歴史は静かに書き足されていく。' },
    ],
  },
];
function renderHistory() {
  $('history-list').innerHTML = HISTORY.map(ch => `
    <div class="history-chapter">${esc(ch.chapter)}</div>
    ${ch.entries.map(e => `<div class="news-item history-item">
      <div class="news-head"><span class="news-title">${esc(e.title)}</span></div>
      <p class="history-body">${esc(e.body)}</p>
    </div>`).join('')}`).join('');
}

// ルーン指南書（公式攻略書。隠しカードの名前・効果は書かない）
const GUIDE = [
  {
    chapter: '第一章　基本の立ち回り',
    sections: [
      { title: '勝負は「着弾までの数秒」にある',
        body: '行動ゲージは約9秒で溜まり、攻撃は原則約4.5秒後に着弾します。カードを切った瞬間だけでなく、その数秒で相手がどう守るか、次に自分へ何が飛んでくるかまで見るのがこのゲームの駆け引きです。ゲージが溜まる前に「次に切るカード」と「狙う相手」を決めておくと、満タンと同時に動けます。先に相手を選んでおく操作も使えます。',
        points: ['手札10枚は位置が固定。よく使うカードの場所を覚えると判断が速くなります', '不要なカードは捨てて引き直せます。手札が噛み合わないときは抱え込まないこと', '全員のHPと迫る攻撃は常に見えます。誰が狙われているかを把握してから攻めましょう', 'ホーム画面では大きな紋章が挑戦者を迎えます。歴史書・指南書・お知らせはそのすぐ下から読めます', '手札のカードアイコンは大きく統一表示されます。絵柄でカードの役割を素早く見分けましょう'] },
      { title: '狙う相手の選び方',
        body: '個人戦では、HPの低い相手は倒しやすい反面、みんなの標的にもなります。自分が攻撃に回っている間に第三者から狙われることもあるので、「倒しきれるか」と「その後の自分のHP」をセットで考えましょう。チーム戦では味方への回復・浄化・結界も立派な一手です。',
        points: ['大剣（威力16・着弾7秒）は遅いぶん守られやすい。相手の防具が薄いときや、他の攻撃と重ねて圧をかけるときに', '短剣（威力5・着弾2.5秒）は相手に守る時間を与えにくい。とどめや牽制に', '嵐は敵全員に威力6。人数が多い序盤ほど価値が上がります'] },
    ],
  },
  {
    chapter: '第二章　カードカテゴリ別の使い方',
    sections: [
      { title: '武器（赤）',
        body: '剣8・槍10が安定した主力です。弓は不意打ち状態の相手に+5（合計12）になるので、不意打ちと組み合わせると一気に削れます。鎌は着弾時に自分を3回復するので、攻めながら立て直したい場面で光ります。大槌13は重い一撃ですが、防具を重ねられると大きく減ります。',
        points: ['相手の手札は見えません。「防具を持っていそうか」は迫る攻撃への反応で読みましょう', '同じ相手に攻撃を重ねると、防具の合計を超えて通しやすくなります'] },
      { title: '防具（青）',
        body: '防具は行動ゲージを消費せず、カウントダウン中いつでも切れます。軽減は重ねがけでき、合計が威力以上ならダメージ0。余った軽減は次の攻撃へ持ち越されます。だから「小さな攻撃に大きな防具」は無駄になりにくく、逆に大攻撃には惜しまず重ねるのが正解です。鏡の盾は軽減4に加えて攻撃者へ3反射するので、攻めてくる相手への牽制になります。',
        points: ['迫る攻撃の威力と自分の軽減合計を見比べて、足りない分だけ重ねましょう', '防具を切りすぎると手札が薄くなります。次の攻撃に備えて1枚は残す意識を'] },
      { title: '回復（緑）',
        body: '回復薬10・大回復18・恵みの雨（味方全体7）。回復は即時なので、着弾直前の回復で耐えることもできます。ただし満タン近くで使うと溢れて無駄になります。チーム戦では、狙われている味方への回復が勝敗を分けることもあります。',
        points: ['HPが減ってから慌てて引くのではなく、回復カードは1枚手元に温存しておくと安心です', '毒を受けているときは、回復より先に浄化を検討しましょう'] },
      { title: '奇跡（ピンク）',
        body: '毒は5秒ごとに2ダメージをじわじわ与え、結界をすり抜けてHPを削ります。凍結は相手のゲージを4秒止め、攻守のテンポを崩せます。浄化は毒・凍結・不意打ちなどの状態異常をまとめて治します。不意打ちは15秒間、その相手への攻撃が0.8秒で着弾するようになる強力な布石です。進化は最大HP+10とHP10回復、退化は相手の最大HP-10（下限10）で、どちらも重ねがけできます。',
        points: ['不意打ちをかけたら、短剣や弓など手持ちの武器をすぐ重ねるのが定石です', '退化はHPの多い相手ほど効きます。進化で膨らんだ相手への回答にもなります', '進化は出現率が低め。引けたら早めに使って最大HPの差を作りましょう'] },
    ],
  },
  {
    chapter: '第三章　守りの要・結界の扱い',
    sections: [
      { title: '結界は「1発だけ」肩代わりする',
        body: '結界の障壁6は、攻撃1発を最大6まで肩代わりして、受けきっても壊れます。だから小さな攻撃に結界を使うと損で、大剣や大槌のような重い一撃に合わせるのが基本です。防具と違って先に張っておけるので、「次に大きな攻撃が来そうだ」という場面の保険になります。',
        points: ['障壁を超えた分はHPに入ります。威力16なら結界でも10通るので、防具の重ねがけと併用しましょう', '毒の継続ダメージは結界をすり抜けます。毒には浄化か回復で対処を', '味方にも張れます。狙われている味方を守る一手として覚えておきましょう'] },
    ],
  },
  {
    chapter: '第四章　残り体力が少ないときの立て直し',
    sections: [
      { title: '攻撃より、回復と結界を優先する',
        body: '残り体力10のような場面で一番やってはいけないのは、無理に攻撃して目立つことです。HPの低いプレイヤーは全員の標的になります。攻撃してる暇があるなら回復や結界を使い、まず「倒されにくい状態」を作りましょう。不意打ちで誰かを倒しにいくのも、返しの攻撃で自分が落ちる悪手になりがちです。',
        points: ['防具を重ねて迫る攻撃を0にし、結界を張って次の大攻撃に備える', '回復薬・大回復・進化でHPを戻す。進化は最大HPも伸びるので立て直しに最適です', '毒や不意打ちを受けていたら浄化を優先。状態異常のままでは回復が追いつきません', '目立たないことも武器です。他のプレイヤー同士が削り合う間に、手札を整えましょう'] },
    ],
  },
  {
    chapter: '第五章　スキル編成の考え方',
    sections: [
      { title: '3枠は「役割」で分ける',
        body: 'スキルは3つまで編成でき、対戦中に金枠カードとして低確率で手札にドロップします（★1 3%／★2 2%／★3 1%／★4 0.5%）。高レアリティほど出にくいので、★4だけに頼る編成は安定しません。バフ・デバフ・攻撃を1つずつ、あるいは守り2・攻め1のように、役割のバランスで組むのがおすすめです。',
        points: ['守護・鉄壁・不屈などの守り系は、HPが低い場面の保険になります', '絶望（敵全員凍結）や毒霧のような全体系は、人数が多いほど強いスキルです', '追い討ちは表示されたHP以下の相手を即脱落させられます。終盤のとどめに', '狂乱や破竹は一気に畳みかける切り札。破竹はHP15・攻撃力1.8倍・行動間隔1/2になる代償つきなので、使うタイミングで勝敗が決まります'] },
    ],
  },
  {
    chapter: '第六章　アーティファクトの選び方',
    sections: [
      { title: '1個だけ。育成か、戦術か',
        body: 'アーティファクトはパッシブ／アクティブ合わせて1個だけ装備できます。経験の宝珠や大賢者の書、黄金の羽根は試合後のEXP・ルーンを増やす育成寄り。武器庫の鍵や奇跡の雫などはカードの引きを寄せる戦術寄りです。まずは自分の戦い方に合うものを選びましょう。',
        points: ['レベルやルーンを集めたい時期はEXP・ルーン系が効率的です', '攻撃的に戦いたいなら武器、守りを固めたいなら防具や回復の出現率アップを', '魔術士の文字はスキルドロップ率アップ。スキル編成を活かしたい人向けです'] },
      { title: 'アクティブはクールダウン管理が鍵',
        body: 'アクティブは試合中にボタンで使え、行動ゲージを消費しません。運命のダイス（20秒）は手札1枚の交換、時の砂時計（60秒）は手札全交換と、手札事故の救済に便利です。望遠鏡で敵の手札を見れば、攻めるか守るかの判断材料になります。命の糧は手札のランダムな1枚を消費して全回復しますが、消費したスロットは試合中ずっと使えなくなり、手札の上限が1枚減ります。解放の呪文は消費したスロットがスキルカードに置き換わるだけで、手札枚数は減りません。命の糧はクールダウン120秒と長めなので、ここぞという場面まで温存しましょう。',
        points: ['命の糧を使うと、消費したスロットは「使用不可」と表示され、ボタンにはクールダウンの残り秒数が表示されます', 'クールダウンが短いものは序盤から回して損はありません', 'ギャンブラーは全員のHP入れ替え。自分が最下位のときの一発逆転に'] },
    ],
  },
];
function renderGuide() {
  $('guide-list').innerHTML = GUIDE.map(ch => `
    <div class="history-chapter">${esc(ch.chapter)}</div>
    ${ch.sections.map(sec => `<div class="news-item history-item">
      <div class="news-head"><span class="news-title">${esc(sec.title)}</span></div>
      <p class="history-body">${esc(sec.body)}</p>
      ${sec.points && sec.points.length ? `<ul class="guide-points">${sec.points.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </div>`).join('')}`).join('');
}

function renderRuneUi() {
  const need = expToNextLevel(myLevel);
  $('level-label').textContent = `Lv.${myLevel}`;
  $('game-version').textContent = GAME_VERSION;
  $('exp-label').textContent = `EXP ${myExp} / ${need}`;
  $('exp-bar-fill').style.width = `${Math.min(100, Math.floor(myExp / need * 100))}%`;
  $('rune-balance').innerHTML = `${runeMark(18)}<span class="rune-num">${myRunes}</span>`;
  $('gacha-balance').innerHTML = `${runeMark(16)} ${myRunes}`;
  $('btn-gacha-draw').disabled = myRunes < GACHA_COST;
  $('btn-gacha-draw').textContent = `ガチャを引く（${GACHA_COST}ルーン）`;
  $('gacha-rates').textContent = '排出率：' + GACHA_RATES.map(([r, rate]) => `${stars(r)} ${rate}%`).join('／') +
    '。ダブったら25ルーンに変換。';
  $('gacha-owned').textContent = `所持スキル ${ownedSkills.length} / ${SKILL_CATALOG.length}・所持アーティファクト ${ownedArtifacts.length} / ${ARTIFACT_CATALOG.length}`;
  $('skill-slots').innerHTML = [0, 1, 2].map(i => {
    const sk = SKILL_CATALOG.find(x => x.id === equippedSkills[i]);
    return `<span class="skill-slot${sk ? ' filled' : ''}">${sk ? `${stars(sk.rarity)} ${esc(sk.name)}` : '空き'}</span>`;
  }).join('');
  const ownedCatalog = SKILL_CATALOG.filter(sk => ownedSkills.includes(sk.id));
  $('skill-list').innerHTML = ownedCatalog.length
    ? ownedCatalog.map(sk => skillRowHtml(sk, { equip: true })).join('')
    : '<p class="rune-panel-note">まだスキルを持っていません。ガチャで入手できます。</p>';
  const eqArt = ARTIFACT_CATALOG.find(a => a.id === equippedArtifact);
  $('artifact-slot').innerHTML = `<span class="skill-slot${eqArt ? ' filled' : ''}">${eqArt ? `${stars(eqArt.rarity)} ${esc(eqArt.name)}（${ARTIFACT_KIND_LABEL[eqArt.kind]}）` : '未装備'}</span>`;
  const ownedArtCatalog = ARTIFACT_CATALOG.filter(a => ownedArtifacts.includes(a.id));
  $('artifact-list').innerHTML = ownedArtCatalog.length
    ? ownedArtCatalog.map(artifactRowHtml).join('')
    : '<p class="rune-panel-note">まだアーティファクトを持っていません。ガチャで入手できます。</p>';
  document.querySelectorAll('[data-equip-artifact]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.equipArtifact;
      equippedArtifact = equippedArtifact === id ? null : id; // 装備は1個だけ（付け替え／外す）
      lsSet('ra-artifact-equipped', equippedArtifact);
      renderRuneUi();
    };
  });
  document.querySelectorAll('[data-equip]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.equip;
      if (equippedSkills.includes(id)) equippedSkills = equippedSkills.filter(x => x !== id);
      else if (equippedSkills.length < 3) equippedSkills.push(id);
      else { $('skill-error').textContent = '編成できるのは3つまでです'; return; }
      $('skill-error').textContent = '';
      lsSet('ra-skills-equipped', equippedSkills);
      renderRuneUi();
    };
  });
}
let usedCodes = lsGet('ra-codes-used', []);
if (!Array.isArray(usedCodes)) usedCodes = [];
usedCodes = usedCodes.filter(c => REDEEM_CODES.includes(c));
function redeemCode() {
  const input = $('code-redeem-input');
  const code = input.value.trim().toUpperCase();
  const result = $('code-redeem-result');
  if (!code) { result.textContent = 'コードを入力してください'; return; }
  if (!REDEEM_CODES.includes(code)) { result.textContent = 'コードが正しくありません'; return; }
  if (usedCodes.includes(code)) { result.textContent = 'このコードは使用済みです'; return; }
  usedCodes.push(code);
  lsSet('ra-codes-used', usedCodes);
  myRunes += REDEEM_RUNES;
  lsSet('ra-runes', myRunes);
  input.value = '';
  result.textContent = `${REDEEM_RUNES}ルーンを獲得しました！（残高 ${myRunes}）`;
  renderRuneUi();
}
function drawGacha() {
  if (myRunes < GACHA_COST) return;
  myRunes -= GACHA_COST;
  const roll = Math.random() * 100;
  let rarity = 4, acc = 0;
  for (const [r, rate] of GACHA_RATES) { acc += rate; if (roll < acc) { rarity = r; break; } }
  // 排出プールはスキル＋アーティファクト（★4はスキルのみ）
  const pool = [
    ...SKILL_CATALOG.filter(sk => sk.rarity === rarity).map(sk => ({ ...sk, isArtifact: false })),
    ...ARTIFACT_CATALOG.filter(a => a.rarity === rarity).map(a => ({ ...a, isArtifact: true })),
  ];
  const sk = pool[Math.floor(Math.random() * pool.length)];
  let result;
  if (sk.isArtifact) {
    if (ownedArtifacts.includes(sk.id)) {
      myRunes += 25;
      result = `${stars(sk.rarity)}「${sk.name}」は所持済みのため25ルーンに変換しました`;
    } else {
      ownedArtifacts.push(sk.id);
      result = `${stars(sk.rarity)}アーティファクト「${sk.name}」を入手！（${ARTIFACT_KIND_LABEL[sk.kind]}）`;
    }
  } else if (ownedSkills.includes(sk.id)) {
    myRunes += 25;
    result = `${stars(sk.rarity)}「${sk.name}」は所持済みのため25ルーンに変換しました`;
  } else {
    ownedSkills.push(sk.id);
    result = `${stars(sk.rarity)}「${sk.name}」を入手！（${SKILL_CAT_LABEL[sk.cat]}）`;
  }
  lsSet('ra-runes', myRunes);
  lsSet('ra-skills-owned', ownedSkills);
  lsSet('ra-artifacts-owned', ownedArtifacts);
  $('gacha-result').textContent = result;
  renderRuneUi();
}

// チュートリアルのステップ案内（進行はサーバー側の状態機械が管理する）
const TUTORIAL_STEPS = [
  { title: '行動ゲージが溜まるのを待とう', desc: 'カードはゲージが満タンになると使えます（約9秒）。防具だけはゲージなしでいつでも切れます。', highlight: null },
  { title: '武器カード → 練習相手の順にタップ', desc: '攻撃は約4.5秒後に着弾します。その間に相手は防具で防御できます。', highlight: 'weapon' },
  { title: '防具カードをタップして防御', desc: '敵の攻撃が迫っています。カウントダウン中いつでも切れて、重ねがけもできます。ゲージは減りません。', highlight: 'armor' },
  { title: '回復カード → 自分をタップ', desc: '回復はすぐ効きます。ゲージが溜まってから使えます。', highlight: 'heal' },
  { title: 'カードを選んで「捨てて引き直す」', desc: 'いらないカードは捨てて引き直せます（ゲージを消費します）。', highlight: null },
  { title: '自由に戦って練習相手を倒そう', desc: '武器で攻撃し、防具で守り、回復で立て直す。基本はこれだけです。', highlight: null },
];
function tutorialStep() {
  return snap && snap.kind === 'tutorial' && snap.tutorial ? snap.tutorial.step : null;
}

let session = null;
let snap = null;
// 表示用サーバークロック: performance.now()で単調に進め、サーバーとの差は
// 進み具合を最大±35%だけ変えて緩やかに吸収する（表示が巻き戻らない）。
let displayServerMs = null;
let displayLastPerf = performance.now();
let displayCorrectionMs = 0;
let clockReady = false;
function displayNowMs() {
  const perf = performance.now();
  const dt = Math.max(0, perf - displayLastPerf);
  displayLastPerf = perf;
  if (displayServerMs == null) { displayServerMs = Date.now(); return displayServerMs; }
  let advance = dt;
  if (displayCorrectionMs && dt > 0) {
    const maxStep = dt * 0.35;
    const desired = displayCorrectionMs * Math.min(1, dt / 1800);
    const step = Math.max(-maxStep, Math.min(maxStep, desired));
    displayCorrectionMs -= step;
    advance += step;
  }
  displayServerMs += Math.max(0, advance);
  return displayServerMs;
}
function syncDisplayClock(serverTime, timing) {
  if (!serverTime) return;
  const rtt = timing && timing.sentAt && timing.recvAt ? Math.max(0, timing.recvAt - timing.sentAt) : 0;
  const target = serverTime + rtt / 2; // 受信時点のサーバー時刻の推定
  const diff = target - displayNowMs();
  if (!clockReady || Math.abs(diff) > 3000) {
    displayServerMs = target;
    displayCorrectionMs = 0;
    clockReady = true;
    return;
  }
  // 到着タイミングの揺れを追いかけず、必要な補正量だけを低域通過で寄せる
  const desired = Math.max(-750, Math.min(750, diff));
  displayCorrectionMs += (desired - displayCorrectionMs) * 0.18;
}
let selectedCardUid = null;
let lockedTargetId = null;
let artifactAim = false; // 望遠鏡の対象選択中
let battleError = '';
let battleErrorTimer = null;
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
// チャット（オンライン対戦のみ。差分受信で履歴は直近30件）
let chatMessages = [];
let lastChatSeq = 0;
let chatUnread = 0;
let chatOpen = false;
let chatSessionCode = null;
let chatRenderedKey = '';
let chatBubbleTimer = null;
const CHAT_STAMPS = ['よろしく！', 'ありがとう', 'すごい！', 'ごめん', 'がんばろう', 'GG'];
const GAUGE_MS_CLIENT = 9000; // 通常の行動間隔（全知全能使用後の次の1ターンだけプレイヤーごとに12000）
// 共有先は常に直接URL（itch.io埋め込み内でも埋め込みURLは共有しない。対戦APIの向き先とは別物）
const SHARE_URL = 'https://rune-arena-xr9i.onrender.com';
const SHARE_TEXT = 'リアルタイムで戦うカード対戦ゲーム「ルーンアリーナ」。無料・登録不要、チュートリアルもあるよ。一緒に対戦しよう！';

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
async function api(path, body, timeoutMs, tokenOverride) {
  const sentAt = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 4000);
  let res;
  try {
    res = await fetch((typeof API_BASE !== 'undefined' ? API_BASE : '') + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...((tokenOverride || (session && session.token)) ? { 'x-player-token': tokenOverride || session.token } : {}),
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
  displayServerMs = null;
  displayCorrectionMs = 0;
  clockReady = false;
  displayLastPerf = performance.now();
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
  const myPlayer = s.players.find(p => p.id === s.myId);
  if (myPlayer && !myPlayer.alive) { selectedCardUid = null; lockedTargetId = null; artifactAim = false; }
  if (lockedTargetId) {
    const lockedPlayer = s.players.find(p => p.id === lockedTargetId);
    if (!lockedPlayer || !lockedPlayer.alive) lockedTargetId = null;
  }
  if (selectedCardUid != null && !s.myHand.some(c => c && c.uid === selectedCardUid)) selectedCardUid = null;
  syncDisplayClock(s.serverTime, timing);
  const key = s.code + ':' + s.status;
  if (s.status === 'playing' && battleKey !== key) { battleKey = key; battleStartedAt = s.startedAt || displayNowMs(); }
  if (s.status === 'playing' && s.startedAt) battleStartedAt = s.startedAt;
  if (s.status === 'waiting') { battleKey = null; battleStartedAt = null; }
  for (const ev of s.events || []) {
    if (ev.seq > lastEventSeq) {
      lastEventSeq = ev.seq;
      if (ev.playerId && ev.text && ['damage', 'heal', 'block', 'defend', 'status', 'down', 'god', 'shield'].includes(ev.kind)) {
        const arr = floatLabels.get(ev.playerId) || [];
        arr.push({ text: ev.text, kind: ev.kind, until: Date.now() + 1600 });
        floatLabels.set(ev.playerId, arr.slice(-3));
        if (ev.kind === 'damage') flashUntil.set(ev.playerId, Date.now() + 500);
      }
    }
  }
  if (s.kind === 'tutorial' && s.status === 'finished') {
    try { localStorage.setItem('ra-tutorial-done', '1'); } catch { /* 保存できなくても続行 */ }
    updateTutorialBanner();
  }
  grantBattleReward(s);
  mergeChat(s);
  render();
  updateChatUi();
  return true;
}
// 対戦終了時のルーン付与（同じ対戦では1回だけ。再戦は startedAt が変わるので別扱い）
let lastRewardKey = null;
let lastRewardAmount = 0;
let lastExpAmount = 0;
let lastLevelUps = 0;
function grantBattleReward(s) {
  if (s.status !== 'finished') return;
  const key = `${s.code}:${s.startedAt || ''}`;
  if (key === lastRewardKey) return;
  lastRewardKey = key;
  const m = s.players.find(p => p.id === s.myId);
  if (!m) { lastRewardAmount = 0; lastExpAmount = 0; lastLevelUps = 0; return; }
  let amount;
  let expAmount = 0;
  if (s.kind === 'tutorial') {
    if (localStorage.getItem('ra-tutorial-rune-claimed') === '1') amount = 0;
    else { amount = 100; try { localStorage.setItem('ra-tutorial-rune-claimed', '1'); } catch { /* ignore */ } }
  } else {
    let result;
    if (s.mode === 'team') {
      const myAlive = s.players.some(p => p.alive && p.team === m.team);
      const enemyAlive = s.players.some(p => p.alive && p.team !== m.team);
      result = myAlive && !enemyAlive ? 'win' : !myAlive && enemyAlive ? 'lose' : 'draw';
    } else {
      const alive = s.players.filter(p => p.alive);
      result = alive.length === 1 && alive[0].id === m.id ? 'win' : alive.length === 0 ? 'draw' : 'lose';
    }
    amount = result === 'win' ? 30 : result === 'draw' ? 15 : 10;
    expAmount = result === 'win' ? 60 : result === 'draw' ? 50 : 30;
    if (s.kind === 'cpu') { amount = Math.floor(amount / 2); expAmount = Math.floor(expAmount / 2); } // CPU戦は半分
    // アーティファクトのメタ効果（経験の宝珠・大賢者の書・黄金の羽根）
    const artId = s.myArtifact && s.myArtifact.id;
    if (artId === 'art01') expAmount = Math.floor(expAmount * 1.5);
    else if (artId === 'art02') expAmount = expAmount * 2;
    else if (artId === 'art03') amount += 10;
  }
  lastExpAmount = expAmount;
  lastLevelUps = 0;
  if (expAmount > 0) {
    const gained = gainExp(expAmount);
    lastLevelUps = gained.levels;
    amount += gained.runes; // レベルアップごとに10ルーン
  }
  lastRewardAmount = amount;
  if (amount > 0) { myRunes += amount; lsSet('ra-runes', myRunes); }
  renderRuneUi();
}
function mergeChat(s) {
  const initial = chatSessionCode !== s.code;
  if (initial) {
    chatSessionCode = s.code;
    chatMessages = [];
    lastChatSeq = 0;
    chatUnread = 0;
    chatOpen = false;
  }
  const incoming = (s.chat || []).filter(m => m.seq > lastChatSeq);
  if (incoming.length) {
    chatMessages = chatMessages.concat(incoming).sort((a, b) => a.seq - b.seq).slice(-30);
    if (!initial) {
      const fromOthers = incoming.filter(m => m.playerId !== s.myId);
      if (fromOthers.length) {
        if (!chatOpen) chatUnread += fromOthers.length;
        showChatBubble(fromOthers[fromOthers.length - 1]);
      }
    }
  }
  if (typeof s.chatSeq === 'number') lastChatSeq = Math.max(lastChatSeq, s.chatSeq);
}
function showChatBubble(msg) {
  const bubble = $('chat-bubble');
  if (!bubble || chatOpen) return;
  bubble.textContent = `${msg.name}: ${msg.text}`;
  bubble.classList.remove('hidden');
  clearTimeout(chatBubbleTimer);
  chatBubbleTimer = setTimeout(() => bubble.classList.add('hidden'), 4000);
}
function chatAvatarHtml(m) {
  const p = snap ? snap.players.find(q => q.id === m.playerId) : null;
  const color = p ? avatarColor(p) : 'var(--surface-2)';
  if (m.photo && /^\/api\/avatar\/[a-f0-9]{32}$/.test(m.photo)) {
    return `<span class="chat-avatar has-photo" style="background:${color}"><img class="avatar-img" src="${(typeof API_BASE !== 'undefined' ? API_BASE : '') + m.photo}" alt=""></span>`;
  }
  const inner = m.icon && PLAYER_ICONS.includes(m.icon) ? esc(m.icon) : esc((m.name || '?').slice(0, 1));
  return `<span class="chat-avatar" style="background:${color}">${inner}</span>`;
}
function updateChatUi() {
  const root = $('chat-root');
  if (!root) return;
  const visible = !!(snap && snap.chatEnabled && (snap.status === 'waiting' || snap.status === 'playing'));
  root.classList.toggle('hidden', !visible);
  if (!visible) { $('chat-panel').classList.add('hidden'); $('chat-bubble').classList.add('hidden'); return; }
  const badge = $('chat-badge');
  badge.textContent = chatUnread > 9 ? '9+' : String(chatUnread);
  badge.classList.toggle('hidden', chatUnread <= 0);
  $('chat-panel').classList.toggle('hidden', !chatOpen);
  const key = `${chatSessionCode}:${lastChatSeq}:${chatMessages.length}`;
  if (key !== chatRenderedKey) {
    chatRenderedKey = key;
    $('chat-messages').innerHTML = chatMessages.length
      ? chatMessages.map(m => `<div class="chat-msg${m.playerId === snap.myId ? ' mine' : ''}">
          ${chatAvatarHtml(m)}
          <span class="chat-body"><span class="chat-name">${esc(m.name)}</span>
          <span class="chat-text${m.stamp ? ' stamp' : ''}">${esc(m.text)}</span></span>
        </div>`).join('')
      : '<p class="chat-empty">まだメッセージがありません</p>';
    const box = $('chat-messages');
    box.scrollTop = box.scrollHeight;
  }
}
async function sendChat(payload) {
  const err = await doAction('chat', payload);
  $('chat-error').textContent = err || '';
  return err;
}
// ポーリングは直列化する: 前の応答が返ってから次をスケジュールし、重ねない
async function pollOnce(gen) {
  if (!session || gen !== pollGeneration) return;
  const code = session.code;
  let delay;
  try {
    const data = await api(`/api/state?code=${encodeURIComponent(code)}&chatAfter=${chatSessionCode === code ? lastChatSeq : 0}`);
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
  if (!document.hidden && session) { startPolling(); kickTimeLoop(); }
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
      const data = await api('/api/action', { code: session.code, action, chatAfter: lastChatSeq, ...extra });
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
let currentScreen = null;
function showScreen(name) {
  for (const s of ['home', 'lobby', 'battle']) $('screen-' + s).classList.toggle('hidden', s !== name);
  if (name !== currentScreen) { currentScreen = name; $('app').scrollTop = 0; }
  if (name !== 'battle') $('finish-overlay').classList.add('hidden');
}
function me() { return snap ? snap.players.find(p => p.id === snap.myId) : null; }
function isEnemy(p) {
  const m = me();
  if (!m || p.id === m.id) return false;
  return snap.mode === 'team' ? p.team !== m.team : true;
}
function selectedCard() { return snap && selectedCardUid != null ? snap.myHand.find(c => c && c.uid === selectedCardUid) || null : null; }
function validTarget(card, p) {
  if (!p.alive) return false;
  // 退化は最大HPの下限（10）に達した相手には使えない
  if (card.effect === 'devolve') return isEnemy(p) && p.maxHp > 10;
  if (card.target === 'enemy') return isEnemy(p);
  if (card.target === 'ally') return !isEnemy(p);
  if (card.target === 'self') return p.id === snap.myId;
  return false;
}
function gaugeFull() { const m = me(); return m && m.alive && estimatedGauge(m) >= 1; }
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function avatarHtml(p, cls, handCount) {
  // 写真はサーバーの参照URLだけをimg srcに入れる（HTMLとして解釈させない）
  let avatar;
  if (p.photo && /^\/api\/avatar\/[a-f0-9]{32}$/.test(p.photo)) {
    avatar = `<span class="${cls} has-photo" style="background:${avatarColor(p)}"><img class="avatar-img" src="${(typeof API_BASE !== 'undefined' ? API_BASE : '') + p.photo}" alt=""></span>`;
  } else {
    const hasIcon = p.icon && PLAYER_ICONS.includes(p.icon);
    const inner = hasIcon ? esc(p.icon) : esc((p.name || '?').slice(0, 1));
    avatar = `<span class="${cls}${hasIcon ? ' has-icon' : ''}" style="background:${avatarColor(p)}">${inner}</span>`;
  }
  if (handCount == null) return avatar;
  // 狭いタイルでは手札数をアバター右下の小バッジに出し、名前の幅を確保する
  return `<span class="avatar-wrap">${avatar}<span class="hand-badge" title="手札${handCount}枚">${handCount}</span></span>`;
}
function avatarColor(p) {
  const i = snap ? snap.players.findIndex(q => q.id === p.id) : 0;
  return AVATAR_COLORS[Math.max(0, i) % AVATAR_COLORS.length];
}
const ZERO_WORD = { m01: '付与', m02: '4秒', m03: '解除', m05: '15秒', s03: '無効', s04: '耐える', s05: '1秒', s07: '全体毒', s08: '凍結+毒', s09: '凍結8秒', s10: '被ダメ2倍', s17: '反射', s20: '奇跡封じ', s21: '回復半分', s22: '手札入替', s29: '三重苦' }; // 進化はpower10を表示。スキルは短い語にして見切れを防ぐ

// ---------------------------------------------------------------- ホーム
function renderCardList() {
  $('card-list').innerHTML = CATALOG.map(([type, cards]) => `
    <div class="cat-head">${TYPE_LABEL[type]}</div>
    <div class="cat-grid">${cards.map(([id, name, desc]) => `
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
    const data = await api('/api/create', { name: myName(), icon: myIcon, photo: myPhoto, skills: equippedSkills, artifact: equippedArtifact, ...body }, 90000);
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
// チャットUI
$('chat-stamps').innerHTML = CHAT_STAMPS.map(t =>
  `<button type="button" class="chat-stamp" data-stamp="${esc(t)}">${esc(t)}</button>`).join('');
document.querySelectorAll('#chat-stamps .chat-stamp').forEach(b => {
  b.onclick = () => sendChat({ stamp: b.dataset.stamp });
});
function setChatOpen(open) {
  chatOpen = open;
  if (open) { chatUnread = 0; $('chat-bubble').classList.add('hidden'); }
  updateChatUi();
  if (open) { const box = $('chat-messages'); box.scrollTop = box.scrollHeight; }
}
$('btn-chat').onclick = () => setChatOpen(!chatOpen);
$('chat-bubble').onclick = () => setChatOpen(true);
$('btn-chat-close').onclick = () => setChatOpen(false);
async function submitChatInput() {
  const input = $('chat-input');
  const text = input.value.trim();
  if (!text) return;
  if (text.length > 60) { $('chat-error').textContent = 'メッセージは60文字までです'; return; }
  const err = await sendChat({ text });
  if (!err) input.value = '';
}
$('btn-chat-send').onclick = submitChatInput;
$('chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitChatInput(); });

// ランダムマッチング
let matchEntry = null;
let matchTimer = null;
let matchAttemptId = null;
let clientId = localStorage.getItem('ra-client-id');
if (!clientId) {
  clientId = Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem('ra-client-id', clientId);
}
function showMatchWaiting(data) {
  $('match-waiting').classList.remove('hidden');
  const modeLabel = data.mode === 'team' ? 'チーム戦' : '個人戦';
  $('match-status').textContent = `マッチング中…（${modeLabel}・現在${data.count}人）`;
}
function hideMatchWaiting() {
  $('match-waiting').classList.add('hidden');
  if (matchTimer) clearTimeout(matchTimer);
  matchTimer = null;
  matchEntry = null;
}
async function pollMatch() {
  if (!matchEntry) return;
  try {
    const data = await api(`/api/match/status?queueId=${encodeURIComponent(matchEntry.queueId)}`, null, 4000, matchEntry.token);
    if (!matchEntry) return;
    if (data.status === 'matched') { finishMatch(data); return; }
    if (data.status === 'waiting') showMatchWaiting(data);
  } catch (e) {
    if (!matchEntry) return;
    if (/見つかりません/.test(e.message)) {
      hideMatchWaiting();
      $('home-error').textContent = 'マッチングが切断されました。もう一度試してください';
      return;
    }
  }
  matchTimer = setTimeout(pollMatch, 800);
}
function finishMatch(data) {
  hideMatchWaiting();
  session = { code: data.code, playerId: data.playerId, token: data.token };
  saveSession();
  lastEventSeq = 0;
  resetSnapshotTracking();
  $('home-error').textContent = '';
  applySnapshot(data.snapshot, { sentAt: data._sentAt, recvAt: data._recvAt });
  startPolling();
}
$('btn-match').onclick = async () => {
  if (creating || matchEntry) return;
  creating = true;
  const prevSession = session;
  stopPolling();
  matchAttemptId = Math.random().toString(36).slice(2) + Date.now().toString(36);
  $('home-error').textContent = '';
  showMatchWaiting({ mode: homeMode, count: 1 });
  $('match-status').textContent = 'マッチング中…（サーバー起動に1分ほどかかる場合があります）';
  try {
    const data = await api('/api/match/join',
      { mode: homeMode, name: myName(), icon: myIcon, photo: myPhoto, skills: equippedSkills, artifact: equippedArtifact, clientId, attemptId: matchAttemptId }, 90000);
    if (data.status === 'matched') { finishMatch(data); return; }
    matchEntry = { queueId: data.queueId, token: data.token };
    showMatchWaiting(data);
    matchTimer = setTimeout(pollMatch, 800);
  } catch (e) {
    hideMatchWaiting();
    $('home-error').textContent = e.message;
    if (prevSession && session === prevSession) startPolling();
  } finally { creating = false; }
};
$('btn-match-cancel').onclick = async () => {
  const entry = matchEntry;
  hideMatchWaiting();
  $('home-error').textContent = '';
  if (entry) {
    try { await api('/api/match/cancel', { queueId: entry.queueId }, 4000, entry.token); } catch { /* ignore */ }
  }
};
$('btn-match').innerHTML = icon('users', 20) + 'ランダムマッチ';
function updateTutorialBanner() {
  const done = localStorage.getItem('ra-tutorial-done') === '1';
  const dismissed = localStorage.getItem('ra-tutorial-banner-dismissed') === '1';
  $('tutorial-banner').classList.toggle('hidden', done || dismissed);
  $('btn-tutorial').innerHTML = icon('play', 20) + (done ? 'チュートリアル（もう一度）' : 'チュートリアル');
}
$('btn-tutorial').onclick = () => createGame({ kind: 'tutorial' });
$('btn-tutorial-banner').onclick = () => createGame({ kind: 'tutorial' });
$('btn-tutorial-dismiss').onclick = () => {
  try { localStorage.setItem('ra-tutorial-banner-dismissed', '1'); } catch { /* ignore */ }
  updateTutorialBanner();
};
updateTutorialBanner();

// 共有（Web Share API → クリップボード → 手動コピー表示の順にフォールバック）
let shareToastTimer = null;
function showShareToast(msg) {
  const t = $('share-toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(shareToastTimer);
  shareToastTimer = setTimeout(() => t.classList.add('hidden'), 2500);
}
async function copyShareText(full) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(full);
      return true;
    }
  } catch { /* 旧方式へ */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = full;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, full.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}
function showShareManual(full) {
  $('share-manual-text').value = full;
  $('share-manual').classList.remove('hidden');
  const ta = $('share-manual-text');
  ta.focus();
  ta.select();
}
async function shareGame(text) {
  const full = `${text}\n${SHARE_URL}`;
  if (navigator.share) {
    try {
      // textとurlを別々に渡すと、共有先によってURLだけが使われ文面が消えるため、
      // URLを含む文面全体をtextとして渡す
      await navigator.share({ title: 'ルーンアリーナ', text: full });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // ユーザーが共有をやめた
      // 共有シートが使えない環境（埋め込みの権限不足等）はコピーへ
    }
  }
  if (await copyShareText(full)) showShareToast('共有文面をコピーしました');
  else showShareManual(full);
}
$('btn-share').innerHTML = icon('share', 20) + '友だちに共有する';
$('btn-share').onclick = () => shareGame(SHARE_TEXT);
$('btn-share-room').innerHTML = icon('share', 16) + '招待を共有する';
$('btn-share-room').onclick = () => {
  const code = snap && snap.code;
  shareGame(code
    ? `リアルタイム対戦カードゲーム「ルーンアリーナ」で一緒に遊ぼう！ルームコード「${code}」を入れて参加してね。`
    : SHARE_TEXT);
};
$('btn-share-manual-close').onclick = () => $('share-manual').classList.add('hidden');
$('share-manual').addEventListener('click', (e) => {
  if (e.target.id === 'share-manual') $('share-manual').classList.add('hidden');
});

setHomeMode('solo');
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
    const data = await api('/api/join', { code, name: myName(), icon: myIcon, photo: myPhoto, skills: equippedSkills, artifact: equippedArtifact }, 90000);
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
$('btn-gacha').innerHTML = icon('rune', 18) + 'ガチャ';
$('btn-skills').innerHTML = icon('layers', 18) + 'スキル編成';
$('btn-artifacts').innerHTML = icon('gem', 18) + 'アーティファクト';
$('btn-news').innerHTML = icon('bell', 18) + 'お知らせ';
$('btn-code').innerHTML = icon('rune', 18) + 'コード入力';
$('btn-gacha').onclick = () => {
  $('gacha-panel').classList.toggle('hidden');
  $('skill-panel').classList.add('hidden');
  $('artifact-panel').classList.add('hidden');
  $('history-panel').classList.add('hidden');
  $('guide-panel').classList.add('hidden');
  $('news-panel').classList.add('hidden');
  $('code-panel').classList.add('hidden');
  renderRuneUi();
};
$('btn-skills').onclick = () => {
  $('skill-panel').classList.toggle('hidden');
  $('gacha-panel').classList.add('hidden');
  $('artifact-panel').classList.add('hidden');
  $('history-panel').classList.add('hidden');
  $('guide-panel').classList.add('hidden');
  $('news-panel').classList.add('hidden');
  $('code-panel').classList.add('hidden');
  renderRuneUi();
};
$('btn-news').onclick = () => {
  $('news-panel').classList.toggle('hidden');
  $('gacha-panel').classList.add('hidden');
  $('skill-panel').classList.add('hidden');
  $('artifact-panel').classList.add('hidden');
  $('history-panel').classList.add('hidden');
  $('guide-panel').classList.add('hidden');
  $('code-panel').classList.add('hidden');
  renderNews();
};
$('btn-code').onclick = () => {
  $('code-panel').classList.toggle('hidden');
  $('gacha-panel').classList.add('hidden');
  $('skill-panel').classList.add('hidden');
  $('artifact-panel').classList.add('hidden');
  $('history-panel').classList.add('hidden');
  $('guide-panel').classList.add('hidden');
  $('news-panel').classList.add('hidden');
};
$('btn-history').innerHTML = icon('artBook', 18) + 'ルーン歴史書';
$('btn-history').onclick = () => {
  $('history-panel').classList.toggle('hidden');
  $('gacha-panel').classList.add('hidden');
  $('skill-panel').classList.add('hidden');
  $('artifact-panel').classList.add('hidden');
  $('news-panel').classList.add('hidden');
  $('code-panel').classList.add('hidden');
  renderHistory();
};
$('btn-guide').innerHTML = icon('artScroll', 18) + 'ルーン指南書';
$('btn-guide').onclick = () => {
  $('guide-panel').classList.toggle('hidden');
  $('gacha-panel').classList.add('hidden');
  $('skill-panel').classList.add('hidden');
  $('artifact-panel').classList.add('hidden');
  $('history-panel').classList.add('hidden');
  $('news-panel').classList.add('hidden');
  $('code-panel').classList.add('hidden');
  renderGuide();
};
$('btn-artifacts').onclick = () => {
  $('artifact-panel').classList.toggle('hidden');
  $('history-panel').classList.add('hidden');
  $('guide-panel').classList.add('hidden');
  $('gacha-panel').classList.add('hidden');
  $('skill-panel').classList.add('hidden');
  $('news-panel').classList.add('hidden');
  $('code-panel').classList.add('hidden');
  renderRuneUi();
};
$('btn-code-redeem').onclick = redeemCode;
$('code-redeem-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') redeemCode(); });
$('btn-gacha-draw').onclick = drawGacha;
renderRuneUi();

// ---------------------------------------------------------------- 描画
// スナップショット時点のゲージから現在値を推定する（表示専用）
function gaugeIntervalMs(p) { return (p && p.gaugeIntervalMs) || GAUGE_MS_CLIENT; }
function estimatedGauge(p) {
  if (!snap || !p.alive || p.frozen) return p.gauge;
  const elapsed = displayNowMs() - (snap.serverTime || 0);
  if (elapsed <= 0) return p.gauge;
  return Math.min(1, p.gauge + elapsed / gaugeIntervalMs(p));
}
// ゲージ満タンまでの残り秒数（間隔12秒のプレイヤーでも正しく出す）
function gaugeRemainSec(p, est) {
  return ((1 - (est == null ? estimatedGauge(p) : est)) * gaugeIntervalMs(p) / 1000).toFixed(1);
}
// 時刻由来の値（ゲージ量・カウントダウン秒）を除いた構造シグネチャ。
// これが変わらない間は全体再描画せず、時刻要素だけを部分更新する。
function renderSignature() {
  if (!snap) return 'home';
  return JSON.stringify({
    code: snap.code, mode: snap.mode, kind: snap.kind, status: snap.status,
    tutorialStep: snap.tutorial ? snap.tutorial.step : null,
    hostId: snap.hostId, myId: snap.myId, winnerText: snap.winnerText,
    players: snap.players.map(p => [
      p.id, p.name, p.icon, p.photo, p.isCpu, p.team, p.hp, p.alive, p.frozen, p.poison, p.ambushUntil,
      p.godUntil, p.gaugeIntervalMs, p.shield, p.handCount, p.isHost, p.gauge >= 1,
      p.attackBuff, p.weaken, p.ironWall, p.undying, p.frenzyUntil, p.woundUntil,
      p.regenUntil, p.reflectWall, p.phoenix, p.sealUntil, p.decayUntil, p.curseUntil, p.bashUntil,
    ]),
    hand: snap.myHand.map((c, i) => (c ? (c.disabled ? 'disabled' : c.uid) : ((snap.myDisabledSlots || []).includes(i) ? 'disabled' : null))), // スロット位置込み
    pending: snap.pending.map(a => [
      a.id, a.attackerId, a.targetId, a.cardName, a.power,
      a.impactAt, a.fast, a.reduction, a.expected, a.nullified, a.defenseCount,
      a.undefendable, a.ironWall, a.powerLabel,
    ]),
    selectedCardUid, lockedTargetId, battleError, artifactAim,
    myArtifact: snap.myArtifact ? [snap.myArtifact.id, snap.myArtifact.readyAt,
      snap.myArtifact.spy ? [snap.myArtifact.spy.targetId, snap.myArtifact.spy.until, snap.myArtifact.spy.hand] : null,
      snap.myArtifact.predictions] : null,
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
  session = null; snap = null; selectedCardUid = null; lockedTargetId = null; artifactAim = false; battleError = ''; clearTimeout(battleErrorTimer); resetSnapshotTracking();
  saveSession(); stopPolling(); showScreen('home'); updateTutorialBanner(); chatSessionCode = null; chatMessages = []; lastChatSeq = 0; chatUnread = 0; chatOpen = false; updateChatUi();
}

// ---------------------------------------------------------------- バトル描画
function incomingBand(a, now, isMe, compact, rest, narrow) {
  const attacker = snap.players.find(p => p.id === a.attackerId);
  const sec = Math.max(0, (a.impactAt - now) / 1000).toFixed(1);
  const state = a.nullified ? 'god-band' : a.expected <= 0 ? 'blocked' : a.defenseCount ? 'defended' : 'undef';
  const sub = a.nullified
    ? '唯一神・無効'
    : a.ironWall
      ? '鉄壁・無効'
      : a.undefendable
        ? `防御不能・見込み${a.expected}`
        : a.defenseCount
          ? `防御${a.reduction}・見込み${a.expected}`
          : `未防御・見込み${a.expected}`;
  const expectedText = (a.nullified || a.ironWall) ? '無効' : a.undefendable ? `防御不能・見込み${a.expected}` : `見込み${a.expected}`;
  const restText = rest && rest.length ? `・他${rest.length}件` : '';
  const restTitle = rest && rest.length
    ? `・他${rest.length}件も接近中（見込み合計${rest.reduce((sum, x) => sum + x.expected, 0)}ダメージ）`
    : '';
  // 攻撃者はアイコン＋短い名前（CPU接頭辞は省略）で判別できるようにする
  const shortName = attacker
    ? (attacker.isCpu ? attacker.name.replace(/^CPU/, '') : attacker.name)
    : '?';
  const avatar = attacker ? avatarHtml(attacker, 'inc-avatar') : '';
  const cardLabel = `${a.fast ? '⚡' : ''}${esc(a.cardName)}${a.powerLabel || a.power}`;
  const title = `${esc(attacker ? attacker.name : '?')}「${esc(a.cardName)}」威力${a.power}・${sub}${restTitle}`;
  if (compact && narrow) {
    // 狭いタイル（4列）では3行に分け、どの行も省略・折り返しなしで読めるようにする
    return `<div class="incoming compact-band narrow-band ${state}" title="${title}">
      <div class="inc-line">${avatar}<span class="inc-name">${esc(shortName)}</span></div>
      <div class="inc-line"><span class="inc-card">${cardLabel}</span><span class="inc-sec" data-incoming-sec="${a.id}" data-incoming-format="short">${sec}秒</span></div>
      <div class="inc-line"><span class="inc-sub">${a.nullified ? '唯一神・無効' : a.ironWall ? '鉄壁・無効' : expectedText}${restText}</span></div>
    </div>`;
  }
  if (compact) {
    return `<div class="incoming compact-band ${state}" title="${title}">
      <div class="inc-line">${avatar}<span class="inc-name">${esc(shortName)}</span><span class="inc-card">${cardLabel}</span></div>
      <div class="inc-line"><span class="inc-sec" data-incoming-sec="${a.id}" data-incoming-format="short">${sec}秒</span><span class="inc-sub">${expectedText}${restText}</span></div>
    </div>`;
  }
  return `<div class="incoming ${state}${isMe ? ' mine' : ''}" title="${title}">
    ${avatar}<span class="inc-name">${esc(shortName)}</span><span class="inc-card">${cardLabel}</span><span class="inc-sec" data-incoming-sec="${a.id}">あと${sec}秒</span><span class="inc-sub">${sub}${restText}</span>
  </div>`;
}
function playerPanel(p, compact, narrow) {
  const card = selectedCard();
  const spyTargetable = artifactAim && p.alive && isEnemy(p);
  const targetable = spyTargetable || (card && validTarget(card, p));
  const dim = !spyTargetable && card && ['enemy', 'ally'].includes(card.target) && !targetable && p.alive;
  const locked = lockedTargetId === p.id && !targetable;
  const now = displayNowMs();
  const incoming = snap.pending.filter(a => a.targetId === p.id);
  const labels = (floatLabels.get(p.id) || []).filter(l => l.until > Date.now());
  const chip = (text, color) => `<span class="status-chip" style="border-color:${color};color:${color}">${text}</span>`;
  const ambushSec = p.ambushUntil ? Math.max(0, Math.ceil((p.ambushUntil - now) / 1000)) : 0;
  const godSec = p.godUntil ? Math.max(0, Math.ceil((p.godUntil - now) / 1000)) : 0;
  const frenzySec = p.frenzyUntil ? Math.max(0, Math.ceil((p.frenzyUntil - now) / 1000)) : 0;
  const woundSec = p.woundUntil ? Math.max(0, Math.ceil((p.woundUntil - now) / 1000)) : 0;
  const sec = (until) => until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
  const chips = [
    godSec > 0 ? `<span class="status-chip god-chip" data-god-chip="${p.id}">唯一神${godSec}秒</span>` : '',
    frenzySec > 0 ? `<span class="status-chip" style="border-color:#ffb84a;color:#ffb84a" data-frenzy-chip="${p.id}">狂乱${frenzySec}秒</span>` : '',
    woundSec > 0 ? `<span class="status-chip" style="border-color:#ff5a5a;color:#ff5a5a" data-wound-chip="${p.id}">古傷${woundSec}秒</span>` : '',
    p.ironWall ? chip('鉄壁', '#4ab3ff') : '',
    p.undying ? chip('不屈', '#3ddc97') : '',
    sec(p.regenUntil) > 0 ? chip(`再生${sec(p.regenUntil)}秒`, '#3ddc97') : '',
    p.reflectWall ? chip('反射壁', '#4ae3e0') : '',
    p.phoenix ? chip('不死鳥', '#ff8a4a') : '',
    sec(p.sealUntil) > 0 ? chip(`封印${sec(p.sealUntil)}秒`, '#b06bff') : '',
    sec(p.decayUntil) > 0 ? chip(`衰弱${sec(p.decayUntil)}秒`, '#a8b6d8') : '',
    sec(p.curseUntil) > 0 ? chip(`呪詛${sec(p.curseUntil)}秒`, '#ff6bb5') : '',
    sec(p.bashUntil) > 0 ? chip(`破竹${sec(p.bashUntil)}秒`, '#ffd84a') : '',
    p.attackBuff ? chip(`闘志+${p.attackBuff}`, '#ffb84a') : '',
    p.weaken ? chip(`弱体-${p.weaken}`, '#a8b6d8') : '',
    p.frozen ? chip('凍結', '#7ad4ff') : '',
    p.poison ? chip('毒', '#9be15d') : '',
    ambushSec > 0 ? `<span class="status-chip" style="border-color:#ff8a4a;color:#ff8a4a" data-ambush-chip="${p.id}">不意打ち${ambushSec}秒</span>` : '',
    p.shield > 0 ? chip(`結界${p.shield}`, '#ffd84a') : '',
    !p.alive ? chip('脱落', '#bcc2cc') : '',
  ].filter(Boolean).join('');
  const hpClass = p.hp <= p.maxHp * 0.22 ? 'low' : p.hp <= p.maxHp * 0.45 ? 'mid' : '';
  const estGauge = estimatedGauge(p);
  const gaugeText = !p.alive ? '—' : p.frozen ? '凍結中' : estGauge >= 1 ? '行動可' : `あと${gaugeRemainSec(p, estGauge)}秒`;
  let badge = '';
  if (spyTargetable) badge = '<span class="tap-hint">タップで見る</span>';
  else if (targetable) badge = `<span class="tap-hint">${card.target === 'enemy' ? 'タップで攻撃' : 'タップで使う'}</span>`;
  else if (locked) badge = '<span class="lock-badge">狙い中</span>';
  else if (dim) {
    const reason = p.id === snap.myId ? '自分'
      : card.effect === 'devolve' && isEnemy(p) ? '最大HP下限'
      : isEnemy(p) ? '敵・使えない' : '味方・攻撃できない';
    badge = `<span class="dim-badge">${reason}</span>`;
  }
  // 予告帯は最寄りの1件だけにし、残りは帯内の「他N件」にまとめる（高さを一定に保つ）
  const sortedIncoming = incoming.slice().sort((x, y) => x.impactAt - y.impactAt);
  const shownIncoming = sortedIncoming.slice(0, 1);
  const restIncoming = sortedIncoming.slice(1);
  const displayName = compact && p.isCpu ? p.name.replace(/^CPU/, '') : p.name.replace(/（CPU）$/, '');
  const tutTarget = tutorialStep() === 1 && isEnemy(p) && p.alive;
  return `
  <div class="player ${tutTarget ? 'tutorial-target' : ''} ${compact ? 'compact' : ''} ${p.id === snap.myId ? 'me' : ''} ${snap.mode === 'team' ? 'team-' + p.team : ''} ${!p.alive ? 'dead' : ''} ${targetable ? 'targetable' : ''} ${locked ? 'locked' : ''} ${dim ? 'dim' : ''} ${(flashUntil.get(p.id) || 0) > Date.now() ? 'flash' : ''}" data-player="${p.id}">
    ${badge}
    <div class="p-line1">
      ${avatarHtml(p, 'p-avatar', compact ? p.handCount : null)}
      <span class="pname" title="${esc(p.name)}">${esc(displayName)}</span>
      ${chips ? `<span class="badges-inline">${chips}</span>` : ''}
      ${p.id === snap.myId ? '<span class="you-tag">あなた</span>' : ''}
      ${snap.mode === 'team' ? `<span class="team-badge ${p.team === 0 ? 'red' : 'blue'}">${p.team === 0 ? '赤' : '青'}</span>` : ''}
      ${compact ? '' : `<span class="p-meta">${p.isCpu ? icon('cpu', 12) : ''}${icon('layers', 11)}${p.handCount}</span>`}
    </div>
    <div class="hp-row">${icon('heart', 12)}<div class="hpbar ${hpClass}"><div style="width:${(p.hp / p.maxHp) * 100}%"></div></div><span class="hp-num">${p.hp}/${p.maxHp}</span></div>
    <div class="gauge-row">${icon('zap', 12)}<div class="gaugebar ${p.alive && estGauge >= 1 ? 'full' : ''}" data-gauge-wrap="${p.id}"><div data-gauge-bar="${p.id}" style="width:${p.alive ? estGauge * 100 : 0}%"></div></div><span class="gauge-sec ${estGauge >= 1 && p.alive ? 'full' : ''}" data-gauge-text="${p.id}">${gaugeText}</span></div>
    ${shownIncoming.map(a => incomingBand(a, now, p.id === snap.myId, compact, restIncoming, narrow)).join('')}
    ${labels.slice(-2).map((l, i) => `<div class="float-label ${l.kind}" style="bottom:${(chips ? 22 : 2) + i * 20}px">${esc(l.text)}</div>`).join('')}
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
  // 予告が出た時点で一段縮め、多い時はもう一段縮めて手札が切れないようにする
  battleEl.classList.toggle('crowded', snap.pending.length >= 1);
  battleEl.classList.toggle('crowded-2', snap.pending.length >= 3);

  // ヘッダー
  const elapsed = battleStartedAt ? Math.max(0, Math.floor((displayNowMs() - battleStartedAt) / 1000)) : 0;
  const mmss = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const alive = snap.players.filter(p => p.alive);
  const scoreChip = snap.mode === 'team'
    ? `<span class="hchip">${icon('flag', 14)}<span class="red-t">赤 ${alive.filter(p => p.team === 0).length}/${snap.players.filter(p => p.team === 0).length}</span> vs <span class="blue-t">青 ${alive.filter(p => p.team === 1).length}/${snap.players.filter(p => p.team === 1).length}</span></span>`
    : `<span class="hchip">生存 ${alive.length}/${snap.players.length}人</span>`;
  $('battle-header').innerHTML = `
    <span class="hchip time">${icon('timer', 16)}<span data-elapsed>${mmss}</span></span>${scoreChip}
    <button class="exit-btn" id="btn-exit" type="button" aria-label="退出">×</button>`;
  $('btn-exit').onclick = leaveGame;

  // チュートリアルのガイド（ステータスを隠さない小さな帯。×でいつでも終了）
  const guideEl = $('tutorial-guide');
  const tStep = tutorialStep();
  if (tStep != null && snap.status === 'playing') {
    const st = TUTORIAL_STEPS[Math.min(tStep, TUTORIAL_STEPS.length - 1)];
    guideEl.className = 'tutorial-guide';
    guideEl.innerHTML = `<span class="tut-main">
        <span class="tut-title"><span class="tut-progress">ステップ${tStep + 1}/${snap.tutorial.total}</span>${esc(st.title)}</span>
        <span class="tut-desc">${esc(st.desc)}</span>
      </span>
      <button class="tut-skip" id="btn-tutorial-skip" type="button" aria-label="チュートリアルを終了">×</button>`;
    $('btn-tutorial-skip').onclick = leaveGame;
  } else {
    guideEl.className = 'hidden';
    guideEl.innerHTML = '';
  }

  const alliesEl = $('allies');
  alliesEl.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(4, allies.length))}, minmax(0, 1fr))`;
  alliesEl.innerHTML = allies.map(p => playerPanel(p, compact && allies.length > 2, allies.length >= 4)).join('');
  const enemiesEl = $('enemies');
  enemiesEl.classList.toggle('compact', compact);
  enemiesEl.style.gridTemplateColumns = `repeat(${enemyCols(enemies.length)}, minmax(0, 1fr))`;
  enemiesEl.innerHTML = enemies.map(p => playerPanel(p, compact, enemyCols(enemies.length) >= 4)).join('');

  // 自分のHP/ゲージ行
  const full = gaugeFull();
  if (m) {
    const estMy = estimatedGauge(m);
    const gText = !m.alive ? '脱落' : m.frozen ? '凍結中…' : estMy >= 1 ? '行動可能！' : `行動まで${gaugeRemainSec(m, estMy)}秒`;
    const intervalLabel = gaugeIntervalMs(m) > GAUGE_MS_CLIENT
      ? `<span class="my-interval" title="全知全能の代償で、この1ターンだけ行動間隔が延びています">間隔${gaugeIntervalMs(m) / 1000}秒</span>`
      : '';
    $('my-status').innerHTML = `<div class="my-status-row">
      ${icon('heart', 14)}<span class="my-hp">HP ${m.hp}/${m.maxHp}</span>
      <div class="my-gauge ${m.alive && estMy >= 1 ? 'full' : ''}" data-my-gauge-wrap><div data-my-gauge-bar style="width:${m.alive ? estMy * 100 : 0}%"></div></div>
      ${m.frozen ? `<span style="color:#7ad4ff">${icon('snow', 14)}</span>` : ''}
      ${intervalLabel}
      <span class="my-gauge-text ${estMy >= 1 && m.alive ? 'full' : ''} ${m.frozen ? 'frozen' : ''}" data-my-gauge-text>${gText}</span>
    </div>`;
  } else $('my-status').innerHTML = '';

  // 選択状態（手札のすぐ上。カード説明・ゲージ残り・エラーもここで伝える）
  const sel = selectedCard();
  const locked = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
  const hasIncoming = snap.pending.some(a => a.targetId === snap.myId && a.expected > 0);
  const gaugeWait = m && m.alive && !m.frozen && !full
    ? `<span data-selection-gauge>行動まで${gaugeRemainSec(m)}秒</span>`
    : '';
  const statusHtml = (title, desc, buttons = '') => `
    <span class="sel-main">
      <span class="sel-title${battleError ? ' error-text' : ''}">${battleError ? esc(battleError) : title}</span>
      <span class="sel-desc">${desc}</span>
    </span>${buttons}`;
  if (m && !m.alive) {
    $('selection-status').innerHTML = statusHtml('脱落しました', '観戦中です。手札は使えません。');
  } else if (sel) {
    const lockedValid = locked && validTarget(sel, locked);
    const guide = lockedValid ? `→ ${esc(locked.name)}`
      : sel.type === 'armor' ? '迫る攻撃にタップで防御'
      : sel.target === 'enemy' ? '相手をタップで攻撃'
      : sel.target === 'ally' ? '対象をタップで使う'
      : 'もう一度タップで発動';
    const wait = sel.type !== 'armor' && gaugeWait ? `・${gaugeWait}` : '';
    $('selection-status').innerHTML = statusHtml(
      `${icon(cardIconName(sel), 16)}「${esc(sel.name)}」${guide}${wait}`,
      lockedValid && !full ? 'ゲージが溜まったら、そのまま発動します。'
        : `${esc(sel.desc)}（対象: ${targetRangeText(sel)}）`,
      `<button class="mini-btn${tutorialStep() === 4 ? ' tutorial-highlight-btn' : ''}" id="btn-discard" type="button" ${full ? '' : 'disabled'}>捨てて引き直す</button>
       <button class="mini-btn" id="btn-cancel-sel" type="button">やめる</button>`);
    $('btn-cancel-sel').onclick = () => { selectedCardUid = null; render(); };
    $('btn-discard').onclick = async () => {
      const e = await doAction('discard', { cardUid: selectedCardUid });
      if (!e) selectedCardUid = null; else showBattleError(e);
    };
  } else if (locked) {
    $('selection-status').innerHTML = statusHtml(
      `${esc(locked.name)} を狙い中${gaugeWait ? `・${gaugeWait}` : ''}`,
      locked.id === snap.myId || !isEnemy(locked)
        ? '回復・浄化・結界・進化カードをタップで、そのまま使えます。'
        : '攻撃・毒・凍結・不意打ち・退化カードをタップで、そのまま使えます。',
      '<button class="mini-btn" id="btn-unlock" type="button">解除</button>');
    $('btn-unlock').onclick = () => { lockedTargetId = null; render(); };
  } else if (m && m.frozen) {
    $('selection-status').innerHTML = statusHtml('凍結中…', '行動ゲージが止まっています。防具は切れます。');
  } else {
    $('selection-status').innerHTML = statusHtml(
      hasIncoming ? '攻撃が迫っています' : full ? '行動可能！' : gaugeWait,
      hasIncoming ? '防具カードをタップで防御できます。重ねがけもできます。'
        : full ? 'カードをタップして選んでください。'
        : 'ゲージが溜まるまで待機（防具はいつでも切れます）。');
  }

  // 手札
  const handEl = $('hand');
  handEl.classList.toggle('compact', compact);
  handEl.classList.toggle('dead-hand', !!(m && !m.alive));
  let handHtml = snap.myHand.map((c, i) => {
    if (c && c.disabled) return `<div class="card empty disabled-slot">${icon('layers', 22)}使用不可</div>`;
    if (!c && (snap.myDisabledSlots || []).includes(i)) return `<div class="card empty disabled-slot">${icon('layers', 22)}使用不可</div>`;
    if (!c || !c.name) return `<div class="card empty">${icon('layers', 22)}補充中</div>`;
    const defendReady = c.type === 'armor' && hasIncoming && m && m.alive;
    const usable = m && m.alive && (c.type === 'armor' ? hasIncoming : full);
    const isSel = selectedCardUid === c.uid;
    const powerText = c.effect === 'execute' && c.threshold != null ? `HP≤${c.threshold}` : (c.powerLabel || c.power);
    const zeroWord = ZERO_WORD[c.id] || c.keyword;
    const powerHtml = (c.power > 0 || c.effect === 'execute')
      ? `<span class="power${String(powerText).length > 3 ? ' word' : ''}${String(powerText).length > 5 ? ' word-long' : ''}">${esc(powerText)}</span>`
      : `<span class="power word${zeroWord.length > 4 ? ' word-long' : ''}">${esc(zeroWord)}</span>`;
    // バッジは最下段の専用行に出し、カテゴリ・名前を隠さない（行高は常時確保）
    const badgeHtml = isSel
      ? '<span class="card-badge selected-badge">選択中</span>'
      : defendReady
        ? `<span class="card-badge defend">${snap.pending.filter(a => a.targetId === snap.myId && a.defenseCount).length ? '重ねられる' : '防御できる'}</span>`
        : '';
    const tStepNow = tutorialStep();
    const tutHighlight = tStepNow != null && TUTORIAL_STEPS[tStepNow] && TUTORIAL_STEPS[tStepNow].highlight === c.type;
    return `
    <div class="card type-${c.type}${c.type === 'skill' ? ' skill-card cat-' + c.cat : ''} ${tutHighlight ? 'tutorial-highlight' : ''} ${isSel ? 'selected' : ''} ${defendReady && !isSel ? 'defend-ready' : ''} ${usable ? '' : 'notready'}" data-card="${c.uid}">
      <div class="chip">${c.type === 'skill' ? `${runeMark(11)}${stars(c.rarity)}` : TYPE_LABEL[c.type]}</div>
      <div class="icon-box">${icon(cardIconName(c), compact ? 25 : 29)}</div>
      <div class="cname">${esc(c.name)}</div>
      <div class="power-row">${powerHtml}</div>
      <div class="keyword">${esc(c.keyword)}</div>
      <div class="card-badge-row">${badgeHtml}</div>
    </div>`;
  }).join('');
  handEl.innerHTML = handHtml;

  renderArtifactBar();
  renderFinish();
  kickTimeLoop();
}

// アーティファクトバー（手札のすぐ下の細い帯。パッシブは表示のみ、アクティブはボタン＋クールダウン）
function artifactCooldownSec() {
  const a = snap && snap.myArtifact;
  if (!a || !a.readyAt) return 0;
  return Math.max(0, Math.ceil((a.readyAt - displayNowMs()) / 1000));
}
function renderArtifactBar() {
  const bar = $('artifact-bar');
  const a = snap.myArtifact;
  const battleEl = $('screen-battle');
  if (!a || snap.kind === 'tutorial') {
    bar.className = 'hidden'; bar.innerHTML = '';
    battleEl.classList.remove('has-artifact');
    return;
  }
  battleEl.classList.add('has-artifact');
  const cat = ARTIFACT_CATALOG.find(x => x.id === a.id);
  const m = me();
  const cd = artifactCooldownSec();
  let actionHtml;
  if (a.kind === 'passive') {
    actionHtml = '<span class="artifact-state">常時発動中</span>';
  } else if (!m || !m.alive) {
    actionHtml = '<span class="artifact-state">脱落中</span>';
  } else if (artifactAim) {
    actionHtml = '<button class="mini-btn artifact-use aiming" id="btn-artifact-use" type="button">敵をタップ（やめる）</button>';
  } else if (cd > 0) {
    actionHtml = `<button class="mini-btn artifact-use" id="btn-artifact-use" type="button" disabled data-artifact-cd>あと${cd}秒</button>`;
  } else {
    actionHtml = '<button class="mini-btn artifact-use ready" id="btn-artifact-use" type="button">使う</button>';
  }
  let extra = '';
  if (a.spy) {
    const sec = Math.max(0, Math.ceil((a.spy.until - displayNowMs()) / 1000));
    extra = `<span class="artifact-extra" data-spy-info>👁 ${esc(a.spy.targetName)}の手札（あと${sec}秒）: ${a.spy.hand.map(n => esc(n || '—')).join('・')}</span>`;
  } else if (a.predictions && a.predictions.length) {
    extra = `<span class="artifact-extra">次に引くカード: ${a.predictions.map(n => esc(n)).join(' → ')}</span>`;
  }
  bar.className = 'artifact-bar';
  bar.innerHTML = `<span class="artifact-icon">${icon(cat ? cat.icon : 'gem', 20)}</span>
    <span class="artifact-main"><span class="artifact-name">${stars(a.rarity)} ${esc(a.name)}</span>
    <span class="artifact-kind-label">${ARTIFACT_KIND_LABEL[a.kind]}</span>${extra}</span>${actionHtml}`;
  const btn = $('btn-artifact-use');
  if (btn) btn.onclick = onArtifactUse;
}
async function onArtifactUse() {
  const a = snap && snap.myArtifact;
  if (!a || a.kind !== 'active') return;
  if (a.id === 'art13') { // 望遠鏡は対象選択（狙い中の敵がいればそのまま）
    const locked = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
    if (!artifactAim && locked && locked.alive && isEnemy(locked)) {
      const e = await doAction('artifact', { targetId: locked.id });
      if (e) showBattleError(e);
      return;
    }
    artifactAim = !artifactAim;
    render();
    return;
  }
  const e = await doAction('artifact', {});
  if (e) showBattleError(e);
}
function targetRangeText(c) {
  return { enemy: '敵1人', ally: '自分か味方1人', self: '自分', allEnemies: '敵全員', allAllies: '味方全員', auto: 'HP最高の敵' }[c.target] || '';
}
function showBattleError(msg) {
  battleError = msg;
  clearTimeout(battleErrorTimer);
  battleErrorTimer = setTimeout(() => { battleError = ''; render(); }, 2500);
  render();
}

// 結果の要約（共有文面と結果画像で共通。プレイヤー名は含めない）
function resultInfo() {
  const m = me();
  if (!m || !snap) return { headline: '対戦終了！', sub: '', text: '対戦終了！', outcome: 'draw' };
  const total = snap.players.length;
  if (snap.mode === 'team') {
    const myAlive = snap.players.some(p => p.alive && p.team === m.team);
    const enemyAlive = snap.players.some(p => p.alive && p.team !== m.team);
    const outcome = myAlive && !enemyAlive ? 'win' : !myAlive && enemyAlive ? 'lose' : 'draw';
    const headline = outcome === 'win' ? '勝利！' : outcome === 'lose' ? '敗北…' : '引き分け！';
    return { headline, sub: `チーム戦（${total}人）`, text: `チーム戦（${total}人）で${headline}`, outcome };
  }
  const alive = snap.players.filter(p => p.alive);
  const ranked = snap.players.slice().sort((a, b) => (b.alive - a.alive) || (b.hp - a.hp));
  const rank = ranked.findIndex(p => p.id === m.id) + 1;
  const outcome = alive.length === 1 && alive[0].id === m.id ? 'win'
    : alive.length === 0 ? 'draw' : 'lose';
  const headline = outcome === 'win' ? '勝利！' : outcome === 'draw' ? '引き分け！' : '敗北…';
  const sub = total > 1 && rank > 0 ? `${total}人対戦　${rank}位` : '';
  const text = total > 1 && rank > 0 ? `${total}人対戦で${rank}位、${headline}` : headline;
  return { headline, sub, text, outcome };
}
function resultShareText() {
  return `リアルタイム対戦カードゲーム「ルーンアリーナ」で${resultInfo().text}無料・登録不要で遊べるよ。一緒に対戦しよう！`;
}

// 結果画像（1200×630。フラットな紺＋金、ロゴはホームのロゴ画像そのものを使う）
let resultImageCache = { key: null, url: null, blob: null };
function resultImageKey(info) {
  return `${snap ? snap.code || '' : ''}|${info.headline}|${info.sub}`;
}
async function makeResultImage(info) {
  const W = 1200, H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#010f35';
  ctx.fillRect(0, 0, W, H);
  // 金の細い二重フレーム
  ctx.strokeStyle = '#d9a92f';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.lineWidth = 1;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  // 四隅の菱形（赤・青）
  const diamond = (x, y, s, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.72, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.72, y);
    ctx.closePath(); ctx.fill();
  };
  diamond(28, 28, 16, '#e63950'); diamond(W - 28, 28, 16, '#3a7bd5');
  diamond(28, H - 28, 16, '#3a7bd5'); diamond(W - 28, H - 28, 16, '#e63950');
  // ロゴ（ホーム画面のロゴ画像をそのまま描く）
  const logo = document.querySelector('.title-logo');
  if (logo) {
    try {
      await Promise.race([logo.decode(), new Promise(r => setTimeout(r, 1000))]);
    } catch { /* 読み込み済みならそのまま */ }
    if (logo.naturalWidth > 0) {
      const lw = 440, lh = lw * logo.naturalHeight / logo.naturalWidth;
      ctx.drawImage(logo, (W - lw) / 2, 48, lw, lh);
    }
  }
  ctx.textAlign = 'center';
  // 勝敗
  ctx.fillStyle = info.outcome === 'win' ? '#d9a92f' : '#ffffff';
  ctx.font = '800 118px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
  ctx.fillText(info.headline, W / 2, 468);
  // 順位・モード
  if (info.sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 44px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
    ctx.fillText(info.sub, W / 2, 528);
  }
  // URL
  ctx.fillStyle = '#d9a92f';
  ctx.font = '600 28px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
  ctx.fillText('無料・登録不要　' + SHARE_URL.replace('https://', ''), W / 2, 574);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
async function ensureResultImage(info) {
  const key = resultImageKey(info);
  if (resultImageCache.key === key && resultImageCache.blob) return resultImageCache;
  const blob = await makeResultImage(info);
  if (!blob) return null;
  if (resultImageCache.url) URL.revokeObjectURL(resultImageCache.url);
  resultImageCache = { key, blob, url: URL.createObjectURL(blob) };
  return resultImageCache;
}
async function shareResultImage() {
  const info = resultInfo();
  const cached = await ensureResultImage(info);
  if (!cached) { showShareToast('結果画像を作れませんでした'); return; }
  const file = new File([cached.blob], 'rune-arena-result.png', { type: 'image/png' });
  const full = `${resultShareText()}\n${SHARE_URL}`;
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: 'ルーンアリーナ', text: full, files: [file] });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // ユーザーが共有をやめた
      // ファイル共有が使えない環境はダウンロードへ
    }
  }
  const a = document.createElement('a');
  a.href = cached.url;
  a.download = 'rune-arena-result.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  showShareToast('結果画像を保存しました');
}
function renderFinish() {
  const overlay = $('finish-overlay');
  if (snap.status !== 'finished') { overlay.classList.add('hidden'); overlay.innerHTML = ''; return; }
  if (snap.kind === 'tutorial') {
    overlay.innerHTML = `<div class="finish-box">
      <h2>${icon('trophy', 26)} チュートリアル完了！</h2>
      <p class="tutorial-done-text">基本は覚えました。あとは実戦です。ランダムマッチで他のプレイヤーと戦うか、CPUと練習しましょう。</p>
      ${lastRewardAmount > 0 ? `<p class="reward-line">${runeMark(18)} ルーン +${lastRewardAmount}（残高 ${myRunes}）</p>` : ''}
      <div class="finish-btns">
        <button class="big-btn" id="btn-tut-match" type="button">${icon('users', 20)}ランダムマッチへ</button>
        <button class="big-btn sub" id="btn-tut-cpu" type="button">${icon('bot', 20)}CPUと対戦</button>
        <button class="big-btn sub" id="btn-tut-home" type="button">ホームに戻る</button>
      </div>
    </div>`;
    overlay.classList.remove('hidden');
    $('btn-tut-match').onclick = async () => { await leaveGame(); $('btn-match').click(); };
    $('btn-tut-cpu').onclick = async () => { await leaveGame(); $('btn-cpu').click(); };
    $('btn-tut-home').onclick = leaveGame;
    return;
  }
  const m = me();
  const isHost = m && snap.hostId === m.id;
  const ranked = snap.players.slice().sort((a, b) => (b.alive - a.alive) || (b.hp - a.hp));
  overlay.innerHTML = `<div class="finish-box">
    <h2>${icon('trophy', 26)} ${esc(snap.winnerText || '終了')}</h2>
    ${lastRewardAmount > 0 ? `<p class="reward-line">${runeMark(18)} ルーン +${lastRewardAmount}（残高 ${myRunes}）</p>` : ''}
    ${lastExpAmount > 0 ? `<p class="reward-line exp-line">EXP +${lastExpAmount}（Lv.${myLevel} ${myExp}/${expToNextLevel(myLevel)}）</p>` : ''}
    ${lastLevelUps > 0 ? `<p class="reward-line levelup-line">レベルアップ！ Lv.${myLevel}（ルーン +${lastLevelUps * 10}）</p>` : ''}
    ${ranked.map((p, i) => `<div class="rank-row">
      <span class="rank-num">${i === 0 ? `<span style="color:var(--accent)">${icon('crown', 18)}</span>` : i + 1}</span>
      <span class="color-dot" style="background:${avatarColor(p)}"></span>
      <span class="rname">${esc(p.name)}${p.id === snap.myId ? '（自分）' : ''}</span>
      ${snap.mode === 'team' ? `<span class="team-badge ${p.team === 0 ? 'red' : 'blue'}">${p.team === 0 ? '赤' : '青'}</span>` : ''}
      <span class="rmeta">${p.alive ? `HP ${p.hp}` : '脱落'}</span>
    </div>`).join('')}
    <img class="result-image-preview" id="result-image-preview" alt="結果画像">
    <div class="finish-btns">
      ${isHost ? '<button class="big-btn" id="btn-rematch" type="button">もう一度対戦</button>' : '<p class="waiting-note">ホストの再戦を待っています…</p>'}
      <button class="big-btn sub" id="btn-share-result-image" type="button">${icon('share', 20)}結果画像を共有する</button>
      <button class="big-btn sub" id="btn-share-result" type="button">${icon('share', 20)}結果を共有する</button>
      <button class="big-btn sub" id="btn-leave2" type="button">ホームに戻る</button>
    </div>
  </div>`;
  overlay.classList.remove('hidden');
  const r = $('btn-rematch'); if (r) r.onclick = () => doAction('rematch');
  $('btn-share-result-image').onclick = () => shareResultImage();
  $('btn-share-result').onclick = () => shareGame(resultShareText());
  // 結果画像プレビュー（生成済みなら即表示、なければ作って差し込む）
  const info = resultInfo();
  const preview = $('result-image-preview');
  if (resultImageCache.key === resultImageKey(info) && resultImageCache.url) {
    preview.src = resultImageCache.url;
  } else {
    ensureResultImage(info).then((cached) => {
      const el = $('result-image-preview');
      if (cached && el) el.src = cached.url;
    });
  }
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
// 空き場所タップで選択と狙いを解除
$('screen-battle').addEventListener('pointerdown', (e) => {
  if (e.target.closest('[data-card],[data-player],button,#selection-status,#artifact-bar')) return;
  if (selectedCardUid != null || lockedTargetId != null || artifactAim) {
    selectedCardUid = null;
    lockedTargetId = null;
    artifactAim = false;
    render();
  }
});
let firingQueuedUid = null;
async function fireAtLockedTarget(card, target) {
  if (firingQueuedUid === card.uid) return;
  firingQueuedUid = card.uid;
  const cardUid = card.uid;
  const targetId = target.id;
  selectedCardUid = null;
  lockedTargetId = null;
  render();
  const e = await doAction('play', { cardUid, targetId });
  firingQueuedUid = null;
  if (e) {
    // 対象がまだ有効なら選択と狙いを戻す
    const t = snap && snap.players.find(p => p.id === targetId);
    selectedCardUid = cardUid;
    if (t && t.alive) lockedTargetId = targetId;
    render();
    showBattleError(e);
  }
}
// 先に相手を選んでカードも選んだ状態でゲージが溜まったら、そのまま発動する
function maybeFireQueuedIntent() {
  if (!snap || snap.status !== 'playing' || !gaugeFull()) return;
  const card = selectedCard();
  const target = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
  if (card && target && validTarget(card, target)) { fireAtLockedTarget(card, target); return; }
  if (card && ['self', 'allEnemies', 'allAllies', 'auto'].includes(card.target)) {
    const cardUid = card.uid;
    selectedCardUid = null;
    render();
    doAction('play', { cardUid }).then(e => { if (e) showBattleError(e); });
  }
}
async function onCardTap(uid) {
  const card = snap.myHand.find(c => c && c.uid === uid);
  const m = me();
  if (!card || snap.status !== 'playing' || !m || !m.alive) return;
  const locked = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
  const lockedValid = locked && validTarget(card, locked);
  if (selectedCardUid === uid) {
    // 選択済みカードをもう一度タップ: 狙いが有効でゲージ満タンなら発動、それ以外は選択解除（狙いは残す）
    if (lockedValid && gaugeFull()) { fireAtLockedTarget(card, locked); return; }
    if (['self', 'allEnemies', 'allAllies', 'auto'].includes(card.target) && gaugeFull()) {
      selectedCardUid = null;
      render();
      const e = await doAction('play', { cardUid: uid });
      if (e) { selectedCardUid = uid; render(); showBattleError(e); }
      return;
    }
    selectedCardUid = null;
    render();
    return;
  }
  if (card.type === 'armor') {
    selectedCardUid = null;
    render();
    const e = await doAction('defend', { cardUid: uid });
    if (e) { selectedCardUid = uid; render(); showBattleError(e); }
    return;
  }
  if (!gaugeFull()) {
    // 狙いは消さない。対象が有効なら満タン時に自動発動する予約状態になる
    selectedCardUid = uid;
    if (locked && !lockedValid && ['enemy', 'ally'].includes(card.target)) lockedTargetId = null;
    render();
    if (!lockedValid) showBattleError('行動ゲージが溜まっていません');
    return;
  }
  if (['self', 'allEnemies', 'allAllies', 'auto'].includes(card.target)) {
    selectedCardUid = null;
    render();
    const e = await doAction('play', { cardUid: uid });
    if (e) { selectedCardUid = uid; render(); showBattleError(e); }
    return;
  }
  if (lockedValid) { fireAtLockedTarget(card, locked); return; }
  // 狙いがこのカードに無効なら通常の対象選択へ（有効な対象がハイライトされる）
  if (locked) lockedTargetId = null;
  selectedCardUid = uid;
  render();
}
async function onPlayerTap(playerId) {
  const m = me();
  if (snap.status !== 'playing' || !m || !m.alive) return;
  if (artifactAim) {
    const t = snap.players.find(p => p.id === playerId);
    if (t && t.alive && isEnemy(t)) {
      artifactAim = false;
      const e = await doAction('artifact', { targetId: playerId });
      if (e) showBattleError(e);
      render();
    }
    return;
  }
  const card = selectedCard();
  const target = snap.players.find(p => p.id === playerId);
  if (!target || !target.alive) {
    if (lockedTargetId === playerId) { lockedTargetId = null; render(); }
    return;
  }
  if (card && validTarget(card, target)) {
    if (gaugeFull()) { fireAtLockedTarget(card, target); return; }
    // ゲージ待ちの間は狙いとして保持し、満タンで自動発動する
    lockedTargetId = playerId;
    render();
    return;
  }
  lockedTargetId = lockedTargetId === playerId ? null : playerId;
  render();
}
// 時刻表示はrequestAnimationFrameで細かく更新し、値が変わった要素だけDOMを触る。
// 全体再構築はゲージ満タン遷移とラベル/フラッシュ期限切れの時だけ。
let renderedEstFull = false;
let timeLoopRunning = false;
function setTextIfChanged(el, value) {
  if (el && el.textContent !== value) el.textContent = value;
}
function setWidthIfChanged(el, ratio) {
  if (!el) return;
  const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 1000) / 10;
  const value = `${pct}%`;
  if (el.dataset.lastWidth !== value) { el.dataset.lastWidth = value; el.style.width = value; }
}
function updateTimeElements() {
  if (!snap || snap.status !== 'playing') return;
  const now = displayNowMs();
  const m = me();
  const estFull = m && m.alive ? estimatedGauge(m) >= 1 : false;
  let needRender = estFull !== renderedEstFull && !!m && m.alive;
  const nowMs = Date.now();
  for (const [pid, arr] of floatLabels) {
    const kept = arr.filter(l => l.until > nowMs);
    if (kept.length !== arr.length) { floatLabels.set(pid, kept); needRender = true; }
  }
  for (const [pid, until] of flashUntil) {
    if (until <= nowMs) { flashUntil.delete(pid); needRender = true; }
  }
  if (needRender) {
    const wasFull = renderedEstFull;
    renderedEstFull = estFull;
    render(true);
    if (estFull && !wasFull) maybeFireQueuedIntent();
    return;
  }
  renderedEstFull = estFull;

  if (battleStartedAt) {
    const elapsed = Math.max(0, Math.floor((now - battleStartedAt) / 1000));
    setTextIfChanged(document.querySelector('[data-elapsed]'),
      `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`);
  }
  const bars = new Map([...document.querySelectorAll('[data-gauge-bar]')].map(el => [el.dataset.gaugeBar, el]));
  const wraps = new Map([...document.querySelectorAll('[data-gauge-wrap]')].map(el => [el.dataset.gaugeWrap, el]));
  const texts = new Map([...document.querySelectorAll('[data-gauge-text]')].map(el => [el.dataset.gaugeText, el]));
  for (const p of snap.players) {
    const est = estimatedGauge(p);
    setWidthIfChanged(bars.get(p.id), p.alive ? est : 0);
    const wrap = wraps.get(p.id);
    if (wrap) wrap.classList.toggle('full', p.alive && est >= 1);
    const text = texts.get(p.id);
    if (text) {
      setTextIfChanged(text, !p.alive ? '—' : p.frozen ? '凍結中' : est >= 1 ? '行動可' : `あと${gaugeRemainSec(p, est)}秒`);
      text.classList.toggle('full', est >= 1 && p.alive);
    }
  }
  if (m) {
    const est = estimatedGauge(m);
    setWidthIfChanged(document.querySelector('[data-my-gauge-bar]'), m.alive ? est : 0);
    const myWrap = document.querySelector('[data-my-gauge-wrap]');
    if (myWrap) myWrap.classList.toggle('full', m.alive && est >= 1);
    const myText = document.querySelector('[data-my-gauge-text]');
    if (myText) {
      setTextIfChanged(myText, !m.alive ? '脱落' : m.frozen ? '凍結中…' : est >= 1 ? '行動可能！' : `行動まで${gaugeRemainSec(m, est)}秒`);
      myText.classList.toggle('full', est >= 1 && m.alive);
    }
    if (m.alive && !m.frozen && est < 1) {
      setTextIfChanged(document.querySelector('[data-selection-gauge]'),
        `行動まで${gaugeRemainSec(m, est)}秒`);
    }
  }
  const cdBtn = document.querySelector('[data-artifact-cd]');
  if (cdBtn) {
    const cd = artifactCooldownSec();
    if (cd <= 0) render(true); // クールダウン明けで「使う」ボタンへ
    else setTextIfChanged(cdBtn, `あと${cd}秒`);
  }
  const spyInfo = document.querySelector('[data-spy-info]');
  if (spyInfo && snap.myArtifact && snap.myArtifact.spy) {
    const sec = Math.max(0, Math.ceil((snap.myArtifact.spy.until - now) / 1000));
    if (sec <= 0) render(true);
    else if (!spyInfo.textContent.includes(`あと${sec}秒`)) render(true);
  }
  for (const el of document.querySelectorAll('[data-ambush-chip]')) {
    const target = snap.players.find(p => p.id === el.dataset.ambushChip);
    if (target && target.ambushUntil) {
      const sec = Math.max(0, Math.ceil((target.ambushUntil - now) / 1000));
      setTextIfChanged(el, `不意打ち${sec}秒`);
    }
  }
  for (const el of document.querySelectorAll('[data-god-chip]')) {
    const target = snap.players.find(p => p.id === el.dataset.godChip);
    if (target && target.godUntil) {
      const sec = Math.max(0, Math.ceil((target.godUntil - now) / 1000));
      setTextIfChanged(el, `唯一神${sec}秒`);
    }
  }
  for (const [attr, field, label] of [['data-frenzy-chip', 'frenzyUntil', '狂乱'], ['data-wound-chip', 'woundUntil', '古傷']]) {
    for (const el of document.querySelectorAll(`[${attr}]`)) {
      const target = snap.players.find(p => p.id === el.getAttribute(attr));
      if (target && target[field]) {
        const sec = Math.max(0, Math.ceil((target[field] - now) / 1000));
        setTextIfChanged(el, `${label}${sec}秒`);
      }
    }
  }
  const incomingSecs = new Map([...document.querySelectorAll('[data-incoming-sec]')]
    .map(el => [el.dataset.incomingSec, el]));
  for (const a of snap.pending) {
    const sec = Math.max(0, (a.impactAt - now) / 1000);
    const incEl = incomingSecs.get(String(a.id));
    if (incEl) setTextIfChanged(incEl, incEl.dataset.incomingFormat === 'short'
      ? `${sec.toFixed(1)}秒` : `あと${sec.toFixed(1)}秒`);
  }
}
function kickTimeLoop() {
  if (timeLoopRunning || document.hidden || !snap || snap.status !== 'playing') return;
  timeLoopRunning = true;
  requestAnimationFrame(() => {
    timeLoopRunning = false;
    if (!snap || snap.status !== 'playing' || document.hidden) return;
    updateTimeElements();
    kickTimeLoop();
  });
}

// ---------------------------------------------------------------- PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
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
