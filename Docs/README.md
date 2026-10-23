# Dokumentasi Kalbu

- `kalbu-prd.md`: kebutuhan produk dan arsitektur.
- `01-fondasi-proyek.md`: fondasi, auth, database, RBAC.
- `02-kuesioner-dass21-dan-hasil.md`: consent, kuesioner, laporan.
- `03-rekaman-video-dan-inferensi-ai.md`: kamera, video, MobileNet, Hailo.
- `04-chat-penugasan-dan-dashboard.md`: chat, media, assignment, dashboard.
- `05-hardening-uji-dan-rilis-produksi.md`: keamanan, test, deployment.
- `06-tes-terpadu-dan-notifikasi.md`: tes video → kuesioner, status depresi, WhatsApp orang tua & pimpinan kampus, voice/video note.
- `deployment-cpanel.md`: runbook deployment cPanel tanpa Docker.
- `release-checklist.md`: status implementasi, Go/No-Go, rollback, dan known limitations.

Frontend menggunakan Vue 3 + TypeScript + Vite + Vue Router + Pinia + Tailwind CSS. Target awal: shared hosting cPanel dengan Setup Node.js App, tanpa Docker, dan database MySQL/MariaDB yang dikelola melalui phpMyAdmin. UI harus clean, modern, responsif, dan aksesibel. Setiap tabel baru wajib menggunakan `id INT PRIMARY KEY AUTO_INCREMENT`, dibuat melalui Sequelize migration; tipe foreign key harus cocok dengan primary key yang dirujuk. Verifikasi dukungan WebSocket, storage privat, batas resource, upload, dan background jobs sebelum rilis.
