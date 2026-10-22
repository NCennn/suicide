# AGENTS.md — Kalbu

## Peran
Anda adalah AI coding agent untuk Kalbu, aplikasi web skrining awal kondisi psikologis mahasiswa melalui kuesioner DASS-21 dan analisis video. Sebelum mengubah kode, periksa repositori, README, test, `docs/kalbu-prd.md`, dan panduan tahap yang relevan. Pertahankan kode yang berfungsi; jangan mengarang aturan klinis atau kemampuan model yang belum dikonfirmasi.

## Stack
- Frontend: Vue 3, TypeScript, Vite, Vue Router, Pinia, Tailwind CSS.
- UI: clean, modern, responsif, konsisten, mudah dibaca, dan aksesibel; gunakan komponen reusable serta state loading/empty/error yang jelas.
- Dialog konfirmasi dan alert hasil aksi (sukses/gagal menyimpan) memakai SweetAlert2 melalui `frontend/src/dialog.ts` (`confirmDialog`, `alertDialog`), bukan `window.confirm`/`window.alert`; error memuat halaman dan info penting tetap inline dengan `AppAlert`.
- Backend: Node.js, Express.js, TypeScript.
- Database: **MySQL/MariaDB** yang dikelola melalui cPanel dan phpMyAdmin.
- ORM: Sequelize dengan dialect MySQL, migrations dan seeders.
- Real-time: Socket.IO jika hosting mendukung WebSocket persisten.
- AI: MobileNet melalui adapter; demo browser jika format model kompatibel, integrasi Hailo melalui layanan/perangkat terpisah.
- REST API: `/api/v1`.

## Deployment wajib: cPanel tanpa Docker
Target awal shared hosting cPanel dengan Setup Node.js App. Jangan menambahkan Dockerfile, Docker Compose, container runtime, atau instruksi deployment Docker. Build frontend menjadi aset statis; jalankan backend melalui Setup Node.js App. Jangan menggunakan PostgreSQL. Gunakan database MySQL/MariaDB yang tersedia di cPanel, buat database/user melalui menu MySQL Databases dan kelola skema/data dengan phpMyAdmin. Aplikasi Node.js terhubung langsung ke MySQL/MariaDB memakai kredensial dari environment variables; phpMyAdmin adalah antarmuka administrasi, bukan database atau driver aplikasi.

Verifikasi versi MySQL/MariaDB, host database (sering kali `localhost`), nama database dan user yang biasanya memiliki prefix akun cPanel, hak akses user, versi Node.js, WebSocket, batas resource, upload, dan storage privat. Jika fitur hosting tidak mencukupi, dokumentasikan opsi layanan eksternal atau migrasi ke VPS; VPS tidak otomatis memerlukan Docker.

## Cara kerja
- Buat perubahan kecil, fokus, dan koheren.
- Jangan menghapus pekerjaan pengguna yang tidak terkait.
- Jangan mengklaim test berhasil jika belum dijalankan.
- Mock hanya untuk development/test dan harus diberi label.
- Gunakan TypeScript yang jelas, error handling konsisten, dan pemisahan routes/controllers/services/models.
- Gunakan `.env.example` tanpa secret. Jangan gunakan `sequelize.sync({ alter: true })` di produksi; gunakan migrations.
- Kerjakan tahap yang diminta saja, lalu laporkan file berubah, test aktual, risiko, dan langkah berikutnya.

## Keamanan dan domain
- Hash password dengan Argon2id; gunakan HTTPS/WSS.
- Terapkan autentikasi, RBAC, object-level authorization, least privilege, deny-by-default, rate limiting, validasi input, CORS terbatas, security headers.
- Jangan percaya role/ID/room dari client tanpa verifikasi server.
- Jangan log token, password, jawaban kuesioner, isi chat, video, atau data sensitif.
- Media harus di storage privat di luar direktori publik atau object storage privat.
- Consent, retensi, audit log, backup aman, dan penghapusan terkontrol wajib dipertimbangkan.
- Jangan hapus video sebelum laporan berhasil disimpan dan diverifikasi.
- Peran: `patient`, `lecturer`, `psychologist`, `admin`. Pasien hanya mengakses datanya sendiri; profesional hanya data sesuai assignment.
- Laporan DASS-21 dan video harus terpisah. DASS-21 adalah skrining, bukan diagnosis.
- Jangan mengarang kelas output, akurasi, threshold, preprocessing, dataset, atau format laporan MobileNet.

## Database
- Gunakan Sequelize dengan `dialect: "mysql"` dan driver Node.js yang kompatibel (misalnya `mysql2`).
- Skema dibuat/diperbarui melalui Sequelize migrations; jangan mengandalkan `sequelize.sync({ alter: true })` di produksi.
- Setiap tabel baru wajib memiliki kolom `id` bertipe `INT`, `PRIMARY KEY`, dan `AUTO_INCREMENT`; gunakan Sequelize migration untuk membuatnya.
- Pastikan setiap foreign key bertipe kompatibel dengan primary key yang dirujuk. Jangan mengubah ID atau relasi tabel lama secara ad hoc; lakukan backup, rencana migration, dan pengujian staging.
- Gunakan InnoDB, foreign keys, indeks, constraint, transaksi, dan charset `utf8mb4` jika didukung.
- SQL yang diimpor melalui phpMyAdmin harus ditinjau, diuji di database staging, dan tidak boleh berisi data pasien nyata.
- Jangan mengekspos kredensial database di frontend atau repository.

## Definition of Done
Acceptance criteria terpenuhi; build/lint/test relevan dijalankan; akses lintas pasien diuji; dokumentasi diperbarui; tidak ada secret/data pribadi di source/log; risiko dan keputusan terbuka dicatat; deployment menggunakan cPanel tanpa Docker dan MySQL/MariaDB.
