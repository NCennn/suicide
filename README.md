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

5. Jalankan migration dan seeder gabungan setelah mengisi `backend/.env.care-team` (lihat bagian Seeder gabungan akun):

   ```bash
   npm run db:migrate --workspace backend
   npm run db:seed:accounts --workspace backend
   ```

Seeding 10 artikel edukasi kesehatan mental remaja LennTera (dengan ilustrasi sampul `/articles/lenntera-01.webp` s.d. `lenntera-10.webp`):

```bash
npm run db:seed:articles --workspace backend
```

Catatan: isi artikel diadaptasi dari Paket Artikel Edukasi LennTera untuk Remaja (draf 10 Desember 2026) yang memerlukan tinjauan psikolog klinis dan verifikasi akses/jam layanan bantuan saat publikasi.

Migration `20261010000500-convert-ids-to-auto-increment` mengubah seluruh PK/FK menjadi `INT UNSIGNED AUTO_INCREMENT` dan memetakan data UUID lama secara berurutan. Buat backup sebelum menjalankannya pada database yang sudah berisi data; migration ini forward-only.

6. Jalankan aplikasi:

   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

Panduan deployment cPanel produksi ada di [`Docs/deployment-cpanel.md`](Docs/deployment-cpanel.md). Frontend dibuild sebagai `dist/`, sedangkan backend dijalankan melalui Setup Node.js App; database tetap MySQL/MariaDB.

Setelah memperbarui kode backend lokal, jalankan kembali `npm run db:migrate --workspace backend`.
Migration `20261211000100-add-password-encrypted-to-users.cjs` menambahkan kolom `password_encrypted` (`TEXT`, nullable) pada tabel `users` untuk fitur admin melihat/mengganti password pengguna non-admin (menggunakan kunci `PASSWORD_VAULT_KEY` opsional atau turunan `JWT_SECRET`).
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
- `psychologist@kalbu.test` — Psikolog
- `psychiatrist@kalbu.test` — Psikiater
- `psychiatric-nurse@kalbu.test` — Perawat Spesialis Jiwa
- `parent@kalbu.test` — Orang Tua
- `patient@kalbu.test` — Remaja (`adolescent`)
- `adolescent-cancer@kalbu.test` — Remaja dengan Kanker (`adolescent_cancer`)

Seeder gabungan hanya menambah akun yang belum ada. Jalankan `npm run db:seed:accounts --workspace backend` untuk membuat akun uji dan tiga akun profesional sekaligus. Data akun profesional wajib tersedia di `.env.care-team`.

Untuk mengisi data sintetis pengujian (12 `adolescent_cancer`, 30 `adolescent`, 42 `parent` berpasangan 1-ke-1 lewat nomor WhatsApp dummy, 3 `psychologist`, 2 `psychiatric_nurse`, 1 `psychiatrist`, beserta profil, sesi PHQ-9/simulasi, penugasan, catatan pendampingan, dan percakapan):

```bash
npm run db:seed:synthetic --workspace backend
```

Di lingkungan produksi/VPS (Docker, tanpa file `.env` lokal):

```bash
docker compose run --rm api npm run db:seed:synthetic:deploy
# Atau untuk memperbarui nama & email 3 profesional sintetis yang sudah terlanjur di-seed:
docker compose run --rm api npm run db:seed:synthetic:update-professionals:deploy
# Opsional: tambahkan akun orang tua (role parent) via environment variable tanpa menyimpan nomor nyata di repositori:
docker compose run --rm -e EXTRA_PARENT_WHATSAPP="0812-0000-0000" api npm run db:seed:synthetic:update-professionals:deploy
```

Konfigurasi CLI memakai `.sequelizerc.cjs` agar tetap CommonJS di paket backend ESM,
termasuk pada Node.js 26. Script `npm run db:*` sudah memilih file tersebut.
Jika menjalankan `npx sequelize-cli` langsung dari `backend`, tambahkan
`--options-path .sequelizerc.cjs`.
Jika CLI mencari `backend/config/config.json`, perintah dijalankan tanpa konfigurasi ini.
Gunakan script npm `db:migrate`; entrypoint deployment juga harus memanggil script tersebut.

Delapan akun di atas menyediakan satu akun uji per role. Gunakan hanya di development/test; password demo diketahui publik. Akun uji tidak memiliki nomor WhatsApp sehingga tidak mengirim pesan ke nomor nyata. Khusus akun orang tua, password tidak digunakan untuk login: admin harus mengisi nomor WhatsApp uji yang dikuasai penguji, kemudian masuk melalui OTP.

## Login orang tua melalui WhatsApp

Semua input nomor telepon Indonesia memakai format digit `62…`: `0812-3456-7890` dan `+62 812-3456-7890` otomatis menjadi `6281234567890`. Konversi berlaku pada nomor pasien, orang tua, profesional, pimpinan kampus, login OTP, dan pemilihan pendamping. Backend memvalidasi ulang sebelum menyimpan; nilai kosong yang opsional tetap kosong. Nomor tidak valid atau berkode negara lain ditolak, bukan diberi awalan `62` secara paksa.

Data lama diseragamkan melalui migration `20261204000300-normalize-phone-numbers.cjs` setelah backup. Migration mempertahankan nilai tidak valid/asing untuk ditinjau, menolak benturan nomor akun orang tua, dan membatalkan challenge OTP bila nomornya berubah. Migration forward-only; akun orang tua yang nomornya berubah perlu login ulang. Tidak ada pesan WhatsApp yang dikirim oleh migration.

Di halaman Masuk, gunakan tab **Email** untuk login email/password atau tab **Orang Tua** untuk OTP WhatsApp. Pada tab Orang Tua, masukkan nomor terdaftar, minta kode, lalu masukkan enam digit OTP. Nomor format `08…`, `628…`, dan `+628…` dinormalisasi server. Akun harus ber-role `parent`, aktif, dan memiliki nomor WhatsApp yang terdaftar tepat pada satu akun orang tua. Admin dapat menambahkan nomor lewat halaman Pengguna; akun orang tua juga dapat dibuat oleh alur chat orang tua dari profil pasien. Meminta OTP tidak membuat akun atau menghubungkan pasien baru. Login password/Google serta reset password email tidak digunakan untuk orang tua.

Sebelum mengaktifkan fitur:

1. Backup database dan uji migration `20261204000200-add-parent-login-otps.cjs` di staging, lalu jalankan `npm run db:migrate --workspace backend` pada database tujuan. Migration membuat tabel OTP baru atau melengkapi tabel OTP lama tanpa mengubah ID, akun, atau chat. Challenge lama tidak digunakan oleh alur baru; minta OTP baru setelah upgrade. Migration ini forward-only; pemulihan memerlukan backup yang telah diverifikasi.
2. Pastikan `JWT_SECRET` privat (minimal 32 karakter) dan `WHATSAPP_WORKER_TOKEN` backend sama dengan worker, keduanya dikirim melalui HTTPS. Kode OTP diturunkan dari nonce acak dengan HMAC berkunci; kode tidak disimpan dalam database atau log. Mengganti `JWT_SECRET` membatalkan sesi dan OTP yang belum selesai.
3. Perbarui backend terlebih dahulu, lalu restart worker `whatsapp-worker/worker.mjs`. Gunakan **satu instance worker** dengan sesi WhatsApp aktif dan `WHATSAPP_DRY_RUN=false`. Mode dry-run tidak mengambil, mengirim, atau menandai OTP terkirim. Worker memeriksa OTP melalui loop tersendiri setiap 2 detik (`OTP_POLL_INTERVAL_MS=2000`, minimum 2000 ms), sedangkan notifikasi tetap mengikuti `POLL_INTERVAL_MS` (default 30 detik). Render PDF dan jeda antar-notifikasi tidak menahan pemeriksaan OTP. Transport WhatsApp tetap diurutkan; pengiriman yang sedang berlangsung dan koneksi WhatsApp masih dapat menambah waktu tunggu. Restart worker setelah perubahan konfigurasi.
4. Verifikasi permintaan kode, pengiriman WhatsApp, kode salah/kedaluwarsa, dan login pada nomor uji. Jangan menggunakan nomor orang lain tanpa izin. Pada cPanel, worker Chromium tetap membutuhkan proses/layanan terpisah bila hosting tidak mendukungnya; backend tetap Setup Node.js App dan MySQL/MariaDB tanpa Docker.

Endpoint publik: `POST /api/v1/auth/parent/request-otp` dengan `{ phone }` dan `POST /api/v1/auth/parent/verify-otp` dengan `{ phone, code }`. Nomor yang tidak cocok dengan tepat satu akun orang tua aktif ditolak dengan HTTP 400 (`PARENT_PHONE_NOT_REGISTERED`) dan pesan “Nomor WhatsApp tidak terdaftar sebagai orang tua.” OTP tidak dibuat untuk nomor tersebut. Pesan ini mengungkap ketersediaan nomor sebagai akun orang tua; pembatasan IP tetap berlaku. OTP berlaku lima menit sejak permintaan, sekali pakai, dengan jeda kirim ulang 60 detik. Lima kesalahan mengunci permintaan/verifikasi selama 15 menit; kirim ulang tidak menghapus hitungan kesalahan. Pembatasan IP juga berlaku. Transaksi dan row lock mencegah dua verifikasi memakai kode yang sama. Satu baris per akun membatasi penyimpanan challenge; challenge kedaluwarsa tidak diterima atau dikirim.

Endpoint pengiriman `/api/v1/whatsapp-outbox/parent-otp/pending` dan `/parent-otp/:messageId/result` hanya terbuka bagi token worker. Acknowledgement memakai generasi challenge agar hasil pengiriman lama tidak mengubah challenge baru. Jika pesan sudah terkirim tetapi acknowledgement gagal, worker dapat mengirim ulang kode yang sama selama masa berlakunya; kode tetap hanya dapat digunakan sekali.

Jika worker melaporkan HTTP 500 pada `/parent-otp/pending`, periksa status migration dari folder `backend` dengan `npx sequelize-cli db:migrate:status`. Pastikan migration OTP sudah diterapkan pada database yang sama dengan backend. Bila tabel OTP sudah ada tetapi migration belum tercatat, periksa kesesuaian skema dan indeks sebelum menjalankan migration; jangan menghapus tabel untuk mengulanginya. Kegagalan mengambil antrean OTP dicatat tanpa detail sensitif dan tidak menghentikan polling notifikasi WhatsApp lainnya.

Skema lama dari migration `20261202000100-parent-login-otps.cjs` memakai `challenge_id`/`code_hash`. Migration terbaru menambahkan `nonce`, `locked_until`, `sent_at`, dan timestamp, serta melonggarkan kolom lama yang tidak lagi ditulis. Kolom/data lama tetap disimpan. Restart worker setelah memperbarui kode agar penanganan kegagalan antrean ikut aktif.

Login OTP tidak memberi akses laporan klinis. Chat dibatasi ke hubungan nomor WhatsApp orang tua pada profil pasien yang masih berlaku; perubahan nomor profil mencabut akses percakapan terkait. Orang tua tidak dapat mengganti sendiri nomor login. Mengganti nomor akun melalui admin membatalkan sesi orang tua lama. Kepemilikan nomor bukan bukti hubungan wali secara hukum; administrator/pasien tetap bertanggung jawab memastikan nomor profil tepat dan memperbaruinya bila berpindah pemilik.

## Seeder gabungan akun

Satu seeder `20261204000100-care-team.cjs` membuat tiga akun profesional dari
`CARE_TEAM_ACCOUNTS` sekaligus delapan akun uji (satu per role). File seeder demo
lama sudah digabung. Password awal seluruh akun baru adalah `ChangeMe123!`,
dihash memakai Argon2id. Akun profesional wajib mengganti password saat login
pertama. Akun orang tua tetap masuk melalui OTP WhatsApp, bukan password.
`PROFESSIONAL_INITIAL_PASSWORD` tidak lagi dipakai oleh seeder gabungan ini.

`CARE_TEAM_ACCOUNTS` berisi JSON array tiga objek: `email`, `fullName`, `whatsapp`,
dan `role`; masing-masing satu `psychiatrist`, `psychologist`, dan
`psychiatric_nurse`. Nomor `08…` atau `+62…` dinormalisasi ke `62…`.
Identitas pribadi tetap di file/environment privat, bukan repository.

### Lokal dan VPS

Untuk menjalankan manual, siapkan `backend/.env` dengan `DATABASE_URL` tujuan dan
`backend/.env.care-team` berisi identitas profesional. File privat lokal tersebut
sudah disiapkan, tetapi tidak ikut Git. Pada instalasi baru, salin
`backend/care-team.env.example` menjadi `backend/.env.care-team`, isi tiga akun,
dan beri permission 600. Dependency `sequelize-cli` harus terpasang.

Dari root proyek:

```bash
npm run db:seed:accounts --workspace backend
```

### CI/CD

Deployment menjalankan migration, lalu `db:seed:accounts:deploy`, sebelum restart.
Atas permintaan pemilik aplikasi, seeder otomatis kini memasukkan akun uji serta
profesional sekaligus, termasuk saat deployment produksi. Isi `CARE_TEAM_ACCOUNTS`
pada environment privat VPS yang dipakai backend saat deployment. File lokal
`.env.care-team` tidak diperlukan dalam artefak build karena environment sudah
disuntikkan. Konfigurasi hilang/tidak valid menggagalkan deployment sebelum restart.

Seeder dapat dijalankan ulang: akun/email yang sudah ada tidak diubah, termasuk
password yang pernah dibuat atau diganti. Perubahan password awal ini hanya
berlaku untuk akun yang baru dibuat; tidak mereset akun profesional di VPS yang
sudah ada. User dan profil pasien demo dibuat dalam satu transaksi. Seeder tidak
mengirim WhatsApp dan tidak menjalankan seeder dosen lama. Undo otomatis ditolak
untuk menjaga riwayat; nonaktifkan akun melalui admin bila perlu.

Password awal ini diketahui publik. Lindungi akses instalasi pengujian; jangan
membiarkan akun uji berpassword default dapat diakses publik. Email `@kalbu.test`
tidak menerima email. Untuk menguji OTP orang tua, admin perlu mengisi nomor
WhatsApp uji yang dikuasai penguji. Backup database sebelum menerapkan migration
atau seed pada VPS. Produksi tetap menggunakan MySQL/MariaDB.

## API Awal

Semua endpoint memakai prefix `/api/v1`.

- `GET /health` — health check publik.
- `POST /api/v1/auth/register` — registrasi pasien.
- `POST /api/v1/auth/login` — login dan menerima token.
- `POST /api/v1/auth/logout` — audit logout untuk token valid.
- `GET /api/v1/auth/me` — profil pengguna login.
- `GET /api/v1/admin/users` — admin-only, daftar akun ringkas.
- `GET /api/v1/admin/users/:userId/password` — admin-only, membaca salinan password terenkripsi untuk pengguna non-admin (jika tersedia).
- `PUT /api/v1/admin/users/:userId/password` — admin-only, mengganti password pengguna non-admin dan langsung aktif.
- `GET /api/v1/admin/test-results` — admin-only, daftar hasil tes skrining seluruh pengguna (hanya baca).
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

- Signup hanya membuat role `adolescent`.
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

## Simulasi kelas PHQ-9 dan model

Mode ini hanya untuk development/test dan belum tervalidasi klinis. Aktifkan
`SCREENING_SIMULATION=true` di environment backend lalu restart backend.
Produksi menolak startup bila mode ini aktif. Default `.env.example` tetap false.

Aturan `phq9-model-simulation-v1` untuk tes baru:

- Skor 0–14: `tidak_krisis`.
- Skor 15–27: `krisis`.
- Pengecualian: skor **21–27** dan prediksi model **`percobaan_bunuh_diri`**:
  `percobaan_bunuh_diri`. Prediksi model `krisis` saja tidak memenuhi syarat ini.

Skor dihitung ulang dari sembilan jawaban tersimpan dan harus sesuai totalnya.
Simulasi menyimpan metadata aturan dan laporan model asli di `originalModelReport`;
probabilitas model tidak disajikan sebagai probabilitas aturan gabungan.
Laporan dan daftar hasil menampilkan penanda simulasi, dengan label kelas yang
sama seperti sebelumnya. Kategori percobaan dalam simulasi tidak membuktikan
kejadian percobaan. Penanda pertanyaan 9 tetap ditampilkan, termasuk jika kelas
simulasi `tidak_krisis`.

Simulasi tidak membuat alur konsultasi, penugasan, atau notifikasi WhatsApp.
Hasil lama tidak dihitung ulang dan hasil simulasi tersimpan tetap diberi penanda
setelah mode dimatikan. Untuk kembali ke alur biasa, set variabel false dan buat
tes baru. Tidak memerlukan perubahan skema database.
