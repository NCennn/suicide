# Runbook deployment cPanel

Panduan ini mengikuti target shared hosting Kalbu: cPanel Setup Node.js App, tanpa Docker, dan MySQL/MariaDB.

## Sebelum deploy

- Verifikasi versi Node.js yang tersedia dan pilih versi yang memenuhi `engines` pada `package.json`.
- Verifikasi versi MySQL/MariaDB, host, port, batas koneksi, timeout, upload, CPU/RAM, storage privat, backup, cron/background jobs, dan dukungan WebSocket persisten.
- Buat database dan user melalui cPanel → **MySQL Databases**. Berikan hak minimum yang diperlukan; nama database/user biasanya memiliki prefix akun cPanel.
- Simpan media, backup, log, source backend, dan `.env` di luar `public_html/`.
- Jika WebSocket, storage privat, atau resource tidak tersedia, catat gap dan gunakan layanan eksternal atau VPS sebelum fitur terkait diaktifkan.

## Build dan frontend

Frontend menggunakan Vue 3 + TypeScript + Vite, Vue Router, Pinia, dan Tailwind CSS. Terapkan Tailwind mengikuti versi yang dikunci di dependency proyek. Jaga UI clean dan modern, responsif, konsisten, mudah dibaca, serta aksesibel. Build Vite menghasilkan aset statis; server frontend tidak perlu dijalankan sebagai proses Node.js terpisah di cPanel.

Jalankan dari root proyek:

```bash
npm ci
VITE_API_BASE_URL=https://api.example.test/api/v1 npm run build --workspace frontend
```

Unggah isi `frontend/dist/` ke document root atau subdomain frontend. Jangan unggah `.env`, `node_modules`, source backend, atau data pasien.

## Backend Setup Node.js App

1. Jalankan `npm ci` dan `npm run build --workspace backend` pada mesin build.
2. Upload direktori `backend/` beserta `dist/` tanpa `.env` dan tanpa `node_modules`.
3. Jalankan `npm ci` di direktori backend, atau gunakan mekanisme dependency install pada Setup Node.js App. `sequelize-cli` perlu tersedia saat migration dijalankan.
4. Buat Setup Node.js App dengan entry point `dist/src/server.js` dan port yang diberikan cPanel.
5. Atur environment variables di panel, minimal:

   - `NODE_ENV=production`
   - `PORT` sesuai konfigurasi aplikasi
   - `DATABASE_URL` dengan host/database/user cPanel
   - `DATABASE_SSL=true` hanya jika host menyediakan SSL dan sertifikat dapat diverifikasi
   - `MEDIA_STORAGE_PATH` di luar `public_html/`
   - `MEDIA_MAX_UPLOAD_BYTES` sesuai batas hosting
   - `JWT_SECRET` acak minimal 32 karakter
   - `JWT_EXPIRES_IN`
   - `CORS_ORIGIN` hanya origin frontend yang sah

6. Restart aplikasi dan cek `GET /health`.

Video diunggah melalui request streaming dan disimpan dengan permission privat. Chat saat ini memakai REST; jangan mengaktifkan asumsi WebSocket sebelum koneksi persisten, proxy, dan timeout cPanel diuji.

## Database dan rilis

Backup database terlebih dahulu, lalu jalankan migration terkontrol:

```bash
npm run db:migrate
```

Migration ID auto-increment bersifat forward-only dan mengganti UUID PK/FK menjadi `INT UNSIGNED AUTO_INCREMENT` secara berurutan. Jalankan hanya setelah backup dan uji restore berhasil; jangan menjalankannya langsung pada production tanpa rencana rollback berbasis restore backup.

Untuk setiap tabel baru, gunakan `id INT PRIMARY KEY AUTO_INCREMENT` melalui Sequelize migration dan pastikan semua foreign key yang merujuk kepadanya bertipe kompatibel. Jangan mengubah ID tabel lama tanpa migration terencana, backup, dan uji restore.

Gunakan phpMyAdmin hanya untuk inspeksi atau menjalankan SQL yang telah ditinjau. phpMyAdmin bukan database runtime dan bukan driver aplikasi. Seeder demo hanya untuk development/staging; jangan jalankan pada database produksi.

Rollback memakai migration undo yang telah diuji, bukan `sequelize.sync({ alter: true })`. Setelah migration, lakukan smoke test login, RBAC, dan penolakan akses lintas pasien.

## Go/No-Go

Rilis ditahan bila kredensial belum berada di environment variables, HTTPS/WSS belum aktif, storage privat belum diverifikasi, backup/restore belum diuji, atau dukungan WebSocket/resource hosting belum cukup untuk fitur yang akan diaktifkan.

## Worker WhatsApp orang tua
Backend hanya menyimpan antrean (`whatsapp_outbox`); pengiriman dilakukan `whatsapp-worker/` (whatsapp-web.js + Chromium headless). Folder ini sengaja bukan workspace npm agar Chromium tidak ikut terpasang di aplikasi backend.

1. Isi `WHATSAPP_WORKER_TOKEN` (acak, ≥ 32 karakter) di environment Setup Node.js App backend, lalu restart.
2. Di mesin worker: `cd whatsapp-worker && cp .env.example .env`, isi `KALBU_API_URL` (URL HTTPS API termasuk `/api/v1`), `KALBU_APP_URL` (URL HTTPS aplikasi, untuk mencetak laporan hasil tes dari halaman `/laporan/whatsapp`), dan token yang sama, lalu `npm install && npm start`. Scan QR yang muncul dari WhatsApp nomor pengirim khusus (Perangkat tertaut).
3. Worker harus tetap berjalan (PM2/systemd/cron yang menjalankan ulang). Folder sesi `.wwebjs_auth/` adalah kredensial akun WhatsApp: simpan privat, jangan di-commit, cadangkan dengan aman.

**Verifikasi hosting dulu.** Shared hosting cPanel umumnya tidak dapat menjalankan Chromium terus-menerus (library sistem, batas RAM/proses, proses idle dimatikan). Jika gagal, jalankan worker di VPS/mesin lain; worker hanya butuh akses HTTPS ke API, tidak butuh akses database. Selama worker mati, pesan tetap aman di antrean dan alur konsultasi tetap berjalan. Untuk development, `WHATSAPP_DRY_RUN=true` hanya menandai pesan terkirim (mock).
