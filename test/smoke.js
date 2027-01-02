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
    env: { ...process.env, PORT: String(PORT), RA_MATCH_WAIT_MS: '700' },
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
    check('アセット参照がv56・相対パス', top.text.includes('href="style.css?v=56"') && top.text.includes('src="app.js?v=56"'));
    check('ロゴPNGが壊れていない', (() => { const m = top.text.match(/class="title-logo" src="data:image\/png;base64,([^"]+)"/); if (!m) return false; const buf = Buffer.from(m[1], 'base64'); const zlib = require('zlib'); let off = 8; const idat = []; while (off < buf.length) { const len = buf.readUInt32BE(off); const typ = buf.toString('ascii', off + 4, off + 8); if (typ === 'IDAT') idat.push(buf.slice(off + 8, off + 8 + len)); off += 12 + len; } try { zlib.inflateSync(Buffer.concat(idat)); return true; } catch { return false; } })());
    check('AdSenseコード埋め込み', top.text.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6159065292228455'));
    const adsTxt = await req('GET', '/ads.txt');
    check('ads.txt配信', adsTxt.status === 200 && adsTxt.text.trim() === 'google.com, pub-6159065292228455, DIRECT, f08c47fec0942fa0' && /text\/plain/.test(adsTxt.headers.get('content-type') || ''));
    check('バージョン表記要素あり', top.text.includes('id="game-version"'));
    check('ホームにお知らせボタンとパネル', top.text.includes('id="btn-news"') &&
      top.text.includes('id="news-panel"') && top.text.includes('id="news-list"'));
    check('ホームにアーティファクトボタンとパネル', top.text.includes('id="btn-artifacts"') &&
      top.text.includes('id="artifact-panel"') && top.text.includes('id="artifact-list"') &&
      top.text.includes('id="artifact-bar"'));
    check('ホームにルーン歴史書ボタンとパネル', top.text.includes('id="btn-history"') &&
      top.text.includes('id="history-panel"') && top.text.includes('id="history-list"'));
    check('ホームにルーン指南書ボタンとパネル', top.text.includes('id="btn-guide"') &&
      top.text.includes('id="guide-panel"') && top.text.includes('id="guide-list"'));
    check('ホームにコード入力ボタンとパネル', top.text.includes('id="btn-code"') &&
      top.text.includes('id="code-panel"') && top.text.includes('id="code-redeem-input"') &&
      top.text.includes('id="btn-code-redeem"'));
    check('遊び方の数値が新しい', top.text.includes('約9秒') && top.text.includes('約4.5秒後に着弾') &&
      top.text.includes('初期HP') && top.text.includes('50') && top.text.includes('不意打ち') &&
      top.text.includes('ランダムマッチ') && !top.text.includes('7.5秒') && !top.text.includes('9.5秒'));

    const man = await req('GET', '/manifest.webmanifest');
    check('manifest 200', man.status === 200);
    check('manifest Content-Type', /application\/manifest\+json/.test(man.headers.get('content-type') || ''));
    check('manifest name', man.json && man.json.name === 'ルーンアリーナ');
    check('ホームはバナーロゴ一枚絵表示（HTMLタイトルなし）', top.text.includes('class="title-logo"') && top.text.includes('alt="RUNE ARENA') && !top.text.includes('class="title"'));
    check('manifest display standalone', man.json && man.json.display === 'standalone');
    check('manifest アイコン3種', man.json && man.json.icons.length === 3 &&
      man.json.icons.some(i => i.sizes === '192x192') &&
      man.json.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));

    const sw = await req('GET', '/sw.js');
    check('sw.js 200', sw.status === 200);
    check('sw.js Content-Type javascript', /javascript/.test(sw.headers.get('content-type') || ''));
    check('sw.js は /api/ をキャッシュしない', sw.text.includes("startsWith('/api/')"));
    check('sw.js バージョン付きキャッシュ', sw.text.includes("rune-arena-v56") && sw.text.includes('?v=56'));

    // CORS（itch.io等の別オリジン埋め込み対応）
    const pre = await fetch(BASE + '/api/create', { method: 'OPTIONS', headers: { Origin: 'https://html-classic.itch.zone', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-player-token' } });
    check('CORSプリフライト 204', pre.status === 204);
    check('CORS Allow-Origin *', pre.headers.get('access-control-allow-origin') === '*');
    check('CORS Allow-Methods', /POST/.test(pre.headers.get('access-control-allow-methods') || ''));
    check('CORS Allow-Headersにx-player-token', /x-player-token/i.test(pre.headers.get('access-control-allow-headers') || ''));
    const corsGet = await fetch(BASE + '/api/state?code=XXXX', { headers: { Origin: 'https://html-classic.itch.zone' } });
    check('API応答にCORSヘッダー', corsGet.headers.get('access-control-allow-origin') === '*');

    const css = await req('GET', '/style.css?v=56');
    check('#appがスクロール領域（iframe内スクロール対応）',
      /#app\{[^}]*height:100dvh;overflow-y:auto/.test(css.text) &&
      css.text.includes('-webkit-overflow-scrolling:touch'));
    check('カードはフラットな濃紺地+金の細枠+カテゴリ内枠', css.text.includes('border:2px solid #d9a92f') &&
      css.text.includes('.card::before') && css.text.includes('--bg:#010f35'));
    check('ホームロゴ拡大表示CSS', css.text.includes('.title-logo{width:min(800px,205vw)') && css.text.includes('height:min(250px,64vw);overflow:hidden'));
    check('カードアイコン拡大・統一CSS', css.text.includes('.card .icon-box{flex:0 1 44px;height:44px') && css.text.includes('.card .icon-box .ic{width:auto;height:100%') && css.text.includes('.cat-row .cat-icon .ic,.skill-row .cat-icon .ic{width:32px;height:32px}'));
    check('スキルカード見切れ対策CSS', css.text.includes('.card.skill-card .cname') && css.text.includes('.card.skill-card .keyword') && css.text.includes('.power.word-long'));
    check('通常カードにグラデーション/グローなし（虹色の隠しカードは例外）',
      !/\.card\{[^}]*gradient/.test(css.text) && !css.text.includes('radial-gradient') &&
      css.text.includes('.card.type-god'));
    check('バトル時は#appスクロール固定',
      /#app:has\(#screen-battle:not\(\.hidden\)\)\{[^}]*overflow:hidden/.test(css.text));
    const appJs = await req('GET', '/app.js?v=56');
    check('バージョン表記v1.31.5とお知らせ内容', appJs.text.includes("GAME_VERSION = 'v1.31.5'") &&
      appJs.text.includes('v1.31.5') && appJs.text.includes('ホーム画面のロゴを大きくしました') && appJs.text.includes('門の紋章、大きく掲げられる') && appJs.text.includes('大きな紋章が挑戦者を迎えます') && appJs.text.includes('カードアイコンを全体的に大きくし') && appJs.text.includes('カードアイコンは大きく統一表示') &&
      appJs.text.includes('v1.31.4') && appJs.text.includes('ロゴと命の糧の表示を修正') && appJs.text.includes('紋章の輝き、取り戻す') &&
      appJs.text.includes('v1.31.3') && appJs.text.includes('命の糧') && appJs.text.includes('命の糧、代償を刻む') && appJs.text.includes('破竹') && appJs.text.includes('1.8倍') &&
      appJs.text.includes('v1.31.1') && appJs.text.includes('プレゼントコードを追加') &&
      appJs.text.includes('v1.31.0') && appJs.text.includes('ルーン指南書を追加') && appJs.text.includes('公式攻略書') &&
      appJs.text.includes('v1.30.1') && appJs.text.includes('ルーン歴史書を書き直し') &&
      appJs.text.includes('v1.30.0') && appJs.text.includes('アーティファクトを追加') && appJs.text.includes('17種') &&
      appJs.text.includes('ルーン歴史書') && appJs.text.includes('第一章') &&
      appJs.text.includes('アリーナの誕生') && appJs.text.includes('挑戦者たちの記憶で綴り直す') && appJs.text.includes('const HISTORY') &&
      appJs.text.includes('v1.29.1') && appJs.text.includes('退化') && appJs.text.includes('2.25%') && appJs.text.includes('各3.45%') &&
      appJs.text.includes('v1.29.0') && appJs.text.includes('結果画像の共有を追加') &&
      appJs.text.includes('v1.28.2') && appJs.text.includes('結果共有を修正') && appJs.text.includes('100＋5×現在レベル') &&
      appJs.text.includes('v1.28.1') && appJs.text.includes('スキル表示を整理') &&
      appJs.text.includes('v1.28.0') && appJs.text.includes('コード入力機能を追加') &&
      appJs.text.includes('const NEWS') && appJs.text.includes('v1.26.2') &&
      appJs.text.includes('進化') && appJs.text.includes('0.5%') &&
      appJs.text.includes('v1.26.1') && appJs.text.includes('新スキル15種'));
    const historyText = appJs.text.slice(appJs.text.indexOf('const HISTORY'), appJs.text.indexOf('function renderHistory'));
    check('歴史書に具体的な日付が無い', !/\d{4}-\d{2}-\d{2}/.test(historyText) && !historyText.includes('date:') &&
      !appJs.text.includes('esc(e.date)'));
    const guideText = appJs.text.slice(appJs.text.indexOf('const GUIDE'), appJs.text.indexOf('function renderGuide'));
    check('指南書の内容（立ち回り・結界・立て直し・編成・アーティファクト）',
      guideText.includes('基本の立ち回り') && guideText.includes('カードカテゴリ別') &&
      guideText.includes('重ねがけ') && guideText.includes('1発だけ') &&
      guideText.includes('攻撃より、回復と結界を優先') && guideText.includes('スキル編成の考え方') &&
      guideText.includes('アーティファクトの選び方') && appJs.text.includes('renderGuide()'));
    check('指南書に隠しカードが載っていない', !guideText.includes('全知全能') && !guideText.includes('唯一神'));
    check('共有はURL入り文面全体をtextで渡す（URLだけにならない）',
      appJs.text.includes("navigator.share({ title: 'ルーンアリーナ', text: full })") &&
      !appJs.text.includes('url: SHARE_URL') &&
      appJs.text.includes('人対戦で${rank}位') && appJs.text.includes('チーム戦（${total}人）'));
    check('コード入力は40ルーン・4コード・使用済み管理', appJs.text.includes('REDEEM_RUNES = 40') &&
      (appJs.text.match(/REDEEM_CODES = \[([^\]]+)\]/) || [])[1].split(',').length === 4 &&
      appJs.text.includes("lsGet('ra-codes-used'") && appJs.text.includes('このコードは使用済みです'));
    check('ガチャは所持数のみ・編成は所持スキルだけ表示',
      appJs.text.includes('所持スキル ${ownedSkills.length}') && appJs.text.includes('所持アーティファクト ${ownedArtifacts.length}') &&
      !appJs.text.includes("$('gacha-owned').innerHTML = SKILL_CATALOG") &&
      appJs.text.includes('SKILL_CATALOG.filter(sk => ownedSkills.includes(sk.id))') &&
      appJs.text.includes('まだスキルを持っていません'));
    check('カード一覧に不意打ちと新数値', appJs.text.includes('不意打ち') && appJs.text.includes('障壁6') &&
      appJs.text.includes('4秒止める') && !appJs.text.includes('障壁10') && !appJs.text.includes('6秒止める'));
    check('遊び方に結界1発破壊の説明', top.text.includes('1発で壊れます'));
    check('遊び方に隠しカードが載っていない', !top.text.includes('全知全能') && !top.text.includes('唯一神'));
    const catalogText = appJs.text.slice(appJs.text.indexOf('const CATALOG'), appJs.text.indexOf('];', appJs.text.indexOf('const CATALOG')));
    check('カード一覧に隠しカードが載っていない', catalogText.length > 0 && !catalogText.includes('x01') && !catalogText.includes('全知全能'));
    check('カード一覧の結界説明が1発破壊', catalogText.includes('1発を最大6まで肩代わりして壊れる'));
    check('カード一覧に新カード全種と25種表記',
      ['短剣','槍','弓','鎌','大剣','布の服','革鎧','鏡の盾','鎖帷子','鉄鎧','進化','退化'].every(n => catalogText.includes(n)) &&
      top.text.includes('全25種'));
    check('ホームにランダムマッチとチャットUI',
      top.text.includes('id="btn-match"') && top.text.includes('id="chat-panel"') && top.text.includes('id="chat-input"'));
    check('個人戦タブがsetHomeModeを呼ぶ（スタンプ初期化を巻き込まない）',
      appJs.text.includes("$('tab-solo').onclick = () => setHomeMode('solo');") &&
      appJs.text.includes("$('tab-team').onclick = () => setHomeMode('team');") &&
      appJs.text.includes("$('chat-stamps').innerHTML = CHAT_STAMPS.map"));
    check('ホームにチュートリアル入口とガイド帯',
      top.text.includes('id="btn-tutorial"') && top.text.includes('id="tutorial-banner"') &&
      top.text.includes('id="tutorial-guide"'));
    check('ホームとロビーに共有ボタン', top.text.includes('id="btn-share"') &&
      top.text.includes('id="btn-share-room"') && top.text.includes('id="share-manual"') &&
      top.text.includes('id="share-toast"'));
    check('共有URLは直接URL固定（埋め込みURLを使わない）',
      appJs.text.includes("const SHARE_URL = 'https://rune-arena-xr9i.onrender.com'") &&
      appJs.text.includes("navigator.share({ title: 'ルーンアリーナ', text: full })") &&
      !appJs.text.includes('location.href'));
    check('共有フォールバック（コピー→手動表示）',
      appJs.text.includes('navigator.clipboard.writeText') &&
      appJs.text.includes("document.execCommand('copy')") &&
      appJs.text.includes('showShareManual(full)') &&
      appJs.text.includes('共有文面をコピーしました') &&
      appJs.text.includes("e.name === 'AbortError'"));
    check('ロビー招待共有にルームコード入り',
      appJs.text.includes('ルームコード「${code}」を入れて参加してね') &&
      top.text.includes('id="lobby-code"'));
    check('結果画面に共有ボタンと勝敗文面',
      appJs.text.includes('id="btn-share-result"') && appJs.text.includes('resultShareText()') &&
      appJs.text.includes("headline = outcome === 'win' ? '勝利！'") && appJs.text.includes('敗北…') &&
      appJs.text.includes('resultInfo()'));
    check('結果画像のプレビューと画像共有（ファイル共有→保存フォールバック）',
      appJs.text.includes('id="btn-share-result-image"') && appJs.text.includes('id="result-image-preview"') &&
      appJs.text.includes('makeResultImage') && appJs.text.includes('canvas.toBlob') &&
      appJs.text.includes('navigator.canShare({ files: [file] })') &&
      appJs.text.includes("files: [file]") && appJs.text.includes("a.download = 'rune-arena-result.png'") &&
      appJs.text.includes('結果画像を保存しました') &&
      css.text.includes('.result-image-preview'));
    check('バトル画面に共有ボタンを置かない',
      top.text.slice(top.text.indexOf('id="screen-battle"'), top.text.indexOf('</main>')).indexOf('btn-share') === -1);
    check('チュートリアル案内に隠しカードが出ない',
      appJs.text.includes('TUTORIAL_STEPS') &&
      !appJs.text.slice(appJs.text.indexOf('const TUTORIAL_STEPS'), appJs.text.indexOf('];', appJs.text.indexOf('const TUTORIAL_STEPS'))).includes('全知全能'));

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
    const POOL25 = ['w01','w02','w03','w04','w05','w06','w07','w08','a01','a02','a03','a04','a05','a06','a07','h01','h02','h03','m01','m02','m03','m04','m05','m06','m07'];
    // 隠しカード（x01）は0.05%で混ざり得るため許容する
    check('手札は25種＋隠しのみ', cpu.json.snapshot.myHand.every(c => POOL25.includes(c.id) || c.id === 'x01'));
    check('初期HP・最大HPは50', cpu.json.snapshot.players.every(p => p.hp === 50 && p.maxHp === 50));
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


    console.log('[ランダムマッチ・チャット（API）]');
    // チャット: ルーム（オンライン）で送信・差分受信・連投制限
    const chatSend = await req('POST', '/api/action',
      { code: photoRoom.json.code, action: 'chat', text: 'よろしくお願いします' }, photoRoom.json.token);
    check('チャット送信できる', chatSend.status === 200 && chatSend.json.snapshot.chatEnabled === true &&
      chatSend.json.snapshot.chat.some(m => m.text === 'よろしくお願いします' && m.name === '写真家'));
    const chatSeq = chatSend.json.snapshot.chatSeq;
    const chatRecv = await req('GET', `/api/state?code=${photoRoom.json.code}&chatAfter=0`, null, photoGuest.json.token);
    check('相手がチャットを受信できる', chatRecv.json.snapshot.chat.some(m => m.seq === chatSeq));
    const chatDiff = await req('GET', `/api/state?code=${photoRoom.json.code}&chatAfter=${chatSeq}`, null, photoGuest.json.token);
    check('差分受信では既読分が来ない', chatDiff.json.snapshot.chat.length === 0 && chatDiff.json.snapshot.chatSeq === chatSeq);
    const chatSpam = await req('POST', '/api/action',
      { code: photoRoom.json.code, action: 'chat', stamp: 'GG' }, photoRoom.json.token);
    check('連投制限が効く', chatSpam.status === 400);
    const chatLong = await req('POST', '/api/action',
      { code: photoRoom.json.code, action: 'chat', text: 'あ'.repeat(61) }, photoGuest.json.token);
    check('60文字超は弾かれる', chatLong.status === 400);
    const chatStamp = await req('POST', '/api/action',
      { code: photoRoom.json.code, action: 'chat', stamp: 'すごい！' }, photoGuest.json.token);
    check('定型スタンプを送れる', chatStamp.status === 200 &&
      chatStamp.json.snapshot.chat.some(m => m.text === 'すごい！' && m.stamp === true));
    check('CPU対戦ではチャット無効表示', cpu.json.snapshot.chatEnabled === false && cpu.json.snapshot.chat.length === 0);

    // ランダムマッチ個人戦: 二重登録防止 → 2人で待機 → 30秒（テストでは0.7秒）でCPU補充開始
    const mA = await req('POST', '/api/match/join',
      { mode: 'solo', name: 'マッチA', icon: '🔥', clientId: 'client-a', attemptId: 'attempt-a1' });
    check('マッチング待機に入る', mA.status === 200 && mA.json.status === 'waiting' && mA.json.count === 1);
    const mAdup = await req('POST', '/api/match/join',
      { mode: 'solo', name: 'マッチA', icon: '🔥', clientId: 'client-a', attemptId: 'attempt-a1' });
    check('二重登録は同じキューを返す', mAdup.json.queueId === mA.json.queueId && mAdup.json.count === 1);
    const mB = await req('POST', '/api/match/join',
      { mode: 'solo', name: 'マッチB', icon: '💧', clientId: 'client-b', attemptId: 'attempt-b1' });
    check('2人目が待機に入る', mB.json.status === 'waiting' && mB.json.count === 2);
    await sleep(1000);
    const mAStatus = await req('GET', `/api/match/status?queueId=${mA.json.queueId}`, null, mA.json.token);
    check('待機時間経過でCPU補充して開始',
      mAStatus.json.status === 'matched' && mAStatus.json.snapshot.status === 'playing' &&
      mAStatus.json.snapshot.players.length === 4 &&
      mAStatus.json.snapshot.players.filter(p => p.isCpu).length === 2 &&
      mAStatus.json.snapshot.chatEnabled === true);
    const mBStatus = await req('GET', `/api/match/status?queueId=${mB.json.queueId}`, null, mB.json.token);
    check('相手も同じ試合に入る', mBStatus.json.status === 'matched' && mBStatus.json.code === mAStatus.json.code);
    // ランダムマッチチーム戦: 4人集まったら2対2で即開始
    const teamJoins = [];
    for (let i = 0; i < 4; i++) {
      teamJoins.push(await req('POST', '/api/match/join',
        { mode: 'team', name: `チーム${i}`, clientId: `client-t${i}`, attemptId: `attempt-t${i}` }));
    }
    check('チーム戦4人で即開始・2対2',
      teamJoins[3].json.status === 'matched' &&
      teamJoins[3].json.snapshot.players.length === 4 &&
      teamJoins[3].json.snapshot.players.filter(p => p.team === 0).length === 2 &&
      teamJoins[3].json.snapshot.players.filter(p => p.team === 1).length === 2 &&
      teamJoins[3].json.snapshot.players.every(p => !p.isCpu));
    // キャンセル
    const mC = await req('POST', '/api/match/join',
      { mode: 'solo', name: 'マッチC', clientId: 'client-c', attemptId: 'attempt-c1' });
    check('キャンセル前は待機中', mC.json.status === 'waiting' && mC.json.count === 1);
    await req('POST', '/api/match/cancel', { queueId: mC.json.queueId }, mC.json.token);
    const mCStatus = await req('GET', `/api/match/status?queueId=${mC.json.queueId}`, null, mC.json.token);
    check('キャンセル後はキューにいない', mCStatus.status === 404);
    const mD = await req('POST', '/api/match/join',
      { mode: 'solo', name: 'マッチD', clientId: 'client-d', attemptId: 'attempt-d1' });
    check('キャンセルした人は人数に数えられない', mD.json.count === 1);
    await req('POST', '/api/match/cancel', { queueId: mD.json.queueId }, mD.json.token);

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
    const expectImpact = weapon.impactMs || 4500;
    check('着弾時間がカード通り', pending.impactAt - atk.json.snapshot.serverTime > expectImpact - 1000 &&
      pending.impactAt - atk.json.snapshot.serverTime <= expectImpact,
      `impact=${pending.impactAt - atk.json.snapshot.serverTime} expect=${expectImpact}`);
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
    await sleep(Math.max(0, pending.impactAt - Date.now()) + 700);
    const after = (await req('GET', `/api/state?code=${host.code}`, null, guest.token)).json.snapshot;
    const guestAfter = after.players.find(p => p.id === guest.id);
    check('着弾してダメージ反映', after.pending.length === 0 && guestAfter.hp === 50 - expected,
      `hp=${guestAfter.hp} expectedDmg=${expected}`);

    console.log('[バランス・不意打ち（ユニット）]');
    const eng = require('../server.js');
    check('行動間隔9秒・着弾4.5秒・初期HP50', eng.GAUGE_MS === 9000 && eng.IMPACT_MS === 4500 && eng.MAX_HP === 50);
    check('凍結4秒・結界は障壁6',
      eng.FREEZE_MS === 4000 && eng.CARDS.find(c => c.id === 'm04').power === 6);
    const byType = {};
    for (const c of eng.CARDS) byType[c.type] = (byType[c.type] || 0) + c.weight;
    check('カテゴリ比 武器35/防具30/回復15/奇跡20',
      byType.weapon === 350 && byType.armor === 300 && byType.heal === 150 && byType.miracle === 200,
      JSON.stringify(byType));
    check('奇跡の出現率（進化0.5%・退化2.25%・他5種は各3.45%）',
      eng.CARDS.filter(c => c.type === 'miracle').length === 7 &&
      eng.CARDS.find(c => c.id === 'm06').weight === 5 &&
      eng.CARDS.find(c => c.id === 'm07').weight === 22.5 &&
      eng.CARDS.filter(c => c.type === 'miracle' && c.id !== 'm06' && c.id !== 'm07').every(c => c.weight === 34.5));
    check('カード総数は25種＋隠し1種＋スキル15種',
      eng.CARDS.filter(c => !c.hidden && c.type !== 'skill').length === 25 && eng.CARDS.filter(c => c.hidden).length === 1 &&
      eng.CARDS.filter(c => c.type === 'weapon').length === 8 &&
      eng.CARDS.filter(c => c.type === 'armor').length === 7);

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
    check('嵐: 不意打ち対象は0.8秒・他は4.5秒',
      toB && toC && toB.impactAt - (t0 + 11000) === 800 && toC.impactAt - (t0 + 11000) === 4500);

    // 浄化で解除され、以降の攻撃は通常の4秒に戻る
    ready(pB, t0 + 12000);
    const cleanse = give(pB, 'm03');
    check('浄化を使える', eng.playCard(g, pB, cleanse.uid, pB.id, t0 + 12000) === null);
    check('浄化で不意打ち解除', pB.ambushUntil === 0);
    g.pending = [];
    ready(pA, t0 + 13000);
    const sword2 = give(pA, 'w01');
    eng.playCard(g, pA, sword2.uid, pB.id, t0 + 13000);
    check('解除後の着弾は4.5秒', g.pending[0] && g.pending[0].impactAt - (t0 + 13000) === 4500);

    // 凍結は4秒
    eng.applyStatus(g, pC, 'freeze', t0 + 14000);
    check('凍結は4秒停止', pC.frozenUntil === t0 + 18000);

    console.log('[隠しカード「全知全能」・唯一神・結界1発破壊（ユニット）]');
    check('全知全能は隠し定義・現在HPの90%（表示90%）',
      (() => { const c = eng.CARDS.find(x => x.id === 'x01'); return c && c.hidden === true && c.power === 90 && c.powerLabel === '90%' && c.weight === 0 && c.desc.includes('現在HPの90%'); })());
    check('唯一神20秒・間隔ペナルティ12秒・確率0.05%',
      eng.GOD_MS === 20000 && eng.GOD_GAUGE_MS === 12000 && eng.OMNISCIENT_CHANCE === 0.0005);
    // 抽選ロジック: 0.05%未満で隠し、それ以外は従来25種のウェイト抽選
    const origRandom = Math.random;
    let seq = [0.0004];
    Math.random = () => (seq.length ? seq.shift() : 0.5);
    check('抽選: 0.04%の目で全知全能', eng.drawCardDef().id === 'x01');
    seq = [0.0006, 0];
    check('抽選: 0.06%の目では通常カード', eng.drawCardDef().id === 'w04');
    seq = [0.0005, 0.999];
    check('抽選: ちょうど0.05%は通常側（末尾の奇跡）', eng.drawCardDef().id === 'm07');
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
    const resetP = (p) => { p.hp = 50; p.maxHp = 50; p.alive = true; p.shield = 0; p.godUntil = 0; p.poisonUntil = 0; p.ambushUntil = 0; p.gaugeIntervalMs = 9000; };

    // 結界: 攻撃1発で全て壊れる（吸収しきれても残らない）
    resetP(pE); pE.shield = 6;
    eng.applyDamage(g2, pE, 8, { now: T, source: 'attack' });
    check('結界: 威力8を6吸収し余り2がHPへ・障壁消滅', pE.hp === 48 && pE.shield === 0);
    resetP(pE); pE.shield = 12;
    eng.applyDamage(g2, pE, 5, { now: T, source: 'attack' });
    check('結界: 吸収しきれても障壁は全て壊れる', pE.hp === 50 && pE.shield === 0);
    // 毒は障壁を消費・破壊しない
    resetP(pE); pE.shield = 6;
    eng.applyDamage(g2, pE, 2, { now: T, source: 'poison' });
    check('毒は障壁を壊さずHPへ通る', pE.hp === 48 && pE.shield === 6);

    // 全知全能: 即時・防御不能で現在HPの90%を削る（結界無視で障壁は壊れない）＋唯一神付与＋次の1ターンだけ間隔12秒
    resetP(pD); resetP(pE); pE.shield = 6;
    ready(pD, T);
    const godCard = give(pD, 'x01');
    const pendingBefore = g2.pending.length;
    check('全知全能を使える', eng.playCard(g2, pD, godCard.uid, pE.id, T) === null);
    check('HP50→45ダメージで残り5が即時に入る（着弾待ちなし）', pE.hp === 5 && g2.pending.length === pendingBefore);
    check('全知全能は結界を無視し障壁を壊さない', pE.shield === 6);
    check('使用者に唯一神20秒', pD.godUntil === T + 20000);
    check('使用直後の行動間隔は12秒（次の1ターンだけ）', pD.gaugeIntervalMs === 12000);
    const snapGod = eng.snapshot(g2, pD);
    check('スナップショットに唯一神期限と間隔が入る',
      snapGod.players.find(p => p.id === pD.id).godUntil === pD.godUntil &&
      snapGod.players.find(p => p.id === pD.id).gaugeIntervalMs === 12000);
    // ゲージ表示の割合は12秒基準（6000msで約半分）
    pD.gaugeMs = 6000; pD.gaugeUpdatedAt = Date.now();
    const snapGauge = eng.snapshot(g2, pD);
    const gaugeRatio = snapGauge.players.find(p => p.id === pD.id).gauge;
    check('ゲージ割合が12秒間隔基準', gaugeRatio > 0.49 && gaugeRatio < 0.52, `ratio=${gaugeRatio}`);
    // 次の1ターンだけ12秒: 9秒では溜まらず、12秒で行動可能。その行動で消費したら通常9秒に戻る
    pD.gaugeMs = 0; pD.gaugeUpdatedAt = T;
    check('間隔12秒: 通常間隔9秒でも行動不可', eng.gaugeReady(pD, T + 9000) === false);
    check('間隔12秒: 11.999秒でも行動不可', eng.gaugeReady(pD, T + 11999) === false);
    check('間隔12秒: 12秒で行動可能', eng.gaugeReady(pD, T + 12000) === true);
    check('行動するまでは間隔12秒のまま（ラベル表示中）', pD.gaugeIntervalMs === 12000);
    const swordAfterGod = give(pD, 'w01');
    check('12秒ターンの行動を使える', eng.playCard(g2, pD, swordAfterGod.uid, pE.id, T + 12000) === null);
    check('1ターン行動したら間隔は通常9秒に戻る', pD.gaugeIntervalMs === 9000);
    g2.pending = [];
    check('戻った後は8.999秒で行動不可', eng.gaugeReady(pD, T + 12000 + 8999) === false);
    check('戻った後は9秒で行動可能', eng.gaugeReady(pD, T + 12000 + 9000) === true);

    // ダメージ計算: HP35→31ダメージで残り4、HP1→0ダメージで残り1（単独では倒せない）
    resetP(pE); pE.hp = 35; resetP(pF);
    ready(pF, T + 22000);
    const godCardHp35 = give(pF, 'x01');
    check('HP35の相手にも全知全能を使える', eng.playCard(g2, pF, godCardHp35.uid, pE.id, T + 22000) === null);
    check('HP35→31ダメージで残り4', pE.hp === 4 && pE.alive === true);
    resetP(pE); pE.hp = 1; resetP(pD);
    ready(pD, T + 23000);
    const godCardHp1 = give(pD, 'x01');
    check('HP1の相手にも全知全能を使える', eng.playCard(g2, pD, godCardHp1.uid, pE.id, T + 23000) === null);
    check('HP1→0ダメージで残り1（倒せない）', pE.hp === 1 && pE.alive === true);

    // 唯一神中は通常攻撃・全体攻撃・毒・全知全能を全て無効化（障壁も減らない）
    resetP(pD); pD.shield = 6; pD.godUntil = Date.now() + 20000;
    eng.applyDamage(g2, pD, 13, { now: Date.now(), source: 'attack' });
    check('唯一神: 通常攻撃を無効化・障壁不変', pD.hp === 50 && pD.shield === 6);
    eng.applyDamage(g2, pD, 2, { now: Date.now(), source: 'poison' });
    check('唯一神: 毒の継続ダメージも無効化', pD.hp === 50 && pD.shield === 6);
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
    ready(pD, T2); pD.gaugeMs = pD.gaugeIntervalMs; // 間隔に関わらず満タン状態にする
    const storm2 = give(pD, 'w03');
    check('全体攻撃を使える（唯一神相手含む）', eng.playCard(g2, pD, storm2.uid, null, T2) === null);
    const snapPending = eng.snapshot(g2, pD).pending;
    const pendE = snapPending.find(a => a.targetId === pE.id);
    check('予告帯用に無効化フラグと見込み0が入る', pendE && pendE.nullified === true && pendE.expected === 0);
    eng.resolveImpacts(g2, T2 + 4500);
    check('全体攻撃: 唯一神は無効・障壁不変', pE.hp === 50 && pE.shield === 6);
    check('全体攻撃: 他の対象は通常ダメージ', pF.hp === 44);

    // 唯一神 vs 全知全能: 90%ダメージも無効化されるが、使用者への唯一神付与と間隔ペナルティは通常通り
    resetP(pE); pE.godUntil = Date.now() + 20000; pE.shield = 6;
    resetP(pF);
    const T3 = Date.now();
    ready(pF, T3);
    const godCard2 = give(pF, 'x01');
    check('唯一神相手にも全知全能を使える', eng.playCard(g2, pF, godCard2.uid, pE.id, T3) === null);
    check('唯一神が全知全能の90%ダメージも無効化', pE.hp === 50 && pE.shield === 6);
    check('使用者への唯一神付与は通常通り', pF.godUntil === T3 + 20000 && pF.gaugeIntervalMs === 12000);

    // 唯一神は20秒で切れる
    resetP(pE); pE.godUntil = T3 + 20000;
    eng.applyDamage(g2, pE, 8, { now: T3 + 19999, source: 'attack' });
    check('唯一神: 20秒未満は無効化', pE.hp === 50);
    eng.applyDamage(g2, pE, 8, { now: T3 + 20001, source: 'attack' });
    check('唯一神: 20秒過ぎたら通常ダメージ', pE.hp === 42);

    // 再戦（新しい試合）では間隔9秒・唯一神なしに戻る
    eng.startBattle(g2);
    check('再戦で行動間隔が9秒・HP50に戻る',
      g2.players.every(p => p.gaugeIntervalMs === 9000 && p.godUntil === 0 && p.hp === 50 && p.maxHp === 50));

    // CPUの全知全能判断: HPが低い相手には温存し、HPが高い相手には使う
    const gCpu = eng.createGame('solo', 'cpu');
    const cpuP = eng.makePlayer('CPUテスト', true, null);
    const foeP = eng.makePlayer('相手', false, null);
    gCpu.players.push(cpuP, foeP); gCpu.hostId = foeP.id;
    eng.startBattle(gCpu);
    const setCpuHand = () => {
      cpuP.hand = Array(10).fill(null);
      cpuP.hand[0] = { uid: uidSeq++, defId: 'x01' };
      cpuP.hand[1] = { uid: uidSeq++, defId: 'w01' };
    };
    const cpuTurn = (now) => {
      cpuP.hp = 50; cpuP.maxHp = 50; cpuP.alive = true; cpuP.godUntil = 0;
      cpuP.gaugeIntervalMs = 9000; cpuP.gaugeMs = 9000; cpuP.gaugeUpdatedAt = now;
      cpuP.cpuReadyAt = now - 1; cpuP.frozenUntil = 0;
      foeP.alive = true; foeP.godUntil = 0; foeP.ambushUntil = 0;
      gCpu.pending = [];
      setCpuHand();
      eng.cpuAct(gCpu, cpuP, now);
    };
    foeP.hp = 8;
    cpuTurn(Date.now());
    check('CPU: HPが低い相手には全知全能を温存して武器を使う',
      cpuP.hand.some(c => c && c.defId === 'x01') && gCpu.pending.length === 1 && foeP.hp === 8);
    foeP.hp = 50;
    cpuTurn(Date.now());
    check('CPU: HPが高い相手には全知全能を使う（HP50→5）',
      cpuP.godUntil > Date.now() && foeP.hp === 5);


    console.log('[新カード（ユニット）]');
    const weightOf = (id) => eng.CARDS.find(c => c.id === id).weight;
    check('武器の出現率（短剣6/槍6/弓4/鎌4/大剣2.5/剣6.5/嵐3.5/大槌2.5%）',
      weightOf('w04') === 60 && weightOf('w05') === 60 && weightOf('w06') === 40 && weightOf('w07') === 40 &&
      weightOf('w08') === 25 && weightOf('w01') === 65 && weightOf('w03') === 35 && weightOf('w02') === 25);
    check('防具の出現率（布6/革6/鏡3/鎖4.5/鉄2/盾6/大盾2.5%）',
      weightOf('a03') === 60 && weightOf('a04') === 60 && weightOf('a05') === 30 && weightOf('a06') === 45 &&
      weightOf('a07') === 20 && weightOf('a01') === 60 && weightOf('a02') === 25);

    const g3 = eng.createGame('solo', 'room');
    const pG = eng.makePlayer('G', false, null);
    const pH = eng.makePlayer('H', false, null);
    const pI = eng.makePlayer('I', false, null);
    g3.players.push(pG, pH, pI); g3.hostId = pG.id;
    eng.startBattle(g3);
    const U = Date.now();
    const reset3 = (p) => { p.hp = 50; p.maxHp = 50; p.alive = true; p.shield = 0; p.godUntil = 0; p.ambushUntil = 0; p.poisonUntil = 0; };
    const attackWith = (attacker, target, defId, now) => {
      g3.pending = [];
      ready(attacker, now);
      const card = give(attacker, defId);
      const err = eng.playCard(g3, attacker, card.uid, target.id, now);
      return { err, atk: g3.pending.find(x => x.targetId === target.id) };
    };
    // 短剣2.5秒・大剣7秒・不意打ち優先
    reset3(pG); reset3(pH);
    let r = attackWith(pG, pH, 'w04', U);
    check('短剣は着弾2.5秒', r.err === null && r.atk.impactAt - U === 2500 && r.atk.power === 5);
    r = attackWith(pG, pH, 'w08', U + 1000);
    check('大剣は威力16・着弾7秒', r.err === null && r.atk.impactAt - (U + 1000) === 7000 && r.atk.power === 16);
    eng.applyStatus(g3, pH, 'ambush', U + 2000);
    r = attackWith(pG, pH, 'w04', U + 2000);
    check('不意打ちが個別着弾より優先（0.8秒）', r.atk.impactAt - (U + 2000) === 800);
    // 弓: 通常7、不意打ち相手に12
    reset3(pH);
    r = attackWith(pG, pH, 'w06', U + 3000);
    check('弓は通常威力7', r.atk.power === 7);
    eng.applyStatus(g3, pH, 'ambush', U + 4000);
    r = attackWith(pG, pH, 'w06', U + 4000);
    check('弓は不意打ち相手に威力12', r.atk.power === 12 && r.atk.impactAt - (U + 4000) === 800);
    // 鎌の吸収
    reset3(pG); reset3(pH); pG.hp = 40;
    r = attackWith(pG, pH, 'w07', U + 5000);
    eng.resolveImpacts(g3, U + 5000 + 4500);
    check('鎌: 威力9ダメージ＋使用者3回復', pH.hp === 41 && pG.hp === 43);
    // 鎌 vs 唯一神: 無効化され回復なし
    reset3(pG); reset3(pH); pG.hp = 40; pH.godUntil = U + 30000;
    r = attackWith(pG, pH, 'w07', U + 11000);
    eng.resolveImpacts(g3, U + 11000 + 4500);
    check('鎌: 唯一神で無効化されたら回復なし', pH.hp === 50 && pG.hp === 40);
    // 鏡の盾: 軽減＋反射、重ねがけで反射も重なる
    reset3(pG); reset3(pH);
    r = attackWith(pG, pH, 'w01', U + 17000); // 剣8
    const mirror1 = give(pH, 'a05');
    check('鏡の盾を使える', eng.useArmor(g3, pH, mirror1.uid) === null);
    pH.hand[1] = { uid: uidSeq++, defId: 'a05' };
    check('鏡の盾を重ねられる', eng.useArmor(g3, pH, pH.hand[1].uid) === null);
    eng.resolveImpacts(g3, U + 17000 + 4500);
    check('鏡の盾2枚: 軽減8で0ダメージ・反射6', pH.hp === 50 && pG.hp === 44);
    // 反射は結界で軽減不可
    reset3(pG); reset3(pH); pG.shield = 6;
    r = attackWith(pG, pH, 'w01', U + 23000);
    const mirror2 = give(pH, 'a05');
    eng.useArmor(g3, pH, mirror2.uid);
    eng.resolveImpacts(g3, U + 23000 + 4500);
    check('反射は結界を無視（障壁も壊れない）', pH.hp === 46 && pG.hp === 47 && pG.shield === 6);
    // 反射は攻撃者が唯一神中なら無効
    reset3(pG); reset3(pH); pG.godUntil = U + 60000;
    r = attackWith(pG, pH, 'w01', U + 29000);
    const mirror3 = give(pH, 'a05');
    eng.useArmor(g3, pH, mirror3.uid);
    eng.resolveImpacts(g3, U + 29000 + 4500);
    check('反射は唯一神中の攻撃者に無効', pH.hp === 46 && pG.hp === 50);
    // 進化: 最大HP+10・現在HP+10・重ねがけ・回復上限は新しい最大HP
    reset3(pG); pG.hp = 30;
    ready(pG, U + 35000);
    const evo1 = give(pG, 'm06');
    check('進化を使える（対象選択なし）', eng.playCard(g3, pG, evo1.uid, null, U + 35000) === null);
    check('進化: 最大HP60・現在HP40', pG.maxHp === 60 && pG.hp === 40);
    ready(pG, U + 36000);
    const evo2 = give(pG, 'm06');
    eng.playCard(g3, pG, evo2.uid, null, U + 36000);
    check('進化は重ねがけ可（最大HP70）', pG.maxHp === 70 && pG.hp === 50);
    const snapEvo = eng.snapshot(g3, pG);
    check('スナップショットの最大HPが進化後', snapEvo.players.find(p => p.id === pG.id).maxHp === 70);
    ready(pG, U + 37000);
    const healCard = give(pG, 'h02');
    eng.playCard(g3, pG, healCard.uid, pG.id, U + 37000);
    check('回復は新しい最大HPまで', pG.hp === 68);
    // 退化: 最大HP-10・現在HPも新しい最大HPまで・重ねがけ・下限10・浄化で戻らない
    reset3(pG); reset3(pH); pH.hp = 30;
    ready(pG, U + 38000);
    const dev1 = give(pG, 'm07');
    check('退化を使える', eng.playCard(g3, pG, dev1.uid, pH.id, U + 38000) === null);
    check('退化: 30/50→30/40（現在HPはそのまま）', pH.hp === 30 && pH.maxHp === 40);
    pH.hp = 40;
    ready(pG, U + 39000);
    const dev2 = give(pG, 'm07');
    eng.playCard(g3, pG, dev2.uid, pH.id, U + 39000);
    check('退化: 40/40→30/30（現在HPも下がる）', pH.hp === 30 && pH.maxHp === 30);
    reset3(pH);
    ready(pG, U + 39500);
    eng.playCard(g3, pG, give(pG, 'm07').uid, pH.id, U + 39500);
    check('退化: 50/50→40/40', pH.hp === 40 && pH.maxHp === 40);
    // 進化した相手にも効く（70/70→60/60）
    pH.hp = 70; pH.maxHp = 70;
    ready(pG, U + 40000);
    eng.playCard(g3, pG, give(pG, 'm07').uid, pH.id, U + 40000);
    check('退化: 進化後70/70→60/60', pH.hp === 60 && pH.maxHp === 60);
    // 重ねがけで下限10まで
    for (let i = 0; i < 5; i++) {
      ready(pG, U + 41000 + i * 1000);
      eng.playCard(g3, pG, give(pG, 'm07').uid, pH.id, U + 41000 + i * 1000);
    }
    check('退化は重ねがけ可・下限10', pH.hp === 10 && pH.maxHp === 10 && eng.MIN_MAX_HP === 10);
    // 下限に達した相手には使えず、カードもゲージも消費しない
    ready(pG, U + 47000);
    const devFloor = give(pG, 'm07');
    const devErr = eng.playCard(g3, pG, devFloor.uid, pH.id, U + 47000);
    check('下限の相手には使えない（消費なし）',
      typeof devErr === 'string' && pG.hand[0] && pG.hand[0].uid === devFloor.uid && pG.gaugeMs >= eng.GAUGE_MS);
    // 浄化では戻らない
    ready(pH, U + 48000);
    eng.playCard(g3, pH, give(pH, 'm03').uid, pH.id, U + 48000);
    check('退化は浄化で戻らない', pH.maxHp === 10);
    // 自分・味方には使えない
    ready(pG, U + 49000);
    const devSelf = give(pG, 'm07');
    check('退化は自分に使えない', typeof eng.playCard(g3, pG, devSelf.uid, pG.id, U + 49000) === 'string' && pG.maxHp === 50);
    const gTeam = eng.createGame('team');
    const pT1 = eng.makePlayer('T1', false, 0);
    const pT2 = eng.makePlayer('T2', false, 0);
    const pT3 = eng.makePlayer('T3', false, 1);
    const pT4 = eng.makePlayer('T4', false, 1);
    gTeam.players.push(pT1, pT2, pT3, pT4); gTeam.hostId = pT1.id;
    eng.startBattle(gTeam);
    ready(pT1, U + 50000);
    const devAlly = give(pT1, 'm07');
    check('退化は味方に使えない',
      typeof eng.playCard(gTeam, pT1, devAlly.uid, pT2.id, U + 50000) === 'string' && pT2.maxHp === 50);
    // CPUは最大HPの高い相手（進化した相手）に退化を使う
    const gCpuDev = eng.createGame('solo');
    const cpuDev = eng.makePlayer('CPUテスト', true, null);
    const foeLow = eng.makePlayer('低', false, null);
    const foeHigh = eng.makePlayer('高', false, null);
    gCpuDev.players.push(cpuDev, foeLow, foeHigh); gCpuDev.hostId = cpuDev.id;
    eng.startBattle(gCpuDev);
    foeHigh.hp = 70; foeHigh.maxHp = 70;
    cpuDev.hand = cpuDev.hand.map(() => null);
    cpuDev.hand[0] = { uid: uidSeq++, defId: 'm07' };
    ready(cpuDev, U + 51000);
    cpuDev.cpuReadyAt = U + 51000;
    const origRandomDev = Math.random;
    Math.random = () => 0.1;
    try { eng.cpuAct(gCpuDev, cpuDev, U + 51000); } finally { Math.random = origRandomDev; }
    check('CPUは最大HPの高い相手に退化を使う', foeHigh.maxHp === 60 && foeHigh.hp === 60 && foeLow.maxHp === 50);
    eng.startBattle(g3);
    check('再戦で最大HP50に戻る', g3.players.every(p => p.maxHp === 50 && p.hp === 50));

    console.log('[マッチング・チャット（ユニット）]');
    eng.setMatchWaitMs(30000);
    const MT = Date.now();
    const e1 = eng.joinMatchQueue({ mode: 'solo', name: 'U1', clientId: 'u-c1', attemptId: 'u-a1' }, MT);
    const e1dup = eng.joinMatchQueue({ mode: 'solo', name: 'U1', clientId: 'u-c1', attemptId: 'u-a2' }, MT + 1000);
    check('同じ端末の二重登録防止', e1dup.queueId === e1.queueId && eng.queueCount('solo') === 1);
    e1.lastSeenAt = MT + 55000; // ポーリング継続中
    eng.processMatchQueues(MT + 60000);
    check('1人だけでは開始しない（待機継続）', !e1.matchedCode && eng.queueCount('solo') === 1);
    const e2 = eng.joinMatchQueue({ mode: 'solo', name: 'U2', clientId: 'u-c2', attemptId: 'u-a3' }, MT + 60000);
    check('30秒以上待った組は2人でCPU補充開始', !!e1.matchedCode && e1.matchedCode === e2.matchedCode);
    const matchGame = eng.games.get(e1.matchedCode);
    check('マッチ試合は4人・開始済み・チャット有効',
      matchGame && matchGame.players.length === 4 && matchGame.status === 'playing' &&
      eng.snapshot(matchGame, matchGame.players[0]).chatEnabled === true);
    // 2人で30秒待つケース（最古の待機者基準）
    const e3 = eng.joinMatchQueue({ mode: 'team', name: 'U3', clientId: 'u-c3', attemptId: 'u-a4' }, MT + 61000);
    const e4 = eng.joinMatchQueue({ mode: 'team', name: 'U4', clientId: 'u-c4', attemptId: 'u-a5' }, MT + 62000);
    e3.lastSeenAt = MT + 90000; e4.lastSeenAt = MT + 90000;
    eng.processMatchQueues(MT + 90999);
    check('30秒未満では開始しない', !e3.matchedCode);
    eng.processMatchQueues(MT + 91000);
    const teamGame = eng.games.get(e3.matchedCode);
    check('チーム戦はCPU補充で2対2開始',
      !!e3.matchedCode && teamGame.players.length === 4 &&
      teamGame.players.filter(p => p.team === 0).length === 2 &&
      teamGame.players.filter(p => p.team === 1).length === 2);
    // キャンセルと切断（ポーリング途絶）
    const e5 = eng.joinMatchQueue({ mode: 'solo', name: 'U5', clientId: 'u-c5', attemptId: 'u-a6' }, MT + 92000);
    check('キャンセルできる', eng.cancelMatch(e5.queueId, e5.token) === true && eng.queueCount('solo') === 0);
    const e6 = eng.joinMatchQueue({ mode: 'solo', name: 'U6', clientId: 'u-c6', attemptId: 'u-a7' }, MT + 93000);
    eng.processMatchQueues(MT + 93000 + 16000);
    check('ポーリングが途絶えた人はキューから外れる', eng.queueCount('solo') === 0 && !e6.matchedCode);
    eng.setMatchWaitMs(30000);

    console.log('[チュートリアル]');
    const tutApi = await req('POST', '/api/create', { kind: 'tutorial', name: '新人', icon: '⚔️' });
    const tutSnap = tutApi.json.snapshot;
    check('チュートリアルが即開始（1対1）', tutApi.status === 200 && tutSnap.status === 'playing' &&
      tutSnap.kind === 'tutorial' && tutSnap.players.length === 2 && tutSnap.tutorial.step === 0);
    check('練習相手はHP30・チャット無効',
      tutSnap.players.find(pl => pl.isCpu).hp === 30 && tutSnap.players.find(pl => pl.isCpu).name === '練習相手' &&
      tutSnap.chatEnabled === false);
    check('固定手札は武器・防具・回復のみ',
      tutSnap.myHand.every(c => ['weapon', 'armor', 'heal'].includes(c.type)) &&
      ['weapon', 'armor', 'heal'].every(t => tutSnap.myHand.some(c => c.type === t)));
    // ユニット: ステップを一通り進める
    const tut = eng.handleCreate({ kind: 'tutorial', name: '新人2' });
    const tg = tut.game, th = tut.me;
    const td = tg.players.find(pl => pl.isCpu);
    const tNow = Date.now();
    check('step0ではカード使用が止められる',
      eng.playCard(tg, th, th.hand[0].uid, td.id, tNow) !== null && tg.tutorial.step === 0);
    th.gaugeMs = 9000; th.gaugeUpdatedAt = tNow;
    eng.tutorialUpdate(tg, tNow);
    check('ゲージ満タンでstep1（攻撃）へ', tg.tutorial.step === 1);
    const tutHealCard = th.hand.find(c => eng.CARDS.find(d => d.id === c.defId).type === 'heal');
    check('step1では回復が止められる', eng.playCard(tg, th, tutHealCard.uid, th.id, tNow) !== null);
    const tutWeaponCard = th.hand.find(c => eng.CARDS.find(d => d.id === c.defId).type === 'weapon');
    check('武器で攻撃するとstep2（防御）へ',
      eng.playCard(tg, th, tutWeaponCard.uid, td.id, tNow) === null && tg.tutorial.step === 2 &&
      tg.pending.some(a => a.targetId === td.id));
    eng.tutorialUpdate(tg, tg.tutorial.nextEnemyAttackAt);
    check('敵の攻撃が予告される', tg.pending.some(a => a.attackerId === td.id && a.targetId === th.id && a.power === 8));
    const tutArmorCard = th.hand.find(c => eng.CARDS.find(d => d.id === c.defId).type === 'armor');
    check('防具で防御するとstep3（回復）へ',
      eng.useArmor(tg, th, tutArmorCard.uid) === null && tg.tutorial.step === 3);
    th.hp = 40; th.gaugeMs = 9000; th.gaugeUpdatedAt = tNow;
    const tutHeal2 = th.hand.find(c => eng.CARDS.find(d => d.id === c.defId).type === 'heal');
    check('回復するとstep4（捨てて引き直し）へ',
      eng.playCard(tg, th, tutHeal2.uid, th.id, tNow) === null && tg.tutorial.step === 4 && th.hp === 50);
    th.gaugeMs = 9000; th.gaugeUpdatedAt = tNow;
    check('捨てて引き直すとstep5（自由戦闘）へ',
      eng.handleAction(tg, th, { action: 'discard', cardUid: th.hand[0].uid }) === null && tg.tutorial.step === 5);
    check('補充は武器・防具・回復のみ（奇跡・隠しなし）',
      th.hand.every(c => ['weapon', 'armor', 'heal'].includes(eng.CARDS.find(d => d.id === c.defId).type)));
    check('プレイヤーは倒れない（HP下限1）', (() => {
      eng.applyDamage(tg, th, 999, { now: tNow, source: 'attack' });
      return th.alive && th.hp === 1;
    })());
    td.hp = 5; th.gaugeMs = 9000; th.gaugeUpdatedAt = tNow;
    const tutFinWeapon = th.hand.find(c => eng.CARDS.find(d => d.id === c.defId).type === 'weapon');
    eng.playCard(tg, th, tutFinWeapon.uid, td.id, tNow);
    eng.resolveImpacts(tg, tNow + 10000);
    check('練習相手を倒すと完了', tg.status === 'finished' && tg.winnerText === 'チュートリアル完了！');
    check('チュートリアルではチャット不可',
      eng.handleAction(tg, th, { action: 'chat', text: 'hi' }) !== null);

    // チャット検証（ユニット）
    const cpuGame = eng.createGame('solo', 'cpu');
    const cp = eng.makePlayer('CPU戦', false, null);
    cpuGame.players.push(cp); cpuGame.hostId = cp.id;
    check('CPU対戦ではチャット不可', eng.handleAction(cpuGame, cp, { action: 'chat', text: 'hi' }) !== null);
    const roomGame = eng.createGame('solo', 'room');
    const rp = eng.makePlayer('部屋', false, null, '🔥');
    roomGame.players.push(rp); roomGame.hostId = rp.id;
    check('空文字は弾かれる', eng.handleAction(roomGame, rp, { action: 'chat', text: '   ' }) !== null);
    check('61文字は弾かれる', eng.handleAction(roomGame, rp, { action: 'chat', text: 'あ'.repeat(61) }) !== null);
    check('不正スタンプは弾かれる', eng.handleAction(roomGame, rp, { action: 'chat', stamp: '煽り' }) !== null);
    check('自由文を送れる', eng.handleAction(roomGame, rp, { action: 'chat', text: '<b>こんにちは</b>' }) === null);
    check('連投は弾かれる', eng.handleAction(roomGame, rp, { action: 'chat', text: '連投' }) !== null);
    rp.lastChatAt = Date.now() - 3000;
    check('間隔を空ければ送れる', eng.handleAction(roomGame, rp, { action: 'chat', stamp: 'GG' }) === null);
    // 履歴上限30件
    for (let i = 0; i < 35; i++) {
      rp.lastChatAt = 0;
      eng.handleAction(roomGame, rp, { action: 'chat', text: `msg${i}` });
    }
    check('履歴は直近30件', roomGame.chat.length === 30 && roomGame.chat[29].text === 'msg34');
    const snapChat = eng.snapshot(roomGame, rp, { chatAfter: roomGame.chatSeq - 2 });
    check('差分スナップショットは新規分だけ', snapChat.chat.length === 2 && snapChat.chatSeq === roomGame.chatSeq);
    eng.startBattle(roomGame);
    check('再戦してもチャット履歴保持', roomGame.chat.length === 30);


    console.log('[EXP・レベル（ユニット）]');
    check('ホームにレベルとEXPバー', top.text.includes('id="level-label"') && top.text.includes('id="exp-bar-fill"') && top.text.includes('id="exp-label"'));
    check('EXP獲得量（勝利60/敗北30/引き分け50・CPU半分）',
      appJs.text.includes("expAmount = result === 'win' ? 60 : result === 'draw' ? 50 : 30") &&
      appJs.text.includes('expAmount = Math.floor(expAmount / 2)'));
    {
      // app.js の expToNextLevel / gainExp を切り出して実行する
      const src = appJs.text.slice(appJs.text.indexOf('function expToNextLevel'), appJs.text.indexOf('let ownedSkills'));
      const store = {};
      const run = new Function('lsSet', 'myLevel', 'myExp', src + '; return { expToNextLevel, gainExp, state: () => ({ myLevel, myExp }) };');
      const api = run((k, v) => { store[k] = v; }, 1, 0);
      check('必要EXPは100+5×レベル', api.expToNextLevel(1) === 105 && api.expToNextLevel(2) === 110 && api.expToNextLevel(10) === 150);
      let r = api.gainExp(104);
      check('105未満ではレベルアップしない', r.levels === 0 && api.state().myLevel === 1 && api.state().myExp === 104);
      r = api.gainExp(61);
      check('105到達でLv2・超過分繰り越し・10ルーン', r.levels === 1 && r.runes === 10 && api.state().myLevel === 2 && api.state().myExp === 60);
      r = api.gainExp(110 + 115);
      check('複数レベルアップとルーン加算', r.levels === 2 && r.runes === 20 && api.state().myLevel === 4 && api.state().myExp === 60);
      check('レベル/EXPをlocalStorageに保存', store['ra-level'] === 4 && store['ra-exp'] === 60);
    }

    console.log('[ルーン・スキル（ユニット）]');
    check('スキル30種（★1:8/★2:10/★3:9/★4:3）',
      eng.SKILLS.length === 30 &&
      [1, 2, 3, 4].map(r => eng.SKILLS.filter(x => x.rarity === r).length).join(',') === '8,10,9,3');
    check('ドロップ率 ★1 3%/★2 2%/★3 1%/★4 0.5%',
      eng.SKILL_DROP_RATE[1] === 0.03 && eng.SKILL_DROP_RATE[2] === 0.02 && eng.SKILL_DROP_RATE[3] === 0.01 && eng.SKILL_DROP_RATE[4] === 0.005);
    check('編成検証（不正・重複・4つ目を除外）',
      JSON.stringify(eng.cleanSkills(['s01', 'xxx', 's01', 's02', 's03', 's04'])) === '["s01","s02","s03"]' &&
      eng.cleanSkills('s01').length === 0);
    check('CPUにはスキルなし', eng.makePlayer('CPU', true, null, null, null, ['s01']).skills.length === 0);
    {
      const p = eng.makePlayer('P', false, null, null, null, ['s01']);
      const orig = Math.random;
      Math.random = () => 0.01;
      const dropped = eng.drawForPlayer(p);
      Math.random = () => 0.99;
      const normal = eng.drawForPlayer(p);
      Math.random = orig;
      check('ドロップ判定でスキル／通常カード', dropped.defId === 's01' && normal.defId !== 's01');
    }
    const sg = eng.createGame('solo');
    const sA = eng.makePlayer('SA', false, null, null, null, ['s01', 's05', 's15']);
    const sB = eng.makePlayer('SB', false, null);
    const sC = eng.makePlayer('SC', false, null);
    sg.players.push(sA, sB, sC); sg.hostId = sA.id;
    eng.startBattle(sg);
    let sUid = 950000;
    const sGive = (p, defId, extra) => { const c = { uid: sUid++, defId, ...(extra || {}) }; p.hand[0] = c; return c; };
    const sReady = (p, now) => { p.gaugeMs = 90000; p.gaugeUpdatedAt = now; p.frozenUntil = 0; };
    const st = Date.now();
    // 守護・闘志・弱体
    sReady(sA, st);
    check('守護で障壁12', eng.playCard(sg, sA, sGive(sA, 's01').uid, null, st) === null && sA.shield === 12);
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's02').uid, null, st);
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 'w01').uid, sB.id, st); // 剣8+6
    check('闘志で次の武器+6', sg.pending.some(a => a.targetId === sB.id && a.power === 14) && sA.attackBuff === 0);
    sg.pending = [];
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's06').uid, sB.id, st);
    sReady(sB, st); eng.playCard(sg, sB, sGive(sB, 'w01').uid, sA.id, st); // 剣8-6
    check('弱体で次の攻撃-6', sg.pending.some(a => a.targetId === sA.id && a.power === 2) && sB.weaken === 0);
    sg.pending = [];
    // 鉄壁（結界より先・毒では消費されない）
    sReady(sB, st); eng.playCard(sg, sB, sGive(sB, 's03').uid, null, st);
    sB.shield = 6;
    eng.applyDamage(sg, sB, 4, { now: st, source: 'poison' });
    check('鉄壁は毒で消費されない', sB.ironWall === true && sB.hp === 46);
    eng.applyDamage(sg, sB, 20, { now: st, source: 'attack' });
    check('鉄壁が攻撃を完全無効化し結界は残る', sB.ironWall === false && sB.hp === 46 && sB.shield === 6);
    // 不屈
    sReady(sC, st); eng.playCard(sg, sC, sGive(sC, 's04').uid, null, st);
    sC.hp = 10;
    eng.applyDamage(sg, sC, 30, { now: st, source: 'attack' });
    check('不屈でHP1で耐える', sC.alive && sC.hp === 1 && sC.undying === false);
    sC.hp = 50;
    // 狂乱＋凍結優先＋12秒ペナルティ保持
    sA.gaugeIntervalMs = 12000; sA.gaugeMs = 6000; sA.gaugeUpdatedAt = st;
    eng.playSkill(sg, sA, eng.SKILLS.find(x => x.id === 's05'), null, st, null);
    check('狂乱中は間隔1秒・割合維持', eng.snapshot(sg, sA).players.find(p => p.id === sA.id).gaugeIntervalMs === 1000);
    sA.frozenUntil = st + 4000;
    check('狂乱中でも凍結が優先', eng.gaugeReady(sA, st + 2000) === false);
    sA.frozenUntil = 0;
    sReady(sA, st + 3000);
    eng.playCard(sg, sA, sGive(sA, 'h01').uid, sA.id, st + 3000);
    check('狂乱中の消費では12秒ペナルティが残る', sA.gaugeIntervalMs === 12000);
    sA.frenzyUntil = st - 1; // 狂乱終了を模擬
    check('狂乱終了後は12秒間隔に戻る',
      eng.snapshot(sg, sA).players.find(p => p.id === sA.id).gaugeIntervalMs === 12000);
    sA.gaugeIntervalMs = 9000;
    // デバフ系
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's07').uid, null, st);
    check('毒霧は敵全員に毒15秒', sB.poisonUntil === st + 15000 && sC.poisonUntil === st + 15000);
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's08').uid, sB.id, st);
    check('呪縛は凍結6秒＋毒', sB.frozenUntil >= st + 6000 && sB.poisonUntil === st + 20000);
    sB.frozenUntil = 0; sC.frozenUntil = 0;
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's09').uid, null, st);
    check('絶望は敵全員凍結8秒', sB.frozenUntil === st + 8000 && sC.frozenUntil === st + 8000);
    sB.frozenUntil = 0; sC.frozenUntil = 0;
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's10').uid, sB.id, st);
    const hpBeforeWound = sB.hp;
    eng.applyDamage(sg, sB, 5, { now: st, source: 'poison' });
    check('古傷は毒ダメージも2倍', hpBeforeWound - sB.hp === 10);
    const hpBeforeReflect = sB.hp;
    eng.applyDamage(sg, sB, 3, { now: st, source: 'reflect' });
    check('古傷は反射には効かない', hpBeforeReflect - sB.hp === 3);
    eng.cleansePlayer(sB);
    check('浄化で古傷・弱体が消える', sB.woundUntil === 0 && sB.poisonUntil === 0);
    // 攻撃系
    sB.shield = 6;
    const hpBeforeThunder = sB.hp;
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's11').uid, sB.id, st);
    check('雷撃は即時8・結界貫通（壊れない）', hpBeforeThunder - sB.hp === 8 && sB.shield === 6 && sg.pending.length === 0);
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's12').uid, null, st);
    const volley = sg.pending.find(a => a.targetId === sB.id);
    check('斉射は全体9・結界貫通フラグ', !!volley && volley.power === 9 && volley.pierceShield === true &&
      sg.pending.filter(a => a.cardName === '斉射').length === 2);
    sB.hand[1] = { uid: sUid++, defId: 'a01' }; // 盾6
    check('斉射には防具が切れる', eng.useArmor(sg, sB, sB.hand[1].uid, st) === null);
    const hpBeforeVolley = sB.hp;
    eng.resolveImpacts(sg, st + 10000);
    check('斉射は防具軽減後に結界を素通り', hpBeforeVolley - sB.hp === 3 && sB.shield === 6);
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's13').uid, sB.id, st);
    sB.hand[1] = { uid: sUid++, defId: 'a07' }; // 鉄鎧12
    eng.useArmor(sg, sB, sB.hand[1].uid, st);
    const pierceSnap = eng.snapshot(sg, sB).pending.find(a => a.cardName === '貫通撃');
    check('貫通撃は防具軽減半分（12→6、見込み8）', pierceSnap.reduction === 6 && pierceSnap.expected === 8);
    sg.pending = [];
    sB.hp = 40; sB.shield = 6;
    sReady(sA, st); eng.playCard(sg, sA, sGive(sA, 's14').uid, null, st);
    const meteor = sg.pending.find(a => a.targetId === sB.id);
    sB.hand[1] = { uid: sUid++, defId: 'a07' };
    check('隕石は着弾8秒・防御不能で防具が切れない',
      !!meteor && meteor.undefendable === true && meteor.impactAt - st === 8000 &&
      eng.useArmor(sg, sB, sB.hand[1].uid, st) !== null);
    eng.resolveImpacts(sg, st + 9000);
    check('隕石は現在HP20%を結界が吸収して破壊', sB.hp === 38 && sB.shield === 0);
    // 追い討ち
    sC.hp = 23;
    sReady(sA, st);
    eng.playCard(sg, sA, sGive(sA, 's15', { threshold: 22 }).uid, sC.id, st);
    check('追い討ちは閾値超で不発', sC.alive && sC.hp === 23);
    sC.hp = 22;
    sReady(sA, st);
    eng.playCard(sg, sA, sGive(sA, 's15', { threshold: 22 }).uid, sC.id, st);
    check('追い討ちは閾値以下で即脱落', !sC.alive && sC.hp === 0);
    const sD = eng.makePlayer('SD', false, null);
    sg.players.push(sD); sD.hp = 5; sD.undying = true;
    sReady(sA, st);
    eng.playCard(sg, sA, sGive(sA, 's15', { threshold: 10 }).uid, sD.id, st);
    check('追い討ちは不屈でHP1で耐える', sD.alive && sD.hp === 1);
    sD.hp = 5; sD.godUntil = st + 20000;
    sReady(sA, st);
    eng.playCard(sg, sA, sGive(sA, 's15', { threshold: 10 }).uid, sD.id, st);
    check('追い討ちは唯一神中は無効', sD.alive && sD.hp === 5);
    sD.godUntil = 0;
    sGive(sA, 's15', { threshold: 17 });
    check('閾値は本人の手札にだけ見える',
      eng.snapshot(sg, sA).myHand[0].threshold === 17 &&
      !JSON.stringify(eng.snapshot(sg, sB).players).includes('threshold'));
    // スキル第2弾（s16〜s30、★4含む）
    check('スキルは30種・★4ドロップ0.5%',
      eng.SKILLS.length === 30 && eng.SKILL_DROP_RATE[4] === 0.005 &&
      eng.SKILLS.filter(x => x.rarity === 4).length === 3);
    const ng = eng.createGame('solo');
    const nA = eng.makePlayer('NA', false, null);
    const nB = eng.makePlayer('NB', false, null);
    const nC = eng.makePlayer('NC', false, null);
    ng.players.push(nA, nB, nC); ng.hostId = nA.id;
    eng.startBattle(ng);
    let nUid = 960000;
    const nGive = (pl, defId) => { const c = { uid: nUid++, defId }; pl.hand[0] = c; return c; };
    const nReady = (pl, now) => { pl.gaugeMs = 90000; pl.gaugeUpdatedAt = now; pl.frozenUntil = 0; };
    const nt = Date.now();
    // 再生・覚醒
    nA.hp = 30;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's16').uid, null, nt);
    check('再生は10秒間', nA.regenUntil === nt + 10000);
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's18').uid, null, nt);
    check('覚醒で最大HP+15・HP15回復', nA.maxHp === 65 && nA.hp === 45);
    // 反射壁（最終ダメージ半分を返す）
    nReady(nB, nt); eng.playCard(ng, nB, nGive(nB, 's17').uid, null, nt);
    nB.hp = 50; nA.hp = 50;
    eng.applyDamage(ng, nB, 20, { now: nt, source: 'attack', attackerId: nA.id });
    check('反射壁は半分受けて半分返す', nB.hp === 40 && nA.hp === 40 && nB.reflectWall === false);
    // 不死鳥（乱数を固定して復活／不発）
    const origRand = Math.random;
    nReady(nC, nt); eng.playCard(ng, nC, nGive(nC, 's19').uid, null, nt);
    nC.hp = 5; Math.random = () => 0.1;
    eng.applyDamage(ng, nC, 30, { now: nt, source: 'attack' });
    check('不死鳥は50%でHP15復活', nC.alive && nC.hp === 15 && nC.phoenix === false);
    nC.phoenix = true; nC.hp = 5; Math.random = () => 0.9;
    eng.applyDamage(ng, nC, 30, { now: nt, source: 'attack' });
    Math.random = origRand;
    check('不死鳥不発なら脱落', !nC.alive);
    nC.alive = true; nC.hp = 50;
    // 封印・衰弱・呪詛と浄化
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's20').uid, nB.id, nt);
    nReady(nB, nt);
    check('封印中は奇跡が使えない（消費なし）',
      eng.playCard(ng, nB, nGive(nB, 'm04').uid, nB.id, nt) !== null && nB.hand[0].defId === 'm04');
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's21').uid, nB.id, nt);
    nB.hp = 30;
    nReady(nB, nt); eng.playCard(ng, nB, nGive(nB, 'h01').uid, nB.id, nt);
    check('衰弱で回復半分（10→5）', nB.hp === 35);
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's23').uid, nB.id, nt);
    nReady(nB, nt); eng.playCard(ng, nB, nGive(nB, 'w01').uid, nA.id, nt);
    check('呪詛でカード使用時にHP6減る', nB.hp === 29);
    ng.pending = [];
    eng.cleansePlayer(nB);
    check('浄化で封印・衰弱・呪詛が消える',
      nB.sealUntil === 0 && nB.decayUntil === 0 && nB.curseUntil === 0);
    // 混乱（手札2枚入替・枚数は維持）
    nB.hand = nB.hand.map(() => ({ uid: nUid++, defId: 'w01' }));
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's22').uid, nB.id, nt);
    check('混乱で手札2枚が変わる', nB.hand.filter(c => c && c.defId !== 'w01').length >= 1 &&
      nB.hand.filter(Boolean).length === 10);
    // 連撃と結界（1発目で結界破壊）
    nB.hp = 50; nB.shield = 6;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's24').uid, nB.id, nt);
    check('連撃は4ダメージ3回', ng.pending.filter(a => a.cardName === '連撃').length === 3);
    eng.resolveImpacts(ng, nt + 10000);
    check('連撃は結界を1発目で壊して残りが通る', nB.shield === 0 && nB.hp === 42);
    // 吸血撃
    nA.hp = 30; nB.hp = 50;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's25').uid, nB.id, nt);
    eng.resolveImpacts(ng, nt + 10000);
    check('吸血撃は与えた分だけ回復', nB.hp === 40 && nA.hp === 40);
    // 天罰（HP最高の敵を自動で狙う）
    nB.hp = 20; nC.hp = 45;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's26').uid, null, nt);
    check('天罰はHP最高の敵へ18・着弾6秒',
      ng.pending.length === 1 && ng.pending[0].targetId === nC.id &&
      ng.pending[0].power === 18 && ng.pending[0].impactAt - nt === 6000);
    ng.pending = [];
    // 終焉（全体12＋毒）
    nB.hp = 50; nC.hp = 50; nB.poisonUntil = 0; nC.poisonUntil = 0;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's27').uid, null, nt);
    eng.resolveImpacts(ng, nt + 9000);
    check('終焉は全体12＋毒15秒',
      nB.hp === 38 && nC.hp === 38 && nB.poisonUntil === nt + 9000 + 15000);
    nB.poisonUntil = 0; nC.poisonUntil = 0;
    // 破竹（HP15・攻撃1.8倍・間隔1/2）
    nA.hp = 40;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's28').uid, null, nt);
    check('破竹でHP15・間隔4500',
      nA.hp === 15 && eng.snapshot(ng, nA).players.find(pl => pl.id === nA.id).gaugeIntervalMs === 4500);
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 'w01').uid, nB.id, nt);
    check('破竹中は武器威力1.8倍・切り捨て（剣8→14）', ng.pending.some(a => a.targetId === nB.id && a.power === 14));
    ng.pending = []; nA.bashUntil = 0;
    // 重篤（毒・凍結・不意打ち20秒）
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's29').uid, nB.id, nt);
    check('重篤は三重苦20秒',
      nB.poisonUntil === nt + 20000 && nB.frozenUntil === nt + 20000 && nB.ambushUntil === nt + 20000);
    nB.frozenUntil = 0; nB.poisonUntil = 0; nB.ambushUntil = 0;
    // 破壊の限り（手札2枚＋全体15）
    nB.hand = nB.hand.map(() => ({ uid: nUid++, defId: 'w01' }));
    nC.hand = nC.hand.map(() => ({ uid: nUid++, defId: 'w01' }));
    nB.hp = 50; nC.hp = 50;
    nReady(nA, nt); eng.playCard(ng, nA, nGive(nA, 's30').uid, null, nt);
    check('破壊の限りは全体15の予告＋手札入替',
      ng.pending.filter(a => a.cardName === '破壊の限り' && a.power === 15).length === 2 &&
      nB.hand.filter(Boolean).length === 10);
    eng.resolveImpacts(ng, nt + 10000);
    check('破壊の限りで全体15ダメージ', nB.hp === 35 && nC.hp === 35);

    console.log('[アーティファクト（ユニット）]');
    check('アーティファクト17種（パッシブ10・アクティブ7）',
      eng.ARTIFACTS.length === 17 &&
      eng.ARTIFACTS.filter(a => a.kind === 'passive').length === 10 &&
      eng.ARTIFACTS.filter(a => a.kind === 'active').length === 7 &&
      [1, 2, 3].map(r => eng.ARTIFACTS.filter(a => a.rarity === r).length).join(',') === '6,7,4');
    check('アーティファクト検証（不正IDはnull）',
      eng.cleanArtifact('art11') === 'art11' && eng.cleanArtifact('xxx') === null && eng.cleanArtifact(['art11']) === null);
    check('CPUにはアーティファクトなし',
      eng.makePlayer('CPU', true, null, null, null, [], 'art11').artifact === null);
    check('ガチャ排出プールにアーティファクト混在・重複25ルーン',
      appJs.text.includes('ARTIFACT_CATALOG.filter(a => a.rarity === rarity)') &&
      appJs.text.includes("lsGet('ra-artifacts-owned'") && appJs.text.includes("lsGet('ra-artifact-equipped'") &&
      appJs.text.includes('アーティファクト「${sk.name}」を入手'));
    check('EXP・ルーンのアーティファクト効果（宝珠1.5倍・大賢者2倍・羽根+10）',
      appJs.text.includes("artId === 'art01'") && appJs.text.includes('expAmount = Math.floor(expAmount * 1.5)') &&
      appJs.text.includes("artId === 'art02'") && appJs.text.includes('expAmount = expAmount * 2') &&
      appJs.text.includes("artId === 'art03'") && appJs.text.includes('amount += 10'));
    {
      // 出現率アップは相対倍率（武器庫の鍵: 武器の重み×1.2。乱数を境界に置いて確認）
      const keyP = eng.makePlayer('KEY', false, null, null, null, [], 'art04');
      const plainP = eng.makePlayer('PLAIN', false, null);
      const origR = Math.random;
      // 通常: 武器合計350/1000。鍵あり: 武器420/(1000+70)=約39.3%。境界の36%では通常は防具、鍵ありは武器
      let seq = [0.99, 0.36]; // 1回目=隠し判定を外す、2回目=抽選位置
      Math.random = () => seq.shift();
      const withKey = eng.drawForPlayer(keyP);
      seq = [0.99, 0.36];
      Math.random = () => seq.shift();
      const plain = eng.drawForPlayer(plainP);
      Math.random = origR;
      const typeOf = (c) => eng.CARDS.find(x => x.id === c.defId).type;
      check('武器庫の鍵で武器が出やすくなる（相対倍率）', typeOf(withKey) === 'weapon' && typeOf(plain) === 'armor');
      // 幸運のコイン: 隠し0.05%×1.25=0.0625%。0.06%の乱数では通常出ず、コインでは出る
      const coinP = eng.makePlayer('COIN', false, null, null, null, [], 'art08');
      Math.random = () => 0.0006;
      const coinDraw = eng.drawForPlayer(coinP);
      const plainDraw = eng.drawForPlayer(plainP);
      Math.random = origR;
      check('幸運のコインで隠しカード率+25%', coinDraw.defId === 'x01' && plainDraw.defId !== 'x01');
      // 魔術士の文字: スキルドロップ率×1.15（★1 3%→3.45%。3.2%の乱数で通常出ず、文字では出る）
      const mageP = eng.makePlayer('MAGE', false, null, null, null, ['s01'], 'art09');
      const skillP = eng.makePlayer('SK', false, null, null, null, ['s01']);
      Math.random = () => 0.032;
      const mageDraw = eng.drawForPlayer(mageP);
      seq = [0.032, 0.99, 0.5];
      Math.random = () => seq.shift();
      const skillDraw = eng.drawForPlayer(skillP);
      Math.random = origR;
      check('魔術士の文字でスキルドロップ率+15%', mageDraw.defId === 's01' && skillDraw.defId !== 's01');
    }
    const ag = eng.createGame('solo');
    const aA = eng.makePlayer('AA', false, null, null, null, ['s01', 's11'], 'art11');
    const aB = eng.makePlayer('AB', false, null, null, null, [], 'art13');
    const aC = eng.makePlayer('AC', false, null);
    ag.players.push(aA, aB, aC); ag.hostId = aA.id;
    eng.startBattle(ag);
    const at = Date.now();
    // 時の砂時計＋クールダウン＋ゲージ不消費
    const handBefore = aA.hand.map(c => c.uid).join(',');
    aA.gaugeMs = 0; aA.gaugeUpdatedAt = at;
    check('時の砂時計で手札全引き直し・ゲージ不消費',
      eng.useArtifact(ag, aA, null, at) === null &&
      aA.hand.map(c => c.uid).join(',') !== handBefore && aA.gaugeMs === 0 &&
      aA.artifactReadyAt === at + 60000);
    check('クールダウン中は使えない', eng.useArtifact(ag, aA, null, at + 1000) !== null);
    check('クールダウン明けに使える', eng.useArtifact(ag, aA, null, at + 60000) === null);
    // 望遠鏡（対象必須・味方は不可・20秒手札が見える）
    check('望遠鏡は対象必須', eng.useArtifact(ag, aB, null, at) !== null && aB.artifactReadyAt === 0);
    aB.artifact = 'art13';
    check('望遠鏡で敵の手札が20秒見える（本人だけ）',
      eng.useArtifact(ag, aB, aA.id, at) === null &&
      eng.snapshot(ag, aB).myArtifact.spy.hand.length === 10 &&
      eng.snapshot(ag, aB).myArtifact.spy.until === at + 20000 &&
      eng.snapshot(ag, aA).myArtifact.spy === null);
    // 運命のダイス
    aC.artifact = 'art12'; aC.artifactReadyAt = 0;
    const diceBefore = aC.hand.map(c => c.uid);
    check('運命のダイスで1枚だけ変わる',
      eng.useArtifact(ag, aC, null, at) === null &&
      aC.hand.filter((c, i) => c.uid !== diceBefore[i]).length === 1 &&
      aC.artifactReadyAt === at + 20000);
    // 命の糧（全快時は弾く・手札1枚消費で全回復）
    aC.artifact = 'art14'; aC.artifactReadyAt = 0; aC.hp = aC.maxHp;
    check('命の糧は全快時は使えない（CD不消費）',
      eng.useArtifact(ag, aC, null, at) !== null && aC.artifactReadyAt === 0);
    aC.hp = 7;
    check('命の糧で手札1枚消費・スロット使用不可・全回復',
      eng.useArtifact(ag, aC, null, at) === null && aC.hp === aC.maxHp &&
      aC.hand.filter(Boolean).length === 9 &&
      aC.disabledSlots.length === 1 &&
      ag.events.some(e => e.text && e.text.includes('を消費して全回復')));
    eng.refillHand(aC);
    check('消費スロットは補充されない',
      aC.hand.filter(Boolean).length === 9 &&
      eng.snapshot(ag, aC).myHand[aC.disabledSlots[0]] === null && eng.snapshot(ag, aC).myDisabledSlots.length === 1);
    // 命の糧を10回使えば手札0枚、11回目は使えない
    {
      const foodP = eng.makePlayer('FOOD', false, null, null, null, [], 'art14');
      foodP.hand = Array.from({ length: 10 }, (_, i) => ({ uid: 980000 + i, defId: 'w01' }));
      ag.players.push(foodP);
      let okCount = 0;
      for (let i = 0; i < 10; i++) {
        foodP.hp = 1; foodP.artifactReadyAt = 0;
        if (eng.useArtifact(ag, foodP, null, at) === null) okCount++;
      }
      foodP.hp = 1; foodP.artifactReadyAt = 0;
      check('命の糧10回で手札0枚・以降は使えない',
        okCount === 10 && foodP.hand.filter(Boolean).length === 0 &&
        foodP.disabledSlots.length === 10 &&
        eng.useArtifact(ag, foodP, null, at) !== null && foodP.artifactReadyAt === 0);
      ag.players = ag.players.filter(p => p !== foodP);
    }
    // 記録者の羽根ペン（予測3枚がそのまま引かれる）
    aC.artifact = 'art15'; aC.artifactReadyAt = 0;
    check('羽根ペンで次に引く3枚を予測',
      eng.useArtifact(ag, aC, null, at) === null &&
      eng.snapshot(ag, aC).myArtifact.predictions.length === 3);
    const predicted = eng.snapshot(ag, aC).myArtifact.predictions.slice();
    const drawnNames = [0, 1, 2].map(() => { const c = eng.drawForPlayer(aC); const d = eng.CARDS.find(x => x.id === c.defId); return d ? d.name : '?' + c.defId; });
    check('予測したカードがそのまま引かれる', JSON.stringify(drawnNames) === JSON.stringify(predicted) &&
      eng.snapshot(ag, aC).myArtifact.predictions.length === 0,
      JSON.stringify({ predicted, drawnNames, left: eng.snapshot(ag, aC).myArtifact.predictions }));
    // ギャンブラー（HPの集合は保たれる・最大HPで頭打ち）
    aA.hp = 10; aB.hp = 30; aC.hp = 50; aC.maxHp = 50;
    aC.artifact = 'art16'; aC.artifactReadyAt = 0;
    check('ギャンブラーでHP入替',
      eng.useArtifact(ag, aC, null, at) === null &&
      [aA.hp, aB.hp, aC.hp].sort((x, y) => x - y).join(',') === '10,30,50');
    // 解放の呪文（消費スロットがスキルカードに置き換わる・手札枚数は減らない）
    aA.artifact = 'art17'; aA.artifactReadyAt = 0; aA.disabledSlots = [];
    aA.hand = aA.hand.map((c, i) => ({ uid: 970000 + i, defId: 'w01' }));
    {
      const origR = Math.random;
      Math.random = () => 0.99; // 消費3枚に固定
      const err = eng.useArtifact(ag, aA, null, at);
      Math.random = origR;
      eng.refillHand(aA);
      check('解放の呪文で3スロットがスキルカードに置き換わる',
        err === null &&
        aA.hand.filter(Boolean).length === 10 &&
        aA.disabledSlots.length === 0 &&
        aA.hand.filter(c => c && ['s01', 's11'].includes(c.defId)).length === 3);
    }
    const noSkillP = eng.makePlayer('NS', false, null, null, null, [], 'art17');
    ag.players.push(noSkillP);
    check('解放の呪文は編成スキルなしでは使えない',
      eng.useArtifact(ag, noSkillP, null, at) !== null && noSkillP.artifactReadyAt === 0);
    ag.players = ag.players.filter(p => p !== noSkillP);
    // パッシブはボタンで使えない
    aC.artifact = 'art01'; aC.artifactReadyAt = 0;
    check('パッシブは常時発動（ボタン使用不可）', eng.useArtifact(ag, aC, null, at) !== null);
    // 引き直しの札（捨てたカテゴリが出やすくなる: 重み3倍の境界確認）
    {
      const tagP = eng.makePlayer('TAG', false, null, null, null, [], 'art10');
      const origR2 = Math.random;
      // 武器を捨てた場合: 武器重み350×3=1050、合計1700。抽選位置50%は通常なら防具域、札ありでは武器域
      let seq2 = [0.99, 0.5];
      Math.random = () => seq2.shift();
      const redrawn = eng.drawForPlayer(tagP, { sameType: 'weapon' });
      Math.random = origR2;
      check('引き直しの札で同カテゴリが出やすい',
        eng.CARDS.find(x => x.id === redrawn.defId).type === 'weapon');
    }

    // チュートリアルにはスキル・アーティファクトを出さない
    const tutSkill = eng.handleCreate({ kind: 'tutorial', name: '新人3', skills: ['s01'], artifact: 'art11' });
    const tutGame = tutSkill.game;
    check('チュートリアルは編成を無視', tutGame.players[0].skills.length === 0 && tutGame.players[0].artifact === null);

    console.log(`\n結果: ${passed} passed, ${failed} failed`);
    if (failed > 0) { console.log(serverLog); process.exitCode = 1; }
  } finally {
    server.kill();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
