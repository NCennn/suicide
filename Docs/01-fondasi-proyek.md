# Tahap 1 — Fondasi Proyek

## Tujuan
Membangun struktur, auth, RBAC, konfigurasi, database MySQL/MariaDB, dan kerangka UI.

## Stack
Vue 3 + TypeScript + Vite + Vue Router + Pinia + Tailwind CSS; Express.js/TypeScript; MySQL/MariaDB; Sequelize dengan `dialect: "mysql"` dan driver `mysql2`. Jangan menambahkan Dockerfile, Docker Compose, atau PostgreSQL.

## Pekerjaan
1. Siapkan `frontend/`, `backend/`, skrip dev/build/test, lint, README.
2. Sediakan `.env.example` tanpa secret dan validasi konfigurasi.
3. Buat database dan user di cPanel → MySQL Databases; gunakan phpMyAdmin untuk inspeksi/import SQL.
4. Konfigurasi Sequelize MySQL; gunakan migrations/seeders, foreign keys, constraint, indeks, transaksi, dan `utf8mb4` bila didukung.
5. Jangan gunakan `sequelize.sync({ alter: true })` di produksi.
6. Implementasikan auth Argon2id, validasi, error handling, RBAC `patient`, `lecturer`, `psychologist`, `admin`, dan object-level authorization.
7. Siapkan frontend Vue 3 + TypeScript + Vite; integrasikan Tailwind CSS sesuai versi yang kompatibel dengan proyek, Vue Router, dan Pinia. Buat route guard.
8. Bangun UI clean dan modern: layout konsisten, tipografi mudah dibaca, ruang kosong cukup, hierarki visual jelas, komponen reusable, desain responsif untuk mobile/desktop, state loading/empty/error, serta fokus keyboard dan kontras warna memadai.
9. Terapkan aturan primary key untuk setiap tabel baru (lihat bagian aturan skema database di bawah).
10. Tambahkan health check, log tanpa data sensitif, CORS terbatas, security headers, rate limiting.

## Aturan skema database untuk tabel baru

Setiap tabel baru wajib memiliki kolom `id` sebagai **primary key**, bertipe `INT` dan menggunakan **AUTO_INCREMENT**. Pola dasar Sequelize:

```ts
id: {
  type: DataTypes.INTEGER,
  primaryKey: true,
  autoIncrement: true,
  allowNull: false,
}
```

- Definisikan kolom melalui Sequelize migration; jangan hanya mengubah database secara manual.
- Foreign key yang menunjuk ke `id` harus menggunakan tipe yang kompatibel dengan tipe kolom yang dirujuk.
- Tambahkan foreign key, indeks, `NOT NULL`, `UNIQUE`, dan constraint lain sesuai kebutuhan relasi dan aturan data.
- Jika tabel/relasi lama menggunakan UUID atau tipe ID lain, jangan mengubahnya secara ad hoc. Rencanakan migrasi data dan foreign key secara terpisah, uji di staging, backup terlebih dahulu, dan dokumentasikan dampaknya.
- Gunakan `sequelize-cli db:migrate` untuk menerapkan perubahan skema yang telah ditinjau. Jangan gunakan `sequelize.sync({ alter: true })` di produksi.

## Deployment cPanel tanpa Docker
Frontend dibuild sebagai aset statis. Backend dijalankan melalui Setup Node.js App. Kredensial database disimpan di environment variables server, bukan di frontend atau repository. Pastikan database/user cPanel dan hak aksesnya benar.

## Kriteria penerimaan
Setup lokal terdokumentasi; migrations dapat dijalankan; koneksi MySQL/MariaDB berhasil; login dan RBAC berfungsi; akses tidak sah ditolak; build/lint/test lulus; tidak ada secret di repo.
