'use strict';

// Sisi host. Browser host menjalankan mesin game (engine.js) dan menerima pemain
// lewat WebRTC (net.js), jadi seluruh aplikasi cukup file statis di GitHub Pages.

let game = null;
let peer = null;
let stopTimer = null;
let lobbyTicker = null;
let podiumTimers = [];
let phase = 'lobby'; // lobby | reading | answering | reveal | podium
const conns = new Map(); // connId -> koneksi data PeerJS

KQAudio.init('host'); // musik latar menyala di layar host; tombol 🎵/🔔 untuk mematikan

const mStart = $('m-start');
const mLobby = $('m-lobby');
mountMascot(mStart, 'happy');
mStart.classList.add('sm'); // layar awal berisi daftar kuis, maskot dibuat kecil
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

// ---------------------------------------------------------------- Pilih kuis

// Daftar kuis ada di quizzes/index.json; tiap kuis = satu file JSON di folder quizzes/.
// ?kuis=kuis-2 di alamat host memilih kuis itu otomatis.
let quizList = []; // { file, id, quiz? , error? }
let selectedQuiz = null;

async function fetchQuiz(file) {
  const id = file.replace(/\.json$/i, '');
  try {
    const res = await fetch(`quizzes/${file}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('file tidak ditemukan');
    return { file, id, quiz: kqParseQuiz(await res.json()) };
  } catch (err) {
    return { file, id, error: `Gagal membaca ${file}: ${err.message}` };
  }
}

async function loadQuizList() {
  const box = $('quiz-list');
  try {
    const res = await fetch(`quizzes/index.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('index');
    const data = await res.json();
    const files = (Array.isArray(data.quizzes) ? data.quizzes : []).filter(
      (f) => typeof f === 'string' && /^[\w.-]+\.json$/.test(f) // hanya nama file di folder quizzes/
    );
    if (files.length === 0) {
      box.textContent = '';
      const p = document.createElement('p');
      p.className = 'error';
      bi(p, 'Belum ada kuis di daftar.');
      box.appendChild(p);
      return;
    }
    quizList = await Promise.all(files.map(fetchQuiz));
  } catch (_) {
    box.textContent = '';
    const p = document.createElement('p');
    p.className = 'error';
    bi(p, 'Gagal memuat daftar kuis.');
    box.appendChild(p);
    return;
  }

  box.textContent = '';
  quizList.forEach((entry) => box.appendChild(quizCard(entry)));
  const wanted = new URLSearchParams(location.search).get('kuis');
  selectQuiz(quizList.find((e) => e.id === wanted && e.quiz) || quizList.find((e) => e.quiz) || null);
}

function quizCard(entry) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'quiz-card';
  card.setAttribute('role', 'radio');
  card.dataset.file = entry.file;
  const title = document.createElement('strong');
  const meta = document.createElement('span');
  meta.className = 'meta';
  if (entry.quiz) {
    title.textContent = entry.quiz.title; // isi kuis: tidak diterjemahkan
    bi(meta, `${entry.quiz.questions.length} soal`);
    card.addEventListener('click', () => selectQuiz(entry));
  } else {
    title.textContent = entry.file;
    bi(meta, entry.error);
    card.disabled = true;
    card.classList.add('broken');
  }
  card.append(title, meta);
  return card;
}

function selectQuiz(entry) {
  selectedQuiz = entry;
  document.querySelectorAll('.quiz-card').forEach((c) => {
    const on = !!entry && c.dataset.file === entry.file;
    c.classList.toggle('selected', on);
    c.setAttribute('aria-checked', String(on));
  });
  $('create-btn').disabled = !entry;
}

loadQuizList();

// ---------------------------------------------------------------- Buat game

$('create-btn').addEventListener('click', createGame);

async function createGame() {
  const btn = $('create-btn');
  if (!selectedQuiz) return;
  btn.disabled = true;
  $('start-error').textContent = '';
  try {
    // File kuis dibaca ulang saat game dibuat, jadi perubahan soal langsung terpakai.
    const loaded = await fetchQuiz(selectedQuiz.file);
    if (!loaded.quiz) throw new Error(loaded.error);
    const quiz = loaded.quiz;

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
    phase = 'lobby';
    KQAudio.unlock(); // klik "Buat Game" = interaksi yang mengizinkan suara
    KQAudio.play('lobby');
  } catch (err) {
    bi($('start-error'), err.message);
  } finally {
    btn.disabled = !selectedQuiz;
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
    bi(el, pick(COPY.lobby));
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
  let joined = 0;
  players.forEach((p) => {
    if (chipEls.has(p.nick)) return;
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.style.setProperty('--r', `${(Math.random() * 6 - 3).toFixed(1)}deg`);
    chip.textContent = p.nick;
    wrap.appendChild(chip);
    chipEls.set(p.nick, chip);
    joined += 1;
  });
  if (joined > 0) KQAudio.sfx('pop');
  bi($('lobby-count'), players.length === 0 ? 'Belum ada yang masuk…' : `${players.length} pemain siap tempur`);
  $('start-btn').disabled = players.length === 0;
  $('start-btn').classList.toggle('pulse', players.length > 0);
  setMood(mLobby, players.length > 0 ? 'cheer' : 'happy');
}

$('start-btn').addEventListener('click', () => {
  const res = game.start();
  if (!res.ok) bi($('lobby-error'), res.error);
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
    clearPodiumTimers();
    phase = 'lobby';
    KQAudio.panic(false);
    renderLobby(data.players.filter((p) => p.connected));
    startLobbyTicker();
    show('h-lobby');
    KQAudio.play('lobby');
  },

  // Fase 1 (baca): hanya teks soal. Pilihan jawaban & timer menjawab menyusul di question:open.
  'question:start'(q) {
    clearInterval(lobbyTicker);
    if (stopTimer) stopTimer();
    phase = 'reading';
    KQAudio.panic(false);
    const view = $('h-question');
    view.classList.add('reading');
    bi($('hq-progress'), `Soal ${q.index + 1}/${q.total}`);
    $('hq-text').textContent = q.text;
    $('hq-multi').hidden = !q.multi; // soal "pilih semua": beri tahu dari fase baca
    bi($('hq-answered'), 'Baca soalnya dulu!');
    bi($('hq-say'), pick(COPY.hostWait));
    $('hq-options').textContent = '';
    show('h-question');
    KQAudio.play('read');
    if (q.remainingMs > 0) {
      stopTimer = startCountdown(q.remainingMs, q.readMs, $('hq-time'), $('hq-bar'), null, true);
    }
  },

  // Fase 2 (menjawab): pilihan muncul, tombol pemain aktif, timer menjawab berjalan.
  'question:open'(q) {
    if (stopTimer) stopTimer();
    phase = 'answering';
    $('h-question').classList.remove('reading');
    const grid = $('hq-options');
    grid.textContent = '';
    q.options.forEach((t, i) => grid.appendChild(optionBox(t, i)));
    setAnswered(q.answered, q.players);
    KQAudio.sfx('go');
    KQAudio.play('answer');
    stopTimer = startCountdown(q.remainingMs, q.time * 1000, $('hq-time'), $('hq-bar'), (sec) => {
      if (sec > 0 && sec <= 5) {
        KQAudio.panic(true); // 5 detik terakhir: lagu dipercepat + detak tiap detik
        KQAudio.sfx('tick');
      }
    });
  },

  'question:answered'(d) {
    if (phase === 'answering') setAnswered(d.answered, d.players);
  },

  'question:end'(r) {
    if (stopTimer) stopTimer();
    phase = 'reveal';
    KQAudio.panic(false);
    bi($('hr-progress'), `Soal ${r.index + 1}/${r.total} — Hasil`);
    $('hr-text').textContent = r.text;
    bi($('next-btn'), r.isLast ? 'Lihat Podium 🏆' : 'Lanjut →');
    renderBars(r);
    renderBoard($('hr-board'), r.top5);
    show('h-reveal');
    KQAudio.sfx('ding');
    KQAudio.play('reveal');
  },

  'game:podium'({ ranking }) {
    if (stopTimer) stopTimer();
    phase = 'podium';
    renderPodium(ranking);
    renderBoard($('full-rank'), ranking);
    show('h-podium');
    // Selaras dengan animasi blok podium: gulungan drum saat blok naik, lalu fanfare,
    // confetti, dan musik pesta begitu juara 1 berdiri.
    KQAudio.stop();
    KQAudio.sfx('drumroll', 3.4);
    clearPodiumTimers();
    podiumTimers.push(
      setTimeout(() => {
        KQAudio.sfx('fanfare');
        KQAudio.play('podium');
        confetti(120);
      }, 3600)
    );
  },
};

function clearPodiumTimers() {
  podiumTimers.forEach(clearTimeout);
  podiumTimers = [];
}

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
  bi($('hq-answered'), `${answered}/${players} sudah menjawab`);
}

/** Grafik jumlah pemilih tiap opsi; jawaban benar ditandai. */
function renderBars(r) {
  const max = Math.max(1, ...r.counts);
  const bars = $('hr-bars');
  bars.textContent = '';
  r.options.forEach((text, i) => {
    const row = document.createElement('div');
    row.className = `bar-row ${r.correctIndexes.includes(i) ? 'right' : 'wrong'}`;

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
    bi(score, `${p.score} poin`);
    const cap = document.createElement('em');
    bi(cap, COPY.podium[idx + 1]);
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

// Ganti kuis: akhiri game ini (pemain diberi tahu), lalu kembali ke layar pilih kuis.
// Jeda singkat supaya pesan ke pemain sempat terkirim sebelum halaman dimuat ulang.
$('other-btn').addEventListener('click', () => {
  if (game) game.end('Host memulai kuis lain. Gabung lagi dengan PIN baru ya!');
  setTimeout(() => {
    location.href = location.pathname; // tanpa ?kuis= supaya bisa memilih lagi
  }, 400);
});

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
  if (game && game.state !== 'ended') game.end('Host menutup halaman, game dihentikan.');
});
