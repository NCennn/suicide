# Lenntera

Lenntera adalah aplikasi web skrining awal kesejahteraan psikologis mahasiswa. Alur tes terdiri dari rekaman video, kuesioner PHQ-9, lalu analisis rekaman oleh model. Hasil merupakan skrining, bukan diagnosis.

Identitas antarmuka mengikuti `Docs/DESIGN.md`: logo Lenntera, palet sage, kuning hangat, dan aksen peach. Nama paket, environment, penyimpanan sesi, serta versi consent tetap memakai `kalbu` untuk menjaga kompatibilitas instalasi dan data yang sudah ada.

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

Setelah memperbarui kode backend lokal, jalankan kembali `npm run db:migrate --workspace backend`.
Endpoint profil pasien memerlukan migrasi `20261129000100-add-age-activity-to-patient-profiles.cjs`.
Halaman Profil dan dialog lengkapi profil mewajibkan umur (bilangan bulat 1–120 tahun) serta aktivitas (maksimal 255 karakter, tidak boleh hanya spasi). Aktivitas ditampilkan di bawah umur. Akun pasien lama wajib melengkapi keduanya saat menyimpan profil atau sebelum memulai tes; profil profesional tidak terpengaruh. Rollback migrasi menghapus kedua kolom beserta isinya.
Isian Universitas, Fakultas, dan Program studi tidak ditampilkan atau dikirim oleh kedua form profil. Data lama tetap disimpan; notifikasi dekan/kaprodi tetap mengikuti fakultas/prodi yang sudah tersedia. Tanpa data tersebut, penerima pimpinan kampus hanya rektorat.

## PHQ-9 setelah rekaman

Persetujuan rekaman disimpan dengan sesi login yang valid sebelum aplikasi meminta
izin kamera. Jika API menolak sesi dengan HTTP 401, aplikasi kembali ke halaman
masuk agar pasien bisa masuk lagi dan memulai ulang tes.

Sesi baru memakai persetujuan kalbu-video-consent-v0.9 dan wajib menyelesaikan
sembilan pertanyaan PHQ-9 setelah video tersimpan, sebelum analisis model.
Semua jawaban wajib diisi (0–3, pengalaman dua minggu terakhir). Backend
menghitung jumlah skor 0–27 dan menyimpan jawaban, versi instrumen, dan waktu
pengiriman di kolom JSON nullable video_sessions.phq9. Pengiriman ulang yang
sama aman; jawaban yang sudah dikirim tidak dapat ditimpa.

Terapkan migration 20261116000100-add-phq9-to-video-sessions sebelum menjalankan
backend yang baru. Gunakan perintah db:migrate pada langkah setup di atas.
Migration hanya menambah kolom; sesi dan laporan lama tetap berlaku tanpa
PHQ-9. Rollback migration menghapus kolom beserta jawaban yang dikumpulkan.

Pasien, profesional sesuai penugasan, dan admin dapat membaca PHQ-9 lewat
laporan tes yang sudah dilindungi otorisasi. Hasil PHQ-9 ditampilkan dalam
bagian tersendiri, tanpa mengubah prediksi model atau menentukan diagnosis.
Jawaban/skor PHQ-9 tidak disertakan dalam laporan WhatsApp kepada orang
tua/pimpinan. Jawaban tidak ditulis ke log maupun penyimpanan browser.

Pertanyaan mengikuti [PHQ-9 Indonesia PDSKJI](https://pdskji.org/phq.html),
versi aplikasi phq9-id-v1. Instrumen dikembangkan Robert L. Spitzer, Janet B.W.
Williams, Kurt Kroenke, dan kolega dengan dukungan Pfizer; PHQ-9 bebas
direproduksi sebagaimana diterangkan [AIMS Center](https://aims.uw.edu/audience/primary-care-provider/).

Jawaban positif pada pertanyaan 9 menampilkan dukungan langsung saat mengisi
dan penanda untuk ditinjau pada laporan, berapa pun skor totalnya. Pesan itu
tidak menjanjikan pemantauan langsung. Protokol tindak lanjut institusi dan
pengesahan penggunaan instrumen tetap perlu ditetapkan sebelum rilis klinis.
Tidak ada notifikasi baru atau aturan rujukan otomatis dari PHQ-9.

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
- `POST /api/v1/videos/sessions/:sessionId/phq9` — menyimpan sembilan jawaban PHQ-9 milik pasien setelah rekaman tersimpan; skor dihitung server.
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
- Tahap 3 memiliki consent, recorder browser, upload privat, dan integrasi model riset rata_visual_teks melalui ONNX Runtime Web. CLIP/Whisper dan praproses asli berjalan di server; klasifikasi browser diverifikasi sebelum laporan disimpan. Setup, ekspor, verifikasi, dan kebutuhan hosting dijelaskan di [screening/README.md](screening/README.md). Kebijakan retensi masih perlu ditetapkan.
- Tahap 4 memiliki assignment, conversation membership, pesan REST idempotent, notification, dan UI dasar. WebSocket belum diaktifkan karena dukungan cPanel belum diverifikasi.
- Target deployment awal adalah cPanel Setup Node.js App tanpa Docker. Frontend dibuild menjadi aset statis, backend berjalan sebagai aplikasi Node.js, dan database dikelola melalui MySQL/MariaDB serta phpMyAdmin.

## Perintah Validasi

```bash
npm run lint
npm run test
npm run build
```
