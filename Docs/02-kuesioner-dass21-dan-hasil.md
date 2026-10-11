# Tahap 2 — Kuesioner DASS-21 dan Hasil

## Tujuan
Membangun consent, kuesioner DASS-21, penyimpanan jawaban, skoring tervalidasi, dan laporan terpisah dari laporan video.

## Pekerjaan
1. Simpan versi instrumen dan pertanyaan.
2. Rekam versi consent, waktu, status, dan subjek.
3. Buat UI 21 pertanyaan dengan Vue 3 + Tailwind CSS: navigasi, progres, validasi, dan konfirmasi submit. Jaga tampilan clean, modern, responsif, mudah dibaca, dan aksesibel; sediakan state loading/error serta jangan mengandalkan warna saja untuk menyampaikan status.
4. Simpan sesi dan jawaban secara transaksional.
5. Buat service skoring terpisah dengan test vector yang disahkan.
6. Tampilkan riwayat/laporan pasien; akses profesional sesuai assignment.
7. Catat akses sensitif di audit log.

## Database/API
Pertimbangkan `questionnaire_versions`, `questionnaire_questions`, `questionnaire_sessions`, `questionnaire_answers`, `questionnaire_reports`, `consents`, `audit_logs`. Setiap tabel baru wajib memiliki `id INT PRIMARY KEY AUTO_INCREMENT`; foreign key harus cocok dengan tipe kolom yang dirujuk. Gunakan `/api/v1`, validasi server-side, constraint, transaksi, dan object-level authorization. Sequelize menggunakan MySQL dialect dan migrations.

## phpMyAdmin dan migrations
Gunakan phpMyAdmin untuk menginspeksi tabel, menjalankan SQL yang telah ditinjau, atau mengimpor skema pada lingkungan yang sesuai. Untuk perubahan skema aplikasi yang berulang, utamakan Sequelize migrations agar perubahan dapat dilacak. Jangan menjalankan migration destruktif otomatis saat startup.

## Keamanan dan penerimaan
Jangan log jawaban sensitif. Pasien hanya melihat laporan sendiri. Skor cocok dengan test vector yang disahkan. Consent tercatat; laporan terpisah dari video; akses lintas pasien ditolak. DASS-21 adalah skrining, bukan diagnosis.

## Keputusan terbuka
Versi/terjemahan instrumen, wording, pilihan jawaban, skoring, kategori, dan teks interpretasi harus disahkan, bukan dikarang.
