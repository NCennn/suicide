# Tahap 4 — Chat, Penugasan, dan Dashboard

## Tujuan
Membangun chat real-time, media, assignment, notifikasi, dan dashboard sesuai peran.

## Pekerjaan
1. Model conversations, members, messages, media assets, assignments, notifications.
2. Chat teks dengan pagination dan status pengiriman.
3. Voice note/rekaman kamera di storage privat.
4. Simpan pesan sebelum broadcast; tangani reconnect, pesan terlewat, dan duplikasi.
5. Dashboard per peran dengan akses sesuai kewenangan, dibuat menggunakan Vue 3 + Tailwind CSS dengan tampilan clean, modern, responsif, navigasi konsisten, serta state loading/empty/error yang jelas.
6. Assignment dapat dikonfigurasi; aturan kategori harus disahkan sebelum menjadi kebijakan final.

## Database dan deployment cPanel
Data percakapan/metadata media disimpan di MySQL/MariaDB melalui Sequelize. Setiap tabel baru wajib memiliki `id INT PRIMARY KEY AUTO_INCREMENT`; tipe foreign key harus kompatibel dengan primary key yang dirujuk. Verifikasi dukungan WebSocket persisten dan Socket.IO di balik proxy. Jika tidak didukung, dokumentasikan layanan real-time eksternal atau hosting lain. Verifikasi batas upload dan storage privat sebelum mengaktifkan media. Tanpa Docker.

## Keamanan
Validasi ukuran/tipe file; jangan simpan media di `public_html/`; gunakan endpoint terotorisasi atau signed URL singkat; cek keanggotaan percakapan untuk riwayat, pesan, dan media; jangan log isi chat/media.

## Kriteria penerimaan
Pesan tersimpan dan diterima anggota yang berhak; akses lintas percakapan ditolak; reconnect tidak menyebabkan duplikasi tampak; media terlindungi; dashboard mematuhi RBAC/assignment; test socket/media lulus.
