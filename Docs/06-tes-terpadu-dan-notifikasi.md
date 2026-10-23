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

## Alur tes (`/tes`)

1. Pengantar: estimasi minimal 5 menit, 2 tahap, saran tempat/cahaya/izin kamera-mikrofon, pemberitahuan tanpa jeda, dan teks persetujuan rekaman. Tombol "Setujui dan mulai" aktif hanya bila nomor WhatsApp orang tua, fakultas, dan prodi sudah diisi di profil, lalu langsung memulai rekaman.
2. Tahap 1 (`VideoView`, rekaman mulai otomatis): consent v0.4 → `POST /videos/sessions` (server memeriksa consent versi terbaru, nomor orang tua, fakultas/prodi) → rekam → unggah. Bila tab tidak aktif atau halaman ditinggalkan, rekaman dibuang dan harus diulang.
3. Tahap 2 (`QuestionnaireView`): `POST /questionnaires/sessions` dengan body `{ videoSessionId }`, lalu isi dan kirim.
4. Saat kuesioner dikirim, dalam satu transaksi: laporan DASS-21, satu `consultation_flows` (berisi `report_id` dan `video_session_id`, `depression_status` dari DASS-21), antrean WhatsApp, dan notifikasi pasien. Setelah itu dosen ditugaskan otomatis.
5. Server menolak dengan `409 TEST_SESSION_EXPIRED` bila kuesioner dimulai atau dikirim lebih dari 60 menit sejak video dimulai, atau bila sesi kuesioner tidak terikat ke rekaman video.

Skrining video (eksperimen, `SCREENING_DATASET_DIR`) tetap menyimpan laporan model, tetapi tidak lagi membuat alur konsultasi. Halaman laporan DASS-21 tetap ada, tetapi hasil tes ditampilkan di laporan video (keputusan J).

## Hasil tes (keputusan I, J, dan K)

- Setelah kuesioner dikirim, pasien dibuka ke laporan video `/hasil/video/:videoSessionId?baru=1`. Laporan video memuat laporan DASS-21 dari tes yang sama (`reportId` dari `consultation_flows`, dimuat lewat endpoint laporan DASS-21 yang sudah ada) dan menautkan ke halaman rinciannya.
- Hasil tes = kelas DASS-21 (`prediction` pada laporan DASS-21). Interpretasi dan rekomendasi laporan mengikuti kelas ini (template `kalbu-video-report-draft-v1`). Prediksi model video tidak ditampilkan di laporan maupun daftar hasil; model hanya dipakai untuk memunculkan kontak darurat bila menandai wajib penanganan (selain kata krisis di transkrip).
- `/hasil` (pasien) dan `/pasien/:id/riwayat` (profesional) menampilkan satu baris per tes tanpa tab, dengan satu label hasil; baris membuka laporan video. Penggabungan memakai `videoSessionId` pada laporan DASS-21 (`frontend/src/resultRows.ts`). Catatan pendampingan tetap per laporan DASS-21.
- Laporan atau rekaman tanpa pasangan (sebelum tes terpadu, atau kuesioner belum dikirim) tampil sebagai baris sendiri dan membuka laporannya masing-masing.
- (2026-10-23) Laporan video dan DASS-21 bergaya dokumen (`ReportSheet`): kop, identitas pasien, hasil skrining, lalu skor subskala dengan pita kategori. Pita memakai acuan versi skoring aktif (`reportBands`); bila versinya berbeda, tampil meter biasa. Unduh PDF memakai dialog cetak browser dan mencetak A4 bernomor halaman (`@page report`; nomor halaman hanya di Chrome/Edge 131+). Kontak darurat tampil sebagai peringatan di bawah hasil skrining, dengan syarat yang sama seperti sebelumnya.

## Status depresi

- Kolom `consultation_flows.depression_status`: `tidak_depresi`, `ringan`, atau `sedang_berat`. Nilai NULL berarti alur lama sebelum tes terpadu: statusnya tidak bisa diubah dan tidak dikirim ke pimpinan.
- `PATCH /care/consultations/:flowId/depression-status` dengan body `{ depressionStatus }`: hanya untuk psikolog internal, psikolog, dan psikiater yang punya penugasan aktif (dosen mendapat 403). Update dilakukan bersyarat pada status lama (409 bila ada perubahan bersamaan).
- Setiap perubahan dicatat di `audit_logs` (`consultation.depression_status_changed`, metadata `{ from, to }`) dan memicu WhatsApp ulang ke orang tua dan pimpinan kampus.

## Penerima WhatsApp

- Orang tua: `patient_profiles.parent_whatsapp`.
- Pimpinan (`campus_leader_contacts`): rektorat menerima semua mahasiswa; dekan untuk `faculty` yang sama; kaprodi untuk `faculty` dan `study_program` yang sama. Pencocokan memakai collation MySQL (tidak membedakan huruf besar-kecil). Pimpinan hanya menerima pesan untuk alur tes terpadu.
- `whatsapp_outbox` menyimpan `recipient` dan snapshot `depression_status`. Isi pesan disusun saat dikirim (`whatsappMessage`). Worker WhatsApp tidak berubah.
- API admin: `GET /admin/campus-leaders`, `POST /admin/campus-leaders`, `DELETE /admin/campus-leaders/:contactId`.

## Voice note dan video note

- `POST /collaboration/conversations/:conversationId/messages/media`: body mentah `audio/*` atau `video/*`, dibatasi `MEDIA_MAX_UPLOAD_BYTES`.
- `GET /collaboration/conversations/:conversationId/messages/:messageId/media`.
- Hanya anggota percakapan yang bisa mengakses; lainnya 404. Berkas disimpan di storage privat `chat/<conversationId>/`, dan `media_key` tidak pernah dikirim ke klien.
- Tampilan perekaman video note (2026-10-24): di desktop (≥ `lg`) pratinjau kamera tampil sebagai overlay yang menutupi jendela chat (daftar percakapan tetap terlihat); di ponsel & tablet tampil layar penuh. Pratinjau tidak dipotong agar sama dengan yang terekam. Esc atau Batal membuang rekaman; pindah percakapan saat merekam juga membatalkan rekaman agar tidak terkirim ke lawan bicara lain. Voice note tetap tampil di baris composer.

## Migration

`20261022000100-integrated-test-and-campus-leaders.cjs`. Up dan down sudah diuji di MySQL lokal. Down menghapus data kolom baru, jadi lakukan backup sebelum rollback.

## Risiko dan keputusan terbuka

- Status depresi yang dikirim ke orang tua/pimpinan adalah data kesehatan sensitif. Teks consent v0.4 dan isi pesan perlu disahkan kampus dan psikolog sebelum rilis.
- Fakultas/prodi berupa teks bebas: salah ketik membuat dekan/kaprodi tidak menerima pesan. Pertimbangkan daftar master bila sering terjadi.
- Kontak pimpinan yang dihapus tetap menerima pesan yang sudah terlanjur antre.
- Riwayat perubahan status hanya tersedia di `audit_logs`, belum ada tampilannya di UI.
- Retensi voice note dan video note belum diatur (mengikuti kebijakan media umum).
- `AGENTS.md` dan `Docs/kalbu-prd.md` masih menyebut laporan DASS-21 dan video terpisah; perlu diselaraskan dengan keputusan J.
