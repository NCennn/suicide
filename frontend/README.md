# Normalisasi nomor telepon

`src/phone.ts` menyediakan `normalizeIndonesianPhone` dan handler
`normalizePhoneOnBlur`. Input telepon yang dapat diedit memakai
`@blur="normalizePhoneOnBlur"`; handler memperbarui nilai dan `v-model`.
Input dinamis pada dialog profil hanya diproses bila bertipe `tel`.

Nomor lokal `0…` dan internasional `+62…` diubah ke digit `62…` hanya bila
hasilnya cocok dengan aturan backend `/^62[1-9][0-9]{7,12}$/` (10–15 digit).
Spasi, tanda hubung, dan tanda kurung diizinkan sesuai parser backend.
Input kosong, belum lengkap, mengandung karakter lain, atau nomor negara lain
tetap utuh untuk validasi; `+0…` tidak diubah menjadi nomor Indonesia.
Normalisasi format tidak memverifikasi kepemilikan atau keaktifan nomor.

Metode API untuk OTP, registrasi, profil, penugasan dosen, pengguna admin, dan
pimpinan kampus menormalisasi field nomor sebelum serialisasi, termasuk saat
submit tanpa blur. Field opsional tetap tidak dikirim bila tidak diberikan;
`null` tetap dipertahankan untuk pengosongan. Payload pemanggil tidak diubah.
Login OTP menormalisasi state sebelum menangkap generasi permintaan agar
perpindahan fokus ke kode tidak mereset OTP.

Validasi terfokus dari root repositori:

```bash
npm run test --workspace frontend -- src/phone.test.ts src/api.test.ts src/views/LoginView.test.ts src/views/ProfileView.test.ts src/components/ProfileCompletionDialog.test.ts
npm run lint --workspace frontend
npm run build --workspace frontend
```

## Gambar publik

Semua gambar di `public/` memakai WebP. Resolusi tetap; logo memakai kompresi
lossless dengan transparansi dan ilustrasi memakai kualitas 85. Sumber PNG/JPEG
sudah dihapus setelah pasangan WebP diverifikasi.

Pemetaan aset responsif (desktop ≥1024 px, tablet ≥768 px, lalu ponsel):

| Area | Desktop | Tablet | Ponsel |
| --- | --- | --- | --- |
| Hero beranda | Hero-ilustration 2.webp | Hero-ilustration 3.webp | Hero-ilustration 1.webp |
| Dashboard | dashboard-illustration-1.webp | dashboard-illustration-2.webp | dashboard-illustration-3.webp |
| Panel chat | wallpaper-chat-3.webp | wallpaper-chat-1.webp | wallpaper-chat-2.webp |

`BrandLogo.vue` memakai `logo-lenntera-transparan.webp`; sampul artikel tetap
memakai `articles/*.webp`. Bagian Video/Tentang dan Artikel/Edukasi di landing page memakai background
putih dengan teks gelap. Dashboard mengisi minimal tinggi viewport dinamis
dikurangi navbar 4rem agar background tidak menyisakan area kosong putih.

Background ilustrasi ditampilkan tanpa overlay putih di luar halaman chat.
Pada halaman Pendamping, section Orang Tua / Wali berada sebelum Profesional.
Card duplikat “Orang Tua (Profil)” dihapus; jika akun orang tua belum tersedia,
tombol section tetap dapat memulai chat dari nomor profil atau mengarahkan
pasien melengkapi nomor orang tua.

## Penanda simulasi laporan video

Objek opsional `simulation` pada laporan penuh dan ringkasan API menampilkan
“Simulasi — bukan hasil klinis” di lembar laporan (termasuk cetak), daftar hasil,
detail pasien, dan riwayat tes. Label kelas tetap berasal dari `results[0]`.
Laporan tanpa objek ini mempertahankan tampilan biasa.

Untuk simulasi, interpretasi, rekomendasi, tips, dan template urgensi otomatis
diganti dengan penjelasan pengujian nonklinis. Peringatan jawaban PHQ-9 nomor 9
tetap ditampilkan. `originalModelReport` disimpan terpisah dalam respons;
probabilitas, confidence, dan threshold model asli tidak disajikan sebagai
confidence simulasi. Frontend tidak menghitung aturan simulasi atau membuat
alur konsultasi/notifikasi; penetapannya dilakukan backend.
