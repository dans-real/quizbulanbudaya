# Kuis Seru — Kahoot Classic sederhana (statis, GitHub Pages)

Kuis pilihan ganda real-time: host menampilkan soal di layar besar, pemain
menjawab dari HP memakai Game PIN + nickname, skor berdasarkan kecepatan, dan
di akhir ada podium juara. Dihiasi maskot **Bobo** dan teks-teks jenaka.

Tidak ada server: browser host menjalankan game dan pemain tersambung
langsung lewat WebRTC ([PeerJS](https://peerjs.com)), jadi cukup file statis.

## Cara main

1. **Host** membuka `host.html`, klik **Buat Game**, lalu menampilkan layar itu ke pemain.
2. **Pemain** membuka alamat yang tertera di layar host, memasukkan Game PIN + nickname.
3. Host klik **Mulai!** dan seterusnya sampai podium.

Aturan penting:

| Hal | Aturan |
|---|---|
| Skor | Benar: `round((1 − waktuJawab / waktuSoal / 2) × 1000)`. Instan ≈ 1000, detik terakhir ≈ 500. Salah/tidak menjawab = 0. |
| Waktu jawab | Dihitung di host sejak soal dikirim, bukan dari jam HP pemain. |
| Soal ditutup | Saat timer habis, atau semua pemain online sudah menjawab. |
| Nickname | Wajib, maks 15 karakter, tidak boleh kembar (huruf besar/kecil dianggap sama). |
| Skor sama | Diurutkan berdasarkan total waktu jawab benar yang lebih cepat. |
| Terputus | Pemain bisa masuk lagi dengan nickname sama (refresh otomatis masuk kembali). Host menutup halaman = game berhenti. |

## Mengganti soal

Edit `public/questions.json`. File dibaca ulang tiap host menekan **Buat Game**.

```json
{
  "title": "Judul Kuis",
  "questions": [
    { "text": "Teks soal", "options": ["A", "B", "C", "D"], "correct": 0, "time": 20 }
  ]
}
```

- `options`: 2 sampai 4 pilihan.
- `correct`: index jawaban benar, mulai dari 0.
- `time`: detik per soal (opsional, default 20).

Format salah = host melihat pesan error yang menyebut nomor soalnya.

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
> `questions.json` ikut terlihat publik. Jangan taruh soal ujian rahasia di sana.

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
menjadi `LULUS 12/12` jika semua uji sukses.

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
  questions.json        soal & jawaban
  css/style.css
  js/engine.js          logika game (tanpa DOM/jaringan)
  js/net.js             lapisan WebRTC/PeerJS
  js/common.js          helper UI, maskot Bobo, teks jenaka, confetti
  js/host.js, player.js
  js/vendor/peerjs.min.js   PeerJS 1.5.4 (MIT), diambil dari unpkg.com/peerjs@1.5.4
tests/engine.test.html  uji engine di browser
PROMPT.md               prompt lengkap proyek ini
.github/workflows/pages.yml
```
