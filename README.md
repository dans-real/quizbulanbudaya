# Kuis Seru — Kahoot Classic sederhana (statis, GitHub Pages)

Kuis pilihan ganda real-time: host menampilkan soal di layar besar, pemain
menjawab dari HP memakai Game PIN + nickname, skor berdasarkan kecepatan, dan
di akhir ada podium juara. Dihiasi maskot **Bobo** dan teks-teks jenaka.

Tidak ada server: browser host menjalankan game dan pemain tersambung
langsung lewat WebRTC ([PeerJS](https://peerjs.com)), jadi cukup file statis.

## Cara main

1. **Host** membuka `host.html`, **memilih kuis**, klik **Buat Game**, lalu menampilkan layar itu ke pemain.
2. **Pemain** membuka alamat yang tertera di layar host, memasukkan Game PIN + nickname.
3. Host klik **Mulai!** dan seterusnya sampai podium.

Alur tiap soal: **soal muncul dulu (jeda baca 5 detik)** → pilihan jawaban muncul,
tombol di HP aktif, dan **timer menjawab mulai** → hasil. Selama jeda baca layar host
hanya menampilkan teks soal dan HP pemain menampilkan "Baca soalnya di layar host!".

Aturan penting:

| Hal | Aturan |
|---|---|
| Jeda baca | Default 5 detik, bisa diatur (lihat "Mengganti soal"). Jawaban sebelum timer dibuka ditolak. |
| Skor | Benar: `round((1 − waktuJawab / waktuSoal / 2) × 1000)`. Instan ≈ 1000, detik terakhir ≈ 500. Salah/tidak menjawab = 0. |
| Waktu jawab | Default 20 detik per soal (kuis yang ada sekarang memakai 25 detik). Dihitung di host sejak timer menjawab dibuka, bukan dari jam HP pemain. |
| Soal "pilih SEMUA" | Pemain menyentuh beberapa pilihan lalu menekan **Kirim jawaban**. Poin hanya jika himpunan pilihannya **persis** sama dengan kunci (kurang atau kelebihan satu pun = 0). Jawaban yang belum dikirim saat waktu habis tidak dihitung. |
| Soal ditutup | Saat timer habis, atau semua pemain online sudah menjawab. |
| Nickname | Wajib, maks 15 karakter, tidak boleh kembar (huruf besar/kecil dianggap sama). |
| Skor sama | Diurutkan berdasarkan total waktu jawab benar yang lebih cepat. |
| Terputus | Pemain bisa masuk lagi dengan nickname sama (refresh otomatis masuk kembali). Host menutup halaman = game berhenti. |

## Kuis & soal

Setiap kuis adalah **satu file JSON** di folder `public/quizzes/`. Daftar kuis yang tampil di
layar awal host ada di `public/quizzes/index.json`:

```json
{ "quizzes": ["kuis-1.json", "kuis-2.json"] }
```

Layar awal host menampilkan kartu tiap kuis (judul + jumlah soal); host memilih satu lalu
**Buat Game**. Satu game = satu kuis. Setelah podium, **Main Lagi** mengulang kuis yang sama
dengan pemain yang sama, sedangkan **Pilih Kuis Lain** mengakhiri game itu (pemain diberi tahu)
dan kembali ke layar pilih kuis; kuis berikutnya memakai PIN baru. Alamat
`host.html?kuis=kuis-2` langsung memilih kuis tertentu.

Kuis yang ada: `kuis-1.json` (Tarian Tradisional Tanduk Majeng, 10 soal) dan
`kuis-2.json` (Kuliner Cita Rasa Madura, 15 soal). **Menambah kuis baru:** buat file
`public/quizzes/nama.json` lalu tambahkan nama filenya ke `index.json`. File dibaca ulang tiap
host menekan **Buat Game**, jadi perubahan soal langsung terpakai.

```json
{
  "title": "Judul Kuis",
  "time": 25,
  "readTime": 5,
  "questions": [
    { "text": "Teks soal", "options": ["A", "B", "C", "D"], "correct": 0 },
    { "text": "Pilih SEMUA yang benar", "options": ["A", "B", "C", "D"], "correct": [0, 1, 3] }
  ]
}
```

- `options`: 2 sampai 4 pilihan (Benar/Salah = 2 pilihan).
- `correct`: index jawaban benar, mulai dari 0. **Array** (mis. `[0, 1, 3]`) = soal "pilih SEMUA yang benar".
- `time`: detik untuk menjawab (opsional, default 20). Di level kuis = berlaku untuk semua soal;
  di dalam satu soal = menimpa hanya soal itu. Dihitung setelah jeda baca.
- `readTime`: jeda baca sebelum timer menjawab mulai, dalam detik (opsional, default 5).
  Sama: level kuis untuk semua soal, atau per soal (soal panjang bisa diberi 8–10 detik). `0` = tanpa jeda.

Format salah = kartu kuis itu menampilkan pesan error yang menyebut nomor soalnya.

## Musik latar & efek suara

Semua suara dibuat langsung oleh browser (Web Audio), jadi tidak ada file audio.

| Saat | Musik latar |
|---|---|
| Ruang tunggu (lobby) | santai & ceria |
| Soal muncul (jeda baca 5 detik) | penasaran, makin tegang menuju timer |
| Timer menjawab | berenergi; **5 detik terakhir lagu dipercepat** + detak tiap detik |
| Hasil soal / papan skor | santai ala jazz ringan |
| Podium | gulungan drum, fanfare, lalu musik pesta |

Ada juga efek suara: pemain masuk, tombol jawab dibuka, jawaban terkirim, benar, salah,
waktu habis, dan fanfare juara.

- **Layar host** memutar musik latar + efek (ini yang didengar ruangan lewat speaker laptop/proyektor).
- **HP pemain** hanya efek suara; musik latar mati secara default supaya puluhan HP tidak
  berbunyi bersamaan. Pemain bisa menyalakannya lewat tombol 🎵 di pojok kanan atas.
- Tombol 🎵 (musik) dan 🔔 (efek) di pojok kanan atas bisa mematikan masing-masing; pilihan diingat per perangkat.
- Browser baru mengizinkan suara setelah ada klik/ketukan pertama (di host: klik **Buat Game**).

## Terjemahan

Semua teks antarmuka berbahasa Indonesia punya terjemahan kecil di bawahnya:
satu baris **Inggris** (miring), lalu satu baris **Thai**. Teks dinamis ada di
`public/js/i18n.js` (kamus `KQ_TR`: `'teks Indonesia': ['English', 'ไทย']`), teks statis memakai
atribut `data-en` dan `data-th` di HTML. Isi kuis (soal, pilihan jawaban) dan nickname
**tidak** diterjemahkan.

## Deploy ke GitHub Pages

Folder ini sudah berisi repo git dan workflow `.github/workflows/pages.yml`.

1. Buat repo **kosong** baru di GitHub (tanpa README/.gitignore), misalnya `kuis-seru`.
2. Di folder proyek, jalankan (ganti URL dengan repo kamu):

   ```powershell
   git add .
   git commit -m "Kuis Seru"
   git remote add origin https://github.com/USERNAME/kuis-seru.git
   git push -u origin main
   ```

3. Di GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Tunggu workflow **Deploy ke GitHub Pages** selesai (tab Actions). Hasilnya:
   - Pemain: `https://USERNAME.github.io/kuis-seru/`
   - Host: `https://USERNAME.github.io/kuis-seru/host.html`

Setiap push ke `main` otomatis memperbarui situs (termasuk perubahan soal).

> Repo gratis bersifat publik jika memakai Pages di akun gratis; soal di
> isi `public/quizzes/` ikut terlihat publik. Jangan taruh soal ujian rahasia di sana.

## Menjalankan lokal

Butuh internet (untuk server perantara PeerJS), tapi tidak butuh Node:

```powershell
python -m http.server 8000 --directory public
```

Buka <http://localhost:8000/host.html> dan <http://localhost:8000/> (tab lain atau HP).
Untuk HP di Wi-Fi yang sama, pakai alamat IP laptop (mis. `http://192.168.1.10:8000/`).

## Uji

Uji engine game (skor, validasi, timer, reconnect, dll.) berjalan di browser:

```powershell
python -m http.server 8000
```

lalu buka <http://localhost:8000/tests/engine.test.html>. Judul tab berubah
menjadi `LULUS 20/20` jika semua uji sukses.

Uji terjemahan (<http://localhost:8000/tests/i18n.test.html>) memastikan semua teks jenaka,
pesan error, dan teks dinamis punya terjemahan Inggris dan Thai (judul tab `LULUS 86/86`).
Kalau menambah teks Indonesia baru, tambahkan juga ke kamus lalu jalankan uji ini.

Uji audio (<http://localhost:8000/tests/audio.test.html>) merender tiap lagu & efek secara
offline dan memastikan tidak hening/NaN/clipping. Itu hanya memastikan suara **ada** dan
aman; enak-tidaknya lagu tetap harus didengar langsung.

## Batasan P2P yang perlu diketahui

- **Tab host harus tetap terbuka** (dan sebaiknya terlihat) selama kuis. Host menutup halaman = game berhenti.
- Penyambungan awal memakai server perantara gratis PeerJS (`0.peerjs.com`). Jika layanan itu down atau diblokir, game tidak bisa dibuat.
- WebRTC bisa gagal di jaringan yang sangat ketat (sebagian Wi-Fi kampus/kantor). Hotspot HP biasanya aman.
- Cocok untuk kelas/acara kecil sampai puluhan pemain. Tidak ada autentikasi host.

## Struktur

```
public/                 <- semua yang dipublikasikan ke Pages
  index.html            halaman pemain
  host.html             halaman host
  quizzes/index.json    daftar kuis yang tampil di layar host
  quizzes/kuis-*.json   satu file = satu kuis (soal & jawaban)
  css/style.css
  js/engine.js          logika game (tanpa DOM/jaringan)
  js/net.js             lapisan WebRTC/PeerJS
  js/audio.js           musik latar & efek suara (sintesis Web Audio)
  js/i18n.js            terjemahan Inggris + Thai kecil di bawah teks Indonesia
  js/common.js          helper UI, maskot Bobo, teks jenaka, confetti
  js/host.js, player.js
  js/vendor/peerjs.min.js   PeerJS 1.5.4 (MIT), diambil dari unpkg.com/peerjs@1.5.4
tests/engine.test.html  uji engine di browser
tests/audio.test.html   uji level audio (render offline)
tests/i18n.test.html    uji kelengkapan terjemahan Inggris + Thai
PROMPT.md               prompt lengkap proyek ini
.github/workflows/pages.yml
```
