# LENNTERA — Project Refactoring Instructions

## 1. Project Objective

Refactor aplikasi Lenntera yang sudah ada agar sesuai dengan Panduan Pengembang Website Deteksi dan Pendampingan Remaja, versi 5 Desember 2026.

Pertahankan identitas visual, teknologi, dan komponen yang masih relevan. Jangan membangun ulang aplikasi dari nol.

Target pengguna adalah remaja dengan kanker yang memenuhi kriteria penelitian dan telah ditetapkan oleh tim klinis sebagai peserta yang membutuhkan pendampingan.

Aplikasi bukan layanan konseling akademik dan bukan pengganti tenaga kesehatan.

## 2. Mandatory Repository Audit

Sebelum melakukan perubahan:

- Baca seluruh struktur repository.
- Periksa README.md, AGENTS.md, Docs, frontend, backend, migrations, seeders, dan tests.
- Identifikasi seluruh ketergantungan terhadap sistem akademik.
- Dokumentasikan workflow aplikasi saat ini dalam `Docs/AS_IS_WORKFLOW.md`.
- Buat perbandingan fitur dengan panduan penelitian dalam `Docs/GAP_ANALYSIS.md`.
- Dokumentasikan usulan perubahan dalam `Docs/TO_BE_WORKFLOW.md`.
- Jangan mengklaim fitur sudah berfungsi apabila belum diuji.

## 3. Technology Stack

Pertahankan teknologi yang sudah digunakan:

- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Tailwind CSS
- Node.js
- Express.js
- Sequelize ORM
- MySQL/MariaDB

Jangan mengganti framework atau database tanpa alasan teknis dan persetujuan pemilik proyek.

Periksa konflik dokumentasi deployment antara AGENTS.md dan infrastruktur deployment yang sudah tersedia. Jangan menghapus konfigurasi deployment sebelum target hosting dikonfirmasi.

## 4. Terminology Refactoring

Sesuaikan terminologi pada seluruh antarmuka aplikasi.

| Existing | Replacement |
|---|---|
| Pasien | Remaja |
| Mahasiswa | Remaja |
| Dashboard Pasien | Dashboard Remaja |
| Data Pasien | Data Remaja |
| NIM | ID Peserta |
| Konseling Akademik | Pendampingan Psikologis |
| Dosen | Hapus |
| Kampus | Hapus dari konteks layanan |
| Fakultas | Hapus |
| Program Studi | Hapus |
| Pimpinan Kampus | Hapus |

Periksa perubahan pada frontend, backend, API, validation schema, route, database, notification template, localization, dan dokumentasi.

Jangan melakukan global search-and-replace tanpa memahami fungsi setiap identifier.

Identifier internal lama seperti `patient` dan `kalbu` boleh dipertahankan sementara untuk kompatibilitas sampai migration plan disetujui.

## 5. Remove Academic Dependencies

Audit komponen berikut:

- `backend/src/models/campusLeaderContact.ts`
- `backend/src/services/consultationFlowService.ts`
- `backend/src/models/consultationFlow.ts`
- `backend/seeders/20261026000100-baturaja-lecturers.cjs`
- `frontend/src/router.ts`
- `frontend/src/roleLabels.ts`

Identifikasi seluruh referensi lecturer, studentId, campus leader, dan fitur akademik lainnya.

Hilangkan akses akademik dari antarmuka layanan.

Jangan langsung menghapus tabel, kolom, foreign key, atau data historis. Buat migration plan yang aman dan dokumentasikan dampaknya.

## 6. User Roles and Authorization

Sesuaikan role berdasarkan panduan penelitian:

| Role | Responsibility |
|---|---|
| Remaja | Mengakses layanan miliknya |
| Orang tua/wali | Persetujuan dan komunikasi |
| Psikolog/perawat jiwa | Pendampingan profesional |
| Psikiater | Menangani kasus yang dirujuk |
| Admin konten | Mengelola konten tervalidasi |
| Peneliti | Mengakses data penelitian anonim |
| Admin sistem | Mengelola infrastruktur |

Terapkan prinsip least privilege dan deny-by-default.

Pastikan setiap endpoint memverifikasi identitas, role, dan kepemilikan data di backend.

Admin sistem tidak otomatis memiliki akses terhadap percakapan, rekaman, atau data klinis remaja.

## 7. Registration and Consent

Audit sistem registrasi yang tersedia.

Rancang mekanisme pendaftaran yang sesuai dengan kriteria peserta penelitian. Mekanisme undangan peserta dapat diajukan sebagai opsi kepada tim peneliti.

Sediakan pengelolaan persetujuan yang mencakup:

- Persetujuan remaja.
- Persetujuan orang tua/wali.
- Persetujuan penggunaan data penelitian.
- Persetujuan perekaman.
- Persetujuan penggunaan data untuk pelatihan model.
- Persetujuan komunikasi dan notifikasi.
- Pencabutan persetujuan.
- Versioning dokumen persetujuan.
- Timestamp dan audit trail.

Seluruh aturan persetujuan final harus dikonfirmasi kepada tim penelitian.

## 8. Research Module Mapping

Gunakan daftar berikut sebagai referensi audit kebutuhan.

| Module | Description |
|---|---|
| M1 | Akun dan persetujuan |
| M2 | Skrining awal dan berkala |
| M2b | AI 1 — Analisis pendukung |
| M3 | Check-in harian |
| M4 | AI 2 — Chat pendamping |
| M5 | Materi edukasi |
| M6 | Rencana keselamatan bersama klinisi |
| M7 | Dasbor klinisi |
| M8 | Portal orang tua |
| M9 | Sesi konselor |
| M10 | Pengelolaan konten |
| M11 | Data penelitian |
| M12 | Video rekaman |

Untuk setiap modul, dokumentasikan:

- Existing implementation.
- Missing requirements.
- Dependencies.
- Security considerations.
- Acceptance criteria.
- Clinical approval requirements.
- Implementation status.

Jangan menganggap modul selesai hanya karena halaman frontend sudah tersedia.

## 9. AI Architecture and Clinical Safety

Panduan penelitian membedakan AI 1 sebagai komponen analisis pendukung dan AI 2 sebagai komponen pendampingan.

Audit model, adapter, inference pipeline, dan integrasi AI yang sudah tersedia.

Jangan mengarang kemampuan model, akurasi, hasil validasi, atau aturan keputusan klinis.

Analisis ekspresi wajah tidak boleh dianggap sebagai bukti tunggal kondisi kesehatan mental.

Untuk tahap pengembangan ini:

- Gunakan mock data non-klinis.
- Pisahkan komponen eksperimental dari layanan produksi.
- Dokumentasikan kebutuhan integrasi AI.
- Jangan mengaktifkan klasifikasi klinis otomatis.
- Jangan membuat chatbot kesehatan mental otonom untuk peserta sebenarnya.
- Jangan menentukan sendiri pertanyaan klinis, ambang skor, respons krisis, atau keputusan rujukan.
- Serahkan validasi klinis kepada psikolog, perawat jiwa, dan psikiater.

Seluruh fitur klinis harus tetap nonaktif sampai protokol, validasi, pengawasan profesional, dan persetujuan etik tersedia.

## 10. User Interface and Experience

Pertahankan identitas visual Lenntera.

Gunakan desain:

- Modern.
- Minimalis.
- Mobile-first.
- Responsif.
- Aksesibel.
- Tenang dan tidak mengintimidasi.
- Konsisten antarhalaman.
- Sesuai kebutuhan pengguna remaja.

Hindari menampilkan label klinis atau skor risiko kepada remaja tanpa persetujuan tim klinis.

Pastikan seluruh halaman memiliki loading state, empty state, error state, dan feedback yang jelas.

Gunakan komponen reusable.

## 11. Dashboard Structure

### Remaja

- Beranda.
- Check-in harian.
- Materi edukasi.
- Video edukasi.
- Komunikasi dengan psikolog.
- Komunikasi dengan orang tua.
- Jadwal konsultasi.
- Profil dan persetujuan.

### Orang Tua

- Beranda.
- Ringkasan aktivitas.
- Komunikasi dengan remaja.
- Komunikasi dengan psikolog.
- Materi pendampingan.
- Pengelolaan persetujuan.

### Klinisi

- Ringkasan.
- Daftar remaja sesuai penugasan.
- Jadwal konsultasi.
- Komunikasi.
- Dokumentasi klinis.
- Riwayat aktivitas.

### Admin Sistem

- Ringkasan sistem.
- Manajemen akun.
- Manajemen hak akses.
- Status layanan.
- Audit log.
- Konfigurasi teknis.

### Admin Konten

- Materi edukasi.
- Video edukasi.
- Draft konten.
- Status validasi.
- Riwayat versi.

### Peneliti

- Ringkasan penelitian.
- Dataset anonim.
- Ekspor data yang telah disetujui.

### Psikiater

- Daftar penugasan.
- Dokumentasi konsultasi.
- Riwayat tindak lanjut profesional.

Struktur menu merupakan usulan dan harus disesuaikan dengan hasil review tim peneliti.

## 12. Database Refactoring

Pertahankan MySQL/MariaDB dan Sequelize.

Persyaratan:

- Gunakan migration resmi.
- Jangan menggunakan destructive migration tanpa persetujuan.
- Pertahankan integritas foreign key.
- Buat backup sebelum migration.
- Gunakan transaksi untuk perubahan data penting.
- Jangan menggunakan `sequelize.sync({ alter: true })` pada produksi.
- Uji migration menggunakan database staging.
- Dokumentasikan rollback plan.
- Jangan menggunakan data remaja sebenarnya untuk development.

## 13. Security and Privacy

Perlakukan seluruh data kesehatan remaja sebagai data sensitif.

Audit dan terapkan:

- Authentication.
- Role-based access control.
- Object-level authorization.
- Enkripsi data.
- HTTPS.
- Private media storage.
- Rate limiting.
- Input validation.
- Secure session management.
- Audit logging.
- Two-factor authentication untuk role yang memerlukan.
- Backup dan recovery.
- Data retention.
- Penghapusan data terkontrol.

Jangan menyimpan password, token, isi percakapan, rekaman, atau jawaban kuesioner dalam application log.

Jangan mengirim data kesehatan remaja ke layanan AI eksternal tanpa persetujuan dan kajian keamanan yang sesuai.

## 14. Implementation Phases

### Phase 1 — Repository Audit

Dokumentasikan seluruh fitur, role, route, API, database, dan workflow aplikasi saat ini.

### Phase 2 — Academic Refactoring

Hilangkan terminologi dan akses akademik dari layanan. Pertahankan kompatibilitas data lama.

### Phase 3 — Authentication and Authorization

Sesuaikan role, hak akses, dan pembatasan data antar pengguna.

### Phase 4 — Consent and Privacy

Perbaiki pengelolaan persetujuan, penyimpanan data, audit log, dan keamanan.

### Phase 5 — Dashboard and UI

Sesuaikan dashboard setiap role dengan kebutuhan penelitian.

### Phase 6 — Research Infrastructure

Siapkan pengelolaan konten, versioning, dokumentasi penelitian, dan fasilitas pengujian menggunakan data sintetis non-klinis.

### Phase 7 — Clinical Review

Dokumentasikan kebutuhan modul klinis dan AI untuk ditinjau tim profesional. Jangan mengaktifkan fitur klinis sebelum mendapatkan persetujuan.

### Phase 8 — Testing and Documentation

Jalankan pengujian, perbaiki regresi, dan dokumentasikan hasil aktual.

## 15. Required Documentation

Buat atau perbarui:

```text
Docs/
├── AS_IS_WORKFLOW.md
├── TO_BE_WORKFLOW.md
├── GAP_ANALYSIS.md
├── SYSTEM_ARCHITECTURE.md
├── ROLE_PERMISSION_MATRIX.md
├── DATABASE_MIGRATION_PLAN.md
├── SECURITY_AUDIT.md
├── CLINICAL_REVIEW_REQUIRED.md
├── TEST_REPORT.md
└── CHANGELOG.md
```

Gunakan Mermaid untuk mendokumentasikan workflow dan arsitektur.

Pisahkan kondisi aplikasi saat ini dari rancangan yang belum diimplementasikan.

## 16. Definition of Done

Setiap perubahan harus memenuhi kriteria berikut:

- Tidak merusak fitur lama yang masih relevan.
- Tidak meninggalkan akses akademik aktif.
- Tidak menyebabkan kebocoran data.
- Tidak menghapus data tanpa persetujuan.
- Tidak menghasilkan error TypeScript baru.
- Build dan lint berhasil dijalankan.
- Pengujian relevan dijalankan.
- Dokumentasi diperbarui.
- Keputusan yang belum disetujui dicatat.
- Fitur klinis eksperimental tetap nonaktif.

## 17. Final Instructions for Coding Agent

Act as a senior full-stack software engineer, software architect, UI/UX engineer, and security reviewer.

Read the repository and research requirements before making changes.

Work incrementally. Do not rewrite the entire application. Do not introduce unnecessary dependencies.

Start with Phase 1 only.

Produce the existing workflow, gap analysis, affected file inventory, and implementation plan. Wait for project owner approval before proceeding with code modifications.

After each approved phase, report:

1. Completed changes.
2. Modified files.
3. Database impact.
4. Actual test results.
5. Remaining issues.
6. Security considerations.
7. Decisions requiring approval.

Never fabricate test results or clinical validation.

The primary objective is to align Lenntera with the research requirements while preserving existing functionality, maintainability, privacy, and participant safety.