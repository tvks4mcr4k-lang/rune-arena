'use strict';
/* スモークテスト: サーバーを起動し、静的配信と対戦フロー（作成→参加→開始→攻撃→防御重ねがけ→着弾）を検証する。
 * 実行: npm test
 */
const { spawn } = require('child_process');
const path = require('path');

const PORT = 3456;
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  ok - ${name}`); }
  else { failed++; console.log(`  NG - ${name}${extra ? ' : ' + extra : ''}`); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function req(method, p, body, token) {
  const res = await fetch(BASE + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-player-token': token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* text */ }
  return { status: res.status, headers: res.headers, text, json };
}

async function main() {
  const server = spawn('node', [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', d => { serverLog += d; });
  server.stderr.on('data', d => { serverLog += d; });
  try {
    // 起動待ち
    for (let i = 0; i < 50; i++) {
      try { const r = await req('GET', '/healthz'); if (r.status === 200) break; } catch { /* retry */ }
      await sleep(200);
    }

    console.log('[静的配信 / PWA]');
    const top = await req('GET', '/');
    check('トップページ 200', top.status === 200);
    check('トップ Content-Type html', /text\/html/.test(top.headers.get('content-type') || ''));
    check('manifestリンクあり', top.text.includes('rel="manifest"'));
    check('apple-touch-iconあり', top.text.includes('apple-touch-icon'));
    check('iOSメタタグあり', top.text.includes('apple-mobile-web-app-capable'));
    check('戦況ボードが無い', !top.text.includes('id="board"') && !top.text.includes('戦況ボード'));
    check('バトル配置は敵→選択行→手札',
      top.text.indexOf('id="enemies"') < top.text.indexOf('id="selection-status"') &&
      top.text.indexOf('id="selection-status"') < top.text.indexOf('id="hand"'));
    check('アセット参照がv14', top.text.includes('/style.css?v=14') && top.text.includes('/app.js?v=14'));
    check('遊び方の数値が新しい', top.text.includes('約7.5秒') && top.text.includes('約4秒後に着弾') &&
      top.text.includes('不意打ち') && !top.text.includes('9.5秒'));

    const man = await req('GET', '/manifest.webmanifest');
    check('manifest 200', man.status === 200);
    check('manifest Content-Type', /application\/manifest\+json/.test(man.headers.get('content-type') || ''));
    check('manifest name', man.json && man.json.name === 'ルーンアリーナ');
    check('manifest display standalone', man.json && man.json.display === 'standalone');
    check('manifest アイコン3種', man.json && man.json.icons.length === 3 &&
      man.json.icons.some(i => i.sizes === '192x192') &&
      man.json.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));

    const sw = await req('GET', '/sw.js');
    check('sw.js 200', sw.status === 200);
    check('sw.js Content-Type javascript', /javascript/.test(sw.headers.get('content-type') || ''));
    check('sw.js は /api/ をキャッシュしない', sw.text.includes("startsWith('/api/')"));
    check('sw.js バージョン付きキャッシュ', sw.text.includes("rune-arena-v14") && sw.text.includes('?v=14'));

    const appJs = await req('GET', '/app.js?v=14');
    check('カード一覧に不意打ちと新数値', appJs.text.includes('不意打ち') && appJs.text.includes('障壁6') &&
      appJs.text.includes('4秒止める') && !appJs.text.includes('障壁10') && !appJs.text.includes('6秒止める'));
    check('遊び方に結界1発破壊の説明', top.text.includes('1発で壊れます'));
    check('遊び方に隠しカードが載っていない', !top.text.includes('全知全能') && !top.text.includes('唯一神'));
    const catalogText = appJs.text.slice(appJs.text.indexOf('const CATALOG'), appJs.text.indexOf('];', appJs.text.indexOf('const CATALOG')));
    check('カード一覧に隠しカードが載っていない', catalogText.length > 0 && !catalogText.includes('x01') && !catalogText.includes('全知全能'));
    check('カード一覧の結界説明が1発破壊', catalogText.includes('1発を最大6まで肩代わりして壊れる'));

    for (const icon of ['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png']) {
      const r = await fetch(BASE + icon);
      const buf = Buffer.from(await r.arrayBuffer());
      check(`${icon} PNG配信`, r.status === 200 && /image\/png/.test(r.headers.get('content-type') || '') &&
        buf[0] === 0x89 && buf[1] === 0x50);
    }

    console.log('[CPU対戦]');
    const cpu = await req('POST', '/api/create', { kind: 'cpu-solo', name: 'テスター', icon: '🐉', cpuCount: 3 });
    check('CPU個人戦が即開始', cpu.status === 200 && cpu.json.snapshot.status === 'playing' &&
      cpu.json.snapshot.players.length === 4);
    check('アイコンがスナップショットに含まれる',
      cpu.json.snapshot.players.find(p => p.id === cpu.json.playerId).icon === '🐉');
    check('CPUのアイコンはnull',
      cpu.json.snapshot.players.filter(p => p.isCpu).every(p => p.icon === null));
    const badIcon = await req('POST', '/api/create', { kind: 'cpu-solo', name: '悪意', icon: '<script>alert(1)</script>', cpuCount: 1 });
    check('許可リスト外のアイコンは弾かれる',
      badIcon.json.snapshot.players.find(p => p.id === badIcon.json.playerId).icon === null);
    check('手札10枚', cpu.json.snapshot.myHand.length === 10);
    const POOL13 = ['w01', 'w02', 'w03', 'a01', 'a02', 'h01', 'h02', 'h03', 'm01', 'm02', 'm03', 'm04', 'm05'];
    // 隠しカード（x01）は0.05%で混ざり得るため許容する
    check('手札は13種＋隠しのみ', cpu.json.snapshot.myHand.every(c => POOL13.includes(c.id) || c.id === 'x01'));
    check('カードに属性フィールドが無い', cpu.json.snapshot.myHand.every(c => !('element' in c)));
    check('プレイヤーに火傷・強化が無い',
      cpu.json.snapshot.players.every(pl => !('burn' in pl) && !('buff' in pl)));

    console.log('[写真アイコン]');
    const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const photoRoom = await req('POST', '/api/create', { kind: 'room', mode: 'solo', name: '写真家', icon: '🐉', photo: PNG_1PX });
    const photoMe = photoRoom.json.snapshot.players.find(p => p.id === photoRoom.json.playerId);
    check('写真アイコンが参照URLで入る', photoRoom.status === 200 && /^\/api\/avatar\/[a-f0-9]{32}$/.test(photoMe.photo || ''));
    check('スナップショットに写真データ本体が入らない', !JSON.stringify(photoRoom.json.snapshot).includes('data:image'));
    const avatarRes = await fetch(BASE + photoMe.photo);
    const avatarBuf = Buffer.from(await avatarRes.arrayBuffer());
    check('アバター取得口で画像が返る', avatarRes.status === 200 &&
      /image\/png/.test(avatarRes.headers.get('content-type') || '') &&
      avatarBuf[0] === 0x89 && avatarBuf[1] === 0x50);
    check('アバターはimmutableキャッシュ', /immutable/.test(avatarRes.headers.get('cache-control') || ''));
    const photoGuest = await req('POST', '/api/join', { code: photoRoom.json.code, name: '客人', photo: PNG_1PX });
    check('参加者からも写真参照が見える',
      photoGuest.json.snapshot.players.find(p => p.id === photoRoom.json.playerId).photo === photoMe.photo);
    const cleared = await req('POST', '/api/action',
      { code: photoRoom.json.code, action: 'setProfile', name: '客人', icon: '🦊', photo: null }, photoGuest.json.token);
    check('setProfileで写真を解除できる',
      cleared.json.snapshot.players.find(p => p.id === photoGuest.json.playerId).photo === null);
    const badPhoto = await req('POST', '/api/create',
      { kind: 'cpu-solo', name: '悪意', photo: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', cpuCount: 1 });
    check('許可外MIMEの写真は弾かれる',
      badPhoto.json.snapshot.players.find(p => p.id === badPhoto.json.playerId).photo === null);
    const fakePhoto = await req('POST', '/api/create',
      { kind: 'cpu-solo', name: '悪意', photo: 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64'), cpuCount: 1 });
    check('中身が画像でない写真は弾かれる',
      fakePhoto.json.snapshot.players.find(p => p.id === fakePhoto.json.playerId).photo === null);
    const bigPhoto = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(61 * 1024)]).toString('base64');
    const bigRes = await req('POST', '/api/create', { kind: 'cpu-solo', name: '大容量', photo: bigPhoto, cpuCount: 1 });
    check('サイズ超過の写真は弾かれる', bigRes.status === 200 &&
      bigRes.json.snapshot.players.find(p => p.id === bigRes.json.playerId).photo === null);
    const noAvatar = await req('GET', '/api/avatar/' + '0'.repeat(32));
    check('存在しないアバターは404', noAvatar.status === 404);
    const team = await req('POST', '/api/create', { kind: 'cpu-team', name: 'テスター', teamSize: 4 });
    check('CPUチーム戦4対4', team.status === 200 && team.json.snapshot.players.length === 8 &&
      team.json.snapshot.players.filter(p => p.team === 0).length === 4);

    console.log('[オンライン対戦フロー]');
    // 攻撃側に武器、防御側に防具2枚以上ある配札になるまで作り直す
    let host, guest, weapon, armors;
    for (let attempt = 0; attempt < 30; attempt++) {
      const room = await req('POST', '/api/create', { kind: 'room', mode: 'solo', name: 'ホスト', icon: '👑' });
      const code = room.json.code;
      check('ルームコード4文字', attempt > 0 || /^[A-Z0-9]{4}$/.test(code));
      if (attempt === 0) check('ルーム作成できる', room.status === 200 && room.json.snapshot.status === 'waiting');
      const joined = await req('POST', '/api/join', { code, name: 'ゲスト', icon: '🦊' });
      if (attempt === 0) {
        check('参加できる', joined.status === 200 && joined.json.snapshot.players.length === 2);
        check('ホストとゲストのアイコンが見える',
          joined.json.snapshot.players.find(p => p.id === room.json.playerId).icon === '👑' &&
          joined.json.snapshot.players.find(p => p.id === joined.json.playerId).icon === '🦊');
        const prof = await req('POST', '/api/action',
          { code, action: 'setProfile', name: 'ゲスト改', icon: '⭐' }, joined.json.token);
        const gp = prof.json.snapshot.players.find(p => p.id === joined.json.playerId);
        check('開始前に名前とアイコンを変更できる', prof.status === 200 && gp.name === 'ゲスト改' && gp.icon === '⭐');
        await req('POST', '/api/action', { code, action: 'setProfile', name: 'ゲスト', icon: '🦊' }, joined.json.token);
      }
      const started = await req('POST', '/api/action', { code, action: 'start' }, room.json.token);
      if (attempt === 0) check('ホストが開始できる', started.status === 200 && started.json.snapshot.status === 'playing');
      host = { code, token: room.json.token, id: room.json.playerId, snap: started.json.snapshot };
      const guestState = await req('GET', `/api/state?code=${code}`, null, joined.json.token);
      guest = { token: joined.json.token, id: joined.json.playerId, snap: guestState.json.snapshot };
      weapon = host.snap.myHand.filter(c => c.type === 'weapon' && c.target === 'enemy')
        .sort((a, b) => b.power - a.power)[0];
      armors = guest.snap.myHand.filter(c => c.type === 'armor').sort((a, b) => a.power - b.power);
      // 1枚目で完全防御になると2枚目を重ねられないため、その組み合わせは避ける
      if (weapon && armors.length >= 2 && armors[0].power < weapon.power) break;
      await req('POST', '/api/action', { code, action: 'leave' }, host.token);
      host = null;
    }
    check('武器と防具2枚以上の配札を用意', !!host);
    if (!host) throw new Error('配札条件を満たせませんでした');

    // 認証と手札秘匿
    const noAuth = await req('GET', `/api/state?code=${host.code}`);
    check('トークンなしは401', noAuth.status === 401);
    check('他人の手札はスナップショットに無い',
      host.snap.players.every(p => !('hand' in p) && !('token' in p)));

    // ゲージ満タン待ち（最大約10秒）
    let snap = host.snap;
    for (let i = 0; i < 60; i++) {
      const me = snap.players.find(p => p.id === host.id);
      if (me.gauge >= 1) break;
      await sleep(250);
      snap = (await req('GET', `/api/state?code=${host.code}`, null, host.token)).json.snapshot;
    }
    check('行動ゲージが満タンになる', snap.players.find(p => p.id === host.id).gauge >= 1);
    weapon = snap.myHand.filter(c => c.type === 'weapon' && c.target === 'enemy')
      .sort((a, b) => b.power - a.power)[0];

    // 攻撃
    const atk = await req('POST', '/api/action',
      { code: host.code, action: 'play', cardUid: weapon.uid, targetId: guest.id }, host.token);
    check('攻撃カード使用', atk.status === 200 && atk.json.snapshot.pending.length === 1);
    const pending = atk.json.snapshot.pending[0];
    check('迫る攻撃に属性が無い', !('element' in pending));
    check('着弾まで約4秒', pending.impactAt - atk.json.snapshot.serverTime > 3000 &&
      pending.impactAt - atk.json.snapshot.serverTime <= 4000);
    check('手札が補充される', atk.json.snapshot.myHand.length === 10);

    // 防御を2枚重ねる
    const guestSnap = (await req('GET', `/api/state?code=${host.code}`, null, guest.token)).json.snapshot;
    armors = guestSnap.myHand.filter(c => c.type === 'armor').sort((a, b) => a.power - b.power);
    const d1 = await req('POST', '/api/action', { code: host.code, action: 'defend', cardUid: armors[0].uid }, guest.token);
    check('防具1枚目', d1.status === 200 && d1.json.snapshot.pending[0].defenseCount === 1);
    const d2 = await req('POST', '/api/action', { code: host.code, action: 'defend', cardUid: armors[1].uid }, guest.token);
    const p2 = d2.json.snapshot.pending[0];
    check('防具2枚重ねがけ', d2.status === 200 && p2.defenseCount === 2);
    check('軽減が合計される', p2.reduction === armors[0].power + armors[1].power);
    const expected = Math.max(0, weapon.power - p2.reduction);
    check('予想ダメージが正しい', p2.expected === expected, `expected=${p2.expected} calc=${expected}`);

    // 着弾待ち
    await sleep(4400);
    const after = (await req('GET', `/api/state?code=${host.code}`, null, guest.token)).json.snapshot;
    const guestAfter = after.players.find(p => p.id === guest.id);
    check('着弾してダメージ反映', after.pending.length === 0 && guestAfter.hp === 40 - expected,
      `hp=${guestAfter.hp} expectedDmg=${expected}`);

    console.log('[バランス・不意打ち（ユニット）]');
    const eng = require('../server.js');
    check('行動間隔7.5秒・着弾4秒', eng.GAUGE_MS === 7500 && eng.IMPACT_MS === 4000);
    check('凍結4秒・結界は障壁6',
      eng.FREEZE_MS === 4000 && eng.CARDS.find(c => c.id === 'm04').power === 6);
    const byType = {};
    for (const c of eng.CARDS) byType[c.type] = (byType[c.type] || 0) + c.weight;
    check('カテゴリ比 武器35/防具30/回復15/奇跡20',
      byType.weapon === 70 && byType.armor === 60 && byType.heal === 30 && byType.miracle === 40,
      JSON.stringify(byType));
    check('奇跡5種が等しい出現率',
      eng.CARDS.filter(c => c.type === 'miracle').every(c => c.weight === 8));

    // 3人戦を組み立てて手札とゲージを直接仕込む
    const g = eng.createGame('solo');
    const pA = eng.makePlayer('A', false, null);
    const pB = eng.makePlayer('B', false, null);
    const pC = eng.makePlayer('C', false, null);
    g.players.push(pA, pB, pC); g.hostId = pA.id;
    eng.startBattle(g);
    let uidSeq = 900000;
    const give = (p, defId) => { const card = { uid: uidSeq++, defId }; p.hand[0] = card; return card; };
    const ready = (p, now) => { p.gaugeMs = eng.GAUGE_MS; p.gaugeUpdatedAt = now; p.frozenUntil = 0; };
    const t0 = Date.now();

    // 不意打ち付与 → 攻撃の着弾が0.8秒になる
    ready(pA, t0);
    const amb = give(pA, 'm05');
    check('不意打ちを使える', eng.playCard(g, pA, amb.uid, pB.id, t0) === null);
    check('不意打ちは15秒持続', Math.abs(pB.ambushUntil - (t0 + 15000)) < 50);
    const snapAmb = eng.snapshot(g, pA);
    check('スナップショットに不意打ち期限が入る',
      snapAmb.players.find(p => p.id === pB.id).ambushUntil === pB.ambushUntil);
    // 重ねがけは残り時間を更新するだけ
    eng.applyStatus(g, pB, 'ambush', t0 + 10000);
    check('重ねがけで残り時間が15秒に更新', pB.ambushUntil === t0 + 25000);
    ready(pA, t0 + 10000);
    const sword = give(pA, 'w01');
    check('不意打ち相手への攻撃', eng.playCard(g, pA, sword.uid, pB.id, t0 + 10000) === null);
    const fastAtk = g.pending.find(x => x.targetId === pB.id);
    check('着弾が0.8秒に短縮', fastAtk && fastAtk.impactAt - (t0 + 10000) === 800 && fastAtk.fast === true,
      fastAtk && String(fastAtk.impactAt - (t0 + 10000)));

    // 全体攻撃（嵐）でも不意打ち対象だけ速い
    g.pending = [];
    ready(pA, t0 + 11000);
    const storm = give(pA, 'w03');
    check('全体攻撃を使える', eng.playCard(g, pA, storm.uid, null, t0 + 11000) === null);
    const toB = g.pending.find(x => x.targetId === pB.id);
    const toC = g.pending.find(x => x.targetId === pC.id);
    check('嵐: 不意打ち対象は0.8秒・他は4秒',
      toB && toC && toB.impactAt - (t0 + 11000) === 800 && toC.impactAt - (t0 + 11000) === 4000);

    // 浄化で解除され、以降の攻撃は通常の4秒に戻る
    ready(pB, t0 + 12000);
    const cleanse = give(pB, 'm03');
    check('浄化を使える', eng.playCard(g, pB, cleanse.uid, pB.id, t0 + 12000) === null);
    check('浄化で不意打ち解除', pB.ambushUntil === 0);
    g.pending = [];
    ready(pA, t0 + 13000);
    const sword2 = give(pA, 'w01');
    eng.playCard(g, pA, sword2.uid, pB.id, t0 + 13000);
    check('解除後の着弾は4秒', g.pending[0] && g.pending[0].impactAt - (t0 + 13000) === 4000);

    // 凍結は4秒
    eng.applyStatus(g, pC, 'freeze', t0 + 14000);
    check('凍結は4秒停止', pC.frozenUntil === t0 + 18000);

    console.log('[隠しカード「全知全能」・唯一神・結界1発破壊（ユニット）]');
    check('全知全能は隠し定義・威力35',
      (() => { const c = eng.CARDS.find(x => x.id === 'x01'); return c && c.hidden === true && c.power === 35 && c.weight === 0; })());
    check('唯一神20秒・間隔ペナルティ12秒・確率0.05%',
      eng.GOD_MS === 20000 && eng.GOD_GAUGE_MS === 12000 && eng.OMNISCIENT_CHANCE === 0.0005);
    // 抽選ロジック: 0.05%未満で隠し、それ以外は従来13種のウェイト抽選
    const origRandom = Math.random;
    let seq = [0.0004];
    Math.random = () => (seq.length ? seq.shift() : 0.5);
    check('抽選: 0.04%の目で全知全能', eng.drawCardDef().id === 'x01');
    seq = [0.0006, 0];
    check('抽選: 0.06%の目では通常カード', eng.drawCardDef().id === 'w01');
    seq = [0.0005, 0.999];
    check('抽選: ちょうど0.05%は通常側（末尾の奇跡）', eng.drawCardDef().id === 'm05');
    Math.random = origRandom;
    let godDraws = 0;
    const DRAWS = 200000;
    for (let i = 0; i < DRAWS; i++) if (eng.drawCardDef().id === 'x01') godDraws++;
    check('抽選率が約0.05%（20万回）', godDraws >= 40 && godDraws <= 180, `god=${godDraws}/${DRAWS}`);

    const g2 = eng.createGame('solo');
    const pD = eng.makePlayer('D', false, null);
    const pE = eng.makePlayer('E', false, null);
    const pF = eng.makePlayer('F', false, null);
    g2.players.push(pD, pE, pF); g2.hostId = pD.id;
    eng.startBattle(g2);
    const T = Date.now();
    const resetP = (p) => { p.hp = 40; p.alive = true; p.shield = 0; p.godUntil = 0; p.poisonUntil = 0; };

    // 結界: 攻撃1発で全て壊れる（吸収しきれても残らない）
    resetP(pE); pE.shield = 6;
    eng.applyDamage(g2, pE, 8, { now: T, source: 'attack' });
    check('結界: 威力8を6吸収し余り2がHPへ・障壁消滅', pE.hp === 38 && pE.shield === 0);
    resetP(pE); pE.shield = 12;
    eng.applyDamage(g2, pE, 5, { now: T, source: 'attack' });
    check('結界: 吸収しきれても障壁は全て壊れる', pE.hp === 40 && pE.shield === 0);
    // 毒は障壁を消費・破壊しない
    resetP(pE); pE.shield = 6;
    eng.applyDamage(g2, pE, 2, { now: T, source: 'poison' });
    check('毒は障壁を壊さずHPへ通る', pE.hp === 38 && pE.shield === 6);

    // 全知全能: 即時・防御不能35（結界無視で障壁は壊れない）＋唯一神付与＋間隔12秒
    resetP(pD); resetP(pE); pE.shield = 6;
    ready(pD, T);
    const godCard = give(pD, 'x01');
    const pendingBefore = g2.pending.length;
    check('全知全能を使える', eng.playCard(g2, pD, godCard.uid, pE.id, T) === null);
    check('防御不能35が即時に入る（着弾待ちなし）', pE.hp === 5 && g2.pending.length === pendingBefore);
    check('全知全能は結界を無視し障壁を壊さない', pE.shield === 6);
    check('使用者に唯一神20秒', pD.godUntil === T + 20000);
    check('使用後の行動間隔は12秒', pD.gaugeIntervalMs === 12000);
    const snapGod = eng.snapshot(g2, pD);
    check('スナップショットに唯一神期限と間隔が入る',
      snapGod.players.find(p => p.id === pD.id).godUntil === pD.godUntil &&
      snapGod.players.find(p => p.id === pD.id).gaugeIntervalMs === 12000);
    // ゲージ表示の割合は12秒基準（6000msで約半分）
    pD.gaugeMs = 6000; pD.gaugeUpdatedAt = Date.now();
    const snapGauge = eng.snapshot(g2, pD);
    const gaugeRatio = snapGauge.players.find(p => p.id === pD.id).gauge;
    check('ゲージ割合が12秒間隔基準', gaugeRatio > 0.49 && gaugeRatio < 0.52, `ratio=${gaugeRatio}`);
    // 7.5秒では溜まらず、12秒で行動可能（唯一神が切れても間隔は戻らない）
    pD.gaugeMs = 0; pD.gaugeUpdatedAt = T;
    check('間隔12秒: 7.5秒では行動不可', eng.gaugeReady(pD, T + 7500) === false);
    check('間隔12秒: 11.999秒でも行動不可', eng.gaugeReady(pD, T + 11999) === false);
    check('間隔12秒: 12秒で行動可能', eng.gaugeReady(pD, T + 12000) === true);
    check('唯一神が切れても間隔は12秒のまま', pD.gaugeIntervalMs === 12000);

    // 唯一神中は通常攻撃・全体攻撃・毒・全知全能を全て無効化（障壁も減らない）
    resetP(pD); pD.shield = 6; pD.godUntil = Date.now() + 20000;
    eng.applyDamage(g2, pD, 13, { now: Date.now(), source: 'attack' });
    check('唯一神: 通常攻撃を無効化・障壁不変', pD.hp === 40 && pD.shield === 6);
    eng.applyDamage(g2, pD, 2, { now: Date.now(), source: 'poison' });
    check('唯一神: 毒の継続ダメージも無効化', pD.hp === 40 && pD.shield === 6);
    // 浄化では唯一神は消えない
    pD.poisonUntil = Date.now() + 20000;
    eng.cleansePlayer(pD);
    check('浄化で唯一神は消えない（毒は消える）', pD.godUntil > Date.now() && pD.poisonUntil === 0);
    // 防具は唯一神中は切れない（温存）
    const armorCard = give(pD, 'a01');
    check('唯一神中は防具を温存できる', eng.useArmor(g2, pD, armorCard.uid) !== null &&
      pD.hand.some(c => c && c.uid === armorCard.uid));

    // 全体攻撃: 唯一神の対象だけ無効、他は通常通り
    resetP(pE); resetP(pF);
    pE.godUntil = Date.now() + 20000; pE.shield = 6;
    g2.pending = [];
    const T2 = Date.now();
    ready(pD, T2); pD.gaugeMs = pD.gaugeIntervalMs; // 間隔12秒でも満タン状態にする
    const storm2 = give(pD, 'w03');
    check('全体攻撃を使える（唯一神相手含む）', eng.playCard(g2, pD, storm2.uid, null, T2) === null);
    const snapPending = eng.snapshot(g2, pD).pending;
    const pendE = snapPending.find(a => a.targetId === pE.id);
    check('予告帯用に無効化フラグと見込み0が入る', pendE && pendE.nullified === true && pendE.expected === 0);
    eng.resolveImpacts(g2, T2 + 4000);
    check('全体攻撃: 唯一神は無効・障壁不変', pE.hp === 40 && pE.shield === 6);
    check('全体攻撃: 他の対象は通常ダメージ', pF.hp === 34);

    // 唯一神 vs 全知全能: 35も無効化されるが、使用者への唯一神付与と間隔ペナルティは通常通り
    resetP(pE); pE.godUntil = Date.now() + 20000; pE.shield = 6;
    resetP(pF);
    const T3 = Date.now();
    ready(pF, T3);
    const godCard2 = give(pF, 'x01');
    check('唯一神相手にも全知全能を使える', eng.playCard(g2, pF, godCard2.uid, pE.id, T3) === null);
    check('唯一神が全知全能の35も無効化', pE.hp === 40 && pE.shield === 6);
    check('使用者への唯一神付与は通常通り', pF.godUntil === T3 + 20000 && pF.gaugeIntervalMs === 12000);

    // 唯一神は20秒で切れる
    resetP(pE); pE.godUntil = T3 + 20000;
    eng.applyDamage(g2, pE, 8, { now: T3 + 19999, source: 'attack' });
    check('唯一神: 20秒未満は無効化', pE.hp === 40);
    eng.applyDamage(g2, pE, 8, { now: T3 + 20001, source: 'attack' });
    check('唯一神: 20秒過ぎたら通常ダメージ', pE.hp === 32);

    // 再戦（新しい試合）では間隔7.5秒・唯一神なしに戻る
    eng.startBattle(g2);
    check('再戦で行動間隔が7.5秒に戻る',
      g2.players.every(p => p.gaugeIntervalMs === 7500 && p.godUntil === 0));

    console.log(`\n結果: ${passed} passed, ${failed} failed`);
    if (failed > 0) { console.log(serverLog); process.exitCode = 1; }
  } finally {
    server.kill();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
