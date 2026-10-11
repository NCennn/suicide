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

## Database dan deployment
Metadata sesi/laporan disimpan di MySQL/MariaDB melalui Sequelize. Setiap tabel baru wajib memiliki `id INT PRIMARY KEY AUTO_INCREMENT`; tipe foreign key harus kompatibel dengan primary key yang dirujuk. Inferensi demo di browser mengurangi kebutuhan proses AI di shared hosting. Jangan mengasumsikan shared hosting mampu menjalankan inferensi berat/worker persisten. Hailo produksi memerlukan perangkat atau layanan terpisah. Tanpa Docker.

## Kriteria penerimaan
Preview dan satu rekaman panjang berfungsi; pertanyaan berganti; error ditangani; laporan dinyatakan sukses setelah tersimpan; video tidak dihapus sebelum verifikasi; laporan video terpisah dari DASS-21; akses laporan diuji.

## Keputusan terbuka
Format model, kelas output, preprocessing, metrik evaluasi, target Hailo, format laporan, dan retensi.
