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

## Versi `kalbu-v1` (dari web lama)
Pemilik proyek menyatakan redaksi 21 butir, label jawaban (Tidak pernah, Kadang-kadang, Sering, Hampir selalu), dan tabel kategori web lama kalbu.my.id sudah disetujui (2026-10-12). Semuanya ada di `backend/seeders/20261012000100-dass21-kalbu-v1.cjs` dan disimpan di `scoring_config`; label kategori dihitung server dari konfigurasi tersebut, bukan dari kode.

**Mapping dan skoring (diambil dari data web lama 2026-10-13):** web lama memetakan butir per *nomor* seperti DASS-21 standar (Depresi 3,5,10,13,16,17,21; Kecemasan 2,4,7,9,15,19,20; Stres 1,6,8,11,12,14,18), skor = jumlah × 2. Diverifikasi: jawaban hasil lama menghasilkan skor yang sama (16/22/24).

**Perlu ditinjau psikolog:** karena redaksi web lama tidak berurutan standar, beberapa butir dihitung ke subskala yang tidak sesuai isinya, misalnya butir 8 "tidak punya harapan untuk masa depan" (Stres), 12 "hidup tidak berarti" (Stres), 17 "jantung berdebar-debar" (Depresi), 19 "hidup saya tidak berarti" (Kecemasan). Butir 12 dan 19 juga hampir identik. Versi `kalbu-v1` sengaja meniru web lama apa adanya.
