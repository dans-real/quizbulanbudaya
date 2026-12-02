'use strict';

// Sisi host. Browser host menjalankan mesin game (engine.js) dan menerima pemain
// lewat WebRTC (net.js), jadi seluruh aplikasi cukup file statis di GitHub Pages.

let game = null;
let peer = null;
let stopTimer = null;
let lobbyTicker = null;
const conns = new Map(); // connId -> koneksi data PeerJS

const mStart = $('m-start');
const mLobby = $('m-lobby');
mountMascot(mStart, 'happy');
mStart.classList.add('lg');
mountMascot(mLobby, 'happy');
mLobby.classList.add('sm');

// ---------------------------------------------------------------- Jembatan mesin <-> jaringan/UI

const io = {
  toHost(event, payload) {
    const fn = hostHandlers[event];
    if (fn) fn(payload);
  },
  toConn(connId, event, payload) {
    const c = conns.get(connId);
    if (c && c.open) c.send({ e: event, d: payload });
  },
};

function listenForPlayers(p) {
  p.on('connection', (conn) => {
    const id = conn.connectionId;
    conn.on('open', () => conns.set(id, conn));
    conn.on('data', (m) => onPlayerMessage(id, m));
    const gone = () => {
      if (conns.get(id) === conn) conns.delete(id);
      if (game) game.leave(id);
    };
    conn.on('close', gone);
    conn.on('error', gone);
  });
  // Koneksi ke server perantara putus: pemain yang sudah tersambung tetap jalan,
  // coba sambung lagi supaya PIN tetap bisa dipakai pemain baru.
  p.on('disconnected', () => {
    if (!p.destroyed) p.reconnect();
  });
}

/** Pesan dari pemain: tidak dipercaya, semua divalidasi mesin. */
function onPlayerMessage(connId, m) {
  if (!game || !m || typeof m.e !== 'string') return;
  if (m.e === 'join') game.join(connId, m.d);
  else if (m.e === 'answer') game.answer(connId, m.d && m.d.choice);
}

// ---------------------------------------------------------------- Buat game & lobby

$('create-btn').addEventListener('click', createGame);

async function createGame() {
  const btn = $('create-btn');
  btn.disabled = true;
  $('start-error').textContent = '';
  try {
    let quiz;
    try {
      const res = await fetch(`questions.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('file tidak ditemukan');
      quiz = kqParseQuiz(await res.json());
    } catch (err) {
      throw new Error(`Gagal membaca questions.json: ${err.message}`);
    }

    let opened;
    try {
      opened = await kqOpenHostPeer();
    } catch (err) {
      throw new Error(kqNetError(err));
    }

    if (peer) peer.destroy();
    peer = opened.peer;
    game = new KQGame({ quiz, pin: opened.pin, io });
    listenForPlayers(peer);

    $('lobby-title').textContent = quiz.title;
    $('lobby-pin').textContent = opened.pin;
    $('lobby-url').replaceChildren(codeNode(new URL('./', location.href).href));
    renderLobby([]);
    startLobbyTicker();
    show('h-lobby');
  } catch (err) {
    $('start-error').textContent = err.message;
  } finally {
    btn.disabled = false;
  }
}

function codeNode(text) {
  const code = document.createElement('code');
  code.textContent = text;
  return code;
}

function startLobbyTicker() {
  clearInterval(lobbyTicker);
  const tick = () => {
    const el = $('lobby-say');
    el.textContent = pick(COPY.lobby);
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  };
  tick();
  lobbyTicker = setInterval(tick, 4500);
}

// Daftar nama pemain diperbarui bertahap supaya hanya chip baru yang "pop".
const chipEls = new Map();

function renderLobby(players) {
  const wrap = $('lobby-players');
  const names = new Set(players.map((p) => p.nick));
  for (const [nick, el] of chipEls) {
    if (!names.has(nick)) {
      el.remove();
      chipEls.delete(nick);
    }
  }
  players.forEach((p) => {
    if (chipEls.has(p.nick)) return;
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.style.setProperty('--r', `${(Math.random() * 6 - 3).toFixed(1)}deg`);
    chip.textContent = p.nick;
    wrap.appendChild(chip);
    chipEls.set(p.nick, chip);
  });
  $('lobby-count').textContent = players.length === 0 ? 'Belum ada yang masuk…' : `${players.length} pemain siap tempur`;
  $('start-btn').disabled = players.length === 0;
  $('start-btn').classList.toggle('pulse', players.length > 0);
  setMood(mLobby, players.length > 0 ? 'cheer' : 'happy');
}

$('start-btn').addEventListener('click', () => {
  const res = game.start();
  if (!res.ok) $('lobby-error').textContent = res.error;
});

// ---------------------------------------------------------------- Event dari mesin

const hostHandlers = {
  'lobby:update'(data) {
    if ($('h-lobby').classList.contains('active')) {
      renderLobby(data.players.filter((p) => p.connected));
    }
  },

  'game:reset'(data) {
    if (stopTimer) stopTimer();
    renderLobby(data.players.filter((p) => p.connected));
    startLobbyTicker();
    show('h-lobby');
  },

  'question:start'(q) {
    clearInterval(lobbyTicker);
    if (stopTimer) stopTimer();
    $('hq-progress').textContent = `Soal ${q.index + 1}/${q.total}`;
    $('hq-text').textContent = q.text;
    $('hq-say').textContent = pick(COPY.hostWait);
    const grid = $('hq-options');
    grid.textContent = '';
    q.options.forEach((t, i) => grid.appendChild(optionBox(t, i)));
    setAnswered(q.answered, q.players);
    show('h-question');
    stopTimer = startCountdown(q.remainingMs, q.time * 1000, $('hq-time'), $('hq-bar'));
  },

  'question:answered'(d) {
    setAnswered(d.answered, d.players);
  },

  'question:end'(r) {
    if (stopTimer) stopTimer();
    $('hr-progress').textContent = `Soal ${r.index + 1}/${r.total} — Hasil`;
    $('hr-text').textContent = r.text;
    $('next-btn').textContent = r.isLast ? 'Lihat Podium 🏆' : 'Lanjut →';
    renderBars(r);
    renderBoard($('hr-board'), r.top5);
    show('h-reveal');
  },

  'game:podium'({ ranking }) {
    if (stopTimer) stopTimer();
    renderPodium(ranking);
    renderBoard($('full-rank'), ranking);
    show('h-podium');
    setTimeout(() => confetti(120), 3600); // setelah juara 1 naik
  },
};

function optionBox(text, i) {
  const box = document.createElement('div');
  box.className = `opt-box opt-${i}`;
  const sym = document.createElement('span');
  sym.className = 'sym';
  sym.textContent = SYMBOLS[i];
  const label = document.createElement('span');
  label.textContent = text;
  box.append(sym, label);
  return box;
}

function setAnswered(answered, players) {
  $('hq-answered').textContent = `${answered}/${players} sudah menjawab`;
}

/** Grafik jumlah pemilih tiap opsi; jawaban benar ditandai. */
function renderBars(r) {
  const max = Math.max(1, ...r.counts);
  const bars = $('hr-bars');
  bars.textContent = '';
  r.options.forEach((text, i) => {
    const row = document.createElement('div');
    row.className = `bar-row ${i === r.correctIndex ? 'right' : 'wrong'}`;

    const sym = document.createElement('span');
    sym.className = 'sym';
    sym.textContent = SYMBOLS[i];

    const track = document.createElement('div');
    track.className = 'bar-track';
    const fill = document.createElement('div');
    fill.className = `bar-fill opt-${i}`;
    fill.style.width = '0%';
    const label = document.createElement('span');
    label.className = 'bar-label';
    label.textContent = text;
    track.append(fill, label);

    const count = document.createElement('span');
    count.className = 'bar-count';
    count.textContent = r.counts[i];

    row.append(sym, track, count);
    bars.appendChild(row);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        fill.style.width = `${Math.max(8, (r.counts[i] / max) * 100)}%`;
      })
    );
  });
}

function renderBoard(ol, rows) {
  ol.textContent = '';
  rows.forEach((p, i) => {
    const li = document.createElement('li');
    const rk = document.createElement('span');
    rk.className = 'rk';
    rk.textContent = i + 1;
    const name = document.createElement('span');
    name.textContent = p.nick;
    const sc = document.createElement('span');
    sc.className = 'sc';
    sc.textContent = p.score;
    li.append(rk, name, sc);
    ol.appendChild(li);
  });
}

/** Susunan visual: juara 2 (kiri), juara 1 (tengah), juara 3 (kanan). */
function renderPodium(ranking) {
  const podium = $('podium');
  podium.textContent = '';
  [1, 0, 2].forEach((idx) => {
    const p = ranking[idx];
    if (!p) return;
    const pod = document.createElement('div');
    pod.className = `pod p${idx + 1}`;

    const who = document.createElement('div');
    who.className = 'who';
    const name = document.createElement('b');
    name.textContent = p.nick;
    const score = document.createElement('span');
    score.textContent = `${p.score} poin`;
    const cap = document.createElement('em');
    cap.textContent = COPY.podium[idx + 1];
    who.append(name, score, cap);

    const block = document.createElement('div');
    block.className = 'block';
    block.textContent = idx + 1;

    pod.append(who, block);
    podium.appendChild(pod);
  });
}

$('next-btn').addEventListener('click', () => game && game.next());
$('restart-btn').addEventListener('click', () => game && game.restart());

// ---------------------------------------------------------------- Keluar halaman

// Peringatan sebelum menutup/refresh saat game berjalan (menutup halaman = game berhenti).
window.addEventListener('beforeunload', (e) => {
  if (game && game.state !== 'ended' && game.connected().length > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// Setelah halaman benar-benar ditutup, beri tahu pemain supaya tidak menunggu sia-sia.
window.addEventListener('pagehide', () => {
  if (game) game.end('Host menutup halaman, game dihentikan.');
});
