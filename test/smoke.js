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
    check('アセット参照がv13', top.text.includes('/style.css?v=13') && top.text.includes('/app.js?v=13'));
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
    check('sw.js バージョン付きキャッシュ', sw.text.includes("rune-arena-v13") && sw.text.includes('?v=13'));

    const appJs = await req('GET', '/app.js?v=13');
    check('カード一覧に不意打ちと新数値', appJs.text.includes('不意打ち') && appJs.text.includes('障壁6') &&
      appJs.text.includes('4秒止める') && !appJs.text.includes('障壁10') && !appJs.text.includes('6秒止める'));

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
    check('手札は新13種のみ', cpu.json.snapshot.myHand.every(c => POOL13.includes(c.id)));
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
    check('迫る攻撃に属性・属性無効が無い', !('element' in pending) && !('nullified' in pending));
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

    console.log(`\n結果: ${passed} passed, ${failed} failed`);
    if (failed > 0) { console.log(serverLog); process.exitCode = 1; }
  } finally {
    server.kill();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
