'use strict';

/**
 * Mesin game Kuis Seru (tanpa jaringan, tanpa DOM).
 * Berjalan di browser HOST, jadi GitHub Pages tidak perlu server.
 * Jaringan disuntikkan lewat objek `io`:
 *   io.toHost(event, payload)           -> ke layar host (halaman yang sama)
 *   io.toConn(connId, event, payload)   -> ke satu pemain
 *
 * ALUR EVENT
 * ----------
 * Pemain -> mesin : join(connId, {nickname, token}), answer(connId, choice), leave(connId)
 * Host   -> mesin : start(), next(), restart(), end(reason)
 * Mesin -> host   : lobby:update, question:start, question:open, question:answered,
 *                   question:end, game:podium, game:reset
 * Mesin -> pemain : joined, answered, game:lobby, question:start, question:open,
 *                   question:end, game:podium, game:ended
 *
 * FASE SOAL
 * ---------
 * question:start = soal muncul, pemain BELUM boleh menjawab (fase baca, default 5 detik).
 * question:open  = fase baca selesai, tombol jawab aktif dan timer menjawab mulai.
 * Skor dihitung dari saat question:open, bukan dari question:start.
 */

const KQ_MAX_NICK = 15;
const KQ_DEFAULT_TIME = 20; // detik, jika soal tidak punya "time"
const KQ_DEFAULT_READ_TIME = 5; // detik jeda baca soal sebelum timer menjawab mulai
const KQ_MAX_POINTS = 1000;

/** Validasi data file kuis (public/quizzes/*.json). Melempar Error dengan pesan jelas jika salah. */
function kqParseQuiz(data) {
  if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error('File kuis harus berisi minimal 1 soal.');
  }
  // "time" (detik menjawab) di level kuis = default semua soal; boleh ditimpa per soal.
  const positive = (value) => {
    const n = Number(value);
    return value !== undefined && value !== null && Number.isFinite(n) && n > 0 ? n : null;
  };
  const defaultTime = positive(data.time) ?? KQ_DEFAULT_TIME;
  // "readTime" (detik) di level kuis = jeda baca default; boleh ditimpa per soal. 0 = tanpa jeda.
  const readOr = (value, fallback) => {
    const n = Number(value);
    return value !== undefined && value !== null && Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  const defaultRead = readOr(data.readTime, KQ_DEFAULT_READ_TIME);
  const questions = data.questions.map((q, i) => {
    const n = i + 1;
    if (!q || typeof q.text !== 'string' || !q.text.trim()) {
      throw new Error(`Soal ${n}: "text" wajib diisi.`);
    }
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) {
      throw new Error(`Soal ${n}: "options" harus berisi 2 sampai 4 pilihan.`);
    }
    const validIndex = (c) => Number.isInteger(c) && c >= 0 && c < q.options.length;
    // "correct" angka = satu jawaban benar; array angka = soal "pilih SEMUA yang benar".
    const multi = Array.isArray(q.correct);
    const correctSet = multi ? [...new Set(q.correct)].sort((a, b) => a - b) : [q.correct];
    const wrongCorrect = multi
      ? correctSet.length === 0 || correctSet.length !== q.correct.length || !correctSet.every(validIndex)
      : !validIndex(q.correct);
    if (wrongCorrect) {
      throw new Error(`Soal ${n}: "correct" harus index pilihan yang valid (mulai dari 0).`);
    }
    return {
      text: q.text.trim(),
      options: q.options.map(String),
      correct: q.correct,
      correctSet, // selalu array terurut
      multi,
      time: positive(q.time) ?? defaultTime,
      readTime: readOr(q.readTime, defaultRead),
    };
  });
  return { title: String(data.title || 'Kuis'), questions };
}

/**
 * SCORING (rumus Kahoot Classic):
 *   poin = round((1 - (waktuJawab / waktuSoal) / 2) * 1000)
 * Jawab instan ~1000 poin, jawab di detik terakhir ~500 poin. Salah = 0.
 */
function kqScorePoints(elapsedMs, durationMs) {
  return Math.round((1 - elapsedMs / durationMs / 2) * KQ_MAX_POINTS);
}

class KQGame {
  /**
   * @param {{quiz: object, pin: string, io: object, now?: () => number, readMs?: number}} opts
   *   `now` bisa diganti (untuk uji) agar waktu jawab bisa diatur.
   *   `readMs` (opsional) memaksa jeda baca semua soal; default dari file kuis (5 detik).
   */
  constructor({ quiz, pin, io, now = () => Date.now(), readMs }) {
    this.quiz = quiz;
    this.pin = pin;
    this.io = io;
    this.now = now;
    this.readMs = readMs;
    this.state = 'lobby'; // lobby | reading | question | reveal | podium | ended
    this.qIndex = -1;
    this.players = new Map(); // key (nickname huruf kecil) -> pemain
    this.answers = new Map(); // key pemain -> jawaban soal aktif
    this.results = null; // hasil soal terakhir per pemain (untuk yang masuk kembali)
    this.readEndsAt = 0; // akhir fase baca
    this.readMsCur = 0; // lama fase baca soal aktif
    this.startedAt = 0; // awal fase menjawab
    this.endsAt = 0; // akhir fase menjawab
    this.timer = null;
  }

  // ------------------------------------------------------------ Helper

  connected() {
    return [...this.players.values()].filter((p) => p.connected);
  }

  playerByConn(connId) {
    for (const p of this.players.values()) if (p.connId === connId) return p;
    return null;
  }

  /** Urutan peringkat: skor tertinggi, lalu total waktu jawab benar tercepat. */
  ranking() {
    return [...this.players.values()].sort(
      (a, b) => b.score - a.score || a.totalMs - b.totalMs || a.nick.localeCompare(b.nick)
    );
  }

  lobbyPayload() {
    return {
      pin: this.pin,
      title: this.quiz.title,
      players: [...this.players.values()].map((p) => ({ nick: p.nick, connected: p.connected })),
    };
  }

  toPlayer(p, event, payload) {
    if (p.connected) this.io.toConn(p.connId, event, payload);
  }

  answeredPayload() {
    return { answered: this.answers.size, players: this.connected().length };
  }

  allAnswered() {
    const online = this.connected();
    return online.length > 0 && online.every((p) => this.answers.has(p.key));
  }

  // ------------------------------------------------------------ Pemain

  join(connId, data) {
    const fail = (error) => this.io.toConn(connId, 'joined', { ok: false, error });
    if (this.state === 'ended') return fail('Game sudah berakhir.');

    const nick = String((data && data.nickname) || '').trim().replace(/\s+/g, ' ');
    const token = String((data && data.token) || '');
    if (!nick) return fail('Nickname wajib diisi.');
    if (nick.length > KQ_MAX_NICK) return fail(`Nickname maksimal ${KQ_MAX_NICK} karakter.`);

    const key = nick.toLowerCase();
    let player = this.players.get(key);

    if (player) {
      // Nickname sama: boleh masuk kembali jika token cocok (refresh/koneksi putus)
      // atau jika pemain lamanya sedang terputus. Selain itu = duplikat.
      const sameDevice = token && token === player.token;
      if (player.connected && !sameDevice) return fail('Nickname sudah dipakai, pilih yang lain.');
      player.connId = connId;
      player.connected = true;
      player.token = token || player.token;
    } else {
      if (this.state !== 'lobby') return fail('Game sudah dimulai, tidak bisa bergabung.');
      player = { key, nick, token, connId, connected: true, score: 0, totalMs: 0 };
      this.players.set(key, player);
    }

    this.io.toConn(connId, 'joined', { ok: true, nick: player.nick }); // ack lebih dulu, baru state
    this.syncPlayer(player);
    this.io.toHost('lobby:update', this.lobbyPayload());
    if (this.state === 'question') this.io.toHost('question:answered', this.answeredPayload());
  }

  leave(connId) {
    const player = this.playerByConn(connId);
    if (!player) return; // sudah digantikan koneksi baru, atau belum pernah join
    player.connected = false;
    if (this.state === 'lobby') this.players.delete(player.key);
    this.io.toHost('lobby:update', this.lobbyPayload());

    if (this.state === 'question') {
      this.io.toHost('question:answered', this.answeredPayload());
      if (this.allAnswered()) this.endQuestion();
    }
  }

  /** Terima jawaban pemain. Semua validasi (waktu, pilihan, jawaban ganda) di sini. */
  answer(connId, choice) {
    const reply = (res) => this.io.toConn(connId, 'answered', res);
    const player = this.playerByConn(connId);
    if (!player) return reply({ ok: false, error: 'Belum bergabung.' });
    if (this.state === 'reading') return reply({ ok: false, error: 'Soal belum dibuka, baca dulu ya!' });
    if (this.state !== 'question') return reply({ ok: false, error: 'Soal sudah ditutup.' });

    const now = this.now();
    if (now > this.endsAt) return reply({ ok: false, error: 'Waktu habis.' });
    if (this.answers.has(player.key)) return reply({ ok: false, error: 'Kamu sudah menjawab.' });

    const q = this.quiz.questions[this.qIndex];
    const validIndex = (c) => Number.isInteger(c) && c >= 0 && c < q.options.length;
    // Soal biasa: satu angka. Soal "pilih semua": array angka unik (tidak kosong).
    let picked;
    if (q.multi) {
      const ok =
        Array.isArray(choice) &&
        choice.length >= 1 &&
        choice.length <= q.options.length &&
        choice.every(validIndex) &&
        new Set(choice).size === choice.length;
      if (!ok) return reply({ ok: false, error: 'Pilihan tidak valid.' });
      picked = [...choice].sort((a, b) => a - b);
    } else {
      if (!validIndex(choice)) return reply({ ok: false, error: 'Pilihan tidak valid.' });
      picked = [choice];
    }

    const duration = q.time * 1000;
    // Waktu jawab dihitung di sisi host sejak timer menjawab dibuka, bukan dari jam HP pemain.
    const elapsedMs = Math.min(Math.max(now - this.startedAt, 0), duration);
    // Benar hanya jika himpunan pilihan PERSIS sama dengan kunci (semua atau tidak sama sekali).
    const correct = picked.length === q.correctSet.length && picked.every((c, i) => c === q.correctSet[i]);

    this.answers.set(player.key, {
      choice: q.multi ? picked : choice,
      picked,
      correct,
      elapsedMs,
      points: correct ? kqScorePoints(elapsedMs, duration) : 0,
    });

    reply({ ok: true });
    this.io.toHost('question:answered', this.answeredPayload());
    if (this.allAnswered()) this.endQuestion();
  }

  // ------------------------------------------------------------ Host

  start() {
    if (this.state !== 'lobby') return { ok: false, error: 'Game sudah dimulai.' };
    if (this.connected().length === 0) return { ok: false, error: 'Belum ada pemain.' };
    this.qIndex = 0;
    this.startQuestion();
    return { ok: true };
  }

  next() {
    if (this.state !== 'reveal') return;
    if (this.qIndex >= this.quiz.questions.length - 1) return this.showPodium();
    this.qIndex += 1;
    this.startQuestion();
  }

  restart() {
    if (this.state === 'ended') return;
    clearTimeout(this.timer);
    for (const [key, p] of this.players) {
      if (!p.connected) this.players.delete(key);
      else {
        p.score = 0;
        p.totalMs = 0;
      }
    }
    this.state = 'lobby';
    this.qIndex = -1;
    this.answers = new Map();
    this.results = null;
    this.io.toHost('game:reset', this.lobbyPayload());
    for (const p of this.players.values()) this.toPlayer(p, 'game:lobby', { nick: p.nick });
  }

  end(reason) {
    clearTimeout(this.timer);
    this.state = 'ended';
    for (const p of this.players.values()) this.toPlayer(p, 'game:ended', { reason });
  }

  // ------------------------------------------------------------ Alur soal

  startQuestion() {
    const q = this.quiz.questions[this.qIndex];
    const readMs = this.readMs !== undefined ? this.readMs : q.readTime * 1000;

    // Fase 1 (baca): soal tampil, tapi belum ada yang boleh menjawab.
    this.state = 'reading';
    this.answers = new Map();
    this.readEndsAt = this.now() + readMs;
    this.readMsCur = readMs;

    this.io.toHost('question:start', {
      index: this.qIndex,
      total: this.quiz.questions.length,
      text: q.text, // pilihan jawaban baru dikirim saat question:open
      multi: q.multi,
      time: q.time,
      readMs,
      remainingMs: readMs,
      ...this.answeredPayload(),
    });
    for (const p of this.players.values()) this.toPlayer(p, 'question:start', this.playerQuestion(p));

    if (readMs <= 0) this.openQuestion();
    else this.timer = setTimeout(() => this.openQuestion(), readMs);
  }

  /** Fase 2 (menjawab): tombol aktif dan timer mulai. Waktu jawab dihitung dari sini. */
  openQuestion() {
    if (this.state !== 'reading') return;
    clearTimeout(this.timer);
    const q = this.quiz.questions[this.qIndex];
    const duration = q.time * 1000;

    this.state = 'question';
    this.startedAt = this.now();
    this.endsAt = this.startedAt + duration;
    this.timer = setTimeout(() => this.endQuestion(), duration);

    this.io.toHost('question:open', {
      index: this.qIndex,
      options: q.options,
      multi: q.multi,
      time: q.time,
      remainingMs: duration,
      ...this.answeredPayload(),
    });
    for (const p of this.players.values()) {
      this.toPlayer(p, 'question:open', {
        index: this.qIndex,
        total: this.quiz.questions.length,
        optionCount: q.options.length,
        multi: q.multi,
        time: q.time,
        remainingMs: duration,
      });
    }
  }

  playerQuestion(player) {
    const q = this.quiz.questions[this.qIndex];
    const reading = this.state === 'reading';
    return {
      index: this.qIndex,
      total: this.quiz.questions.length,
      phase: reading ? 'reading' : 'answering',
      optionCount: q.options.length, // pemain TIDAK menerima teks soal/jawaban
      multi: q.multi,
      time: q.time,
      readMs: this.readMsCur,
      // Sisa waktu fase yang sedang berjalan (baca atau menjawab).
      remainingMs: Math.max(0, (reading ? this.readEndsAt : this.endsAt) - this.now()),
      answered: this.answers.has(player.key),
    };
  }

  /** Tutup soal: hitung skor, kirim hasil ke host dan semua pemain. */
  endQuestion() {
    if (this.state !== 'question') return;
    clearTimeout(this.timer);
    this.state = 'reveal';

    const q = this.quiz.questions[this.qIndex];
    const counts = q.options.map(() => 0);

    for (const p of this.players.values()) {
      const a = this.answers.get(p.key);
      if (!a) continue;
      for (const c of a.picked) counts[c] += 1; // soal "pilih semua": tiap pilihan dihitung
      if (a.correct) {
        p.score += a.points;
        p.totalMs += a.elapsedMs; // dipakai sebagai tie-breaker
      }
    }

    const ranking = this.ranking();
    const rankOf = new Map(ranking.map((p, i) => [p.key, i + 1]));
    const isLast = this.qIndex >= this.quiz.questions.length - 1;

    this.results = new Map();
    for (const p of this.players.values()) {
      const a = this.answers.get(p.key);
      const result = {
        answered: !!a,
        choice: a ? a.choice : null,
        correct: !!(a && a.correct),
        points: a && a.correct ? a.points : 0,
        score: p.score,
        rank: rankOf.get(p.key),
        totalPlayers: ranking.length,
        correctIndexes: q.correctSet,
        isLast,
      };
      this.results.set(p.key, result);
      this.toPlayer(p, 'question:end', result);
    }

    this.io.toHost('question:end', {
      index: this.qIndex,
      total: this.quiz.questions.length,
      text: q.text,
      options: q.options,
      correctIndexes: q.correctSet,
      multi: q.multi,
      counts,
      top5: ranking.slice(0, 5).map((p) => ({ nick: p.nick, score: p.score })),
      isLast,
    });
  }

  showPodium() {
    this.state = 'podium';
    const ranking = this.ranking();
    this.io.toHost('game:podium', { ranking: ranking.map((p) => ({ nick: p.nick, score: p.score })) });
    ranking.forEach((p, i) => {
      this.toPlayer(p, 'game:podium', {
        nick: p.nick,
        rank: i + 1,
        score: p.score,
        totalPlayers: ranking.length,
      });
    });
  }

  /** Kirim state terkini ke pemain yang baru join / masuk kembali. */
  syncPlayer(player) {
    switch (this.state) {
      case 'lobby':
        this.toPlayer(player, 'game:lobby', { nick: player.nick });
        break;
      case 'reading':
      case 'question':
        this.toPlayer(player, 'question:start', this.playerQuestion(player));
        break;
      case 'reveal': {
        const r = this.results && this.results.get(player.key);
        if (r) this.toPlayer(player, 'question:end', r);
        break;
      }
      case 'podium': {
        const ranking = this.ranking();
        this.toPlayer(player, 'game:podium', {
          nick: player.nick,
          rank: ranking.findIndex((p) => p.key === player.key) + 1,
          score: player.score,
          totalPlayers: ranking.length,
        });
        break;
      }
      default:
    }
  }
}
