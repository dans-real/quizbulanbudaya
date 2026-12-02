'use strict';

// Sisi pemain. Bergantung pada common.js ($, show, COPY, mascot, ...) dan net.js (P2P).

const MAX_RETRY = 8;
const RETRY_DELAY_MS = 2000;

// Di HP pemain hanya efek suara yang menyala otomatis; musik latar (🎵) opsional,
// supaya puluhan HP di satu ruangan tidak berbunyi bersamaan dengan layar host.
KQAudio.init('player');

// Token acak per tab: dipakai host untuk mengenali pemain yang sama saat refresh/reconnect.
const token =
  sessionStorage.getItem('kq-token') ||
  (() => {
    const t = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem('kq-token', t);
    return t;
  })();

let session = null; // { pin, nickname } setelah berhasil bergabung
try {
  session = JSON.parse(sessionStorage.getItem('kq-session'));
} catch (_) {
  session = null;
}

let link = null;
let stopTimer = null;
let lobbyTicker = null;
let lastScore = 0;
let retries = 0;
let retryTimer = null;
let manualJoin = false; // true saat pemain menekan tombol "masuk" di form
let finished = false; // game selesai/dihentikan: jangan menyambung ulang

// Maskot di tiap layar
const mascots = {};
for (const name of ['join', 'lobby', 'ready', 'wait', 'result', 'podium', 'ended']) {
  mascots[name] = $(`m-${name}`);
  mountMascot(mascots[name], 'happy');
}
mascots.join.classList.add('lg');

/** Isi gelembung ucapan (teks Indonesia + terjemahan kecil) lalu animasikan "pop". */
function say(id, text, { animate = true } = {}) {
  const el = $(id);
  bi(el, text);
  if (animate) {
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }
}

function stopLobbyTicker() {
  clearInterval(lobbyTicker);
  lobbyTicker = null;
}

// ---------------------------------------------------------------- Sambungan

function connect(pin, nickname) {
  if (link) link.close();
  link = kqConnectToHost(pin, {
    onOpen: () => link.send('join', { nickname, token }),
    onData: handleMessage,
    onClose: onLost,
    onError: (err) => onConnectFail(err, pin, nickname),
  });
}

function onConnectFail(err, pin, nickname) {
  if (manualJoin) {
    manualJoin = false;
    $('join-btn').disabled = false;
    bi($('join-error'), kqNetError(err));
    return;
  }
  // Gagal masuk kembali otomatis. PIN hilang = host sudah pergi; selain itu coba lagi.
  if (err && err.type === 'peer-unavailable') return endSession('Host sudah pergi. Gamenya berakhir.');
  scheduleRetry(pin, nickname);
}

function onLost() {
  if (finished || !session) return;
  scheduleRetry(session.pin, session.nickname);
}

function scheduleRetry(pin, nickname) {
  if (retries >= MAX_RETRY) return endSession('Koneksi putus dan nggak bisa nyambung lagi. Gabung ulang ya!');
  retries += 1;
  $('join-error').textContent = '';
  $('banner').hidden = false;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => connect(pin, nickname), RETRY_DELAY_MS);
}

function endSession(text) {
  finished = true;
  stopLobbyTicker();
  if (stopTimer) stopTimer();
  clearTimeout(retryTimer);
  $('banner').hidden = true;
  if (link) link.close();
  sessionStorage.removeItem('kq-session');
  session = null;
  bi($('ended-text'), text);
  setMood(mascots.ended, 'sad');
  show('v-ended');
  KQAudio.panic(false);
  KQAudio.stop();
}

// ---------------------------------------------------------------- Form gabung

$('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const pin = $('pin').value.trim();
  const nickname = $('nick').value.trim();
  if (!/^\d{6}$/.test(pin)) {
    bi($('join-error'), 'PIN-nya 6 angka ya, cek lagi!');
    return;
  }
  $('join-btn').disabled = true;
  $('join-error').textContent = '';
  manualJoin = true;
  finished = false;
  retries = 0;
  session = { pin, nickname };
  connect(pin, nickname);
});

$('ended-btn').addEventListener('click', () => {
  finished = false;
  $('join-btn').disabled = false;
  $('join-error').textContent = '';
  setMood(mascots.join, 'happy');
  show('v-join');
});

// Masuk otomatis saat halaman dimuat ulang.
if (session && session.pin && session.nickname) {
  connect(session.pin, session.nickname);
}

// ---------------------------------------------------------------- Pesan dari host

const handlers = {
  joined(res) {
    if (!res.ok) {
      const wasManual = manualJoin;
      manualJoin = false;
      if (link) link.close();
      if (wasManual) {
        $('join-btn').disabled = false;
        bi($('join-error'), res.error);
        session = null;
      } else {
        endSession(res.error);
      }
      return;
    }
    manualJoin = false;
    retries = 0;
    $('banner').hidden = true;
    $('join-btn').disabled = false;
    session = { pin: session.pin, nickname: res.nick };
    sessionStorage.setItem('kq-session', JSON.stringify(session));
    $('lobby-nick').textContent = res.nick;
    KQAudio.sfx('pop');
    showLobby(); // pesan state dari host menyusul dan menimpa jika perlu
  },

  'game:lobby'() {
    lastScore = 0;
    showLobby();
  },

  // Soal baru muncul. phase "reading": baca di layar host, tombol belum aktif.
  // phase "answering": hanya saat masuk kembali di tengah soal.
  'question:start'(q) {
    stopLobbyTicker();
    if (stopTimer) stopTimer();
    KQAudio.panic(false);
    if (q.phase === 'reading') showReady(q);
    else openAnswer(q);
  },

  // Fase baca selesai: tombol jawab muncul dan timer menjawab mulai.
  'question:open'(q) {
    if (stopTimer) stopTimer();
    KQAudio.sfx('go');
    openAnswer(q);
  },

  answered() {
    // Konfirmasi dari host. Layar menunggu sudah tampil sejak tombol ditekan,
    // jadi cukup diabaikan; hasil soal datang lewat question:end.
  },

  'question:end'(r) {
    stopLobbyTicker();
    if (stopTimer) stopTimer();
    KQAudio.panic(false);
    const box = $('result-box');
    if (!r.answered) {
      box.className = 'result-box none';
      bi($('result-title'), 'Waktu habis!');
      bi($('result-points'), '+0 poin');
      setMood(mascots.result, 'sleepy');
      say('result-say', pick(COPY.timeout));
      KQAudio.sfx('timeout');
    } else if (r.correct) {
      box.className = 'result-box ok';
      bi($('result-title'), 'Benar! ✓');
      bi($('result-points'), `+${r.points} poin`);
      setMood(mascots.result, 'cheer');
      say('result-say', pick(COPY.correct));
      KQAudio.sfx('correct');
    } else {
      box.className = 'result-box bad';
      bi($('result-title'), 'Salah ✗');
      bi($('result-points'), '+0 poin');
      setMood(mascots.result, 'sad');
      say('result-say', pick(COPY.wrong));
      KQAudio.sfx('wrong');
    }
    countUp($('result-score'), lastScore, r.score);
    lastScore = r.score;
    $('result-rank').textContent = `${r.rank}/${r.totalPlayers}`;
    bi(
      $('result-hint'),
      r.isLast ? 'Soal terakhir selesai. Podium segera tampil!' : 'Lihat layar host untuk soal berikutnya.'
    );
    show('v-result');
    KQAudio.play('reveal');
  },

  'game:podium'(p) {
    stopLobbyTicker();
    if (stopTimer) stopTimer();
    KQAudio.panic(false);
    const medal = ['🥇', '🥈', '🥉'][p.rank - 1] || '';
    bi($('end-rank'), `${medal} Peringkat ${p.rank} dari ${p.totalPlayers}`.trim());
    $('end-nick').textContent = p.nick;
    $('end-score').textContent = p.score;
    say('end-say', COPY.endPlayer[p.rank] || pick(COPY.endPlayer.other));
    setMood(mascots.podium, p.rank === 1 ? 'party' : p.rank <= 3 ? 'cheer' : 'happy');
    show('v-podium');
    KQAudio.sfx(p.rank <= 3 ? 'fanfare' : 'end');
    KQAudio.play('podium');
    if (p.rank <= 3) confetti(p.rank === 1 ? 100 : 50);
  },

  'game:ended'({ reason }) {
    endSession(reason || 'Game telah berakhir.');
  },
};

function handleMessage(event, payload) {
  const fn = handlers[event];
  if (fn) fn(payload || {});
}

// ---------------------------------------------------------------- Tampilan

function showLobby() {
  stopLobbyTicker();
  if (session) $('lobby-nick').textContent = session.nickname;
  setMood(mascots.lobby, 'happy');
  say('lobby-say', pick(COPY.lobby));
  lobbyTicker = setInterval(() => say('lobby-say', pick(COPY.lobby)), 4500);
  show('v-lobby');
  KQAudio.play('lobby');
}

/** Fase baca: soal tampil di layar host, HP pemain menunggu tombol jawab dibuka. */
function showReady(q) {
  bi($('r-progress'), `Soal ${q.index + 1}/${q.total}`);
  $('r-multi').hidden = !q.multi;
  setMood(mascots.ready, 'think');
  show('v-ready');
  KQAudio.play('read');
  stopTimer = startCountdown(q.remainingMs, Math.max(q.readMs || q.remainingMs, 1), $('r-time'), $('r-bar'), null, true);
}

/** Fase menjawab: tombol berwarna aktif + timer menjawab. */
function openAnswer(q) {
  if (q.answered) return showWaiting();
  bi($('q-progress'), `Soal ${q.index + 1}/${q.total}`);
  const multi = !!q.multi; // soal "pilih SEMUA": sentuh beberapa pilihan, lalu tekan Kirim
  const picked = new Set();
  const submit = $('submit-btn');
  $('q-multi').hidden = !multi;
  submit.hidden = !multi;
  submit.disabled = true;
  submit.onclick = multi ? () => answer([...picked].sort((a, b) => a - b)) : null;

  const grid = $('answer-grid');
  grid.className = `answer-grid n${q.optionCount}`;
  grid.textContent = '';
  for (let i = 0; i < q.optionCount; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `answer opt-${i}`;
    b.setAttribute('aria-label', `Pilihan ${i + 1}`);
    b.textContent = SYMBOLS[i];
    if (multi) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        if (picked.has(i)) picked.delete(i);
        else picked.add(i);
        b.classList.toggle('picked', picked.has(i));
        b.setAttribute('aria-pressed', String(picked.has(i)));
        submit.disabled = picked.size === 0;
        KQAudio.sfx('tick');
      });
    } else {
      b.addEventListener('click', () => answer(i));
    }
    grid.appendChild(b);
  }
  show('v-question');
  KQAudio.play('answer');
  stopTimer = startCountdown(q.remainingMs, q.time * 1000, $('q-time'), $('q-bar'), (sec) => {
    if (sec > 0 && sec <= 5) KQAudio.panic(true);
  });
}

function showWaiting() {
  setMood(mascots.wait, 'think');
  say('wait-say', pick(COPY.sent));
  show('v-wait');
}

/** choice = angka (soal biasa) atau array angka (soal "pilih semua"). */
function answer(choice) {
  // Kunci tombol langsung agar tidak terkirim dua kali.
  document.querySelectorAll('.answer').forEach((b) => (b.disabled = true));
  $('submit-btn').disabled = true;
  if (stopTimer) stopTimer();
  KQAudio.panic(false);
  KQAudio.sfx('sent');
  link.send('answer', { choice });
  showWaiting();
}
