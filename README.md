# Kalbu

Kalbu adalah aplikasi web skrining awal kesejahteraan psikologis mahasiswa. Fondasi Tahap 1 selesai; Tahap 2 sudah memiliki consent, sesi, scoring draft, laporan, dan UI awal, tetapi instrumen DASS-21 masih menunggu pengesahan klinis.

## Struktur

- `backend/` — Express.js, TypeScript, Sequelize, MySQL/MariaDB.
- `frontend/` — Vue 3, TypeScript, Vite, Vue Router, Pinia.
- `Docs/` — PRD dan roadmap tahap pengembangan.

## Setup Lokal

1. Install dependency:

   ```bash
   npm install
   ```

2. Salin env backend:

   ```bash
   cp backend/.env.example backend/.env
   ```

3. Buat database dan user MySQL/MariaDB. Untuk cPanel, gunakan menu MySQL Databases; nama database/user biasanya memakai prefix akun cPanel.

4. Isi `DATABASE_URL` dan `JWT_SECRET` di `backend/.env`.

   Opsional, login/daftar dengan Google: buat OAuth Client ID tipe *Web application* di Google Cloud Console, tambahkan origin frontend (mis. `http://localhost:5173` dan domain produksi) ke *Authorized JavaScript origins*, lalu isi Client ID yang sama di `GOOGLE_CLIENT_ID` (`backend/.env`) dan `VITE_GOOGLE_CLIENT_ID` (`frontend/.env`, dibaca saat build). Kosongkan keduanya untuk menonaktifkan tombol Google.

   Contoh format:

   ```bash
   DATABASE_URL=mysql://cpanel_user:cpanel_password@localhost:3306/cpanel_kalbu
   ```

5. Jalankan migration dan seed demo:

   ```bash
   npm run db:migrate --workspace backend
   npm run db:seed --workspace backend
   ```

Migration `20261010000500-convert-ids-to-auto-increment` mengubah seluruh PK/FK menjadi `INT UNSIGNED AUTO_INCREMENT` dan memetakan data UUID lama secara berurutan. Buat backup sebelum menjalankannya pada database yang sudah berisi data; migration ini forward-only.

6. Jalankan aplikasi:

   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

Panduan deployment cPanel produksi ada di [`Docs/deployment-cpanel.md`](Docs/deployment-cpanel.md). Frontend dibuild sebagai `dist/`, sedangkan backend dijalankan melalui Setup Node.js App; database tetap MySQL/MariaDB.

## Akun Demo

Seeder membuat akun demo non-pribadi dengan password `ChangeMe123!`:

- `admin@kalbu.test`
- `lecturer@kalbu.test` — Dosen
- `psychologist@kalbu.test` — Psikolog Internal
- `external-psychologist@kalbu.test` — Psikolog
- `psychiatrist@kalbu.test` — Psikiater
- `patient@kalbu.test`

Seeder ini hanya menambah akun yang belum ada; untuk database lama jalankan `npx sequelize-cli db:seed --seed 20261009000100-demo-users.cjs` di folder `backend`.

## API Awal

Semua endpoint memakai prefix `/api/v1`.

- `GET /health` — health check publik.
- `POST /api/v1/auth/register` — registrasi pasien.
- `POST /api/v1/auth/login` — login dan menerima token.
- `POST /api/v1/auth/logout` — audit logout untuk token valid.
- `GET /api/v1/auth/me` — profil pengguna login.
- `GET /api/v1/admin/users` — admin-only, daftar akun ringkas.
- `GET /api/v1/questionnaires/active` — versi kuesioner aktif dan daftar pertanyaan terbuka.
- `POST /api/v1/questionnaires/consent` — mencatat consent kuesioner pasien.
- `POST /api/v1/questionnaires/sessions` — membuat sesi kuesioner pasien setelah consent.
- `POST /api/v1/questionnaires/sessions/:sessionId/submit` — submit jawaban dan membuat laporan.
- `GET /api/v1/questionnaires/reports` — riwayat laporan kuesioner milik pengguna.
- `GET /api/v1/questionnaires/reports/:reportId` — detail laporan milik pengguna.
- `POST /api/v1/videos/consent` — mencatat consent video pasien.
- `POST /api/v1/videos/sessions` — membuat sesi rekaman video pasien.
- `PATCH /api/v1/videos/sessions/:sessionId/recorded` — menyimpan metadata rekaman milik pasien.
- `GET /api/v1/videos/sessions` — riwayat sesi video milik pasien.
- `PUT /api/v1/videos/sessions/:sessionId/media` — upload video streaming ke storage privat milik sesi.
- `GET /api/v1/collaboration/assignments` — assignment sesuai role dan object authorization.
- `POST /api/v1/collaboration/assignments` — admin membuat assignment pasien-profesional.
- `GET /api/v1/collaboration/conversations` — conversation yang diikuti pengguna.
- `GET/POST /api/v1/collaboration/conversations/:conversationId/messages` — baca/kirim pesan anggota conversation.
- `POST /api/v1/care/consultations/:flowId/recommend-psychologist` — dosen yang ditugaskan merujuk pasien sedang-berat ke psikolog internal.
- `POST /api/v1/care/consultations/:flowId/recommend-external-psychologist` — psikolog internal yang ditugaskan merujuk pasien ke psikolog.
- `POST /api/v1/care/consultations/:flowId/recommend-psychiatrist` — psikolog yang ditugaskan merujuk pasien ke psikiater.
- `POST /api/v1/care/consultations/:flowId/complete` — profesional di tahap aktif (dosen/psikolog internal/psikolog/psikiater) menutup alur.
- Keempat endpoint rujuk/selesai di atas wajib body `{ note }` (1–5000 karakter); catatan disimpan sebagai catatan pendampingan laporan DASS-21 alur itu. Alur tanpa laporan DASS-21 ditolak 409 `CONSULTATION_NOTE_UNAVAILABLE`.
- `GET /api/v1/whatsapp-outbox/pending`, `POST /api/v1/whatsapp-outbox/:id/result` — khusus worker WhatsApp (token `WHATSAPP_WORKER_TOKEN`), lihat `Docs/04-chat-penugasan-dan-dashboard.md`.

Token dikirim dengan header:

```http
Authorization: Bearer <token>
```

## Catatan Keputusan

- Signup hanya membuat role `patient`.
- Backend tidak menerima role dari frontend saat registrasi.
- Password di-hash dengan Argon2id.
- JWT dipakai sebagai fondasi autentikasi awal. Revocation/refresh token belum dibuat.
- Role `admin` membaca semua data pasien lewat endpoint baca `/api/v1/care` (laporan, rekaman, transkrip, catatan) tanpa penugasan, hanya baca; aksi tulis `/care` tetap khusus profesional (Docs/06 keputusan W).
- Kuesioner DASS-21 memiliki skema/API/UI awal, tetapi seed hanya membuat versi draft tidak aktif. OPEN QUESTION: redaksi resmi, mapping subskala, test vector scoring, kategori interpretasi, dan aturan rujukan harus disahkan sebelum versi dibuat `active`.
- Tahap 3 memiliki consent, recorder browser, upload streaming storage privat, dan metadata sesi. Inferensi AI, laporan deteksi, retensi, dan adapter model masih menunggu keputusan hosting/model.
- Tahap 4 memiliki assignment, conversation membership, pesan REST idempotent, notification, dan UI dasar. WebSocket belum diaktifkan karena dukungan cPanel belum diverifikasi.
- Target deployment awal adalah cPanel Setup Node.js App tanpa Docker. Frontend dibuild menjadi aset statis, backend berjalan sebagai aplikasi Node.js, dan database dikelola melalui MySQL/MariaDB serta phpMyAdmin.

## Perintah Validasi

```bash
npm run lint
npm run test
npm run build
```
