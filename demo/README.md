# Video demo dan Buku Panduan Pengguna

Alat untuk membuat enam video demo (satu per peran) dan satu Buku Panduan Pengguna (PDF + DOCX) dari aplikasi Kalbu yang berjalan
dengan data fiktif. Kode aplikasi tidak diubah; semua alat ada di folder ini dan hasilnya di `demo/out/` (tidak masuk git).

## Prasyarat

- MySQL lokal yang sama dengan `backend/.env`, dan user di `DATABASE_URL` punya hak atas database `kalbu_demo`:
  `sudo mysql -e "GRANT ALL PRIVILEGES ON kalbu_demo.* TO 'kalbu_local'@'127.0.0.1';"`
- `ffmpeg`, `Xvfb`, `pdftoppm`/`pdfinfo` (poppler), `python3` dengan `pypdf`, Node 20.6+.
- Dependensi:

  ```bash
  cd demo
  npm install                                   # playwright 1.62.1 (Chromium-nya: npx playwright install chromium), docx
  python3 -m venv .venv && .venv/bin/pip install -r requirements.txt   # edge-tts untuk narasi
  ```

## Menjalankan

```bash
cd demo
./run.sh rehearse   # database demo baru + data latar, latihan semua peran, narasi di-cache, tangkapan layar manual
./run.sh record     # rekam keenam video dari snapshot latihan, lalu sunting (compose)
./run.sh manual     # out/Buku-Panduan-Pengguna-Kalbu-v1.0.pdf dan .docx
./serve.sh stop     # matikan aplikasi demo
```

Satu peran saja (contoh Dosen, video 2): `./db.sh restore s1 && ./serve.sh restart && node roles/02-dosen.mjs --record && node compose.mjs 02-dosen`.
Snapshot `sN` adalah keadaan database setelah peran ke-N; `s0` = data latar sebelum video Pasien.

## Yang terjadi di balik layar

| Berkas | Fungsi |
|---|---|
| `db.sh`, `fixtures.sql`, `seed-extra.mjs` | Database `kalbu_demo` terpisah: hanya seeder akun demo, DASS-21, dan artikel (seeder dosen Poltekkes/Baturaja dilewati), tokoh dan nomor fiktif (awalan 0810), tiga mahasiswa latar. `./db.sh check` memastikan semua akun berdomain `@kalbu.test`. |
| `serve.sh` | Backend port 4100 (tidak membaca `backend/.env`, rahasia acak) dan frontend build demo port 5173 (model skrining eksperimen mati). Worker WhatsApp tidak dijalankan: antrean pesan hanya tersimpan, tidak terkirim. |
| `lib.mjs` | Chromium di Xvfb 1920x1080 (perbesaran 1,25), kursor tiruan, judul bagian, kamera palsu yang diburamkan, nomor kontak krisis asli di disclaimer DASS-21 disamarkan, perekaman ffmpeg x11grab, narasi edge-tts (suara `id-ID-GadisNeural`) yang mengatur tempo tiap langkah. |
| `roles/*.mjs` | Alur tiap video beserta naskah narasinya; `07-manual.mjs` hanya tangkapan layar tambahan untuk manual. |
| `compose.mjs` | Kartu pembuka/penutup (`cards/card.html`), segmen dipercepat 4x, narasi -16 LUFS, subtitle `.srt` (juga tertanam), chapter, thumbnail, cuplikan frame per 10 detik (`out/frames`). `node compose.mjs --self-check` menguji logika waktu dan subtitle. |
| `manual/` | Isi manual (`content.mjs`), gaya cetak (`manual.css`), dan pembuat PDF/DOCX (`build.mjs`). |

## Catatan

- Narasi dibuat dengan edge-tts, layanan online Microsoft yang tidak resmi: teks naskah dikirim ke Microsoft. Hasilnya di-cache di `out/tts`.
- Teks klinis di manual disalin dari aplikasi; minta psikolog meninjaunya sebelum manual disebarluaskan.
- Bila tampilan aplikasi berubah, jalankan ulang `./run.sh rehearse`, `record`, dan `manual`; skrip yang gagal menyimpan tangkapan layar `out/gagal-<peran>.png`.
