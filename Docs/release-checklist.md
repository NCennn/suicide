# Checklist rilis Kalbu

## Status implementasi

- Tahap 1: fondasi, autentikasi, RBAC, migrations MySQL/MariaDB, dan UI dasar selesai.
- Tahap 2: consent, sesi, scoring draft, laporan milik pasien, dan object-level authorization selesai sebagian. DASS-21 tetap draft sampai redaksi, mapping, kategori, dan test vector disahkan.
- Tahap 3: consent video, recorder browser, upload streaming ke storage privat, metadata sesi, dan batas ukuran upload tersedia. Inferensi MobileNet/Hailo dan laporan deteksi belum diaktifkan.
- Tahap 4: assignment admin, conversation membership, pesan REST dengan idempotency key, pagination, notification, dan UI komunikasi tersedia. Socket.IO belum diaktifkan; gunakan REST polling sampai WebSocket hosting diverifikasi.
- Tahap 5: security headers, CORS terbatas, rate limiting auth, validasi input, async error handling, audit event, test lintas akses, dan runbook cPanel tersedia.

## Sebelum Go

- [ ] Frontend Vue 3 + Tailwind CSS telah diuji pada ukuran layar mobile dan desktop; status loading/empty/error, navigasi keyboard, fokus, dan kontras dasar diperiksa.

- [ ] Instrumen DASS-21 dan aturan klinis disahkan oleh pihak berwenang.
- [ ] Format model AI, preprocessing, label, threshold, metrik, dan adapter produksi disahkan.
- [ ] HTTPS/WSS, domain frontend/API, CORS production, dan secret environment variables diverifikasi.
- [ ] `MEDIA_STORAGE_PATH` berada di luar `public_html/`, permission hanya untuk user aplikasi, dan backup terenkripsi diuji.
- [ ] Batas upload, timeout, CPU/RAM, storage, cron/worker, dan WebSocket cPanel diuji dengan beban yang realistis.
- [ ] Backup database dibuat sebelum migration; restore ke staging berhasil.
- [ ] Setiap tabel baru menggunakan `id INT PRIMARY KEY AUTO_INCREMENT`; tipe foreign key cocok dengan primary key yang dirujuk dan migration diuji.
- [ ] Jika migrasi ID tabel lama diperlukan (misalnya UUID ke integer), rencana migrasi diuji pada salinan database, backup/restore diverifikasi, dan seluruh foreign key serta relasi lama diperiksa sebelum production.
- [ ] Smoke test login, RBAC, object-level authorization, upload media tanpa auth, chat non-member, dan rollback berhasil.
- [ ] Tinjau 2 vulnerability moderate transitive `uuid@8.3.2` melalui Sequelize 6; jangan memakai `npm audit fix --force` tanpa rencana upgrade Sequelize yang kompatibel.

## Rollback

1. Hentikan atau putuskan traffic ke Setup Node.js App.
2. Backup database dan storage privat sebelum perubahan.
3. Kembalikan frontend `dist/` ke artefak rilis sebelumnya.
4. Jalankan migration undo hanya jika prosedurnya sudah diuji di staging; jangan memakai `sequelize.sync({ alter: true })`.
5. Restore database/media bila diperlukan, restart aplikasi, lalu cek `/health` dan smoke test.

## Known limitations

- Tidak ada refresh/revocation token JWT.
- Chat menggunakan REST, bukan realtime persistent.
- Belum ada retention worker, signed URL, laporan deteksi AI, atau layanan Hailo.
- Metadata video baru dinyatakan tersimpan setelah file berhasil ditulis dan diverifikasi ukurannya; validitas codec tetap perlu validasi model/storage produksi.
