'use strict';
/* ルーンアリーナ クライアント */
const $ = (id) => document.getElementById(id);
const ELEMENT_LABEL = { none: '無', fire: '炎', water: '水', wind: '風', light: '光', dark: '闇' };
const TYPE_LABEL = { weapon: '武器', armor: '防具', heal: '回復', miracle: '奇跡' };
const POWER_LABEL = { weapon: '攻', armor: '防', heal: '回復', miracle: '威力' };

let session = null;      // {code, playerId, token}
let snap = null;         // 最新スナップショット
let serverOffset = 0;    // serverTime - Date.now()
let selectedCardUid = null;
let lockedTargetId = null;
let lastEventSeq = 0;
const floatLabels = new Map(); // playerId -> [{text, kind, until}]
let pollTimer = null;

try { session = JSON.parse(localStorage.getItem('ra-session') || 'null'); } catch { session = null; }
$('name-input').value = localStorage.getItem('ra-name') || '';

function saveSession() {
  if (session) localStorage.setItem('ra-session', JSON.stringify(session));
  else localStorage.removeItem('ra-session');
}
function myName() {
  const n = $('name-input').value.trim() || 'プレイヤー';
  localStorage.setItem('ra-name', n);
  return n;
}
async function api(path, body) {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { 'x-player-token': session.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `エラー (${res.status})`);
  return data;
}
function applySnapshot(s) {
  snap = s;
  serverOffset = s.serverTime - Date.now();
  for (const ev of s.events || []) {
    if (ev.seq > lastEventSeq) {
      lastEventSeq = ev.seq;
      if (ev.playerId && ev.text && ['damage', 'heal', 'block', 'defend', 'status', 'down'].includes(ev.kind)) {
        const arr = floatLabels.get(ev.playerId) || [];
        arr.push({ text: ev.text, kind: ev.kind, until: Date.now() + 1400 });
        floatLabels.set(ev.playerId, arr.slice(-3));
      }
    }
  }
  render();
}
async function poll() {
  if (!session) return;
  try {
    const data = await api(`/api/state?code=${encodeURIComponent(session.code)}`);
    applySnapshot(data.snapshot);
  } catch (e) {
    if (/見つかりません|認証/.test(e.message)) { session = null; saveSession(); showScreen('home'); }
  }
}
function startPolling() {
  stopPolling();
  pollTimer = setInterval(poll, 700);
  poll();
}
function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }

async function doAction(action, extra) {
  try {
    const data = await api('/api/action', { code: session.code, action, ...extra });
    applySnapshot(data.snapshot);
    return null;
  } catch (e) {
    return e.message;
  }
}

function showScreen(name) {
  for (const s of ['home', 'lobby', 'battle']) $('screen-' + s).classList.toggle('hidden', s !== name);
}
function me() { return snap ? snap.players.find(p => p.id === snap.myId) : null; }
function isEnemy(p) {
  const m = me();
  if (!m || p.id === m.id) return false;
  return snap.mode === 'team' ? p.team !== m.team : true;
}
function selectedCard() {
  return snap ? snap.myHand.find(c => c.uid === selectedCardUid) || null : null;
}
function validTarget(card, p) {
  if (!p.alive) return false;
  if (card.target === 'enemy') return isEnemy(p);
  if (card.target === 'ally') return !isEnemy(p);
  return false;
}
function gaugeFull() { const m = me(); return m && m.gauge >= 1; }

// ---------------------------------------------------------------- ホーム操作
async function createGame(body) {
  $('home-error').textContent = '';
  try {
    const data = await api('/api/create', { name: myName(), ...body });
    session = { code: data.code, playerId: data.playerId, token: data.token };
    saveSession();
    lastEventSeq = 0;
    applySnapshot(data.snapshot);
    startPolling();
  } catch (e) { $('home-error').textContent = e.message; }
}
function showCpuTab(team) {
  $('tab-cpu-solo').classList.toggle('active', !team);
  $('tab-cpu-team').classList.toggle('active', team);
  $('panel-cpu-solo').classList.toggle('hidden', team);
  $('panel-cpu-team').classList.toggle('hidden', !team);
}
$('tab-cpu-solo').onclick = () => showCpuTab(false);
$('tab-cpu-team').onclick = () => showCpuTab(true);
$('btn-cpu-solo').onclick = () => createGame({ kind: 'cpu-solo', cpuCount: Number($('cpu-count').value) });
$('btn-cpu-team').onclick = () => createGame({ kind: 'cpu-team', teamSize: Number($('team-size').value) });
$('btn-create-room').onclick = () => createGame({ kind: 'room', mode: $('room-mode').value });
$('btn-join-room').onclick = async () => {
  $('home-error').textContent = '';
  const code = $('join-code').value.trim().toUpperCase();
  if (code.length !== 4) { $('home-error').textContent = '4文字のコードを入れてください'; return; }
  try {
    const data = await api('/api/join', { code, name: myName() });
    session = { code: data.code, playerId: data.playerId, token: data.token };
    saveSession();
    lastEventSeq = 0;
    applySnapshot(data.snapshot);
    startPolling();
  } catch (e) { $('home-error').textContent = e.message; }
};

// ---------------------------------------------------------------- 描画
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function render() {
  if (!snap) { showScreen('home'); return; }
  if (snap.status === 'waiting') { showScreen('lobby'); renderLobby(); }
  else { showScreen('battle'); renderBattle(); }
}

function renderLobby() {
  $('lobby-code').textContent = snap.code;
  $('lobby-mode').textContent = snap.mode === 'team' ? '赤 vs 青 チーム戦' : '個人戦（最大8人）';
  const m = me();
  const isHost = m && snap.hostId === m.id;
  $('lobby-players').innerHTML = snap.players.map(p => `
    <div class="lobby-player">
      <span>${esc(p.name)}${p.id === snap.myId ? '（自分）' : ''}${p.isHost ? ' 👑' : ''}</span>
      <span>
        ${snap.mode === 'team' ? `<span class="team-tag team-${p.team}">${p.team === 0 ? '赤' : '青'}</span>` : ''}
        ${isHost && p.id !== snap.myId ? `<button class="mini-btn" data-remove="${p.id}" type="button">外す</button>` : ''}
      </span>
    </div>`).join('');

  let controls = '';
  if (snap.mode === 'team' && m) {
    controls += `<div class="row">
      <button class="big-btn sub" id="btn-team-red" type="button">赤チーム</button>
      <button class="big-btn sub" id="btn-team-blue" type="button">青チーム</button>
    </div>`;
  }
  if (isHost) {
    controls += `<div class="row">
      <button class="big-btn sub" id="btn-add-cpu" type="button">CPU追加</button>
      ${snap.mode === 'team' ? '<button class="big-btn sub" id="btn-fill-cpu" type="button">CPUで人数合わせ</button>' : ''}
      <button class="big-btn sub" id="btn-toggle-mode" type="button">${snap.mode === 'team' ? '個人戦にする' : 'チーム戦にする'}</button>
    </div>
    <div class="row"><button class="big-btn" id="btn-start" type="button">バトル開始！</button></div>`;
  } else {
    controls += '<p class="subtitle">ホストの開始を待っています…</p>';
  }
  controls += '<div class="row"><button class="big-btn danger" id="btn-leave" type="button">退出</button></div>';
  $('lobby-controls').innerHTML = controls;

  const err = async (p) => { const e = await p; $('lobby-error').textContent = e || ''; };
  document.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => err(doAction('removePlayer', { playerId: b.dataset.remove })));
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on('btn-team-red', () => err(doAction('setTeam', { team: 0 })));
  on('btn-team-blue', () => err(doAction('setTeam', { team: 1 })));
  on('btn-add-cpu', () => err(doAction('addCpu')));
  on('btn-fill-cpu', () => err(doAction('fillTeamCpu')));
  on('btn-toggle-mode', () => err(doAction('setMode', { mode: snap.mode === 'team' ? 'solo' : 'team' })));
  on('btn-start', () => err(doAction('start')));
  on('btn-leave', leaveGame);
}

async function leaveGame() {
  if (session) { try { await doAction('leave'); } catch { /* ignore */ } }
  session = null; snap = null; selectedCardUid = null; lockedTargetId = null;
  saveSession(); stopPolling(); showScreen('home');
}

function playerPanel(p) {
  const card = selectedCard();
  const targetable = card && validTarget(card, p);
  const dim = card && ['enemy', 'ally'].includes(card.target) && !targetable && p.alive;
  const now = Date.now() + serverOffset;
  const incoming = snap.pending.filter(a => a.targetId === p.id);
  const labels = (floatLabels.get(p.id) || []).filter(l => l.until > Date.now());
  const chips = [
    p.frozen ? '🧊凍結' : '',
    p.poison ? '☠️毒' : '',
    p.burn ? '🔥火傷' : '',
    p.shield > 0 ? `🔮障壁${p.shield}` : '',
    p.buff > 0 ? `💪+${p.buff}` : '',
    !p.alive ? '脱落' : '',
  ].filter(Boolean).map(t => `<span class="status-chip">${t}</span>`).join('');
  const hpClass = p.hp <= p.maxHp * 0.3 ? 'low' : p.hp <= p.maxHp * 0.6 ? 'mid' : '';
  const gaugeText = !p.alive ? '—' : p.frozen ? '凍結中' : p.gauge >= 1 ? '行動可' : `あと${((1 - p.gauge) * 9.5).toFixed(1)}秒`;
  return `
  <div class="player ${p.id === snap.myId ? 'me' : ''} ${snap.mode === 'team' ? 'ally-team-' + p.team : ''} ${!p.alive ? 'dead' : ''} ${targetable ? 'targetable' : ''} ${lockedTargetId === p.id ? 'locked' : ''} ${dim ? 'dim' : ''}" data-player="${p.id}">
    ${targetable ? `<span class="tap-hint">${card.type === 'weapon' || card.target === 'enemy' ? 'タップで攻撃' : 'タップで使う'}</span>` : ''}
    <div class="p-top"><span class="pname">${esc(p.name)}${p.id === snap.myId ? '（自分）' : ''}</span><span class="php"><small>HP</small> ${p.hp}</span></div>
    <div class="hpbar ${hpClass}"><div style="width:${(p.hp / p.maxHp) * 100}%"></div></div>
    <div class="gauge-row"><div class="gaugebar ${p.gauge >= 1 ? 'full' : ''}"><div style="width:${p.gauge * 100}%"></div></div><span class="gauge-sec ${p.gauge >= 1 && p.alive ? 'full' : ''}">${gaugeText}</span></div>
    <div class="badges">${chips}</div>
    ${incoming.map(a => `<div class="incoming ${a.nullified || a.expected <= 0 ? 'blocked' : a.defenseCount ? 'defended' : ''}">${a.icon} ${a.power} → あと${Math.max(0, (a.impactAt - now) / 1000).toFixed(1)}秒${a.nullified ? '（無効）' : a.defenseCount ? `（防御${a.defenseCount}枚・予想${a.expected}）` : ''}</div>`).join('')}
    ${labels.map(l => `<div class="float-label ${l.kind}">${esc(l.text)}</div>`).join('')}
  </div>`;
}

function renderBattle() {
  const m = me();
  const allies = snap.players.filter(p => !isEnemy(p));
  const enemies = snap.players.filter(p => isEnemy(p));
  // 自分を先頭に
  allies.sort((a, b) => (b.id === snap.myId) - (a.id === snap.myId));
  $('allies').innerHTML = allies.map(playerPanel).join('');
  $('enemies').innerHTML = enemies.map(playerPanel).join('');

  const full = gaugeFull();
  const hasIncoming = snap.pending.some(a => a.targetId === snap.myId && !a.nullified && a.expected > 0);
  const sel = selectedCard();
  const locked = lockedTargetId ? snap.players.find(p => p.id === lockedTargetId) : null;
  $('selection-status').innerHTML = sel
    ? `選択中: <span class="sel-name">${sel.icon} ${esc(sel.name)}</span>（${TYPE_LABEL[sel.type]}・${ELEMENT_LABEL[sel.element]}）${sel.target === 'enemy' ? ' → 相手をタップ' : sel.target === 'ally' ? ' → 対象をタップ' : ''}`
    : locked
      ? `狙い: <span class="sel-name">${esc(locked.name)}</span> → 使うカードをタップ`
      : (m ? `自分 HP ${m.hp} ／ ${full ? '行動ゲージ満タン' : 'ゲージ充電中'}${hasIncoming ? ' ／ ⚠️攻撃が迫っています（防具をタップ）' : ''}` : '');
  $('hand').innerHTML = snap.myHand.map(c => {
    const usable = c.type === 'armor' ? hasIncoming : full;
    const defendReady = c.type === 'armor' && hasIncoming;
    const isSel = selectedCardUid === c.uid;
    return `
    <div class="card type-${c.type} el-${c.element} ${isSel ? 'selected' : ''} ${defendReady ? 'defend-ready' : ''} ${usable ? 'usable' : 'notready'}" data-card="${c.uid}">
      <div class="chip">${TYPE_LABEL[c.type]}・${ELEMENT_LABEL[c.element]}</div>
      ${isSel ? '<span class="card-badge">選択中</span>' : defendReady ? '<span class="card-badge defend">防御できる</span>' : ''}
      <div class="icon">${c.icon}</div>
      <div class="cname">${esc(c.name)}</div>
      <div class="power-row"><span class="power-label">${POWER_LABEL[c.type]}</span><span class="power">${c.power > 0 ? c.power : '—'}</span></div>
      <div class="keyword">${esc(c.keyword)}</div>
    </div>`;
  }).join('');

  renderBoard();

  document.querySelectorAll('[data-player]').forEach(el => {
    el.onclick = () => onPlayerTap(el.dataset.player);
  });
  document.querySelectorAll('[data-card]').forEach(el => {
    el.onclick = () => onCardTap(Number(el.dataset.card));
  });
}

function renderBoard() {
  const board = $('board');
  const m = me();
  if (snap.status === 'finished') {
    const isHost = m && snap.hostId === m.id;
    board.innerHTML = `
      <div class="board-title">戦況ボード</div>
      <div class="winner">🏆 ${esc(snap.winnerText || '終了')}</div>
      <div class="board-btns">
        ${isHost ? '<button class="big-btn" id="btn-rematch" type="button">もう一度</button>' : '<span class="guide">ホストの再戦を待っています…</span>'}
        <button class="big-btn sub" id="btn-leave2" type="button">ホームへ</button>
      </div>`;
    const r = $('btn-rematch'); if (r) r.onclick = () => doAction('rematch');
    $('btn-leave2').onclick = leaveGame;
    return;
  }

  const now = Date.now() + serverOffset;
  let html = '<div class="board-title">戦況ボード</div>';
  const pend = snap.pending.slice(0, 4);
  for (const a of pend) {
    const attacker = snap.players.find(p => p.id === a.attackerId);
    const target = snap.players.find(p => p.id === a.targetId);
    html += `<div class="pending-line">${a.icon} ${esc(attacker ? attacker.name : '?')} → ${esc(target ? target.name : '?')} 威力${a.power}
      <span class="cd">あと${Math.max(0, (a.impactAt - now) / 1000).toFixed(1)}秒</span>
      ${a.defenseCount ? `防具${a.defenseCount}枚・軽減合計${a.reduction}・見込みダメージ${a.expected}` : '未防御'}
      ${a.nullified ? '（属性無効！）' : ''}</div>`;
  }
  const card = selectedCard();
  if (card) {
    html += `<div class="detail-name">${card.icon} ${esc(card.name)}（${TYPE_LABEL[card.type]}・${ELEMENT_LABEL[card.element]}属性${card.power ? '・' + card.power : ''}）</div>
      <div class="detail-desc">${esc(card.desc)}</div>
      <div class="guide">${card.target === 'enemy' ? '光っている相手をタップ！' : card.target === 'ally' ? '対象をタップ！' : ''}</div>
      <div class="board-btns"><button class="mini-btn" id="btn-discard" type="button" ${gaugeFull() ? '' : 'disabled'}>このカードを捨てて引き直す（ゲージ消費）</button></div>`;
  } else if (!pend.length) {
    html += `<div class="guide">${gaugeFull() ? 'ゲージ満タン！カードを選んでください' : 'ゲージが溜まるのを待っています…（防具はいつでも切れます）'}</div>`;
  }
  if (m && !m.alive) html += '<div class="guide">脱落しました。観戦中です。</div>';
  html += '<div class="board-btns"><button class="mini-btn" id="btn-leave2" type="button">退出</button></div>';
  board.innerHTML = html;
  $('btn-leave2').onclick = leaveGame;
  const d = $('btn-discard');
  if (d) d.onclick = async () => {
    const e = await doAction('discard', { cardUid: selectedCardUid });
    if (!e) selectedCardUid = null; else showBoardError(e);
  };
}
function showBoardError(msg) {
  const board = $('board');
  board.innerHTML = `<div class="guide">⚠️ ${esc(msg)}</div>` + board.innerHTML;
}

// ---------------------------------------------------------------- 操作
async function onCardTap(uid) {
  const card = snap.myHand.find(c => c.uid === uid);
  if (!card || snap.status !== 'playing') return;
  if (selectedCardUid === uid) { selectedCardUid = null; render(); return; }

  if (card.type === 'armor') {
    const e = await doAction('defend', { cardUid: uid });
    if (e) showBoardError(e);
    return;
  }
  if (!gaugeFull()) {
    selectedCardUid = uid; // 詳細だけ見せる
    render();
    showBoardError('行動ゲージが溜まっていません');
    return;
  }
  if (['self', 'allEnemies', 'allAllies'].includes(card.target)) {
    const e = await doAction('play', { cardUid: uid });
    if (e) showBoardError(e); else selectedCardUid = null;
    return;
  }
  // 対象が先に選ばれていて有効なら即発動
  if (lockedTargetId) {
    const target = snap.players.find(p => p.id === lockedTargetId);
    if (target && validTarget(card, target)) {
      const e = await doAction('play', { cardUid: uid, targetId: lockedTargetId });
      if (e) showBoardError(e); else { selectedCardUid = null; lockedTargetId = null; }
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
    const e = await doAction('play', { cardUid: card.uid, targetId: playerId });
    if (e) showBoardError(e);
    else { selectedCardUid = null; lockedTargetId = null; }
    return;
  }
  lockedTargetId = lockedTargetId === playerId ? null : playerId;
  render();
}

// カウントダウン表示を滑らかに更新（再描画は軽く）
setInterval(() => {
  if (snap && snap.status === 'playing' && snap.pending.length) renderBattle();
}, 250);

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
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isStandalone) showInstallBanner();
});
function showInstallBanner() {
  const banner = $('install-banner');
  banner.innerHTML = '📱 アプリとして使う <button id="install-btn" type="button">ホーム画面に追加</button>';
  banner.classList.remove('hidden');
  $('install-btn').onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => {});
    deferredPrompt = null;
    banner.classList.add('hidden');
  };
}
if (!isStandalone && /iPhone|iPad|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent)) {
  const banner = $('install-banner');
  banner.textContent = '📱 アプリとして使う: 共有ボタン →「ホーム画面に追加」で全画面で遊べます';
  banner.classList.remove('hidden');
}
function updateOnline() {
  $('offline-banner').classList.toggle('hidden', navigator.onLine);
}
window.addEventListener('online', updateOnline);
window.addEventListener('offline', updateOnline);
updateOnline();

// セッション復帰
if (session) startPolling();
else showScreen('home');
