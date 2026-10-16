# Tahap 3 — Rekaman Video dan Inferensi AI

## Tujuan
Membangun preview kamera, satu video panjang dengan pertanyaan bergantian, adapter MobileNet, dan laporan deteksi.

## Alur
1. Verifikasi consent dan jelaskan tujuan/retensi.
2. Minta izin kamera dan tampilkan preview dengan UI Vue 3 + Tailwind CSS yang clean, modern, responsif, dan jelas saat meminta izin maupun saat terjadi error.
3. Satu tombol Record memulai satu rekaman panjang.
4. Tampilkan pertanyaan bergantian tanpa memecah rekaman.
5. Tangani izin ditolak, perangkat hilang, rekaman gagal, dan tab tidak aktif.
6. Jalankan inferensi browser hanya jika format model kompatibel.
7. Simpan dan verifikasi laporan sebelum menghapus video sementara.

## Implementasi
Pisahkan `InferenceAdapter`, browser adapter, adapter layanan/perangkat Hailo, dan mock adapter. Mock hanya untuk development/test. Jangan mengarang label, threshold, preprocessing, dataset, akurasi, atau format laporan.

## Pertanyaan bergantian (2026-10-16)
Daftar pertanyaan ada di `frontend/src/videoQuestions.ts` (versi `kalbu-video-questions-v1`, 6 pertanyaan dari pemilik proyek). Selama rekaman, pertanyaan tampil satu per satu; setiap pergantian disimpan di `video_sessions.question_timeline` (`[{index, shownAtMs}]`, ms sejak rekaman mulai) beserta `question_set_version` (migration `20261016000100`). Mengubah teks/urutan pertanyaan wajib menaikkan versi.
Pertanyaan 6 (pikiran menyakiti diri) menampilkan info bantuan (112, layanan kesehatan jiwa Kemenkes 119 ekstensi 8). **Belum ada protokol tindak lanjut** bila jawaban mengindikasikan risiko — wajib ditetapkan psikolog sebelum rilis.

## Database dan deployment
Metadata sesi/laporan disimpan di MySQL/MariaDB melalui Sequelize. Setiap tabel baru wajib memiliki `id INT PRIMARY KEY AUTO_INCREMENT`; tipe foreign key harus kompatibel dengan primary key yang dirujuk. Inferensi demo di browser mengurangi kebutuhan proses AI di shared hosting. Jangan mengasumsikan shared hosting mampu menjalankan inferensi berat/worker persisten. Hailo produksi memerlukan perangkat atau layanan terpisah. Tanpa Docker.

## Kriteria penerimaan
Preview dan satu rekaman panjang berfungsi; pertanyaan berganti; error ditangani; laporan dinyatakan sukses setelah tersimpan; video tidak dihapus sebelum verifikasi; laporan video terpisah dari DASS-21; akses laporan diuji.

## Keputusan terbuka
Format model, kelas output, preprocessing, metrik evaluasi, target Hailo, format laporan, dan retensi. Protokol tindak lanjut jawaban risiko (pertanyaan 6). Consent riset (penggunaan video + DASS-21 untuk pengembangan model).
