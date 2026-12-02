'use strict';

// Terjemahan kecil di bawah setiap teks Indonesia pada tampilan web:
// baris pertama Inggris (en), baris kedua Thai (th).
// Isi kuis (soal & pilihan jawaban dari file kuis, judul kuis, nickname) TIDAK diterjemahkan.
//
// Dua cara pakai:
//  - HTML statis : tambahkan atribut data-en="..." dan data-th="..." pada elemen.
//  - Teks dinamis: bi(el, "teks Indonesia") mencari terjemahannya otomatis
//                  (kamus KQ_TR + aturan KQ_TR_RULES), atau bi(el, id, en, th) eksplisit.

// 'teks Indonesia': ['English', 'ไทย']
const KQ_TR = {
  // --- Teks Bobo (acak) ---
  'Bobo lagi manasin otak kamu…': ['Bobo is warming up your brain…', 'โบโบ้กำลังอุ่นเครื่องสมองของคุณ…'],
  'Tarik napas… hembuskan… tebak-tebakan segera dimulai': ['Breathe in… breathe out… the guessing starts soon', 'หายใจเข้า… หายใจออก… เกมทายปัญหากำลังจะเริ่ม'],
  'Jangan nyontek ya, Bobo lihat lho 👀': ['No peeking, Bobo is watching 👀', 'ห้ามแอบดูเพื่อนนะ โบโบ้เห็นอยู่ 👀'],
  'Siapin jempol, bukan cuma buat scroll!': ['Get your thumbs ready, not just for scrolling!', 'เตรียมนิ้วโป้งไว้ ไม่ได้มีไว้แค่เลื่อนจอนะ!'],
  'Host lagi cari spidol… eh, tombol Mulai': ['The host is looking for a marker… I mean, the Start button', 'โฮสต์กำลังหาปากกาเมจิก… เอ้ย ปุ่มเริ่มต่างหาก'],

  'Mantap jiwa!': ['Absolutely awesome!', 'สุดยอดไปเลย!'],
  'Otak kamu minum vitamin ya?': ['Did your brain take its vitamins?', 'สมองคุณกินวิตามินมาหรือเปล่า?'],
  'Gokil, kamu cenayang?': ['Wow, are you a psychic?', 'โหดมาก! คุณเป็นหมอดูหรือเปล่า?'],
  'Sultan kuis terdeteksi!': ['Quiz sultan detected!', 'ตรวจพบสุลต่านแห่งควิซ!'],
  'Yeay! Bobo ikut joget!': ['Yay! Bobo is dancing too!', 'เย้! โบโบ้เต้นด้วยเลย!'],

  'Yah… Bobo juga pernah salah kok': ['Aw… Bobo gets it wrong sometimes too', 'โอ๊ะ… โบโบ้เองก็เคยตอบผิดเหมือนกันนะ'],
  'Hampir! (padahal jauh)': ['Almost! (it was actually far)', 'เกือบแล้ว! (ที่จริงห่างไกลเลย)'],
  'Tenang, itu cuma pemanasan': ['Relax, that was just a warm-up', 'ใจเย็นๆ แค่วอร์มอัพเอง'],
  'Jempolmu kepleset ya?': ['Did your thumb slip?', 'นิ้วโป้งลื่นหรือเปล่า?'],
  'Salah itu bumbu belajar 🌶️': ['Mistakes are the spice of learning 🌶️', 'ความผิดพลาดคือเครื่องเทศของการเรียนรู้ 🌶️'],

  'Ketiduran ya? 😴': ['Fell asleep? 😴', 'หลับไปหรือเปล่า? 😴'],
  'Waktu habis, jempolnya lagi cuti?': ['Time is up, are your thumbs on vacation?', 'หมดเวลาแล้ว นิ้วโป้งลาพักร้อนหรือไง?'],
  'Bobo nungguin lho… tapi kelamaan': ['Bobo was waiting… but it took too long', 'โบโบ้รออยู่นะ… แต่นานเกินไปแล้ว'],

  'Jawaban meluncur! 🚀': ['Answer launched! 🚀', 'ส่งคำตอบแล้ว! 🚀'],
  'Yang lain masih mikir keras…': ['Everyone else is still thinking hard…', 'คนอื่นยังคิดหนักอยู่…'],
  'Deg-degan nggak nih?': ['Is your heart racing?', 'ใจเต้นแรงไหมเนี่ย?'],
  'Sabar ya, Bobo juga penasaran': ['Hang tight, Bobo is curious too', 'ใจเย็นๆ นะ โบโบ้ก็อยากรู้เหมือนกัน'],

  'Pemain lagi sibuk menjitak layar HP': ['Players are busy tapping their phone screens', 'ผู้เล่นกำลังจิ้มหน้าจอมือถือกันใหญ่'],
  'Ada yang keringetan dingin nih…': ['Someone is sweating nervously…', 'มีคนเหงื่อเย็นออกแล้ว…'],
  'Jangan lirik kiri-kanan ya!': ["Don't look left and right!", 'ห้ามชำเลืองซ้ายขวานะ!'],

  'Sang Sultan Kuis 👑': ['The Quiz Sultan 👑', 'สุลต่านแห่งควิซ 👑'],
  'Hampir sultan! 🥈': ['Almost sultan! 🥈', 'เกือบเป็นสุลต่านแล้ว! 🥈'],
  'Perunggu rasa emas 🥉': ['Bronze with a gold taste 🥉', 'ทองแดงรสทองคำ 🥉'],

  'KAMU JUARA 1! Bobo sampai nangis bahagia 😭🎉': ['YOU ARE #1! Bobo is crying happy tears 😭🎉', 'คุณที่ 1! โบโบ้ร้องไห้ด้วยความสุขเลย 😭🎉'],
  'Juara 2! Tipis banget dari singgasana': ['2nd place! So close to the throne', 'อันดับ 2! ห่างจากบัลลังก์นิดเดียว'],
  'Juara 3! Podium memang tempatmu': ['3rd place! The podium is where you belong', 'อันดับ 3! แท่นรับรางวัลคือที่ของคุณ'],
  'Bukan juara, tapi paling seru!': ['Not a champion, but the most fun!', 'ไม่ใช่แชมป์ แต่สนุกที่สุด!'],
  'Besok lagi ya, Bobo percaya kamu!': ['Next time, Bobo believes in you!', 'คราวหน้าลองใหม่นะ โบโบ้เชื่อมั่นในตัวคุณ!'],
  'Yang penting seru-seruan 🎈': ['What matters is the fun 🎈', 'ที่สำคัญคือความสนุก 🎈'],

  // --- Host ---
  'Belum ada yang masuk…': ['Nobody has joined yet…', 'ยังไม่มีใครเข้าร่วม…'],
  'Baca soalnya dulu!': ['Read the question first!', 'อ่านคำถามก่อนนะ!'],
  'Jawab sekarang!': ['Answer now!', 'ตอบเลย!'],
  'Lanjut': ['Next', 'ถัดไป'],
  'Lanjut →': ['Next →', 'ถัดไป →'],
  'Lihat Podium 🏆': ['See the Podium 🏆', 'ดูแท่นรับรางวัล 🏆'],
  'Belum ada pemain.': ['No players yet.', 'ยังไม่มีผู้เล่น'],
  'Game sudah dimulai.': ['The game has already started.', 'เกมเริ่มไปแล้ว'],
  'file tidak ditemukan': ['file not found', 'ไม่พบไฟล์'],

  // --- Pemain ---
  'PIN-nya 6 angka ya, cek lagi!': ['The PIN is 6 digits, check again!', 'PIN มี 6 หลักนะ ตรวจสอบอีกครั้ง!'],
  'Waktu habis!': ["Time's up!", 'หมดเวลา!'],
  'Benar! ✓': ['Correct! ✓', 'ถูกต้อง! ✓'],
  'Salah ✗': ['Wrong ✗', 'ผิด ✗'],
  'Lihat layar host untuk soal berikutnya.': ['Watch the host screen for the next question.', 'ดูหน้าจอโฮสต์สำหรับคำถามถัดไป'],
  'Soal terakhir selesai. Podium segera tampil!': ['Last question done. The podium is coming!', 'คำถามสุดท้ายจบแล้ว แท่นรับรางวัลกำลังมา!'],

  // --- Pesan error & akhir game (mesin, jaringan) ---
  'Game sudah berakhir.': ['The game has ended.', 'เกมจบแล้ว'],
  'Game telah berakhir.': ['The game has ended.', 'เกมจบแล้ว'],
  'Nickname wajib diisi.': ['A nickname is required.', 'ต้องกรอกชื่อเล่น'],
  'Nickname sudah dipakai, pilih yang lain.': ['That nickname is taken, pick another.', 'ชื่อเล่นนี้ถูกใช้แล้ว เลือกชื่ออื่นนะ'],
  'Game sudah dimulai, tidak bisa bergabung.': ['The game has already started, you cannot join.', 'เกมเริ่มไปแล้ว เข้าร่วมไม่ได้'],
  'Belum bergabung.': ['You have not joined yet.', 'ยังไม่ได้เข้าร่วม'],
  'Soal sudah ditutup.': ['The question is already closed.', 'คำถามปิดไปแล้ว'],
  'Waktu habis.': ["Time's up.", 'หมดเวลา'],
  'Kamu sudah menjawab.': ['You already answered.', 'คุณตอบไปแล้ว'],
  'Pilihan tidak valid.': ['Invalid choice.', 'ตัวเลือกไม่ถูกต้อง'],
  'Soal belum dibuka, baca dulu ya!': ['The question is not open yet, read first!', 'คำถามยังไม่เปิด อ่านก่อนนะ!'],
  'Host menutup halaman, game dihentikan.': ['The host closed the page, the game was stopped.', 'โฮสต์ปิดหน้าเว็บ เกมถูกหยุดแล้ว'],
  'Host sudah pergi. Gamenya berakhir.': ['The host has left. The game is over.', 'โฮสต์ออกไปแล้ว เกมจบลง'],
  'Koneksi putus dan nggak bisa nyambung lagi. Gabung ulang ya!': ["The connection dropped and couldn't be restored. Please join again!", 'การเชื่อมต่อขาดและเชื่อมต่อใหม่ไม่ได้ กรุณาเข้าร่วมใหม่!'],
  'Game PIN tidak ditemukan. Cek lagi angkanya ya!': ['Game PIN not found. Double-check the numbers!', 'ไม่พบ PIN ของเกม ตรวจสอบตัวเลขอีกครั้งนะ!'],
  'Gagal membuat PIN, coba lagi.': ['Failed to create a PIN, try again.', 'สร้าง PIN ไม่สำเร็จ ลองอีกครั้ง'],
  'Terlalu lama menyambung ke host. Cek internet kalian berdua.': ['Took too long to reach the host. Check both of your internet connections.', 'เชื่อมต่อกับโฮสต์นานเกินไป ตรวจสอบอินเทอร์เน็ตของทั้งสองฝ่าย'],
  'Tidak bisa terhubung ke server perantara. Cek koneksi internet, lalu coba lagi.': ['Cannot reach the relay server. Check your internet connection, then try again.', 'เชื่อมต่อเซิร์ฟเวอร์ตัวกลางไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง'],
  'Koneksi bermasalah. Coba lagi.': ['Connection problem. Try again.', 'การเชื่อมต่อมีปัญหา ลองอีกครั้ง'],
  'File kuis harus berisi minimal 1 soal.': ['The quiz file must contain at least 1 question.', 'ไฟล์ชุดคำถามต้องมีอย่างน้อย 1 ข้อ'],
  'Gagal memuat daftar kuis.': ['Failed to load the quiz list.', 'โหลดรายการชุดคำถามไม่สำเร็จ'],
  'Belum ada kuis di daftar.': ['There are no quizzes in the list yet.', 'ยังไม่มีชุดคำถามในรายการ'],
  'Host memulai kuis lain. Gabung lagi dengan PIN baru ya!': ['The host is starting another quiz. Join again with the new PIN!', 'โฮสต์กำลังเริ่มชุดคำถามอื่น เข้าร่วมอีกครั้งด้วย PIN ใหม่!'],
  'Pilih SEMUA jawaban yang benar!': ['Pick ALL the correct answers!', 'เลือกคำตอบที่ถูกทั้งหมด!'],
};

// Teks dengan angka/bagian dinamis. [pola, fungsi -> [Inggris, Thai]]
const KQ_TR_RULES = [
  [/^Soal (\d+)\/(\d+) — Hasil$/, (m) => [`Question ${m[1]}/${m[2]} — Results`, `คำถามที่ ${m[1]}/${m[2]} — ผลลัพธ์`]],
  [/^Soal (\d+)\/(\d+)$/, (m) => [`Question ${m[1]}/${m[2]}`, `คำถามที่ ${m[1]}/${m[2]}`]],
  [/^(\d+)\/(\d+) sudah menjawab$/, (m) => [`${m[1]}/${m[2]} answered`, `ตอบแล้ว ${m[1]}/${m[2]}`]],
  [/^(\d+) pemain siap tempur$/, (m) => [`${m[1]} ${m[1] === '1' ? 'player' : 'players'} ready to roll`, `ผู้เล่น ${m[1]} คนพร้อมลุย`]],
  [/^(\+?)(\d+) poin$/, (m) => [`${m[1]}${m[2]} points`, `${m[1]}${m[2]} คะแนน`]],
  [/^(\S+ )?Peringkat (\d+) dari (\d+)$/, (m) => [`${m[1] || ''}Rank ${m[2]} of ${m[3]}`.trim(), `${m[1] || ''}อันดับ ${m[2]} จาก ${m[3]}`.trim()]],
  [/^Nickname maksimal (\d+) karakter\.$/, (m) => [`Nickname is at most ${m[1]} characters.`, `ชื่อเล่นยาวได้สูงสุด ${m[1]} ตัวอักษร`]],
  [/^Soal (\d+): "text" wajib diisi\.$/, (m) => [`Question ${m[1]}: "text" is required.`, `คำถามที่ ${m[1]}: ต้องกรอก "text"`]],
  [/^Soal (\d+): "options" harus berisi 2 sampai 4 pilihan\.$/, (m) => [`Question ${m[1]}: "options" must have 2 to 4 choices.`, `คำถามที่ ${m[1]}: "options" ต้องมี 2 ถึง 4 ตัวเลือก`]],
  [/^Soal (\d+): "correct" harus index pilihan yang valid \(mulai dari 0\)\.$/, (m) => [`Question ${m[1]}: "correct" must be a valid choice index (starting at 0).`, `คำถามที่ ${m[1]}: "correct" ต้องเป็นลำดับตัวเลือกที่ถูกต้อง (เริ่มจาก 0)`]],
  [/^(\d+) soal$/, (m) => [`${m[1]} ${m[1] === '1' ? 'question' : 'questions'}`, `${m[1]} ข้อ`]],
  [/^Gagal membaca (\S+): (.+)$/, (m) => {
    const inner = kqTranslatePair(m[2]);
    return [`Failed to read ${m[1]}: ${inner[0] || m[2]}`, `อ่าน ${m[1]} ไม่สำเร็จ: ${inner[1] || m[2]}`];
  }],
];

/** [Inggris, Thai] untuk teks Indonesia, atau ['', ''] jika tidak ada terjemahannya. */
function kqTranslatePair(text) {
  if (Object.prototype.hasOwnProperty.call(KQ_TR, text)) return KQ_TR[text];
  for (const [re, fn] of KQ_TR_RULES) {
    const m = re.exec(text);
    if (m) return fn(m);
  }
  return ['', ''];
}

/** Terjemahan satu bahasa ('en' | 'th'), atau '' jika tidak ada. */
function kqTranslate(text, lang = 'en') {
  return kqTranslatePair(text)[lang === 'th' ? 1 : 0];
}

function kqSmall(text, lang) {
  const s = document.createElement('small');
  s.className = `tr tr-${lang}`;
  s.lang = lang;
  s.textContent = text;
  return s;
}

/**
 * Isi elemen dengan teks Indonesia + terjemahan kecil di bawahnya (Inggris, lalu Thai).
 * `en` / `th` opsional: jika kosong dicari di kamus. Memakai textContent (aman dari injeksi HTML).
 */
function bi(el, id, en, th) {
  const pair = en === undefined || th === undefined ? kqTranslatePair(id) : ['', ''];
  const tEn = en === undefined ? pair[0] : en;
  const tTh = th === undefined ? pair[1] : th;
  el.textContent = id;
  if (tEn) el.appendChild(kqSmall(tEn, 'en'));
  if (tTh) el.appendChild(kqSmall(tTh, 'th'));
}

/** Pasang terjemahan untuk semua elemen HTML statis ber-atribut data-en / data-th. */
function kqApplyStatic() {
  document.querySelectorAll('[data-en], [data-th]').forEach((el) => {
    if (el.querySelector(':scope > small.tr')) return;
    if (el.dataset.en) el.appendChild(kqSmall(el.dataset.en, 'en'));
    if (el.dataset.th) el.appendChild(kqSmall(el.dataset.th, 'th'));
  });
}

kqApplyStatic();
