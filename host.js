'use strict';
/* =========================================================
   KUIZ TARIK TALI — skrin hos (projektor / laptop)
   Telefon pemain bersambung terus ke skrin ini melalui PeerJS (WebRTC).
   ========================================================= */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const TEAMS = ['red', 'blue'];
const LABEL = { red: 'Merah', blue: 'Biru' };
const other = (t) => (t === 'red' ? 'blue' : 'red');
const LS_Q = 'ktt_questions', LS_S = 'ktt_settings';

/* ---------------- Tetapan ---------------- */
const SCHEMA = [
  { k: 'maxMembers', t: 'Ahli maksimum setiap pasukan', h: 'Termasuk ketua', min: 1, max: 60, def: 6 },
  { k: 'regTime', t: 'Masa pendaftaran ahli (saat)', h: 'Dikira selepas ketua cipta pasukan', min: 10, max: 900, step: 5, def: 90 },
  { k: 'qTime', t: 'Masa menjawab setiap soalan (saat)', min: 5, max: 120, def: 20 },
  { k: 'basePoints', t: 'Markah jawapan betul', h: 'Lebih pantas = lebih markah (50% hingga 100%)', min: 10, max: 1000, step: 10, def: 100 },
  { k: 'fastBonus', t: 'Bonus jawapan betul pertama', h: 'Pasukan terpantas juga dapat tarikan ekstra', min: 0, max: 1000, step: 10, def: 50 },
  { k: 'pull', t: 'Kekuatan tarikan', h: 'Lebih tinggi = permainan lebih singkat', min: 5, max: 100, def: 20 },
  { k: 'wrongPenalty', t: 'Penalti jawapan salah (%)', h: 'Tali tertarik ke arah lawan', min: 0, max: 200, step: 5, def: 60 },
  { k: 'noAnswerPenalty', t: 'Penalti tidak menjawab (%)', h: 'Untuk ahli yang lambat sehingga masa tamat', min: 0, max: 200, step: 5, def: 40 },
  { k: 'revealTime', t: 'Masa paparan jawapan (saat)', min: 2, max: 20, def: 4 },
  { k: 'shuffle', t: 'Susun soalan secara rawak', bool: true, def: true },
  { k: 'shuffleOpts', t: 'Susun pilihan jawapan secara rawak', bool: true, def: false },
  { k: 'music', t: 'Kelantangan muzik (%)', min: 0, max: 100, step: 5, def: 50 },
  { k: 'sfx', t: 'Kelantangan kesan bunyi (%)', min: 0, max: 100, step: 5, def: 85 },
];
const SAMPLE = [
  { q: 'Apakah ibu negara Malaysia?', o: ['Putrajaya', 'Kuala Lumpur', 'Johor Bahru', 'Kuching'], a: 1 },
  { q: 'Berapakah hasil 7 × 8?', o: ['54', '56', '64', '48'], a: 1 },
  { q: 'Planet manakah paling hampir dengan Matahari?', o: ['Venus', 'Marikh', 'Utarid', 'Bumi'], a: 2 },
  { q: 'Gunung tertinggi di Malaysia ialah...', o: ['Gunung Tahan', 'Gunung Kinabalu', 'Gunung Ledang', 'Gunung Jerai'], a: 1 },
  { q: 'Berapakah bilangan negeri di Malaysia?', o: ['11', '12', '13', '14'], a: 2 },
  { q: 'Gas apakah yang kita perlukan untuk bernafas?', o: ['Nitrogen', 'Oksigen', 'Karbon dioksida', 'Helium'], a: 1 },
  { q: 'Sungai terpanjang di Malaysia ialah...', o: ['Sungai Pahang', 'Sungai Perak', 'Sungai Rajang', 'Sungai Kinabatangan'], a: 2 },
  { q: 'Jumlah sudut dalam sebuah segi tiga ialah...', o: ['90°', '180°', '270°', '360°'], a: 1 },
  { q: 'Haiwan manakah ialah mamalia?', o: ['Penyu', 'Buaya', 'Ikan paus', 'Jerung'], a: 2 },
  { q: 'Tanah Melayu mencapai kemerdekaan pada tahun...', o: ['1945', '1957', '1963', '1965'], a: 1 },
  { q: 'Biru dicampur kuning menghasilkan warna...', o: ['Ungu', 'Oren', 'Hijau', 'Coklat'], a: 2 },
  { q: 'Berapakah 15% daripada 200?', o: ['20', '25', '30', '35'], a: 2 },
];

const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const settings = Object.assign(Object.fromEntries(SCHEMA.map((s) => [s.k, s.def])), load(LS_S, {}));
let questions = load(LS_Q, null) || structuredClone(SAMPLE);
const saveS = () => localStorage.setItem(LS_S, JSON.stringify(settings));
const saveQ = () => localStorage.setItem(LS_Q, JSON.stringify(questions));

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id)); }

function applyVolumes() {
  const on = !muted;
  Sound.setVolume('music', on ? settings.music / 100 : 0);
  Sound.setVolume('sfx', on ? settings.sfx / 100 : 0);
}
let muted = false;
$('#soundToggle').onclick = () => { Sound.init(); muted = !muted; $('#soundToggle').textContent = muted ? '🔇' : '🔊'; applyVolumes(); };

/* ---------------- Editor soalan ---------------- */
function validQuestions() {
  return questions
    .map((x) => ({ q: (x.q || '').trim(), o: x.o.map((s) => (s || '').trim()), a: x.a }))
    .filter((x) => x.q && x.o[x.a] && x.o.filter(Boolean).length >= 2);
}
function renderQuestions() {
  $('#qCount').textContent = `(${validQuestions().length} sedia / ${questions.length})`;
  $('#qList').innerHTML = questions.map((x, i) => `
    <div class="qitem" data-i="${i}">
      <div class="qhead">
        <span class="qnum">${i + 1}</span>
        <textarea rows="2" data-f="q" placeholder="Tulis soalan di sini" aria-label="Soalan ${i + 1}">${esc(x.q)}</textarea>
        <button class="del" data-del title="Padam soalan" aria-label="Padam soalan ${i + 1}">✕</button>
      </div>
      <div class="qopts">
        ${[0, 1, 2, 3].map((j) => `
          <label class="qopt opt-${j} ${x.a === j ? 'correct' : ''}">
            <input type="radio" name="a${i}" value="${j}" ${x.a === j ? 'checked' : ''} aria-label="Jawapan betul ${'ABCD'[j]}">
            <input type="text" data-o="${j}" value="${esc(x.o[j])}" placeholder="Pilihan ${'ABCD'[j]}">
          </label>`).join('')}
      </div>
    </div>`).join('') || '<p class="muted">Tiada soalan lagi. Tekan "Tambah soalan" untuk mula.</p>';
}
$('#qList').addEventListener('input', (e) => {
  const item = e.target.closest('.qitem'); if (!item) return;
  const x = questions[item.dataset.i];
  if (e.target.dataset.f === 'q') x.q = e.target.value;
  else if (e.target.dataset.o) x.o[e.target.dataset.o] = e.target.value;
  else if (e.target.type === 'radio') {
    x.a = Number(e.target.value);
    item.querySelectorAll('.qopt').forEach((l, j) => l.classList.toggle('correct', j === x.a));
  }
  saveQ();
  $('#qCount').textContent = `(${validQuestions().length} sedia / ${questions.length})`;
  renderEstimate();
});
$('#qList').addEventListener('click', (e) => {
  if (!e.target.closest('[data-del]')) return;
  const i = Number(e.target.closest('.qitem').dataset.i);
  if (!confirm(`Padam soalan ${i + 1}?`)) return;
  questions.splice(i, 1); saveQ(); renderQuestions(); renderEstimate();
});
$('#addQ').onclick = () => {
  questions.push({ q: '', o: ['', '', '', ''], a: 0 }); saveQ(); renderQuestions();
  const items = document.querySelectorAll('.qitem'); const last = items[items.length - 1];
  last.scrollIntoView({ behavior: 'smooth', block: 'center' }); last.querySelector('textarea').focus();
};
$('#resetQ').onclick = () => { if (confirm('Ganti semua soalan dengan soalan contoh?')) { questions = structuredClone(SAMPLE); saveQ(); renderQuestions(); renderEstimate(); } };
$('#exportQ').onclick = () => {
  const blob = new Blob([JSON.stringify(questions, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'soalan-tarik-tali.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('#importQ').onclick = () => $('#importFile').click();
$('#importFile').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data)) throw new Error();
    const clean = data.map((x) => ({
      q: String(x.q ?? ''), a: Math.min(3, Math.max(0, Number(x.a) || 0)),
      o: [0, 1, 2, 3].map((j) => String((x.o || [])[j] ?? '')),
    }));
    questions = clean; saveQ(); renderQuestions(); renderEstimate(); toast(`${clean.length} soalan diimport`);
  } catch { toast('Fail tidak sah. Gunakan fail JSON yang dieksport dari sini.'); }
  e.target.value = '';
};

/* ---------------- Borang tetapan ---------------- */
function renderSettings() {
  $('#settingsForm').innerHTML = SCHEMA.map((s) => `
    <label class="set-row">
      <span class="lbl"><strong>${s.t}</strong>${s.h ? `<small>${s.h}</small>` : ''}</span>
      ${s.bool ? `<input type="checkbox" data-k="${s.k}" ${settings[s.k] ? 'checked' : ''}>`
    : `<input type="number" data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.step || 1}" value="${settings[s.k]}">`}
    </label>`).join('');
}
$('#settingsForm').addEventListener('change', (e) => {
  const k = e.target.dataset.k; const s = SCHEMA.find((x) => x.k === k); if (!s) return;
  if (s.bool) settings[k] = e.target.checked;
  else {
    const v = Math.min(s.max, Math.max(s.min, Math.round(Number(e.target.value) || s.def)));
    settings[k] = v; e.target.value = v;
  }
  saveS(); renderEstimate(); applyVolumes();
});
function renderEstimate() {
  const n = Math.ceil(100 / (settings.pull * 1.1));
  const have = validQuestions().length;
  $('#estimate').textContent = `Pasukan yang jawab semua betul dengan pantas perlu sekurang-kurangnya ${n} soalan untuk menang. Anda ada ${have} soalan sedia.`
    + (have < n * 2 ? ' Tambah soalan atau naikkan kekuatan tarikan supaya bendera sempat melepasi garisan.' : '');
}

/* ---------------- Rangkaian (PeerJS) ---------------- */
let peer = null, hostId = null, phase = 'setup';
const players = new Map(); // pid -> pemain
const teams = { red: null, blue: null };
const joinBase = () => new URL('join.html', location.href).href;
const members = (t) => [...players.values()].filter((p) => p.team === t);
const online = (t) => members(t).filter((p) => p.online);

function setStatus(cls, text) { const s = $('#netStatus'); s.className = 'status ' + cls; s.textContent = text; }
function send(conn, msg) { if (conn && conn.open) { try { conn.send(msg); } catch { /* sambungan terputus */ } } }
function broadcast(fn) { players.forEach((p) => { const m = fn(p); if (m) send(p.conn, m); }); }

function createPeer() {
  if (typeof Peer === 'undefined') { setStatus('err', 'Pustaka sambungan gagal dimuat. Semak internet dan muat semula.'); return; }
  hostId = 'ktt-' + rid(6);
  setStatus('', 'Menyambung ke pelayan...');
  peer = new Peer(hostId, { debug: 1 });
  peer.on('open', () => { setStatus('ok', 'Sedia. Telefon boleh imbas sekarang.'); renderLobby(); });
  peer.on('connection', (conn) => {
    conn.on('data', (d) => onMsg(conn, d));
    conn.on('close', () => {
      const p = players.get(conn.pid);
      if (p && p.conn === conn) { p.online = false; refreshLive(); }
    });
  });
  peer.on('disconnected', () => {
    setStatus('', 'Sambungan pelayan terputus, menyambung semula...');
    setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1500);
  });
  peer.on('error', (e) => {
    if (e.type === 'unavailable-id') { peer.destroy(); createPeer(); return; }
    if (e.type === 'peer-unavailable') return;
    setStatus('err', `Ralat sambungan (${e.type}). Semak internet anda.`);
  });
}

function joinReason(t) {
  const team = teams[t];
  if (!team) return 'Pasukan ini belum dicipta. Tunggu ketua anda imbas QR ketua dahulu.';
  if (phase !== 'lobby') return 'Permainan sudah bermula.';
  if (!team.open) return 'Pendaftaran pasukan ini sudah ditutup.';
  if (members(t).length >= settings.maxMembers) return `Pasukan sudah penuh (${settings.maxMembers} orang).`;
  return '';
}
const cleanName = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

function addPlayer(conn, pid, name, team, leader) {
  const p = { pid, name, team, leader, conn, online: true, pts: 0, correct: 0, wrong: 0 };
  conn.pid = pid; players.set(pid, p);
  send(conn, { type: 'welcome', name, team, leader, teamName: teams[team].name });
  Sound.play('join');
  refreshLive(); sendLobby();
}

function onMsg(conn, m) {
  if (!m || typeof m !== 'object') return;
  const pid = String(m.pid || conn.pid || '').slice(0, 40);
  if (m.type === 'hello') {
    const p = players.get(pid);
    if (p) { // telefon bersambung semula
      p.conn = conn; p.online = true; conn.pid = pid;
      send(conn, { type: 'welcome', name: p.name, team: p.team, leader: p.leader, teamName: teams[p.team].name });
      sendPhase(p); refreshLive(); return;
    }
    if (m.role === 'leader') send(conn, { type: 'info', role: 'leader', available: phase === 'lobby' ? TEAMS.filter((t) => !teams[t]) : [] });
    else {
      const t = TEAMS.includes(m.team) ? m.team : null;
      send(conn, { type: 'info', role: 'member', team: t, teamName: t && teams[t] ? teams[t].name : '', reason: t ? joinReason(t) : 'Kod QR tidak sah.' });
    }
    return;
  }
  if (m.type === 'createTeam') {
    const t = m.team, name = cleanName(m.name, 20), tname = cleanName(m.teamName, 24);
    if (phase !== 'lobby' || !TEAMS.includes(t)) return send(conn, { type: 'error', msg: 'Lobi tidak dibuka.' });
    if (teams[t]) return send(conn, { type: 'error', msg: `Pasukan ${LABEL[t]} sudah diambil. Pilih warna lain.`, available: TEAMS.filter((x) => !teams[x]) });
    if (!name || !tname) return send(conn, { type: 'error', msg: 'Isi nama anda dan nama pasukan.' });
    teams[t] = { name: tname, open: true, regEnds: Date.now() + settings.regTime * 1000, score: 0 };
    addPlayer(conn, pid, name, t, true);
    return;
  }
  if (m.type === 'join') {
    const t = m.team, name = cleanName(m.name, 20);
    if (!TEAMS.includes(t)) return;
    const why = joinReason(t);
    if (why) return send(conn, { type: 'error', msg: why });
    if (!name) return send(conn, { type: 'error', msg: 'Isi nama anda.' });
    if (members(t).some((p) => p.name.toLowerCase() === name.toLowerCase())) return send(conn, { type: 'error', msg: 'Nama ini sudah digunakan dalam pasukan. Tambah huruf atau nombor.' });
    addPlayer(conn, pid, name, t, false);
    return;
  }
  if (m.type === 'answer') onAnswer(players.get(conn.pid), m.qi, m.choice);
}

function lobbyMsg(p) {
  return { type: 'lobby', teamName: teams[p.team].name, members: members(p.team).map((x) => (x.leader ? '👑 ' : '') + x.name) };
}
function sendLobby() { if (phase === 'lobby') broadcast(lobbyMsg); }

function sendPhase(p) {
  if (phase === 'lobby') send(p.conn, lobbyMsg(p));
  else if (phase === 'countdown') send(p.conn, { type: 'countdown' });
  else if (phase === 'question') {
    if (game.answers.has(p.pid)) send(p.conn, { type: 'ack' });
    else send(p.conn, questionMsg(Math.max(0, game.dur - (performance.now() - game.start))));
  } else if (phase === 'reveal') send(p.conn, revealMsg(p));
  else if (phase === 'end' && game.result) send(p.conn, endMsg(p));
}

/* ---------------- Lobi ---------------- */
function qrSvg(text) {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
}
function renderLobby() {
  if (!hostId || !peer || !peer.open) return;
  const lUrl = `${joinBase()}?h=${hostId}&r=leader`;
  const both = teams.red && teams.blue;
  $('#leaderQr').innerHTML = both ? '<div style="display:grid;place-items:center;height:100%;color:#0b1a4a;font-weight:700;font-size:1.2rem">Kedua-dua pasukan sudah dicipta ✓</div>' : qrSvg(lUrl);
  $('#leaderUrl').textContent = both ? '' : lUrl;
  TEAMS.forEach((t) => {
    const team = teams[t], el = $('#slot-' + t);
    el.classList.toggle('ready', !!team);
    if (!team) {
      el.innerHTML = `<p class="wait"><span class="big">${LABEL[t]}</span>Menunggu ketua pasukan ${LABEL[t].toLowerCase()}...</p>`;
      return;
    }
    const url = `${joinBase()}?h=${hostId}&t=${t}`;
    const ms = members(t);
    el.innerHTML = `
      <div class="tname">${esc(team.name)}</div>
      <div class="muted">${ms.length} / ${settings.maxMembers} ahli</div>
      ${team.open ? `<div class="qr">${qrSvg(url)}</div><div class="muted">Ahli pasukan, imbas untuk masuk</div>` : ''}
      <div class="reg-timer ${team.open ? '' : 'closed'}" id="reg-${t}"></div>
      <ul class="members">${ms.map((p) => `<li class="${p.online ? '' : 'off'}">${p.leader ? '👑 ' : ''}${esc(p.name)}</li>`).join('')}</ul>
      <div class="slot-actions">
        ${team.open ? `<button class="btn small ghost" data-ext="${t}">+30 saat</button><button class="btn small ghost" data-close="${t}">Tutup pendaftaran</button>`
    : `<button class="btn small ghost" data-reopen="${t}">Buka semula 60 saat</button>`}
      </div>`;
  });
  $('#startBtn').disabled = !both;
  tickReg();
}
function tickReg() {
  TEAMS.forEach((t) => {
    const team = teams[t]; if (!team) return;
    const left = Math.ceil((team.regEnds - Date.now()) / 1000);
    if (team.open && left <= 0) { team.open = false; renderLobby(); return; }
    const el = $('#reg-' + t); if (!el) return;
    el.textContent = team.open ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Pendaftaran ditutup';
  });
}
setInterval(() => { if (phase === 'lobby') tickReg(); }, 500);
$('#lobby').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const { ext, close, reopen } = b.dataset;
  if (ext) teams[ext].regEnds += 30000;
  if (close) teams[close].open = false;
  if (reopen) { teams[reopen].open = true; teams[reopen].regEnds = Date.now() + 60000; }
  if (ext || close || reopen) renderLobby();
});
function refreshLive() {
  if (phase === 'lobby') renderLobby();
  else if (phase !== 'setup' && game) updateHud();
}

$('#openLobby').onclick = () => {
  if (!validQuestions().length) { toast('Sediakan sekurang-kurangnya satu soalan lengkap dahulu.'); return; }
  Sound.init(); applyVolumes(); Sound.startMusic(0);
  phase = 'lobby'; show('lobby');
  if (!peer || peer.destroyed) createPeer(); else renderLobby();
};
$('#backSetup').onclick = () => {
  if ((teams.red || teams.blue) && !confirm('Kembali ke tetapan? Pasukan yang sudah berdaftar kekal, tetapi tiada pendaftaran baharu semasa di tetapan.')) return;
  phase = 'setup'; Sound.stopMusic(); show('setup');
};
$('#startBtn').onclick = () => startGame();

/* ---------------- Arena tarik tali (SVG) ---------------- */
const NS = 'http://www.w3.org/2000/svg';
const CX = 600, GROUND = 300, ROPE_Y = 230, REACH = 240; // REACH = jarak pusat ke garisan penamat
const arena = { disp: 0, target: 0, wobble: 0, raf: 0 };

function figure(i) {
  return `<g class="fig" style="animation-delay:${-i * 0.23}s">
    <ellipse cx="-4" cy="2" rx="34" ry="6" fill="rgba(0,0,0,.45)"/>
    <path d="M-6 -52 L20 0 M-6 -52 L-26 -2" stroke-width="12"/>
    <path d="M-6 -52 L-30 -104" stroke-width="16"/>
    <path d="M-27 -97 L26 -71 M-22 -88 L40 -70" stroke-width="9"/>
    <circle cx="-40" cy="-124" r="16" stroke-width="0" class="head"/>
    <path d="M-56 -128 Q-40 -142 -24 -130" stroke-width="5" class="band"/>
  </g>`;
}
function buildArena() {
  const svg = $('#arena');
  const figs = (t) => [0, 1, 2, 3].map((i) => {
    const x = t === 'red' ? CX - 130 - i * 82 : CX + 130 + i * 82;
    return `<g transform="translate(${x},${GROUND})${t === 'blue' ? ' scale(-1,1)' : ''}">${figure(i)}</g>`;
  }).join('');
  svg.innerHTML = `
  <defs>
    <linearGradient id="gRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a92"/><stop offset="1" stop-color="#c3123a"/></linearGradient>
    <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9af5ff"/><stop offset="1" stop-color="#0b9bb8"/></linearGradient>
    <linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2d78"/><stop offset="1" stop-color="#050b22" stop-opacity="0"/></linearGradient>
    <linearGradient id="gZoneR" x1="0" x2="1"><stop offset="0" stop-color="#ff3355" stop-opacity=".28"/><stop offset="1" stop-color="#ff3355" stop-opacity="0"/></linearGradient>
    <linearGradient id="gZoneB" x1="1" x2="0"><stop offset="0" stop-color="#2ee6ff" stop-opacity=".24"/><stop offset="1" stop-color="#2ee6ff" stop-opacity="0"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect x="0" y="${GROUND}" width="1200" height="80" fill="url(#gFloor)"/>
  <line x1="0" y1="${GROUND}" x2="1200" y2="${GROUND}" stroke="#4a63c9" stroke-opacity=".6" stroke-width="2"/>
  <rect x="0" y="90" width="${CX - REACH}" height="${GROUND - 90}" fill="url(#gZoneR)"/>
  <rect x="${CX + REACH}" y="90" width="${CX - REACH}" height="${GROUND - 90}" fill="url(#gZoneB)"/>
  <line x1="${CX}" y1="120" x2="${CX}" y2="${GROUND + 20}" stroke="#fff" stroke-opacity=".25" stroke-width="3" stroke-dasharray="4 8"/>
  <g class="finish-line" filter="url(#glow)">
    <line x1="${CX - REACH}" y1="100" x2="${CX - REACH}" y2="${GROUND + 30}" stroke="#ff3355" stroke-width="5" stroke-dasharray="14 8"/>
    <line x1="${CX + REACH}" y1="100" x2="${CX + REACH}" y2="${GROUND + 30}" stroke="#2ee6ff" stroke-width="5" stroke-dasharray="14 8"/>
  </g>
  <text x="${CX - REACH}" y="88" text-anchor="middle" fill="#ff8aa0" font-family="Outfit" font-weight="700" font-size="16">Garisan penamat</text>
  <text x="${CX + REACH}" y="88" text-anchor="middle" fill="#8ff3ff" font-family="Outfit" font-weight="700" font-size="16">Garisan penamat</text>
  <g id="tug">
    <path id="rope" d="" fill="none" stroke="#d9a75c" stroke-width="10" stroke-linecap="round"/>
    <path id="rope2" d="" fill="none" stroke="#8a5a1e" stroke-width="10" stroke-dasharray="5 7" stroke-opacity=".7"/>
    <g class="team" id="team-red" stroke="url(#gRed)" fill="none" stroke-linecap="round">${figs('red')}</g>
    <g class="team" id="team-blue" stroke="url(#gBlue)" fill="none" stroke-linecap="round">${figs('blue')}</g>
    <g id="flag" filter="url(#glow)">
      <line x1="${CX}" y1="${ROPE_Y}" x2="${CX}" y2="${ROPE_Y + 62}" stroke="#ffe3a0" stroke-width="4"/>
      <path id="pennant" d="M${CX} ${ROPE_Y + 6} L${CX + 46} ${ROPE_Y + 22} L${CX} ${ROPE_Y + 40} Z" fill="#ffc23d"/>
      <circle cx="${CX}" cy="${ROPE_Y}" r="11" fill="#ffc23d"/>
    </g>
  </g>`;
  svg.querySelectorAll('#team-red .head').forEach((h) => h.setAttribute('fill', 'url(#gRed)'));
  svg.querySelectorAll('#team-blue .head').forEach((h) => h.setAttribute('fill', 'url(#gBlue)'));
  svg.querySelectorAll('.band').forEach((b) => b.setAttribute('stroke', '#ffc23d'));
  arena.disp = arena.target = 0;
  cancelAnimationFrame(arena.raf); arena.raf = requestAnimationFrame(animateArena);
}
function animateArena(ts) {
  const a = arena;
  a.disp += (a.target - a.disp) * 0.07;
  a.wobble *= 0.94;
  const x = (a.disp / 100) * REACH;
  const tug = document.getElementById('tug');
  if (tug) {
    tug.setAttribute('transform', `translate(${x.toFixed(2)},0)`);
    const sag = 8 + Math.sin(ts / 90) * a.wobble;
    const d = `M-400 ${ROPE_Y} Q${CX} ${ROPE_Y + sag} 1600 ${ROPE_Y}`;
    document.getElementById('rope').setAttribute('d', d);
    document.getElementById('rope2').setAttribute('d', d);
    const flap = Math.sin(ts / 160) * 4;
    document.getElementById('pennant').setAttribute('d', `M${CX} ${ROPE_Y + 6} L${CX + 46} ${ROPE_Y + 22 + flap} L${CX} ${ROPE_Y + 40} Z`);
    document.getElementById('pennant').setAttribute('fill', a.disp < -4 ? '#ff3355' : a.disp > 4 ? '#2ee6ff' : '#ffc23d');
  }
  a.raf = requestAnimationFrame(animateArena);
}
function pullAnim(puller) {
  arena.wobble = 10;
  TEAMS.forEach((t) => {
    const g = document.getElementById('team-' + t); if (!g) return;
    g.classList.remove('pulling', 'slipping'); void g.getBBox();
    g.classList.add(t === puller ? 'pulling' : 'slipping');
  });
  const w = $('#arenaWrap'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
  Sound.play('pull');
}

/* ---------------- Logik permainan ---------------- */
let game = null;
const fmt = (n) => Math.round(n).toLocaleString('ms-MY');

function startGame() {
  if (!(teams.red && teams.blue)) return;
  TEAMS.forEach((t) => { teams[t].open = false; teams[t].score = 0; });
  players.forEach((p) => { p.pts = 0; p.correct = 0; p.wrong = 0; });
  const qs = validQuestions();
  game = { qs: settings.shuffle ? shuffle(qs) : qs, qi: -1, pos: 0, answers: new Map(), timers: [], result: null };
  show('game'); buildArena(); updateHud();
  $('#qText').textContent = 'Bersedia...'; $('#qOpts').innerHTML = '';
  $('#feedRed').innerHTML = $('#feedBlue').innerHTML = '';
  phase = 'countdown';
  broadcast(() => ({ type: 'countdown' }));
  Sound.startMusic(0); Sound.setIntensity(0);
  const steps = ['3', '2', '1', 'Tarik!'];
  const ov = $('#overlay'); ov.classList.add('show');
  steps.forEach((s, i) => later(() => {
    ov.innerHTML = `<div class="big">${s}</div>`;
    Sound.play(i < 3 ? 'count' : 'go');
  }, i * 900));
  later(() => { ov.classList.remove('show'); nextQuestion(); }, steps.length * 900 + 200);
}
function later(fn, ms) { const id = setTimeout(fn, ms); game.timers.push(id); return id; }
function clearTimers() { game.timers.forEach(clearTimeout); game.timers = []; clearInterval(game.tick); }

function questionMsg(ms) {
  return { type: 'question', qi: game.qi, total: game.qs.length, text: game.q.text, opts: game.q.opts, ms };
}
function nextQuestion() {
  clearTimers();
  game.qi++;
  if (game.qi >= game.qs.length) return endGame('habis');
  const src = game.qs[game.qi];
  let opts = src.o.map((text, i) => ({ text, ok: i === src.a })).filter((o) => o.text);
  if (settings.shuffleOpts) opts = shuffle(opts);
  game.q = { text: src.q, opts: opts.map((o) => o.text), ans: opts.findIndex((o) => o.ok) };
  game.answers = new Map(); game.first = null;
  game.dur = settings.qTime * 1000; game.start = performance.now(); game.lastSec = settings.qTime;
  game.size = { red: Math.max(1, online('red').length), blue: Math.max(1, online('blue').length) };
  phase = 'question';
  Sound.setIntensity(1);
  const card = $('#qcard'); card.classList.remove('revealed', 'enter'); void card.offsetWidth; card.classList.add('enter');
  $('#qText').textContent = src.q;
  $('#qOpts').innerHTML = game.q.opts.map((o, i) => `<div class="hopt opt-${i} ${i === game.q.ans ? 'right' : ''}"><span class="lt">${'ABCD'[i]}</span><span>${esc(o)}</span><span class="cnt" id="cnt${i}"></span></div>`).join('');
  $('#qNum').textContent = `Soalan ${game.qi + 1} / ${game.qs.length}`;
  $('#feedRed').innerHTML = $('#feedBlue').innerHTML = '';
  broadcast(() => questionMsg(game.dur));
  updateHud();
  game.tick = setInterval(tickQuestion, 100);
  tickQuestion();
}
function tickQuestion() {
  const left = Math.max(0, game.dur - (performance.now() - game.start));
  const sec = Math.ceil(left / 1000);
  $('#timerNum').textContent = sec;
  $('#timerBar').style.strokeDashoffset = 276.5 * (1 - left / game.dur);
  $('#timer').classList.toggle('urgent', sec <= 5);
  if (sec < game.lastSec) { game.lastSec = sec; if (sec <= 5 && sec > 0) Sound.play('tick', true); }
  if (left <= 0) reveal();
}

function move(delta, puller) {
  game.pos = Math.max(-100, Math.min(100, game.pos + delta));
  arena.target = game.pos;
  pullAnim(puller);
}
function checkWin() {
  if (Math.abs(game.pos) >= 100) { endGame('tali'); return true; }
  return false;
}
function chip(p, cls, text) {
  const feed = $(p.team === 'red' ? '#feedRed' : '#feedBlue');
  const c = document.createElement('div'); c.className = 'chip ' + cls; c.textContent = text;
  feed.prepend(c);
  while (feed.children.length > 7) feed.lastChild.remove();
}

function onAnswer(p, qi, choice) {
  if (phase !== 'question' || !p || qi !== game.qi || game.answers.has(p.pid)) return;
  choice = Number(choice);
  if (!Number.isInteger(choice) || choice < 0 || choice >= game.q.opts.length) return;
  const speed = 0.5 + 0.5 * Math.max(0, 1 - (performance.now() - game.start) / game.dur);
  const ok = choice === game.q.ans, dir = p.team === 'red' ? -1 : 1, size = game.size[p.team];
  let pts = 0, fast = false;
  if (ok) {
    pts = Math.round(settings.basePoints * speed);
    if (!game.first) { game.first = p.team; fast = true; pts += settings.fastBonus; }
    p.correct++;
    move(dir * settings.pull * speed * (fast ? 1.3 : 1) / size, p.team);
    chip(p, fast ? 'fast' : 'good', fast ? `⚡ ${p.name} pertama! +${pts}` : `✓ ${p.name} +${pts}`);
  } else {
    p.wrong++;
    move(-dir * settings.pull * 0.5 * settings.wrongPenalty / 100 / size, other(p.team));
    chip(p, 'bad', `✗ ${p.name}`);
  }
  p.pts += pts; teams[p.team].score += pts;
  game.answers.set(p.pid, { choice, ok, pts });
  send(p.conn, { type: 'ack' });
  updateHud(ok ? p.team : null);
  if (checkWin()) return;
  const expected = online('red').length + online('blue').length;
  if (game.answers.size >= expected) later(reveal, 700);
}

function revealMsg(p) {
  const a = game.answers.get(p.pid);
  return { type: 'reveal', ans: game.q.ans, ansText: game.q.opts[game.q.ans], you: a ? { ok: a.ok, pts: a.pts } : null, pos: game.pos, team: p.team };
}
function reveal() {
  if (phase !== 'question') return;
  phase = 'reveal';
  clearTimers();
  Sound.setIntensity(0);
  // Penalti untuk ahli yang tidak sempat menjawab
  TEAMS.forEach((t) => {
    const late = online(t).filter((p) => !game.answers.has(p.pid));
    if (!late.length || !settings.noAnswerPenalty) return;
    const dir = t === 'red' ? -1 : 1;
    later(() => {
      move(-dir * settings.pull * 0.5 * settings.noAnswerPenalty / 100 * late.length / game.size[t], other(t));
      late.forEach((p) => chip(p, 'bad', `⏱ ${p.name} lambat`));
      checkWin();
    }, t === 'red' ? 500 : 900);
  });
  const counts = game.q.opts.map(() => 0);
  game.answers.forEach((a) => counts[a.choice]++);
  counts.forEach((c, i) => { const el = $('#cnt' + i); if (el) el.textContent = c ? `${c} orang` : ''; });
  $('#qcard').classList.add('revealed');
  Sound.play('reveal');
  broadcast(revealMsg);
  later(() => { if (phase === 'reveal') nextQuestion(); }, Math.max(settings.revealTime * 1000, 1500));
}

function updateHud(bump) {
  TEAMS.forEach((t) => {
    const k = t === 'red' ? 'Red' : 'Blue';
    $('#name' + k).textContent = teams[t].name;
    const on = online(t).length, all = members(t).length;
    $('#sub' + k).textContent = `${all} ahli${on < all ? `, ${all - on} terputus` : ''}`;
    const s = $('#score' + k); s.textContent = fmt(teams[t].score);
    if (bump === t) { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); }
  });
  if (phase === 'question' || phase === 'reveal') {
    const cnt = (t) => online(t).filter((p) => game.answers.has(p.pid)).length;
    $('#progressRow').innerHTML = `<span class="red-t">${esc(teams.red.name)}: ${cnt('red')}/${online('red').length} jawab</span><span class="blue-t">${esc(teams.blue.name)}: ${cnt('blue')}/${online('blue').length} jawab</span>`;
  }
}

/* ---------------- Tamat & sambutan ---------------- */
function endMsg(p) {
  const r = game.result;
  return { type: 'end', result: r.winner === 'draw' ? 'draw' : r.winner === p.team ? 'win' : 'lose', my: teams[p.team].score, them: teams[other(p.team)].score, pts: p.pts, correct: p.correct, winnerName: r.winner === 'draw' ? '' : teams[r.winner].name };
}
function endGame(reason) {
  if (phase === 'end') return;
  phase = 'end';
  clearTimers();
  let winner = game.pos < 0 ? 'red' : game.pos > 0 ? 'blue' : null;
  if (!winner) winner = teams.red.score > teams.blue.score ? 'red' : teams.blue.score > teams.red.score ? 'blue' : 'draw';
  game.result = { winner, reason };
  later(() => {
    Sound.stopMusic();
    show('end'); renderEnd();
    broadcast(endMsg);
    if (winner !== 'draw') { Sound.play('cheer'); confetti(winner); later(() => Sound.play('cheer'), 4200); }
  }, reason === 'tali' ? 1800 : 800);
}
function renderEnd() {
  const { winner, reason } = game.result;
  const why = reason === 'tali' ? 'Bendera melepasi garisan penamat!' : 'Semua soalan selesai. Pasukan yang menguasai tali menang.';
  $('#winner').innerHTML = winner === 'draw'
    ? '<div class="trophy">🤝</div><h1>Seri!</h1><p>Kedua-dua pasukan sama kuat.</p>'
    : `<div class="trophy">🏆</div><h1 class="${winner}-t">${esc(teams[winner].name)} menang!</h1><p>${why}</p>`;
  $('#scoreGrid').innerHTML = TEAMS.map((t) => {
    const ms = members(t).sort((a, b) => b.pts - a.pts);
    const correct = ms.reduce((s, p) => s + p.correct, 0), wrong = ms.reduce((s, p) => s + p.wrong, 0);
    return `<div class="panel scard ${t} ${winner === t ? 'win' : ''}">
      <h2>${winner === t ? '🏆 ' : ''}${esc(teams[t].name)}</h2>
      <div class="tot">${fmt(teams[t].score)}</div>
      <div class="stats">${correct} jawapan betul, ${wrong} salah, ${ms.length} ahli</div>
      <ol>${ms.map((p) => `<li><span>${p.leader ? '👑 ' : ''}${esc(p.name)}</span><span class="muted">${p.correct} betul</span><span class="pts">${fmt(p.pts)}</span></li>`).join('')}</ol>
    </div>`;
  }).join('');
}
function confetti(team) {
  const cv = $('#confetti'), ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth * devicePixelRatio), H = (cv.height = innerHeight * devicePixelRatio);
  const cols = [team === 'red' ? '#ff3355' : '#2ee6ff', '#ffc23d', '#ffffff', team === 'red' ? '#ff8aa0' : '#9af5ff'];
  const parts = [];
  const burst = (x) => {
    for (let i = 0; i < 160; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4, v = (8 + Math.random() * 14) * devicePixelRatio;
      parts.push({ x, y: H, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.4, r: Math.random() * 6 + 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length], life: 0 });
    }
  };
  [0.15, 0.85, 0.5, 0.3, 0.7].forEach((f, i) => setTimeout(() => burst(W * f), i * 600));
  const start = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, W, H);
    parts.forEach((p) => {
      p.vy += 0.35 * devicePixelRatio; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
    });
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].y > H + 50 && parts[i].vy > 0) parts.splice(i, 1);
    if (now - start < 9000 || parts.length) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  })(start);
}
$('#rematch').onclick = () => { Sound.init(); startGame(); };
$('#newGame').onclick = () => { if (confirm('Mula permainan baharu? Semua pasukan akan dikosongkan dan telefon perlu imbas semula.')) location.reload(); };

/* ---------------- Mula ---------------- */
renderQuestions(); renderSettings(); renderEstimate();
window.addEventListener('beforeunload', (e) => { if (phase !== 'setup' && players.size) { e.preventDefault(); e.returnValue = ''; } });
