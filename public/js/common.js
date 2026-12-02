'use strict';

// Helper yang dipakai bersama oleh halaman host dan pemain.

const $ = (id) => document.getElementById(id);

/** Simbol opsi (urutan sama dengan warna .opt-0 .. .opt-3): merah, biru, kuning, hijau. */
const SYMBOLS = ['▲', '◆', '●', '■'];

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Ambil satu elemen acak dari array. */
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Tampilkan satu .view dan sembunyikan yang lain. */
function show(id) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === id));
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- Teks lucu

const COPY = {
  lobby: [
    'Bobo lagi manasin otak kamu…',
    'Tarik napas… hembuskan… tebak-tebakan segera dimulai',
    'Jangan nyontek ya, Bobo lihat lho 👀',
    'Siapin jempol, bukan cuma buat scroll!',
    'Host lagi cari spidol… eh, tombol Mulai',
  ],
  correct: ['Mantap jiwa!', 'Otak kamu minum vitamin ya?', 'Gokil, kamu cenayang?', 'Sultan kuis terdeteksi!', 'Yeay! Bobo ikut joget!'],
  wrong: ['Yah… Bobo juga pernah salah kok', 'Hampir! (padahal jauh)', 'Tenang, itu cuma pemanasan', 'Jempolmu kepleset ya?', 'Salah itu bumbu belajar 🌶️'],
  timeout: ['Ketiduran ya? 😴', 'Waktu habis, jempolnya lagi cuti?', 'Bobo nungguin lho… tapi kelamaan'],
  sent: ['Jawaban meluncur! 🚀', 'Yang lain masih mikir keras…', 'Deg-degan nggak nih?', 'Sabar ya, Bobo juga penasaran'],
  hostWait: ['Pemain lagi sibuk menjitak layar HP', 'Ada yang keringetan dingin nih…', 'Jangan lirik kiri-kanan ya!'],
  podium: {
    1: 'Sang Sultan Kuis 👑',
    2: 'Hampir sultan! 🥈',
    3: 'Perunggu rasa emas 🥉',
  },
  endPlayer: {
    1: 'KAMU JUARA 1! Bobo sampai nangis bahagia 😭🎉',
    2: 'Juara 2! Tipis banget dari singgasana',
    3: 'Juara 3! Podium memang tempatmu',
    other: ['Bukan juara, tapi paling seru!', 'Besok lagi ya, Bobo percaya kamu!', 'Yang penting seru-seruan 🎈'],
  },
};

// ---------------------------------------------------------------- Maskot "Bobo"

// SVG statis (tanpa input pengguna). Mood diatur lewat atribut data-mood di CSS.
const MASCOT_SVG = `
<svg viewBox="0 0 120 130" aria-hidden="true" focusable="false">
  <g class="x party"><path d="M60 4 L43 36 L77 36 Z" fill="#ffa602" stroke="#1b1230" stroke-width="3.5" stroke-linejoin="round"/><circle cx="60" cy="6" r="5" fill="#e21b3c" stroke="#1b1230" stroke-width="3"/></g>
  <path d="M18 72 C18 38 40 26 60 26 C80 26 102 38 102 72 C102 102 86 120 60 120 C34 120 18 102 18 72 Z" fill="#8b5cf6" stroke="#1b1230" stroke-width="4"/>
  <ellipse cx="60" cy="100" rx="22" ry="14" fill="#c4b5fd" opacity=".7"/>
  <circle cx="33" cy="80" r="7" fill="#ff8fab" opacity=".85"/><circle cx="87" cy="80" r="7" fill="#ff8fab" opacity=".85"/>
  <g class="x eyes-open"><circle cx="44" cy="60" r="11" fill="#fff" stroke="#1b1230" stroke-width="3"/><circle cx="76" cy="60" r="11" fill="#fff" stroke="#1b1230" stroke-width="3"/><circle class="pupil" cx="46" cy="62" r="5" fill="#1b1230"/><circle class="pupil" cx="78" cy="62" r="5" fill="#1b1230"/></g>
  <g class="x eyes-shut" fill="none" stroke="#1b1230" stroke-width="4" stroke-linecap="round"><path d="M33 62 Q44 71 55 62"/><path d="M65 62 Q76 71 87 62"/></g>
  <g class="x eyes-joy" fill="none" stroke="#1b1230" stroke-width="4.5" stroke-linecap="round"><path d="M33 66 Q44 50 55 66"/><path d="M65 66 Q76 50 87 66"/></g>
  <path class="x smile" d="M47 84 Q60 97 73 84" fill="none" stroke="#1b1230" stroke-width="4.5" stroke-linecap="round"/>
  <g class="x grin"><path d="M42 82 Q60 112 78 82 Z" fill="#1b1230" stroke="#1b1230" stroke-width="3" stroke-linejoin="round"/><path d="M50 98 Q60 90 70 98 Q60 106 50 98Z" fill="#ff6b81"/></g>
  <path class="x frown" d="M48 94 Q60 80 72 94" fill="none" stroke="#1b1230" stroke-width="4.5" stroke-linecap="round"/>
  <ellipse class="x meh" cx="60" cy="90" rx="5" ry="4.5" fill="#1b1230"/>
  <g class="x think"><text x="92" y="36" font-size="30" font-weight="800" fill="#1b1230" font-family="inherit">?</text></g>
  <g class="x tear"><path d="M30 74 q-6 10 0 14 q6 -4 0 -14z" fill="#7dd3fc" stroke="#1b1230" stroke-width="2.5" stroke-linejoin="round"/></g>
  <g class="x zzz" fill="#1b1230" font-weight="800" font-family="inherit"><text x="86" y="40" font-size="20">z</text><text x="98" y="22" font-size="26">Z</text></g>
  <g class="x stars" fill="#ffa602" stroke="#1b1230" stroke-width="2" stroke-linejoin="round"><path d="M14 38 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1z"/><path d="M106 44 l2.5 6 6 .8 -4.4 4.2 1 6 -5.1 -3.4 -5.1 3.4 1 -6 -4.4 -4.2 6 -.8z"/></g>
</svg>`;

/** Pasang maskot ke elemen. mood: happy | think | cheer | sad | sleepy | party */
function mountMascot(el, mood = 'happy') {
  el.classList.add('mascot');
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'Bobo, maskot kuis');
  el.innerHTML = MASCOT_SVG;
  el.dataset.mood = mood;
}

function setMood(el, mood) {
  el.dataset.mood = mood;
  // Mulai ulang animasi mood agar bereaksi lagi walau mood-nya sama.
  el.classList.remove('react');
  void el.offsetWidth;
  el.classList.add('react');
}

/** Bentuk-bentuk melayang di latar belakang. */
function mountDoodles() {
  if (document.querySelector('.doodles')) return;
  const wrap = document.createElement('div');
  wrap.className = 'doodles';
  wrap.setAttribute('aria-hidden', 'true');
  const shapes = ['▲', '◆', '●', '■', '✦'];
  const colors = ['#e21b3c', '#1368ce', '#ffa602', '#26890c', '#8b5cf6'];
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span');
    s.textContent = shapes[i % shapes.length];
    s.style.left = `${Math.random() * 96}%`;
    s.style.top = `${Math.random() * 92}%`;
    s.style.fontSize = `${24 + Math.random() * 40}px`;
    s.style.color = colors[i % colors.length];
    s.style.animationDuration = `${6 + Math.random() * 8}s`;
    s.style.animationDelay = `${-Math.random() * 8}s`;
    wrap.appendChild(s);
  }
  document.body.prepend(wrap);
}

// ---------------------------------------------------------------- Timer, skor, confetti

/**
 * Hitung mundur di sisi klien. Host adalah sumber kebenaran: klien hanya
 * menerima sisa waktu (ms) lalu menampilkannya. Mengembalikan fungsi untuk berhenti.
 * 5 detik terakhir: angka timer "panik" (gemetar & merah).
 * `onSecond(detikTersisa)` (opsional) dipanggil sekali tiap angka detik berganti.
 * `neutral` = hitung mundur fase baca: bar biru dan tanpa mode panik.
 */
function startCountdown(remainingMs, durationMs, numEl, barEl, onSecond, neutral = false) {
  const end = Date.now() + remainingMs;
  let raf = 0;
  let lastSec = -1;
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    const fraction = Math.min(1, left / durationMs);
    const sec = Math.ceil(left / 1000);
    numEl.textContent = sec;
    if (onSecond && sec !== lastSec) {
      lastSec = sec;
      onSecond(sec);
    }
    numEl.classList.toggle('panic', !neutral && left > 0 && left <= 5000);
    barEl.style.width = `${fraction * 100}%`;
    barEl.className = neutral ? 'read' : fraction > 0.5 ? '' : fraction > 0.25 ? 'warn' : 'danger';
    if (left > 0) raf = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(raf);
    numEl.classList.remove('panic');
  };
}

/** Angka naik pelan-pelan dari `from` ke `to`. */
function countUp(el, from, to, ms = 900) {
  if (reducedMotion() || from === to) {
    el.textContent = to;
    return;
  }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    const eased = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(from + (to - from) * eased);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Confetti: kepingan warna + emoji pesta yang jatuh dengan animasi CSS. */
function confetti(count = 90) {
  if (reducedMotion()) return;
  const colors = ['#e21b3c', '#1368ce', '#ffa602', '#26890c', '#8b5cf6'];
  const emoji = ['🎉', '⭐', '✨', '🎈'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    el.style.left = `${Math.random() * 100}vw`;
    el.style.animationDuration = `${2.5 + Math.random() * 2.5}s`;
    el.style.animationDelay = `${Math.random() * 1.2}s`;
    if (i % 4 === 0) {
      el.classList.add('emoji');
      el.textContent = emoji[(i / 4) % emoji.length | 0];
    } else {
      el.style.background = colors[i % colors.length];
    }
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 7000);
  }
}

document.addEventListener('DOMContentLoaded', mountDoodles);
