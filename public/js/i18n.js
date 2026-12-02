'use strict';

// Terjemahan kecil (Inggris) di bawah setiap teks Indonesia pada tampilan web.
// Isi kuis (soal & pilihan jawaban dari questions.json, nickname) TIDAK diterjemahkan.
//
// Dua cara pakai:
//  - HTML statis : tambahkan atribut data-en="English text" pada elemen.
//  - Teks dinamis: bi(el, "teks Indonesia") mencari terjemahannya otomatis
//                  (kamus KQ_EN + aturan KQ_EN_RULES), atau bi(el, id, en) eksplisit.

const KQ_EN = {
  // --- Teks Bobo (acak) ---
  'Bobo lagi manasin otak kamu…': 'Bobo is warming up your brain…',
  'Tarik napas… hembuskan… tebak-tebakan segera dimulai': 'Breathe in… breathe out… the guessing starts soon',
  'Jangan nyontek ya, Bobo lihat lho 👀': 'No peeking, Bobo is watching 👀',
  'Siapin jempol, bukan cuma buat scroll!': 'Get your thumbs ready, not just for scrolling!',
  'Host lagi cari spidol… eh, tombol Mulai': 'The host is looking for a marker… I mean, the Start button',

  'Mantap jiwa!': 'Absolutely awesome!',
  'Otak kamu minum vitamin ya?': 'Did your brain take its vitamins?',
  'Gokil, kamu cenayang?': 'Wow, are you a psychic?',
  'Sultan kuis terdeteksi!': 'Quiz sultan detected!',
  'Yeay! Bobo ikut joget!': 'Yay! Bobo is dancing too!',

  'Yah… Bobo juga pernah salah kok': 'Aw… Bobo gets it wrong sometimes too',
  'Hampir! (padahal jauh)': 'Almost! (it was actually far)',
  'Tenang, itu cuma pemanasan': 'Relax, that was just a warm-up',
  'Jempolmu kepleset ya?': 'Did your thumb slip?',
  'Salah itu bumbu belajar 🌶️': 'Mistakes are the spice of learning 🌶️',

  'Ketiduran ya? 😴': 'Fell asleep? 😴',
  'Waktu habis, jempolnya lagi cuti?': 'Time is up, are your thumbs on vacation?',
  'Bobo nungguin lho… tapi kelamaan': 'Bobo was waiting… but it took too long',

  'Jawaban meluncur! 🚀': 'Answer launched! 🚀',
  'Yang lain masih mikir keras…': 'Everyone else is still thinking hard…',
  'Deg-degan nggak nih?': 'Is your heart racing?',
  'Sabar ya, Bobo juga penasaran': 'Hang tight, Bobo is curious too',

  'Pemain lagi sibuk menjitak layar HP': 'Players are busy tapping their phone screens',
  'Ada yang keringetan dingin nih…': 'Someone is sweating nervously…',
  'Jangan lirik kiri-kanan ya!': "Don't look left and right!",

  'Sang Sultan Kuis 👑': 'The Quiz Sultan 👑',
  'Hampir sultan! 🥈': 'Almost sultan! 🥈',
  'Perunggu rasa emas 🥉': 'Bronze with a gold taste 🥉',

  'KAMU JUARA 1! Bobo sampai nangis bahagia 😭🎉': 'YOU ARE #1! Bobo is crying happy tears 😭🎉',
  'Juara 2! Tipis banget dari singgasana': '2nd place! So close to the throne',
  'Juara 3! Podium memang tempatmu': '3rd place! The podium is where you belong',
  'Bukan juara, tapi paling seru!': 'Not a champion, but the most fun!',
  'Besok lagi ya, Bobo percaya kamu!': 'Next time, Bobo believes in you!',
  'Yang penting seru-seruan 🎈': 'What matters is the fun 🎈',

  // --- Host ---
  'Belum ada yang masuk…': 'Nobody has joined yet…',
  'Baca soalnya dulu!': 'Read the question first!',
  'Jawab sekarang!': 'Answer now!',
  'Lanjut': 'Next',
  'Lanjut →': 'Next →',
  'Lihat Podium 🏆': 'See the Podium 🏆',
  'Belum ada pemain.': 'No players yet.',
  'Game sudah dimulai.': 'The game has already started.',
  'file tidak ditemukan': 'file not found',

  // --- Pemain ---
  'PIN-nya 6 angka ya, cek lagi!': 'The PIN is 6 digits, check again!',
  'Waktu habis!': "Time's up!",
  'Benar! ✓': 'Correct! ✓',
  'Salah ✗': 'Wrong ✗',
  'Lihat layar host untuk soal berikutnya.': 'Watch the host screen for the next question.',
  'Soal terakhir selesai. Podium segera tampil!': 'Last question done. The podium is coming!',

  // --- Pesan error & akhir game (mesin, jaringan) ---
  'Game sudah berakhir.': 'The game has ended.',
  'Game telah berakhir.': 'The game has ended.',
  'Nickname wajib diisi.': 'A nickname is required.',
  'Nickname sudah dipakai, pilih yang lain.': 'That nickname is taken, pick another.',
  'Game sudah dimulai, tidak bisa bergabung.': 'The game has already started, you cannot join.',
  'Soal belum dibuka, baca dulu ya!': 'The question is not open yet, read first!',
  'Host menutup halaman, game dihentikan.': 'The host closed the page, the game was stopped.',
  'Host sudah pergi. Gamenya berakhir.': 'The host has left. The game is over.',
  'Koneksi putus dan nggak bisa nyambung lagi. Gabung ulang ya!': "The connection dropped and couldn't be restored. Please join again!",
  'Game PIN tidak ditemukan. Cek lagi angkanya ya!': 'Game PIN not found. Double-check the numbers!',
  'Gagal membuat PIN, coba lagi.': 'Failed to create a PIN, try again.',
  'Terlalu lama menyambung ke host. Cek internet kalian berdua.': 'Took too long to reach the host. Check both of your internet connections.',
  'Tidak bisa terhubung ke server perantara. Cek koneksi internet, lalu coba lagi.': 'Cannot reach the relay server. Check your internet connection, then try again.',
  'Koneksi bermasalah. Coba lagi.': 'Connection problem. Try again.',
  'questions.json harus berisi minimal 1 soal.': 'questions.json must contain at least 1 question.',
};

// Teks dengan angka/bagian dinamis. [pola, fungsi yang menghasilkan teks Inggris]
const KQ_EN_RULES = [
  [/^Soal (\d+)\/(\d+) — Hasil$/, (m) => `Question ${m[1]}/${m[2]} — Results`],
  [/^Soal (\d+)\/(\d+)$/, (m) => `Question ${m[1]}/${m[2]}`],
  [/^(\d+)\/(\d+) sudah menjawab$/, (m) => `${m[1]}/${m[2]} answered`],
  [/^(\d+) pemain siap tempur$/, (m) => `${m[1]} ${m[1] === '1' ? 'player' : 'players'} ready to roll`],
  [/^\+?(\d+) poin$/, (m) => `${/^\+/.test(m[0]) ? '+' : ''}${m[1]} points`],
  [/^(\S+ )?Peringkat (\d+) dari (\d+)$/, (m) => `${m[1] || ''}Rank ${m[2]} of ${m[3]}`.trim()],
  [/^Nickname maksimal (\d+) karakter\.$/, (m) => `Nickname is at most ${m[1]} characters.`],
  [/^Soal (\d+): "text" wajib diisi\.$/, (m) => `Question ${m[1]}: "text" is required.`],
  [/^Soal (\d+): "options" harus berisi 2 sampai 4 pilihan\.$/, (m) => `Question ${m[1]}: "options" must have 2 to 4 choices.`],
  [/^Soal (\d+): "correct" harus index pilihan yang valid \(mulai dari 0\)\.$/, (m) => `Question ${m[1]}: "correct" must be a valid choice index (starting at 0).`],
  [/^Gagal membaca questions\.json: (.+)$/, (m) => `Failed to read questions.json: ${kqTranslate(m[1]) || m[1]}`],
];

/** Terjemahan Inggris untuk teks Indonesia, atau '' jika tidak ada. */
function kqTranslate(text) {
  if (Object.prototype.hasOwnProperty.call(KQ_EN, text)) return KQ_EN[text];
  for (const [re, fn] of KQ_EN_RULES) {
    const m = re.exec(text);
    if (m) return fn(m);
  }
  return '';
}

function kqSmall(text) {
  const s = document.createElement('small');
  s.className = 'tr';
  s.lang = 'en';
  s.textContent = text;
  return s;
}

/**
 * Isi elemen dengan teks Indonesia + terjemahan kecil di bawahnya.
 * `en` opsional: jika kosong dicari di kamus. Memakai textContent (aman dari injeksi HTML).
 */
function bi(el, id, en) {
  const tr = en === undefined ? kqTranslate(id) : en;
  el.textContent = id;
  if (tr) el.appendChild(kqSmall(tr));
}

/** Pasang terjemahan untuk semua elemen HTML statis ber-atribut data-en. */
function kqApplyStatic() {
  document.querySelectorAll('[data-en]').forEach((el) => {
    if (el.querySelector(':scope > small.tr')) return;
    el.appendChild(kqSmall(el.dataset.en));
  });
}

kqApplyStatic();
