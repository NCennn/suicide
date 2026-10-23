# PRD — Kalbu

**Versi:** 0.3 — Draft untuk validasi.

## Ringkasan
Kalbu adalah aplikasi web skrining awal kondisi psikologis mahasiswa melalui kuesioner DASS-21 dan analisis video. Laporan kuesioner dan laporan video ditampilkan terpisah. Sistem bukan alat diagnosis definitif.

## Peran
- Pasien/mahasiswa: registrasi, profil, consent, kuesioner, rekaman video, laporan milik sendiri, chat dengan dosen/psikolog mana pun yang aktif (keputusan 2026-10-12).
- Psikolog: melihat pasien/laporan sesuai assignment aktif, berkomunikasi, dan mencatat hasil pendampingan.
- Psikolog (role `external_psychologist`, 2026-10-21): akses sama dengan psikolog internal; menerima rujukan dari psikolog internal (role `psychologist`) pada alur depresi sedang-berat (lihat Docs/04).
- Psikiater (2026-10-14): akses sama dengan psikolog; sejak 2026-10-21 menerima rujukan dari psikolog (bukan lagi langsung dari psikolog internal).
- Dosen: melihat data sesuai kewenangan/assignment.
- Admin: mengelola akun dan konfigurasi dengan prinsip akses minimum.

## Fitur
Autentikasi; consent berversi; DASS-21; rekaman satu video panjang dengan pertanyaan bergantian; preview kamera; MobileNet; laporan terpisah; penugasan; chat real-time teks/voice note/rekaman kamera; dashboard per peran; notifikasi; audit log; retensi dan penghapusan.

## Stack dan arsitektur
- Frontend: Vue 3, TypeScript, Vite, Vue Router, Pinia, dan Tailwind CSS untuk UI clean, modern, responsif, konsisten, dan aksesibel.
- Backend: Node.js, Express.js, TypeScript.
- Database: **MySQL/MariaDB pada cPanel**, dikelola melalui phpMyAdmin.
- ORM: Sequelize dengan `dialect: "mysql"`, migrations dan seeders.
- Driver Node.js: misalnya `mysql2`.
- Real-time: Socket.IO jika didukung hosting.
- API REST: `/api/v1`.
- Arsitektur: modular monolith dengan modul auth, consent, questionnaire, video/inference, reports, assignments, chat/media, notifications, dan audit.

## Deployment: shared hosting cPanel tanpa Docker
Docker tidak digunakan.
- **Frontend:** build Vite dan unggah hasil `dist/` ke document root/subdomain yang sesuai.
- **Backend:** deploy ke direktori aplikasi dan jalankan melalui Setup Node.js App. Atur environment variables lewat panel, install dependensi produksi, lalu restart.
- **Database:** buat database dan user melalui cPanel → MySQL Databases (nama biasanya memakai prefix akun). Berikan user hanya hak yang diperlukan. Gunakan phpMyAdmin untuk menjalankan/import SQL, inspeksi tabel, dan administrasi. Aplikasi Express.js terhubung langsung ke server MySQL/MariaDB; phpMyAdmin bukan database dan bukan perantara koneksi aplikasi.
- **Sequelize:** gunakan konfigurasi `dialect: "mysql"` dan driver `mysql2`. Jalankan migration secara terkontrol untuk membuat/memperbarui skema. Jangan menggunakan `sequelize.sync({ alter: true })` di produksi.
- **Media:** simpan di storage privat di luar `public_html/` atau object storage privat.
- **WebSocket:** verifikasi dukungan koneksi persisten/proxy/timeout untuk Socket.IO. Jika tidak didukung, gunakan layanan real-time eksternal atau hosting lain.
- **AI:** demo browser jika model kompatibel; Hailo produksi memerlukan perangkat/layanan terpisah.
- Jangan mengasumsikan worker/background job, cron, upload besar, atau proses panjang tersedia.
- Jangan letakkan `.env`, source backend, backup, log sensitif, atau media pasien di direktori publik.

## Prasyarat hosting
Verifikasi versi MySQL/MariaDB, nama database/user (termasuk prefix cPanel), host/port, hak akses, Node.js, WebSocket, batas CPU/RAM/timeout/upload, storage privat, backup, dan cron/background jobs. Jika satu prasyarat tidak tersedia, dokumentasikan gap sebelum rilis.

## Keamanan
Argon2id; HTTPS/WSS; RBAC dan object-level authorization di semua endpoint, event socket, laporan, dan media; rate limiting; validasi file; CORS terbatas; audit log; backup aman; enkripsi saat transit dan perlindungan data tersimpan sesuai risiko; consent dan retensi jelas. Jangan memasukkan kredensial DB ke frontend atau repository.

## DASS-21 dan AI
DASS-21 adalah instrumen skrining, bukan diagnosis. Versi, redaksi, skoring, kategori, dan interpretasi harus disahkan. Aturan kategori/penugasan belum final sebelum validasi institusi/tenaga profesional. Jangan mengarang kelas output, akurasi, threshold, dataset, preprocessing, atau format laporan AI.

## Entitas data yang dipertimbangkan
`users`, `patient_profiles`, `consents`, `questionnaire_versions`, `questionnaire_questions`, `questionnaire_sessions`, `questionnaire_answers`, `questionnaire_reports`, `video_sessions`, `detection_reports`, `assignments`, `conversations`, `conversation_members`, `messages`, `media_assets`, `notifications`, `audit_logs`.

Gunakan Sequelize migrations dengan foreign keys, indeks, constraint, transaksi, dan charset `utf8mb4` bila didukung. Tinjau SQL sebelum import melalui phpMyAdmin.

**Aturan wajib untuk tabel baru:** kolom `id` harus bertipe `INT`, menjadi `PRIMARY KEY`, dan menggunakan `AUTO_INCREMENT`. Kolom foreign key harus memakai tipe yang kompatibel dengan kolom primary key yang dirujuk. Buat perubahan lewat Sequelize migration, bukan hanya SQL manual. Untuk tabel lama dengan skema ID berbeda, lakukan migrasi terencana setelah backup dan uji di staging.

## API dan real-time
Semua endpoint memakai `/api/v1`, validasi payload di backend, pagination, dan error konsisten. Kelompok API: auth, consent, DASS-21, video sessions, reports, assignments, chat, media, notifications, admin. Socket.IO harus mengautentikasi koneksi dan mengotorisasi setiap event.

## Roadmap
1. Fondasi, auth, RBAC, MySQL/MariaDB, kerangka UI.
2. Consent, DASS-21, skoring tervalidasi, laporan kuesioner.
3. Rekaman video, adapter inferensi, laporan AI, retensi.
4. Chat/media, assignment, notifikasi, dashboard.
5. Hardening, test, deployment cPanel tanpa Docker, backup, rollback, Go/No-Go.

## Risiko dan keputusan terbuka
Dukungan WebSocket/storage privat/resource hosting; versi instrumen dan kebijakan klinis (mapping DASS-21 `kalbu-v1` meniru web lama dan perlu ditinjau psikolog, lihat Docs/02); siapa yang boleh membaca catatan pendampingan (saat ini hanya profesional yang ditugaskan); notifikasi WhatsApp ke orang tua dan pimpinan kampus sudah ada (Docs/06), tetapi teks consent dan isi pesan berstatus depresi perlu disahkan, dan pencocokan fakultas/prodi masih teks bebas; notifikasi email (ditunda); format dan validasi model; retensi; kapasitas media; serta kebutuhan layanan eksternal jika shared hosting tidak memadai.

## Definition of Done
Acceptance criteria dan test terpenuhi; akses lintas pasien diuji; tidak ada secret/data sensitif di source/log; database MySQL/MariaDB dan prasyarat hosting diverifikasi; risiko residual tercatat.
