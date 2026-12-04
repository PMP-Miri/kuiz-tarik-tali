'use strict';
/* KUIZ TARIK TALI — skrin telefon pemain */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = new URLSearchParams(location.search);
const hostId = params.get('h');
const role = params.get('r') === 'leader' ? 'leader' : 'member';
const urlTeam = params.get('t');
const PID_KEY = 'ktt_pid_' + hostId;
const pid = localStorage.getItem(PID_KEY) || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
localStorage.setItem(PID_KEY, pid);

let peer = null, conn = null, joined = false, pickedTeam = null, qTimer = null, current = null;

function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id)); }
function fail(text) { $('#errText').textContent = text; show('s-error'); }
function setTeam(team, name) {
  document.body.className = team || '';
  const pill = $('#teamPill'); pill.hidden = !name; pill.textContent = name || '';
}
function send(msg) { if (conn && conn.open) conn.send({ ...msg, pid }); }
const vibrate = (p) => navigator.vibrate && navigator.vibrate(p);

/* ---------- Sambungan ---------- */
function connect() {
  if (!hostId) return fail('Pautan tidak lengkap. Imbas semula kod QR di skrin utama.');
  if (typeof Peer === 'undefined') return fail('Gagal memuatkan sambungan. Semak internet anda.');
  if (!peer || peer.destroyed) {
    peer = new Peer({ debug: 1 });
    peer.on('open', openConn);
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') fail('Skrin permainan tidak dijumpai. Mungkin ia sudah ditutup atau dimuat semula. Imbas kod QR yang terbaru.');
      else if (!joined) $('#connectText').textContent = `Masalah sambungan (${e.type}). Mencuba lagi...`;
    });
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 1500));
  } else if (peer.open) openConn();
}
function openConn() {
  conn = peer.connect(hostId, { reliable: true });
  conn.on('open', () => send({ type: 'hello', role, team: urlTeam }));
  conn.on('data', onMsg);
  conn.on('close', () => {
    if (!joined) return;
    $('#connectText').textContent = 'Sambungan terputus. Menyambung semula...';
    show('s-connect');
    setTimeout(connect, 1500);
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && joined && (!conn || !conn.open)) connect();
});

/* ---------- Mesej dari skrin utama ---------- */
function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  switch (m.type) {
    case 'info':
      if (m.role === 'leader') {
        if (!m.available.length) return fail('Kedua-dua pasukan sudah ada ketua. Minta QR pasukan daripada ketua anda.');
        document.querySelectorAll('.color').forEach((b) => { b.disabled = !m.available.includes(b.dataset.team); });
        if (m.available.length === 1) pick(m.available[0]);
        show('s-leader');
      } else {
        if (m.reason) return fail(m.reason);
        setTeam(m.team, m.teamName);
        $('#mTeam').textContent = m.teamName;
        show('s-member');
      }
      break;
    case 'error':
      ($('#s-leader').classList.contains('active') ? $('#lErr') : $('#mErr')).textContent = m.msg;
      if (m.available) document.querySelectorAll('.color').forEach((b) => { b.disabled = !m.available.includes(b.dataset.team); if (b.disabled) b.setAttribute('aria-pressed', 'false'); });
      setBusy(false);
      if (!$('#s-leader').classList.contains('active') && !$('#s-member').classList.contains('active')) fail(m.msg);
      break;
    case 'welcome':
      joined = true; setBusy(false);
      setTeam(m.team, m.teamName);
      $('#wTeam').textContent = m.teamName;
      $('#wText').textContent = (m.leader ? 'Pasukan dicipta! Minta ahli imbas QR pasukan di skrin utama. ' : `Selamat datang, ${m.name}! `) + 'Tunggu permainan bermula.';
      show('s-wait');
      vibrate(60); Sound.play('join');
      break;
    case 'lobby':
      $('#wMembers').innerHTML = m.members.map((n) => `<li>${esc(n)}</li>`).join('');
      if (!$('#s-wait').classList.contains('active')) show('s-wait');
      break;
    case 'countdown':
      show('s-count'); vibrate([80, 120, 80]);
      break;
    case 'question': startQuestion(m); break;
    case 'ack': stopTimer(); show('s-sent'); break;
    case 'reveal': showResult(m); break;
    case 'end': showEnd(m); break;
  }
}

/* ---------- Borang ketua & ahli ---------- */
function pick(team) {
  pickedTeam = team;
  document.querySelectorAll('.color').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.team === team)));
  setTeam(team, '');
}
document.querySelectorAll('.color').forEach((b) => (b.onclick = () => { Sound.init(); pick(b.dataset.team); }));
function setBusy(busy) { ['#createBtn', '#joinBtn'].forEach((s) => { $(s).disabled = busy; }); }
$('#createBtn').onclick = () => {
  Sound.init();
  const name = $('#lName').value.trim(), teamName = $('#tName').value.trim();
  if (!name || !teamName) return ($('#lErr').textContent = 'Isi nama anda dan nama pasukan.');
  if (!pickedTeam) return ($('#lErr').textContent = 'Pilih warna pasukan.');
  $('#lErr').textContent = ''; setBusy(true);
  send({ type: 'createTeam', team: pickedTeam, name, teamName });
};
$('#joinBtn').onclick = () => {
  Sound.init();
  const name = $('#mName').value.trim();
  if (!name) return ($('#mErr').textContent = 'Isi nama anda.');
  $('#mErr').textContent = ''; setBusy(true);
  send({ type: 'join', team: urlTeam, name });
};
['#lName', '#tName', '#mName'].forEach((s) => $(s).addEventListener('keydown', (e) => {
  if (e.key === 'Enter') (s === '#mName' ? $('#joinBtn') : $('#createBtn')).click();
}));

/* ---------- Soalan ---------- */
function stopTimer() { clearInterval(qTimer); }
function startQuestion(m) {
  current = m;
  stopTimer();
  $('#qNo').textContent = `Soalan ${m.qi + 1} / ${m.total}`;
  $('#qText').textContent = m.text;
  $('#answers').innerHTML = m.opts.map((o, i) => `<button class="ans opt-${i}" data-i="${i}"><span class="lt">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('');
  const end = performance.now() + m.ms, total = m.ms || 1;
  let last = 99;
  const tick = () => {
    const left = Math.max(0, end - performance.now()), sec = Math.ceil(left / 1000);
    $('#qTimer').textContent = sec;
    $('#qTimer').classList.toggle('urgent', sec <= 5);
    $('#qBar').style.transform = `scaleX(${left / total})`;
    if (sec < last && sec <= 3 && sec > 0) vibrate(30);
    last = sec;
    if (left <= 0) stopTimer();
  };
  tick(); qTimer = setInterval(tick, 100);
  show('s-q');
}
$('#answers').addEventListener('click', (e) => {
  const b = e.target.closest('.ans'); if (!b || !current) return;
  document.querySelectorAll('.ans').forEach((x) => { x.disabled = true; x.style.opacity = x === b ? '1' : '.35'; });
  vibrate(40); Sound.play('click');
  send({ type: 'answer', qi: current.qi, choice: Number(b.dataset.i) });
});

function showResult(m) {
  stopTimer();
  const y = m.you;
  $('#rEmoji').textContent = !y ? '⏱️' : y.ok ? '💪' : '😵';
  $('#rVerdict').textContent = !y ? 'Terlambat!' : y.ok ? `Betul! +${y.pts}` : 'Salah!';
  $('#rVerdict').className = 'verdict ' + (y && y.ok ? 'ok-t' : 'bad-t');
  $('#rDetail').innerHTML = `Jawapan: <strong>${esc(m.ansText)}</strong>`;
  $('#rMeter').style.left = `${50 + m.pos / 2}%`;
  show('s-result');
  if (y && y.ok) { Sound.play('correct'); vibrate(80); } else { Sound.play('wrong'); vibrate([60, 60, 60]); }
}
function showEnd(m) {
  stopTimer();
  const win = m.result === 'win', draw = m.result === 'draw';
  $('#eEmoji').textContent = draw ? '🤝' : win ? '🏆' : '💔';
  $('#eVerdict').textContent = draw ? 'Seri!' : win ? 'Pasukan anda menang!' : `${m.winnerName} menang`;
  $('#eVerdict').className = 'verdict ' + (win ? 'ok-t' : draw ? '' : 'bad-t');
  $('#eDetail').innerHTML = `Markah pasukan: <strong>${m.my}</strong> lawan ${m.them}<br>Sumbangan anda: <strong>${m.pts}</strong> markah, ${m.correct} jawapan betul`;
  show('s-end');
  if (win) { Sound.play('cheer'); vibrate([100, 50, 100, 50, 300]); }
}

connect();
