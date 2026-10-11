# Tahap 5 — Hardening, Pengujian, dan Rilis Produksi

## Tujuan
Menyiapkan rilis dengan audit keamanan, test, backup, monitoring, deployment, dan rollback.

## Checklist
Keamanan Argon2id/HTTPS/WSS/validasi/rate limiting; verifikasi UI Vue 3 + Tailwind CSS responsif dan aksesibel; RBAC dan object-level authorization; consent/retensi/audit; validasi skoring dan model; unit/integration/E2E; error handling; backup/restore; dependency audit; dokumentasi deployment.

## Deployment produksi tanpa Docker
- Build frontend dan unggah aset statis ke document root.
- Deploy backend melalui Setup Node.js App dan atur environment variables di panel.
- Buat database/user MySQL/MariaDB di cPanel. Jalankan migrations terkontrol setelah backup; jangan migration destruktif otomatis saat startup.
- Gunakan phpMyAdmin untuk inspeksi dan import SQL yang telah ditinjau. Jangan menganggap phpMyAdmin sebagai database atau koneksi runtime aplikasi.
- Jangan taruh `.env`, source backend, backup, log sensitif, atau media pasien di `public_html/`.
- Verifikasi WebSocket, batas upload/timeout, storage privat, resource, backup, dan cron/worker.
- Jika shared hosting tidak memadai, pertimbangkan layanan eksternal atau VPS. Docker bukan prasyarat VPS.

## Test dan kriteria rilis
Uji akses lintas pasien, file invalid, media tanpa auth, reconnect, consent, skoring, kegagalan inference, migrations, backup/restore, smoke test, dan rollback. Catat hasil test, risiko residual, persetujuan, dan known issues.

## Output
Laporan audit/test, panduan deploy cPanel tanpa Docker dengan MySQL/MariaDB, runbook, release notes, rollback plan, dan rekomendasi Go/No-Go.
