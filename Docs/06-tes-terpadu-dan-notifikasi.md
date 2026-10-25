# 06 — Tes terpadu, status depresi, dan notifikasi

Sumber kebutuhan: "Meet - Dataset Deteksi Depresi Akademik" bagian 4 (Alur Tes Terpadu).

## Keputusan (2026-10-22)

| # | Keputusan |
|---|---|
| A | Status tes ditetapkan dari DASS-21. Rekaman video tidak mengubah status; jika hasil berbeda, DASS-21 yang dipakai. |
| B | Pimpinan kampus berupa kontak WhatsApp (bukan akun login), diinput admin di Dashboard → Pimpinan kampus. |
| C | Fakultas dan program studi berupa teks bebas, di profil mahasiswa dan di kontak pimpinan. |
| D | Pesan WhatsApp menyebut status hasil skrining (tanpa skor). Consent video `kalbu-video-consent-v0.4` mencakup pengiriman ini. |
| E | Pesan dikirim saat hasil tes keluar, setiap perubahan tahap konsultasi, dan setiap perubahan status. Pimpinan menerima pesan yang sama dengan orang tua. |
| F | Dosen boleh merujuk hasil apa pun; alur pindah ke jalur rujukan (`lecturer_then_psychologist`). |
| G | Satu sesi tes paling lama 60 menit, dihitung sejak rekaman video dimulai. |
| H | Chat mendukung voice note dan video note (bukan panggilan suara/video). |
| I | (2026-10-23) Hasil tes ditampilkan sebagai laporan video. Daftar hasil pasien dan riwayat tes profesional tidak lagi dipisah per jenis: satu baris per tes. Laporan DASS-21 tetap halaman terpisah, ditautkan dari laporan video. |
| J | (2026-10-23) Hasil rekaman video dan DASS-21 digabung menjadi satu hasil tes. Bila berbeda, hasil DASS-21 yang dipakai; prediksi model video hanya dipakai untuk tes tanpa kelas DASS-21. Laporan video memuat hasil dan skor DASS-21. |
| K | (2026-10-23) Prediksi model video tidak ditampilkan di laporan. Hasil tes hanya dari DASS-21; fallback ke model video pada keputusan J dihapus, jadi tes tanpa DASS-21 tidak punya hasil. |
| K | (2026-10-23) Pesan WhatsApp setelah tes (ke orang tua dan pimpinan kampus) membawa lampiran PDF ringkasan: nama, tanggal tes, status hasil skrining, tahap pendampingan (tanpa skor, isi sama dengan pesan teks). Ditandai `whatsapp_outbox.with_report`; PDF dibuat backend saat diminta worker (`GET /whatsapp-outbox/:id/report.pdf`, hanya selama pesan masih `pending`) dan dikirim sebagai dokumen dengan teks pesan sebagai keterangan. Pesan perubahan tahap berikutnya tetap teks saja. |
| L | (2026-10-24) Lampiran PDF berjudul *Laporan Hasil Tes* (`laporan-hasil-tes-kalbu.pdf`) dengan kop seperti laporan di aplikasi; isinya tetap tanpa skor sesuai consent v0.4 (pilihan pemilik proyek). Pesan teks dan PDF menyebut profesional pendamping tahap pesan itu (assignment aktif terbaru dengan peran tahap, sama dengan baris *Konsultasi dengan*; alur selesai: profesional yang menutupnya), dicari saat pesan dikirim. Bila tahap itu belum punya profesional, pesan teks tidak menyebut nama dan PDF menulis *Belum ditetapkan*. Nama file baru berlaku setelah worker dijalankan ulang. |
| M | (2026-10-24) Untuk tes dengan consent `kalbu-video-consent-v0.5`, lampiran setelah tes adalah laporan hasil tes yang sama dengan yang dilihat pasien dan profesional (biodata, hasil skrining, skor DASS-21, perlu diperhatikan, rekomendasi, alur konsultasi dan profesional pendamping, tips, catatan), tanpa indikator video, rekaman, dan transkrip (pilihan pemilik proyek). Worker mencetak halaman `/laporan/whatsapp` (`VideoResultView` mode `shared`) dengan browser WhatsApp Web; datanya dari `GET /whatsapp-outbox/:id/report` (token worker, hanya selama pesan `pending`, daftar putih tanpa data video) dan disisipkan ke halaman, jadi halaman itu tidak memanggil API dan tidak perlu login. Tes dengan consent v0.4 tetap mendapat PDF ringkasan tanpa skor (keputusan L) karena persetujuannya *tanpa skor*. Pesan teks tetap tanpa skor (keputusan D). Worker butuh `KALBU_APP_URL`. |
| N | (2026-10-24) Perubahan status depresi oleh psikolog internal, psikolog, atau psikiater juga mengirim laporan baru (bukan teks saja) ke orang tua dan pimpinan kampus, dengan aturan consent yang sama (v0.5: laporan lengkap, v0.4: PDF ringkasan). Laporan memakai snapshot status pada pesan itu; di laporan lengkap kartu hasil skrining menampilkan status baru dengan keterangan *diperbarui oleh profesional pendamping*, skor DASS-21 tetap dari kuesioner. Perubahan tahap tetap teks saja. |
| O | (2026-10-24) Setiap perubahan status tercatat di Riwayat tes, di bawah tes yang bersangkutan, untuk profesional (`/pasien/:id/riwayat`) dan mahasiswa (Hasil skrining › Riwayat): status lama → baru, tanggal, dan siapa yang mengubah, terbaru dulu (`StatusHistory`). Laporan hasil tes, juga yang dilihat mahasiswa dan profesional, menampilkan status terbaru dengan keterangan seperti keputusan N (pilihan pemilik proyek). Data `statusChanges` dikirim di `GET /questionnaires/reports` dan `GET /care/patients/:patientId`, dibaca dari `audit_logs` (`listDepressionStatusChanges`), tanpa migration. |
| P | (2026-10-24) Perubahan status depresi oleh psikolog internal, psikolog, atau psikiater wajib disertai alasan tertulis dan menghasilkan *laporan peninjauan* sendiri, satu per perubahan (`depression_status_changes`): tanpa skor DASS-21; berisi status baru (dan status sebelumnya), alasan perubahan, indikator dari rekaman video dan transkrip (kata krisis, kata kunci, ekspresi wajah), serta catatan *Dokumen ini disusun berdasarkan analisis yang dilakukan oleh <nama> (<peran>)*. Setelah ada perubahan, laporan tes dibuka sebagai laporan peninjauan terbaru; laporan peninjauan lain dibuka dari Riwayat tes (`?perubahan=<id>`); skor DASS-21 tetap di halaman rincian DASS-21 (pilihan pemilik proyek; menggantikan bagian keputusan N dan O yang menampilkan status baru bersama skor DASS-21). Pesan WhatsApp perubahan status membawa laporan peninjauan perubahan itu (`whatsapp_outbox.status_change_id`). Consent `kalbu-video-consent-v0.6` mencakup alasan dan indikator video di laporan yang dikirim; untuk tes dengan consent v0.5 laporan yang dikirim tanpa keduanya, sedangkan di aplikasi tetap lengkap (pilihan pemilik proyek). Tes dengan consent v0.4 tetap mendapat PDF ringkasan. Alasan juga terlihat oleh mahasiswa. |
| Q | (2026-10-24) Laporan peninjauan, di aplikasi maupun WhatsApp, tidak memuat bagian *Indikator dari rekaman video* dan *Rekaman dan transkrip*, maupun tautan ke hasil kuesioner DASS-21 (pilihan pemilik proyek; menggantikan bagian keputusan P tentang indikator video). Isinya: status baru, alasan perubahan, perlu diperhatikan dan rekomendasi, alur konsultasi, tips, dan catatan nama profesional. Server tidak lagi mengirim transkrip dan ekspresi ke worker; teks consent v0.6 diselaraskan (belum ada mahasiswa yang menyetujui v0.6 saat diubah). Di Riwayat mahasiswa (`/hasil`) dan Riwayat tes profesional (`/pasien/:id/riwayat`), tiap perubahan punya tombol *Laporan sebelumnya* (di kanan baris perubahan) yang membuka laporan sebelum perubahan itu: laporan peninjauan perubahan sebelumnya, atau untuk perubahan pertama laporan hasil tes awal (`?perubahan=awal`, dengan skor DASS-21, indikator video, rekaman, dan transkrip). |
| R | (2026-10-25) Catatan profesional di laporan peninjauan berjudul *Catatan dari <nama profesional yang mengubah status>* dan ikut dicetak di PDF WhatsApp untuk semua tes dengan laporan lengkap, termasuk consent v0.5 (pilihan pemilik proyek, menggantikan pembatasan catatan pada keputusan P; teks consent v0.5 hanya menyebut pembaruan status, tidak menyebut catatan tertulis). Riwayat status (`StatusHistory`) berupa kartu per perubahan dengan badge warna status laporan (`StatusBadge`: tidak depresi hijau, ringan biru, sedang–berat kuning) beserta labelnya. Di `/pasien/:id/riwayat`, panah akordeon selalu di kanan dan tombol *Lihat laporan lengkap* rata kanan. |
| S | (2026-10-25) Status depresi hanya dapat diubah profesional di tahap aktif alur. Setelah merujuk ke tahap berikutnya (mis. psikolog internal → psikolog), perujuk tidak dapat mengubahnya lagi walau penugasannya tetap aktif; begitu juga setelah alur selesai dan sebelum alur sampai ke tahapnya (409 `CONSULTATION_STATUS_CHANGED`). Tombol *Ubah status depresi* hanya tampil di tahap aktif. |

## Alur tes (`/tes`)

1. Pengantar: estimasi minimal 5 menit, 2 tahap, saran tempat/cahaya/izin kamera-mikrofon, pemberitahuan tanpa jeda, dan teks persetujuan rekaman. Tombol "Setujui dan mulai" aktif hanya bila nomor WhatsApp orang tua, fakultas, dan prodi sudah diisi di profil, lalu langsung memulai rekaman.
2. Tahap 1 (`VideoView`, rekaman mulai otomatis): consent v0.6 → `POST /videos/sessions` (server memeriksa consent versi terbaru, nomor orang tua, fakultas/prodi) → rekam → unggah. Bila tab tidak aktif atau halaman ditinggalkan, rekaman dibuang dan harus diulang.
3. Tahap 2 (`QuestionnaireView`): `POST /questionnaires/sessions` dengan body `{ videoSessionId }`, lalu isi dan kirim.
4. Saat kuesioner dikirim, dalam satu transaksi: laporan DASS-21, satu `consultation_flows` (berisi `report_id` dan `video_session_id`, `depression_status` dari DASS-21), antrean WhatsApp, dan notifikasi pasien. Setelah itu dosen ditugaskan otomatis.
5. Server menolak dengan `409 TEST_SESSION_EXPIRED` bila kuesioner dimulai atau dikirim lebih dari 60 menit sejak video dimulai, atau bila sesi kuesioner tidak terikat ke rekaman video.

Skrining video (eksperimen, `SCREENING_DATASET_DIR`) tetap menyimpan laporan model, tetapi tidak lagi membuat alur konsultasi. Halaman laporan DASS-21 tetap ada, tetapi hasil tes ditampilkan di laporan video (keputusan J).

## Hasil tes (keputusan I, J, dan K)

- Setelah kuesioner dikirim, pasien dibuka ke laporan video `/hasil/video/:videoSessionId?baru=1`. Laporan video memuat laporan DASS-21 dari tes yang sama (`reportId` dari `consultation_flows`, dimuat lewat endpoint laporan DASS-21 yang sudah ada) dan menautkan ke halaman rinciannya.
- Hasil tes = kelas DASS-21 (`prediction` pada laporan DASS-21). Interpretasi dan rekomendasi laporan mengikuti kelas ini (template `kalbu-video-report-draft-v2`; v2 2026-10-24: rekomendasi sedang-berat ke dosen dulu, tanpa saran langsung ke psikolog). Prediksi model video tidak ditampilkan di laporan maupun daftar hasil; model hanya dipakai untuk memunculkan kontak darurat bila menandai wajib penanganan (selain kata krisis di transkrip).
- `/hasil` (pasien) dan `/pasien/:id/riwayat` (profesional) menampilkan satu baris per tes tanpa tab, dengan satu label hasil; baris membuka laporan video. Penggabungan memakai `videoSessionId` pada laporan DASS-21 (`frontend/src/resultRows.ts`). Catatan pendampingan tetap per laporan DASS-21. (2026-10-24) Di `/pasien/:id/riwayat` tiap tes berupa akordeon (`<details>`); hanya tes terakhir yang terbuka saat halaman dibuka.
- Laporan atau rekaman tanpa pasangan (sebelum tes terpadu, atau kuesioner belum dikirim) tampil sebagai baris sendiri dan membuka laporannya masing-masing.
- (2026-10-23) Laporan video dan DASS-21 bergaya dokumen (`ReportSheet`): kop, identitas pasien, hasil skrining, lalu skor subskala dengan pita kategori. Pita memakai acuan versi skoring aktif (`reportBands`); bila versinya berbeda, tampil meter biasa. Unduh PDF memakai dialog cetak browser dan mencetak A4 bernomor halaman (`@page report`; nomor halaman hanya di Chrome/Edge 131+). Kontak darurat tampil sebagai peringatan di bawah hasil skrining, dengan syarat yang sama seperti sebelumnya.

## Status depresi

- Kolom `consultation_flows.depression_status`: `tidak_depresi`, `ringan`, atau `sedang_berat`. Nilai NULL berarti alur lama sebelum tes terpadu: statusnya tidak bisa diubah dan tidak dikirim ke pimpinan.
- `PATCH /care/consultations/:flowId/depression-status` dengan body `{ depressionStatus, note }` (alasan wajib, 1–5000 karakter): hanya untuk psikolog internal, psikolog, dan psikiater yang punya penugasan aktif (dosen mendapat 403), dan hanya selama alur di tahap mereka (keputusan S; selain itu 409). Update dilakukan bersyarat pada status lama (409 bila ada perubahan bersamaan).
- Setiap perubahan dicatat di `depression_status_changes` (status lama dan baru, alasan, profesional, waktu; di transaksi yang sama dengan perubahannya) dan `audit_logs` (`consultation.depression_status_changed`, metadata `{ from, to }`, tanpa alasan), tampil di Riwayat tes dengan laporan peninjauannya (keputusan O dan P), dan memicu WhatsApp ulang ke orang tua dan pimpinan kampus.

## Penerima WhatsApp

- Orang tua: `patient_profiles.parent_whatsapp`.
- Pimpinan (`campus_leader_contacts`): rektorat menerima semua mahasiswa; dekan untuk `faculty` yang sama; kaprodi untuk `faculty` dan `study_program` yang sama. Pencocokan memakai collation MySQL (tidak membedakan huruf besar-kecil). Pimpinan hanya menerima pesan untuk alur tes terpadu.
- `whatsapp_outbox` menyimpan `recipient` dan snapshot `depression_status`. Isi pesan disusun saat dikirim (`whatsappMessage`); laporan lengkap dicetak worker (keputusan M).
- API admin: `GET /admin/campus-leaders`, `POST /admin/campus-leaders`, `DELETE /admin/campus-leaders/:contactId`.
- Profesional (2026-10-24): `users.whatsapp`, diisi sendiri di halaman Profil (dinormalisasi seperti nomor orang tua; kosong = tidak menerima). Baris outbox `recipient = professional` tanpa alur, dengan `kind`:
  - `new_patient`: dibuat bersama penugasan (`createAssignment`, otomatis maupun oleh admin).
  - `unread_message`: disusun `enqueueUnreadReminders` saat worker polling `GET /whatsapp-outbox/pending` (paling sering 5 menit sekali). Satu pengingat per rentetan pesan yang belum dibaca lebih dari 1 jam; "dibaca" = membuka percakapan (`conversation_members.last_read_at`, diisi saat `GET .../messages` tanpa `before`). Selama percakapan terbuka di aplikasi, polling chat terus memperbarui waktu baca.
  - Isi pesan tanpa nama pasien dan isi chat, hanya ajakan membuka aplikasi (`professionalMessage`).

## Voice note dan video note

- `POST /collaboration/conversations/:conversationId/messages/media`: body mentah `audio/*` atau `video/*`, dibatasi `MEDIA_MAX_UPLOAD_BYTES`.
- `GET /collaboration/conversations/:conversationId/messages/:messageId/media`.
- Hanya anggota percakapan yang bisa mengakses; lainnya 404. Berkas disimpan di storage privat `chat/<conversationId>/`, dan `media_key` tidak pernah dikirim ke klien.
- Tampilan perekaman video note (2026-10-24): di desktop (≥ `lg`) pratinjau kamera tampil sebagai overlay yang menutupi jendela chat (daftar percakapan tetap terlihat); di ponsel & tablet tampil layar penuh. Pratinjau tidak dipotong agar sama dengan yang terekam. Esc atau Batal membuang rekaman; pindah percakapan saat merekam juga membatalkan rekaman agar tidak terkirim ke lawan bicara lain. Voice note tetap tampil di baris composer.

## Migration

`20261022000100-integrated-test-and-campus-leaders.cjs`. Up dan down sudah diuji di MySQL lokal. Down menghapus data kolom baru, jadi lakukan backup sebelum rollback.

`20261024000200-professional-whatsapp-notifications.cjs`: `users.whatsapp`, `conversation_members.last_read_at` (baris lama diisi waktu migrasi agar riwayat chat lama tidak memicu pengingat), dan kolom outbox untuk pesan ke profesional. Up dan down sudah diuji di MySQL lokal (2026-10-24). Down menghapus antrean pesan ke profesional. Jalankan migration ini sebelum backend baru aktif: model `User` membaca `users.whatsapp`, jadi tanpa kolom itu login gagal (500).

`20261024000300-depression-status-changes.cjs`: tabel `depression_status_changes` (perubahan lama dipindahkan dari `audit_logs`, tanpa alasan) dan `whatsapp_outbox.status_change_id`. Up dan down sudah diuji di MySQL lokal (2026-10-24). Down menghapus alasan yang sudah ditulis profesional (riwayat tanpa alasan tetap ada di `audit_logs`), jadi backup dulu. Jalankan sebelum backend baru aktif: tanpa tabel dan kolom ini laporan tes, Riwayat tes, perubahan status, dan worker WhatsApp gagal (500).

## Risiko dan keputusan terbuka

- Status depresi dan skor DASS-21 yang dikirim ke orang tua/pimpinan adalah data kesehatan sensitif. Teks consent v0.6, isi pesan, dan laporan yang dikirim perlu disahkan kampus dan psikolog sebelum rilis.
- Fakultas/prodi berupa teks bebas: salah ketik membuat dekan/kaprodi tidak menerima pesan. Pertimbangkan daftar master bila sering terjadi.
- Kontak pimpinan yang dihapus tetap menerima pesan yang sudah terlanjur antre.
- Alasan perubahan status ditulis bebas oleh profesional, terlihat mahasiswa, dan ikut dikirim ke orang tua/wali dan pimpinan kampus untuk semua tes dengan laporan lengkap, termasuk consent v0.5 yang tidak menyebut catatan ini (keputusan R); dialog mengingatkan profesional. Pedoman isinya (mis. tanpa kutipan transkrip) perlu disepakati dengan psikolog kampus. Alasan tidak bisa diubah setelah disimpan.
- Perubahan status sebelum 2026-10-24 (dipindahkan dari `audit_logs`) tidak punya alasan, jadi laporan peninjauannya tanpa bagian alasan.
- Retensi voice note dan video note belum diatur (mengikuti kebijakan media umum).
- `AGENTS.md` dan `Docs/kalbu-prd.md` masih menyebut laporan DASS-21 dan video terpisah; perlu diselaraskan dengan keputusan J.
