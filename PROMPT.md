# Prompt: Kuis Seru (Kahoot Classic, statis di GitHub Pages, UI/UX lucu)

Versi 2 dari prompt awal. Perubahan: tanpa server Node (jalan di GitHub Pages lewat
WebRTC P2P), bagian **UI/UX lucu**, jeda baca soal 5 detik, terjemahan Inggris + Thai kecil,
serta musik latar & efek suara.

```text
Kamu adalah web full stack developer senior. Buatkan aplikasi web kuis real-time bergaya Kahoot "Classic" yang SIMPEL, kodenya rapi, dan tampilannya LUCU.

## Tujuan
Host menjalankan kuis pilihan ganda, pemain bergabung dari browser/HP masing-masing memakai Game PIN + nickname, menjawab soal dengan timer, mendapat skor berdasarkan kecepatan, dan di akhir ada podium juara.

## Arsitektur (wajib statis, hosting di GitHub Pages)
- GitHub Pages hanya menyajikan file statis, jadi TIDAK ada server Node/Socket.IO.
- Browser host bertindak sebagai "server": semua logika game (state, timer, scoring) berjalan di halaman host.
- Koneksi host <-> pemain memakai WebRTC lewat PeerJS (library disimpan di repo, bukan CDN). Game PIN 6 digit = bagian dari ID peer host. Server perantara PeerJS hanya untuk signaling.
- Pisahkan logika game (engine.js, tanpa DOM & tanpa jaringan) dari lapisan jaringan (net.js) dan UI, supaya engine bisa diuji sendiri.
- Soal dibaca dari file statis: satu kuis = satu file JSON di `quizzes/`, daftar kuis di `quizzes/index.json`. Host memilih kuis di layar awal (kartu berisi judul + jumlah soal, atau `?kuis=<id>`), file di-fetch ulang saat host membuat game.
- Deploy otomatis dengan GitHub Actions (upload-pages-artifact dari folder `public/`).
- Stack: HTML + CSS + JavaScript vanilla, tanpa build step, mobile-first untuk sisi pemain.

## Format kuis (quizzes/<nama>.json)
{
  "title": "Judul Kuis",
  "time": 25,
  "questions": [
    { "text": "Teks soal", "options": ["A", "B", "C", "D"], "correct": 0 },
    { "text": "Pilih SEMUA yang benar", "options": ["A", "B", "C", "D"], "correct": [0, 1, 3] }
  ]
}
(options 2-4 pilihan; correct = index jawaban benar mulai 0, atau array index untuk soal "pilih SEMUA" yang benar hanya jika himpunan jawaban persis sama; time = detik menjawab, default 20, di level kuis atau per soal)
Soal & jawaban akan saya berikan. Siapkan 3 soal contoh sebagai placeholder. Format salah -> pesan error yang menyebut nomor soal.

## Alur permainan
1. Host (/host.html): pilih kuis dari daftar, klik "Buat Game" -> muncul Game PIN 6 digit besar, alamat untuk pemain, dan daftar nickname pemain yang masuk secara live + tombol "Mulai".
2. Pemain (/): input Game PIN + nickname -> masuk lobby.
3. Validasi nickname: wajib, maks 15 karakter, tidak boleh duplikat (huruf besar/kecil dianggap sama).
4. Per soal (dua fase):
   - FASE BACA (default 5 detik, bisa diatur lewat "readTime" per kuis/per soal): layar host hanya menampilkan teks soal + hitung mundur biru "Baca soalnya dulu!"; HP pemain menampilkan "Baca soalnya di layar host!" dan tombol belum aktif. Jawaban yang masuk di fase ini ditolak.
   - FASE MENJAWAB: host menampilkan 2-4 kotak opsi berwarna + simbol, timer hitung mundur, jumlah pemain yang sudah menjawab; HP pemain menampilkan tombol besar berwarna + simbol (merah ▲, biru ◆, kuning ●, hijau ■), tanpa teks soal.
   - Timer menjawab dan perhitungan skor baru mulai setelah fase baca selesai.
   - Soal "pilih SEMUA": HP pemain menampilkan tombol yang bisa dicentang (tanda ✓, bukan hanya warna) + tombol Kirim; host menampilkan label "Pilih SEMUA jawaban yang benar!" sejak fase baca.
   - Soal ditutup saat timer habis ATAU semua pemain online sudah menjawab.
   - Jawaban hanya sekali per soal; waktu & pilihan divalidasi di engine host (anti-curang).
5. Setelah soal ditutup:
   - Host: jawaban benar ditandai, grafik jumlah pemilih tiap opsi, leaderboard top 5.
   - Pemain: Benar/Salah/Waktu habis, poin yang didapat, skor & peringkat saat ini.
6. Host klik "Lanjut" ke soal berikutnya. Setelah soal terakhir -> PODIUM.

## Sistem scoring
- Salah / tidak menjawab = 0 poin.
- Benar: poin = Math.round((1 - (waktuJawab / waktuSoal) / 2) * 1000)  (instan ~1000, detik terakhir ~500)
- Waktu jawab dihitung di sisi host sejak soal dikirim, bukan dari jam HP pemain.
- Skor total = akumulasi poin. Skor sama -> urutkan berdasarkan total waktu jawab benar yang lebih cepat.

## Timer
- Angka countdown besar + progress bar menyusut di layar host dan pemain; host adalah sumber kebenaran, klien hanya menampilkan sisa waktu.
- Progress bar berubah hijau -> kuning -> merah.

## Podium
- Top 3: juara 1 di tengah dan tertinggi, 2 di kiri, 3 di kanan, dengan nickname + skor.
- Blok podium naik satu per satu (3 -> 2 -> 1), lalu confetti.
- Di bawahnya peringkat lengkap. Layar pemain menampilkan peringkat & skor akhir pribadi. Tombol "Main Lagi" untuk host.

## UI/UX LUCU (bagian baru)
Gaya: kartun ceria, bukan korporat. Tetap jelas dibaca dari jauh (proyektor) dan nyaman di HP.

1. Maskot "Bobo": blob ungu imut digambar dengan SVG inline (tanpa file gambar). Ekspresi berganti sesuai situasi:
   - happy (gabung, lobby), think (menunggu setelah menjawab), cheer (jawaban benar), sad (salah), sleepy (waktu habis), party + topi pesta (juara 1).
   - Idle: melayang pelan. Cheer: lompat. Sad: gemetar lalu lesu. Sleepy: bernapas pelan + "Zz".
2. Gaya visual: latar krem bertitik, bentuk ▲◆●■ melayang samar di latar, kartu & tombol dengan garis tebal gelap + bayangan keras (neo-kartun), sudut sangat bulat, font bulat tebal (tanpa font eksternal).
3. Gerak: tombol "membal" (overshoot) saat tampil dan "jelly" saat ditekan; nama pemain di lobby muncul "pop" dengan sedikit miring acak; angka skor naik menghitung (count-up); timer "panik" (gemetar & merah) di 5 detik terakhir; kotak hasil Benar "pop", Salah/Waktu habis bergoyang; transisi antar layar slide-fade membal; confetti campuran kepingan warna + emoji 🎉⭐✨🎈.
4. Teks bernada jenaka berbahasa Indonesia santai (acak dari beberapa pilihan) di gelembung ucapan Bobo:
   - Lobby: "Bobo lagi manasin otak kamu…", "Jangan nyontek ya, Bobo lihat lho 👀"
   - Benar: "Mantap jiwa!", "Sultan kuis terdeteksi!"
   - Salah: "Yah… Bobo juga pernah salah kok", "Hampir! (padahal jauh)"
   - Waktu habis: "Ketiduran ya? 😴"
   - Podium: juara 1 "Sang Sultan Kuis 👑", juara 2 "Hampir sultan!", juara 3 "Perunggu rasa emas".
   - Pesan error ramah, mis. "PIN-nya 6 angka ya, cek lagi!", bukan "Invalid input".
5. Aksesibilitas tetap utama: simbol di setiap warna opsi (ramah buta warna), kontras tinggi, `aria-live` untuk hasil, fokus keyboard terlihat, dan `prefers-reduced-motion` mematikan animasi besar & confetti.
6. Lucu tapi tidak menghalangi: animasi tidak boleh menunda tombol bisa ditekan atau membuat timer sulit dibaca; teks jenaka tidak pernah mengganti informasi penting (skor, poin, peringkat).

## Terjemahan
- Semua teks antarmuka berbahasa Indonesia diberi terjemahan kecil (lebih redup) tepat di bawahnya: baris Inggris (miring), lalu baris Thai (tidak miring, font Thai yang sesuai). Termasuk teks jenaka Bobo, tombol, label, dan pesan error.
- Soal, pilihan jawaban, dan nickname TIDAK diterjemahkan.
- Teks statis lewat atribut data-en dan data-th; teks dinamis lewat kamus terjemahan (i18n.js). Semuanya dirender dengan textContent.
- Ada uji otomatis yang memastikan setiap teks yang bisa tampil punya terjemahan Inggris dan Thai.

## Musik latar & efek suara
- Disintesis dengan Web Audio API (tanpa file audio). Tombol 🎵 (musik) dan 🔔 (efek) di pojok kanan atas, pilihan diingat per perangkat. Suara baru aktif setelah interaksi pertama pengguna (aturan autoplay browser).
- Layar host memutar musik latar + efek; HP pemain hanya efek (musik opsional, default mati agar banyak HP di satu ruangan tidak berisik).
- Lagu: lobby (santai ceria), fase baca 5 detik (penasaran, makin tegang menuju timer), timer menjawab (berenergi; 5 detik terakhir dipercepat + detak per detik), hasil soal (jazz ringan), podium (gulungan drum -> fanfare -> musik pesta, selaras dengan animasi blok podium).
- Efek: pemain masuk, tombol dibuka, jawaban terkirim, benar, salah, waktu habis, fanfare juara.
- Pindah antar lagu dengan fade pendek; tidak ada lagu yang menumpuk.

## Penanganan error
- PIN salah / game sudah dimulai / nickname dobel -> pesan jelas dan lucu di layar pemain.
- Pemain terputus -> tetap tercatat; masuk kembali dengan nickname sama (refresh otomatis masuk lagi, ada banner "menyambung ulang").
- Host menutup halaman -> pemain diberi tahu bahwa game dihentikan.
- Server perantara PeerJS tidak terjangkau -> pesan jelas di layar host/pemain.

## Struktur proyek
public/index.html (pemain), public/host.html, public/quizzes/index.json + kuis-*.json
public/css/style.css
public/js/engine.js, net.js, audio.js, i18n.js, common.js, host.js, player.js, vendor/peerjs.min.js
tests/engine.test.html (uji engine di browser, tanpa Node), tests/audio.test.html (level audio, render offline), tests/i18n.test.html (kelengkapan terjemahan)
.github/workflows/pages.yml
README.md (cara menjalankan lokal, deploy ke GitHub Pages, ganti soal, batasan P2P)

## Kriteria selesai
- Host + minimal 2 pemain bisa bermain dari awal sampai podium lewat GitHub Pages.
- Skor sesuai rumus, urutan podium benar, timer sinkron, engine lolos uji otomatis.
- Semua teks pengguna dirender dengan textContent (aman dari injeksi HTML).
```
