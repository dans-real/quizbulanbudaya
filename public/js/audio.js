'use strict';

/**
 * Musik latar & efek suara Kuis Seru.
 * Semua suara disintesis langsung di browser dengan Web Audio API, jadi tidak ada
 * file audio (tanpa masalah lisensi, tanpa unduhan tambahan, ringan di GitHub Pages).
 *
 * Lagu (loop): lobby, read (5 detik baca soal), answer (timer menjawab), reveal, podium.
 * Efek:        pop, sent, go, tick, ding, correct, wrong, timeout, drumroll, fanfare, end.
 *
 * Browser memblokir suara sebelum ada interaksi pengguna, jadi KQAudio.unlock()
 * dipanggil dari klik/ketukan pertama. Lagu yang diminta sebelum itu akan mulai
 * otomatis setelah unlock.
 */
(function () {
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const LOOKAHEAD = 0.4; // detik jadwal nada dimuat lebih dulu
  const TICK_MS = 40;

  // ------------------------------------------------------------ Synth dasar

  const noiseCache = new WeakMap();
  function noiseBuffer(ctx) {
    let buf = noiseCache.get(ctx);
    if (!buf) {
      buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noiseCache.set(ctx, buf);
    }
    return buf;
  }

  /** Satu nada. dur = lama tahan; dec = jika diisi, nada meluruh (pluck) alih-alih ditahan. */
  function tone(ctx, dest, o) {
    const { t, f, dur = 0.2, type = 'triangle', vol = 0.15, a = 0.006, r = 0.08, dec = 0, lp = 0, glide = 0, det = 0 } = o;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + Math.max(dur, 0.05));
    if (det) osc.detune.value = det;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    let end;
    if (dec) {
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
      end = t + a + dec + 0.03;
    } else {
      const hold = t + Math.max(a, dur);
      g.gain.setValueAtTime(vol, hold);
      g.gain.exponentialRampToValueAtTime(0.0001, hold + r);
      end = hold + r + 0.03;
    }

    let node = osc;
    if (lp) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lp;
      osc.connect(filter);
      node = filter;
    }
    node.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(end);
  }

  /** Bunyi derau (hi-hat, snare, tepuk, riser). */
  function noise(ctx, dest, o) {
    const { t, dur = 0.08, vol = 0.1, type = 'highpass', freq = 6000, q = 0.7, sweepTo = 0 } = o;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  function makeSynth(ctx, dest) {
    return {
      ctx,
      tone: (o) => tone(ctx, dest, o),
      noise: (o) => noise(ctx, dest, o),
      kick(t, vol = 0.45) {
        tone(ctx, dest, { t, f: 150, glide: 45, dur: 0.14, type: 'sine', vol, a: 0.002, r: 0.1 });
      },
      snare(t, vol = 0.2) {
        noise(ctx, dest, { t, dur: 0.13, vol, type: 'bandpass', freq: 1900, q: 0.8 });
        tone(ctx, dest, { t, f: 200, glide: 130, dur: 0.08, type: 'triangle', vol: vol * 0.7, a: 0.002, r: 0.05 });
      },
      clap(t, vol = 0.18) {
        for (const dt of [0, 0.012, 0.026]) noise(ctx, dest, { t: t + dt, dur: 0.07, vol, type: 'bandpass', freq: 1300, q: 0.9 });
      },
      hat(t, vol = 0.05, open = false) {
        noise(ctx, dest, { t, dur: open ? 0.12 : 0.035, vol, type: 'highpass', freq: 7500 });
      },
    };
  }

  // ------------------------------------------------------------ Lagu

  /** Peta nada melodi: [langkah, midi, panjang] -> Map langkah => [midi, panjang]. */
  const melodyMap = (list) => new Map(list.map(([s, n, l]) => [s, [n, l]]));

  // 1) LOBBY — ruang tunggu santai & ceria (C - Am - F - G), 96 BPM, 4 bar
  const LOBBY_CHORDS = [[60, 64, 67], [57, 60, 64], [60, 65, 69], [59, 62, 67]];
  const LOBBY_BASS = [48, 45, 41, 43];
  const LOBBY_ARP = [0, 1, 2, 1, 2, 1, 0, 1];
  const LOBBY_MEL = melodyMap([
    [0, 76, 2], [2, 79, 2], [4, 76, 2], [6, 74, 2], [8, 72, 4],
    [16, 69, 2], [18, 72, 2], [20, 76, 4], [24, 74, 2], [26, 72, 2],
    [32, 77, 2], [34, 81, 2], [36, 79, 2], [38, 77, 2], [40, 76, 4],
    [48, 74, 2], [50, 79, 2], [52, 77, 2], [54, 74, 2], [56, 71, 4], [60, 74, 4],
  ]);

  // 2) READ — 5 detik baca soal: penasaran + tegang, naik menuju timer. 96 BPM, 2 bar = 5 dtk
  const READ_RISE = [57, 59, 60, 62, 64, 65, 68, 69, 71, 72, 74, 76, 77, 80, 81, 84];
  const READ_NOTES = new Map([[0, 69], [3, 72], [6, 76], [10, 72], [12, 69], [14, 68]]);

  // 3) ANSWER — timer menjawab: berenergi & mendesak (Dm - Bb - F - C), 128 BPM, 4 bar
  const ANS_CHORDS = [[62, 65, 69, 74], [58, 62, 65, 70], [65, 69, 72, 77], [60, 64, 67, 72]];
  const ANS_BASS = [38, 34, 41, 36];
  const ANS_ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 1];
  const ANS_MEL = melodyMap([
    [0, 69, 3], [4, 74, 2], [6, 77, 2], [8, 76, 3], [12, 74, 2], [14, 72, 2],
    [16, 74, 3], [20, 77, 2], [22, 74, 2], [24, 70, 3], [28, 72, 2], [30, 74, 2],
    [32, 77, 3], [36, 81, 2], [38, 79, 2], [40, 77, 3], [44, 72, 2], [46, 74, 2],
    [48, 76, 3], [52, 79, 2], [54, 76, 2], [56, 74, 2], [58, 72, 2], [60, 71, 2], [62, 69, 2],
  ]);

  // 4) REVEAL — papan skor: santai ala jazz ringan. 100 BPM, 2 bar
  const REV_CHORDS = [[60, 64, 67, 71], [65, 69, 72, 76]];
  const REV_BASS = [[48, 52, 55, 52], [41, 45, 48, 45]];

  // 5) PODIUM — pesta kemenangan (C - G - Am - F), 120 BPM, 4 bar
  const POD_CHORDS = [[60, 64, 67], [59, 62, 67], [57, 60, 64], [60, 65, 69]];
  const POD_BASS = [48, 43, 45, 41];
  const POD_MEL = melodyMap([
    [0, 76, 2], [2, 79, 2], [4, 84, 4], [8, 79, 2], [10, 76, 2], [12, 79, 4],
    [16, 71, 2], [18, 74, 2], [20, 79, 4], [24, 74, 2], [26, 71, 2], [28, 74, 4],
    [32, 72, 2], [34, 76, 2], [36, 81, 4], [40, 76, 2], [42, 72, 2], [44, 76, 4],
    [48, 69, 2], [50, 72, 2], [52, 77, 4], [56, 76, 2], [58, 74, 2], [60, 79, 4],
  ]);

  const TRACKS = {
    lobby: {
      bpm: 96,
      steps: 64,
      vol: 1,
      step(S, i, t, d) {
        const bar = (i >> 4) & 3;
        const s = i & 15;
        const ch = LOBBY_CHORDS[bar];
        if (s === 0 || s === 6 || s === 10) S.tone({ t, f: midi(LOBBY_BASS[bar]), dur: d * 3, type: 'sine', vol: 0.3, r: 0.1 });
        if (s === 0 || s === 8) S.kick(t, 0.2);
        if (s % 4 === 2) S.hat(t, 0.04);
        if (s % 2 === 0) S.tone({ t, f: midi(ch[LOBBY_ARP[s / 2]] + 12), type: 'triangle', vol: 0.1, dec: 0.32 });
        const m = LOBBY_MEL.get(i);
        if (m) S.tone({ t, f: midi(m[0]), dur: d * m[1] * 0.85, type: 'sine', vol: 0.15, a: 0.01, r: 0.18 });
      },
    },

    read: {
      bpm: 96,
      steps: 32,
      vol: 1,
      step(S, i, t, d) {
        const s = i & 15;
        const second = i >= 16;
        // detak jam + denyut bass
        if (s % 4 === 0) S.tone({ t, f: 1800, dur: 0.02, type: 'square', vol: 0.035, a: 0.002, r: 0.02 });
        if (s % 2 === 0) S.tone({ t, f: midi(45), dur: d * 1.6, type: 'sawtooth', vol: 0.12, lp: 520, r: 0.05 });
        if (!second) {
          const n = READ_NOTES.get(s);
          if (n) S.tone({ t, f: midi(n), type: 'triangle', vol: 0.13, dec: 0.18 });
          if (s === 0) S.kick(t, 0.3);
        } else {
          // bar 2: tangga nada menanjak + gulungan snare + riser
          const k = s / 15; // 0..1
          S.tone({ t, f: midi(READ_RISE[s]), dur: d * 0.9, type: 'square', vol: 0.05 + 0.06 * k, lp: 2600, r: 0.04 });
          if (s % 4 === 0) S.kick(t, 0.3);
          if (s >= 8 && s % 2 === 0) S.snare(t, 0.06 + 0.1 * k);
          if (s >= 12) S.snare(t, 0.08 + 0.12 * k);
          if (s === 0) S.noise({ t, dur: d * 16, vol: 0.05, type: 'bandpass', freq: 400, q: 2, sweepTo: 5000 });
        }
      },
    },

    answer: {
      bpm: 128,
      steps: 64,
      vol: 1,
      step(S, i, t, d, o) {
        const bar = (i >> 4) & 3;
        const s = i & 15;
        const ch = ANS_CHORDS[bar];
        const root = ANS_BASS[bar];
        if (s % 4 === 0) S.kick(t, 0.4);
        if (s === 4 || s === 12) S.clap(t, 0.12);
        if (s % 4 === 2) S.hat(t, 0.06, true);
        if (o.panic || s % 2 === 1) S.hat(t, 0.025);
        if (s % 2 === 0) {
          const n = s % 8 === 6 ? root + 12 : root;
          S.tone({ t, f: midi(n), dur: d * 1.6, type: 'square', vol: 0.11, lp: 700, r: 0.04 });
          if (o.panic) S.tone({ t, f: midi(root - 12), dur: d * 1.6, type: 'sine', vol: 0.18, r: 0.04 });
        }
        S.tone({ t, f: midi(ch[ANS_ARP[s]] + (s % 2 ? 12 : 0)), dur: d * 0.7, type: 'square', vol: 0.035, lp: 3200, r: 0.03 });
        const m = ANS_MEL.get(i);
        if (m) S.tone({ t, f: midi(m[0]), dur: d * m[1] * 0.9, type: 'sawtooth', vol: 0.07, lp: 2400, a: 0.01, r: 0.06 });
      },
    },

    reveal: {
      bpm: 100,
      steps: 32,
      vol: 1,
      step(S, i, t, d) {
        const bar = (i >> 4) & 1;
        const s = i & 15;
        const ch = REV_CHORDS[bar];
        if (s === 0 || s === 6 || s === 10) {
          ch.forEach((n, k) => S.tone({ t: t + k * 0.012, f: midi(n), type: 'triangle', vol: 0.07, dec: 0.5 }));
        }
        if (s % 4 === 0) S.tone({ t, f: midi(REV_BASS[bar][s / 4]), dur: d * 3, type: 'sine', vol: 0.28, r: 0.1 });
        if (s === 0 || s === 8) S.kick(t, 0.18);
        if (s === 4 || s === 12) S.snare(t, 0.05);
        if (s % 2 === 0) S.hat(t, 0.03);
        if (s === 14 && bar === 1) S.tone({ t, f: midi(88), type: 'sine', vol: 0.06, dec: 0.4 });
      },
    },

    podium: {
      bpm: 120,
      steps: 64,
      vol: 1,
      step(S, i, t, d) {
        const bar = (i >> 4) & 3;
        const s = i & 15;
        const ch = POD_CHORDS[bar];
        if (s % 4 === 0) {
          S.kick(t, 0.4);
          ch.forEach((n) => S.tone({ t, f: midi(n), dur: d * 2.2, type: 'sawtooth', vol: 0.035, lp: 2200, r: 0.06 }));
        }
        if (s === 4 || s === 12) S.clap(t, 0.14);
        if (s % 4 === 2) S.hat(t, 0.05, true);
        if (s % 2 === 0) S.tone({ t, f: midi(s % 4 === 0 ? POD_BASS[bar] : POD_BASS[bar] + 7), dur: d * 1.6, type: 'square', vol: 0.1, lp: 800, r: 0.04 });
        const m = POD_MEL.get(i);
        if (m) S.tone({ t, f: midi(m[0]), dur: d * m[1] * 0.9, type: 'square', vol: 0.07, lp: 3000, a: 0.008, r: 0.08 });
      },
    },
  };

  // ------------------------------------------------------------ Efek suara

  const SFX = {
    pop(S, t) {
      S.tone({ t, f: 660, glide: 990, dur: 0.07, type: 'sine', vol: 0.25, r: 0.05 });
      S.tone({ t: t + 0.07, f: 990, dur: 0.1, type: 'sine', vol: 0.2, r: 0.08 });
    },
    sent(S, t) {
      S.tone({ t, f: 520, glide: 780, dur: 0.09, type: 'triangle', vol: 0.25, r: 0.06 });
    },
    tick(S, t) {
      S.tone({ t, f: 1500, dur: 0.03, type: 'square', vol: 0.2, a: 0.002, r: 0.04 });
    },
    go(S, t) {
      S.noise({ t, dur: 0.35, vol: 0.12, type: 'bandpass', freq: 500, q: 1.5, sweepTo: 5000 });
      [60, 64, 67, 72].forEach((n, k) => S.tone({ t: t + 0.18, f: midi(n), dur: 0.3, type: 'sawtooth', vol: 0.06, lp: 3000, r: 0.15, det: k * 3 }));
      S.kick(t + 0.18, 0.4);
    },
    ding(S, t) {
      S.tone({ t, f: 880, type: 'sine', vol: 0.25, dec: 0.9 });
      S.tone({ t, f: 1320, type: 'sine', vol: 0.14, dec: 0.7 });
    },
    correct(S, t) {
      [72, 76, 79, 84].forEach((n, k) => {
        S.tone({ t: t + k * 0.07, f: midi(n), dur: 0.12, type: 'triangle', vol: 0.22, r: 0.1 });
        S.tone({ t: t + k * 0.07, f: midi(n), dur: 0.1, type: 'square', vol: 0.05, lp: 3000, r: 0.08 });
      });
    },
    wrong(S, t) {
      S.tone({ t, f: 311, glide: 262, dur: 0.22, type: 'sawtooth', vol: 0.28, lp: 900, r: 0.08 });
      S.tone({ t: t + 0.25, f: 262, glide: 175, dur: 0.4, type: 'sawtooth', vol: 0.28, lp: 800, r: 0.12 });
    },
    timeout(S, t) {
      S.tone({ t, f: 330, glide: 140, dur: 0.5, type: 'sine', vol: 0.25, r: 0.15 });
    },
    drumroll(S, t, secs = 3.4) {
      const n = Math.floor(secs / 0.06);
      for (let k = 0; k < n; k++) S.snare(t + k * 0.06, 0.04 + 0.1 * (k / n));
      S.kick(t, 0.35);
    },
    fanfare(S, t) {
      const hit = (dt, notes, dur) => notes.forEach((n) => S.tone({ t: t + dt, f: midi(n), dur, type: 'sawtooth', vol: 0.07, lp: 2800, a: 0.01, r: 0.12 }));
      hit(0, [67, 72, 76], 0.14);
      hit(0.16, [67, 72, 76], 0.14);
      hit(0.32, [67, 72, 76], 0.14);
      hit(0.5, [72, 76, 79, 84], 0.9);
      S.kick(t, 0.45);
      S.clap(t + 0.5, 0.2);
      S.noise({ t: t + 0.5, dur: 0.9, vol: 0.05, type: 'highpass', freq: 6000 });
    },
    end(S, t) {
      hitPair(S, t);
    },
  };

  function hitPair(S, t) {
    [[67, 71, 74], [72, 76, 79]].forEach((ch, k) =>
      ch.forEach((n) => S.tone({ t: t + k * 0.22, f: midi(n), dur: k ? 0.6 : 0.2, type: 'triangle', vol: 0.12, r: 0.2 }))
    );
  }

  // ------------------------------------------------------------ Pemutar

  const KQAudio = {
    role: 'host',
    prefs: { music: true, sfx: true },
    ctx: null,
    musicBus: null,
    sfxBus: null,
    wanted: null, // lagu yang seharusnya sedang diputar
    cur: null, // { name, bus, step, next, timer, ... }
    panicOn: false,

    /** role: 'host' (musik menyala default) atau 'player' (musik mati default; HP banyak di satu ruangan). */
    init(role) {
      this.role = role;
      this.prefs = { music: role === 'host', sfx: true };
      try {
        const saved = JSON.parse(localStorage.getItem(`kq-audio-${role}`));
        if (saved && typeof saved === 'object') {
          if (typeof saved.music === 'boolean') this.prefs.music = saved.music;
          if (typeof saved.sfx === 'boolean') this.prefs.sfx = saved.sfx;
        }
      } catch (_) {
        /* abaikan */
      }
      const unlock = () => this.unlock();
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
      this.mountControls();
    },

    savePrefs() {
      try {
        localStorage.setItem(`kq-audio-${this.role}`, JSON.stringify(this.prefs));
      } catch (_) {
        /* abaikan */
      }
    },

    ensureCtx() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      comp.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = this.prefs.music ? 0.55 : 0;
      this.musicBus.connect(comp);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = this.prefs.sfx ? 0.9 : 0;
      this.sfxBus.connect(comp);
      this.ctx = ctx;
      return ctx;
    },

    /** Dipanggil dari interaksi pengguna (klik/ketuk) supaya browser mengizinkan suara. */
    unlock() {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().then(() => this.syncMusic());
      else this.syncMusic();
    },

    get running() {
      return !!this.ctx && this.ctx.state === 'running';
    },

    // ---- Musik

    /** Putar lagu `name` (loop). Memanggil lagu yang sama lagi tidak mengulang dari awal. */
    play(name) {
      this.wanted = name;
      this.syncMusic();
    },

    stop() {
      this.wanted = null;
      this.syncMusic();
    },

    syncMusic() {
      const want = this.prefs.music && this.running ? this.wanted : null;
      if (this.cur && this.cur.name === want) return;
      if (this.cur) this.fadeOut(this.cur);
      this.cur = null;
      if (want && TRACKS[want]) this.startTrack(want);
    },

    startTrack(name) {
      const ctx = this.ctx;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(TRACKS[name].vol, ctx.currentTime + 0.05);
      bus.connect(this.musicBus);
      const cur = { name, bus, track: TRACKS[name], step: 0, next: ctx.currentTime + 0.06, opts: { panic: this.panicOn, tempo: this.panicOn ? 1.18 : 1 } };
      cur.synth = makeSynth(ctx, bus);
      cur.timer = setInterval(() => this.pump(cur), TICK_MS);
      this.cur = cur;
      this.pump(cur);
    },

    pump(cur) {
      const ctx = this.ctx;
      // Tab sempat tertahan (timer browser dilambatkan di tab latar): lanjut dari sekarang,
      // jangan menumpahkan semua nada yang tertinggal sekaligus.
      if (cur.next < ctx.currentTime - 0.2) cur.next = ctx.currentTime + 0.05;
      while (cur.next < ctx.currentTime + LOOKAHEAD) {
        const d = 60 / cur.track.bpm / 4 / cur.opts.tempo;
        cur.track.step(cur.synth, cur.step % cur.track.steps, cur.next, d, cur.opts);
        cur.next += d;
        cur.step += 1;
      }
    },

    fadeOut(cur) {
      clearInterval(cur.timer);
      const t = this.ctx.currentTime;
      cur.bus.gain.cancelScheduledValues(t);
      cur.bus.gain.setValueAtTime(cur.bus.gain.value, t);
      cur.bus.gain.linearRampToValueAtTime(0.0001, t + 0.15);
      // nada yang sudah terjadwal ke depan ikut mati karena bus diputus
      setTimeout(() => cur.bus.disconnect(), 700);
    },

    /** Mode "panik": tempo lagu dipercepat (5 detik terakhir timer). */
    panic(on) {
      this.panicOn = !!on;
      if (this.cur) {
        this.cur.opts.panic = this.panicOn;
        this.cur.opts.tempo = this.panicOn ? 1.18 : 1;
      }
    },

    // ---- Efek suara

    sfx(name, arg) {
      const fn = SFX[name];
      if (!fn || !this.prefs.sfx || !this.running) return;
      fn(makeSynth(this.ctx, this.sfxBus), this.ctx.currentTime + 0.01, arg);
    },

    // ---- Pengaturan

    setMusic(on) {
      this.prefs.music = on;
      if (this.musicBus) this.musicBus.gain.value = on ? 0.55 : 0;
      this.savePrefs();
      this.unlock();
      this.syncMusic();
      this.refreshControls();
    },

    setSfx(on) {
      this.prefs.sfx = on;
      if (this.sfxBus) this.sfxBus.gain.value = on ? 0.9 : 0;
      this.savePrefs();
      this.unlock();
      this.refreshControls();
    },

    mountControls() {
      if (typeof document === 'undefined' || document.querySelector('.sound-bar')) return;
      const bar = document.createElement('div');
      bar.className = 'sound-bar';
      const mk = (id, icon, label) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = id;
        b.className = 'sound-btn';
        b.textContent = icon;
        b.title = label;
        b.setAttribute('aria-label', label);
        return b;
      };
      const music = mk('btn-music', '🎵', 'Musik latar / Background music / เพลงประกอบ');
      const sfx = mk('btn-sfx', '🔔', 'Efek suara / Sound effects / เสียงเอฟเฟกต์');
      music.addEventListener('click', () => this.setMusic(!this.prefs.music));
      sfx.addEventListener('click', () => this.setSfx(!this.prefs.sfx));
      bar.append(music, sfx);
      document.body.appendChild(bar);
      this.refreshControls();
    },

    refreshControls() {
      const set = (id, on) => {
        const b = document.getElementById(id);
        if (!b) return;
        b.classList.toggle('off', !on);
        b.setAttribute('aria-pressed', String(on));
      };
      set('btn-music', this.prefs.music);
      set('btn-sfx', this.prefs.sfx);
    },

    // ---- Untuk uji: render lagu/efek offline lalu ukur levelnya (bukan untuk dipakai di game)

    async renderTrack(name, seconds = 10, opts = {}) {
      const rate = 22050;
      const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
      const dest = ctx.createGain();
      dest.connect(ctx.destination);
      const synth = makeSynth(ctx, dest);
      const track = TRACKS[name];
      const o = { panic: !!opts.panic, tempo: opts.panic ? 1.18 : 1 };
      let t = 0;
      let step = 0;
      while (t < seconds) {
        const d = 60 / track.bpm / 4 / o.tempo;
        track.step(synth, step % track.steps, t, d, o);
        t += d;
        step += 1;
      }
      return measure(await ctx.startRendering(), rate);
    },

    async renderSfx(name, seconds = 2) {
      const rate = 22050;
      const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
      const dest = ctx.createGain();
      dest.connect(ctx.destination);
      SFX[name](makeSynth(ctx, dest), 0.01);
      return measure(await ctx.startRendering(), rate);
    },

    trackNames: () => Object.keys(TRACKS),
    sfxNames: () => Object.keys(SFX),
  };

  /** Puncak, RMS, dan porsi detik yang tidak hening dari hasil render. */
  function measure(buffer, rate) {
    const data = buffer.getChannelData(0);
    let peak = 0;
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
      sum += v * v;
    }
    const secs = Math.floor(data.length / rate);
    let loud = 0;
    for (let s = 0; s < secs; s++) {
      let m = 0;
      for (let i = s * rate; i < (s + 1) * rate; i++) m = Math.max(m, Math.abs(data[i]));
      if (m > 0.01) loud += 1;
    }
    return { peak, rms: Math.sqrt(sum / data.length), seconds: data.length / rate, loudSeconds: loud, secs };
  }

  window.KQAudio = KQAudio;
})();
