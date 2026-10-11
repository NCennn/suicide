# Kalbu --- Design System

> Panduan visual untuk menjaga konsistensi antarmuka Kalbu. Gunakan
> dokumen ini sebagai acuan saat membuat atau memperbarui halaman,
> komponen, dan elemen UI.

## 1. Prinsip Desain

-   **Clean dan modern:** utamakan tata letak yang rapi, ruang kosong
    yang cukup, dan hierarki visual yang jelas.
-   **Mudah diakses:** pastikan kontras teks memadai, status tidak
    dibedakan melalui warna saja, dan kontrol interaktif memiliki label
    yang jelas.
-   **Konsisten:** gunakan token warna, tipografi, radius, spacing, dan
    ikon yang ditentukan dalam dokumen ini.
-   **Responsif:** desain harus berfungsi dengan baik pada ponsel,
    tablet, dan desktop.
-   **Berorientasi pengguna:** tampilkan informasi secara bertahap dan
    hindari dekorasi yang tidak membantu pemahaman.

## 2. Teknologi UI

-   **Frontend:** Vue.js.
-   **Styling:** Tailwind CSS.
-   **Icon:** Remix Icon.
-   Implementasikan nilai desain melalui konfigurasi/theme token
    Tailwind atau CSS custom properties agar mudah digunakan ulang.
-   Hindari menuliskan warna, ukuran teks, atau gaya yang sama berulang
    kali sebagai nilai arbitrer jika token yang sesuai sudah tersedia.

## 3. Color Guide

Gunakan warna primer untuk aksi utama dan elemen merek, warna sekunder
untuk penekanan tambahan, warna netral untuk struktur dan teks, serta
warna aksen untuk status.

### 3.1 Primary Color --- Purple

Warna utama Kalbu. Gunakan untuk tombol utama, tautan penting, indikator
aktif, fokus, dan elemen identitas merek.

  Token           Hex         Penggunaan
  --------------- ----------- --------------------------------
  Primary Light   `#FBF4FF`   Latar ungu sangat lembut
  Primary 100     `#F5E6FF`   Latar hover lembut
  Primary 200     `#ECD0FF`   Border atau permukaan berwarna
  Primary 300     `#DEACFF`   Dekorasi dan variasi lembut
  Primary 400     `#C977FF`   Aksen ungu terang
  Primary 500     `#B544FF`   Aksen kuat
  Primary 600     `#A31FFF`   Aksi dan elemen interaktif
  Primary         `#9916EF`   Warna primer utama
  Primary 800     `#7712B7`   Keadaan aktif/tekan
  Primary 900     `#621093`   Ungu gelap
  Primary 950     `#44006E`   Kontras tinggi pada palet ungu

### 3.2 Secondary Color --- Red / Pink

Gunakan secukupnya untuk penekanan sekunder. Jangan gunakan warna
sekunder sebagai pengganti warna status bahaya jika konteksnya bukan
kesalahan atau tindakan destruktif.

  Token             Hex         Penggunaan
  ----------------- ----------- ---------------------------------
  Secondary Light   `#FFF2F2`   Latar merah muda lembut
  Secondary 100     `#FFE1E1`   Latar hover lembut
  Secondary 200     `#FFC8C8`   Border atau permukaan
  Secondary 300     `#FF8B8B`   Aksen lembut
  Secondary 400     `#FD6C6C`   Aksen sedang
  Secondary         `#F53E3E`   Warna sekunder utama
  Secondary 600     `#E22020`   Penekanan kuat
  Secondary 700     `#BE1717`   Keadaan aktif
  Secondary 800     `#9D1717`   Merah gelap
  Secondary 900     `#821A1A`   Merah sangat gelap
  Secondary 950     `#470808`   Kontras tinggi pada palet merah

### 3.3 Neutral Color --- Gray

Palet netral membentuk struktur utama antarmuka. Gunakan warna yang
lebih gelap untuk teks dan warna terang untuk latar atau pembatas.

  Token           Hex         Penggunaan
  --------------- ----------- -------------------------------------------
  Neutral Light   `#F6F6F6`   Latar permukaan terang
  Neutral 100     `#E7E7E7`   Border lembut
  Neutral 200     `#D1D1D1`   Divider
  Neutral 300     `#B0B0B0`   Border sedang
  Neutral 400     `#888888`   Teks sekunder dengan kontras yang memadai
  Neutral 500     `#6D6D6D`   Teks sekunder
  Neutral 600     `#5D5D5D`   Teks pendukung gelap
  Neutral 700     `#4F4F4F`   Teks kuat
  Neutral 800     `#454545`   Teks sangat kuat
  Neutral 900     `#3D3D3D`   Teks gelap
  Neutral 950     `#262626`   Teks utama gelap

### 3.4 Accent Color --- Status

  Token           Hex         Penggunaan
  --------------- ----------- --------------------------------------
  Success         `#34BD4B`   Berhasil, selesai, valid
  Success Light   `#F1FCF2`   Latar status berhasil
  Warning         `#F5C619`   Peringatan yang memerlukan perhatian
  Warning Light   `#FEFCE8`   Latar peringatan
  Danger          `#EA4646`   Kesalahan atau tindakan destruktif
  Danger Light    `#FEF2F2`   Latar kesalahan
  Info            `#4B67FF`   Informasi atau bantuan
  Info Light      `#ECF4FF`   Latar informasi

### 3.5 Black & White

  Token   Hex         Penggunaan
  ------- ----------- -------------------------------------------
  Black   `#000000`   Penggunaan khusus dengan kontras tinggi
  White   `#FFFFFF`   Latar utama dan teks pada permukaan gelap

### 3.6 Aturan Penggunaan Warna

1.  Gunakan `Primary` untuk aksi utama, misalnya tombol **Simpan**,
    **Lanjutkan**, atau **Mulai**.
2.  Gunakan `Secondary` untuk penekanan tambahan; jangan memenuhi satu
    halaman dengan warna primer dan sekunder sekaligus.
3.  Utamakan latar putih atau netral terang untuk halaman utama, kartu,
    formulir, dan area baca.
4.  Gunakan warna status sesuai maknanya: success, warning, danger, dan
    info.
5.  Jangan mengandalkan warna saja untuk menyampaikan status. Sertakan
    teks, ikon, atau label yang sesuai.
6.  Periksa kontras teks dan latar, terutama pada teks kecil dan tombol.
7.  Untuk keadaan `hover`, `focus`, `active`, `disabled`, dan `error`,
    tetapkan tampilan konsisten untuk setiap jenis komponen.

## 4. Typography

### 4.1 Font Family

Gunakan **Poppins** sebagai keluarga font utama.

-   Display dan heading: Poppins dengan weight sesuai skala.
-   Body: Poppins Regular.
-   Label dan teks kontrol: Poppins Medium.
-   Hindari mencampur banyak keluarga font tanpa kebutuhan yang jelas.
-   Pastikan font memiliki fallback yang aman, misalnya `sans-serif`.

Contoh CSS:

``` css
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');

:root {
  --font-family-base: 'Poppins', sans-serif;
}
```

Jika proyek menghindari pemuatan font eksternal saat runtime, sediakan
font melalui mekanisme aset lokal yang sesuai.

### 4.2 Skala Tipografi

Format nilai adalah **font-size / line-height**. Letter spacing
dicantumkan bila ditentukan.

  Style             Font              Weight   Size / Line-height   Letter spacing
  ----------------- --------- -------------- -------------------- ----------------
  Display Large     Poppins      400 Regular        `64px / 72px`              `0`
  Display Medium    Poppins      400 Regular        `48px / 56px`              `0`
  Display Small     Poppins      400 Regular        `40px / 48px`              `0`
  Headline Large    Poppins     600 SemiBold        `32px / 40px`              `0`
  Headline Medium   Poppins     600 SemiBold        `24px / 36px`              `0`
  Headline Small    Poppins     600 SemiBold        `20px / 32px`              `0`
  Title Large       Poppins       500 Medium        `20px / 28px`         `+0.4px`
  Title Medium      Poppins         700 Bold        `16px / 24px`        `+0.16px`
  Title Small       Poppins         700 Bold        `14px / 20px`        `+0.12px`
  Label Large       Poppins       500 Medium        `16px / 24px`         `+0.2px`
  Label Medium      Poppins       500 Medium        `14px / 20px`         `+0.4px`
  Label Small       Poppins       500 Medium        `12px / 16px`         `+0.6px`
  Body Large        Poppins      400 Regular        `16px / 24px`              `0`
  Body Medium       Poppins      400 Regular        `14px / 20px`        `+0.08px`
  Body Small        Poppins      400 Regular        `12px / 16px`         `+0.2px`

### 4.3 Pedoman Tipografi

-   Gunakan Display untuk judul hero atau halaman yang benar-benar
    membutuhkan skala besar, bukan untuk setiap heading.
-   Gunakan Headline untuk judul bagian dan hierarki konten utama.
-   Gunakan Title untuk judul kartu, dialog, dan kelompok konten.
-   Gunakan Body untuk paragraf, instruksi, dan konten utama.
-   Gunakan Label untuk label formulir, tombol, tab, badge, dan
    metadata.
-   Jangan gunakan Body Small atau Label Small untuk informasi penting
    yang perlu dibaca dengan mudah.
-   Untuk layar kecil, Display dan Headline boleh diturunkan skalanya
    melalui breakpoint responsif.
-   Jaga panjang baris dan jarak antarparagraf agar konten tetap nyaman
    dibaca.

## 5. Icon System --- Remix Icon

Gunakan **Remix Icon** sebagai satu-satunya pustaka ikon utama untuk
menjaga konsistensi gaya.

-   Situs pustaka: https://remixicon.com/
-   Paket web: `@remixicon/vue`
-   Gunakan ikon outline (`Line`) untuk antarmuka umum dan ikon solid
    (`Fill`) bila dibutuhkan untuk status aktif atau penekanan.
-   Jangan mencampur Remix Icon dengan pustaka ikon lain tanpa alasan
    teknis yang disetujui.
-   Pilih ikon berdasarkan makna yang mudah dikenali; ikon dekoratif
    tidak boleh menggantikan label pada tindakan yang kurang jelas.
-   Tombol ikon harus memiliki nama aksesibel, misalnya `aria-label`.
-   Gunakan ukuran ikon yang konsisten dengan skala kontrol: umumnya
    16px untuk kontrol kecil, 20px untuk kontrol standar, dan 24px untuk
    navigasi atau penekanan.
-   Ikon yang berdiri sendiri harus memiliki tooltip atau label
    aksesibel bila fungsinya tidak jelas dari konteks.

### Contoh penggunaan Vue

Pasang paket:

``` bash
npm install @remixicon/vue
```

Contoh komponen:

``` vue
<script setup>
import { RiHomeLine, RiSettings3Line } from '@remixicon/vue'
</script>

<template>
  <nav aria-label="Navigasi utama">
    <a href="/" aria-label="Beranda">
      <RiHomeLine aria-hidden="true" />
      <span>Beranda</span>
    </a>

    <a href="/settings" aria-label="Pengaturan">
      <RiSettings3Line aria-hidden="true" />
      <span>Pengaturan</span>
    </a>
  </nav>
</template>
```

Nama ekspor ikon dapat berbeda berdasarkan ikon yang dipilih; periksa
dokumentasi paket Remix Icon saat menambahkan ikon.

## 6. Komponen dan Bentuk

### 6.1 Button

-   **Primary:** latar `Primary`, teks putih, digunakan untuk aksi
    utama.
-   **Secondary:** gunakan warna sekunder atau gaya outlined sesuai
    konteks; hindari dua tombol utama yang bersaing dalam satu area.
-   **Tertiary / Ghost:** latar transparan dengan teks primer atau
    netral.
-   Sediakan keadaan `hover`, `focus-visible`, `active`, `disabled`, dan
    `loading`.
-   Tinggi tombol standar disarankan 44--48px untuk area sentuh yang
    nyaman.

### 6.2 Card dan Surface

-   Gunakan permukaan putih atau `Neutral Light`.
-   Gunakan border tipis dari palet netral untuk membatasi area.
-   Radius awal yang disarankan: 8--16px; pilih satu skala dan terapkan
    konsisten.
-   Bayangan harus halus dan hanya digunakan jika membantu menunjukkan
    elevasi.

### 6.3 Form

-   Label berada dekat dengan input dan menjelaskan informasi yang
    diminta.
-   Border default menggunakan warna netral; gunakan `Primary` untuk
    fokus dan `Danger` untuk kesalahan.
-   Pesan validasi harus menjelaskan cara memperbaiki input, bukan hanya
    menyebut bahwa input salah.
-   Jangan mengandalkan placeholder sebagai pengganti label.

### 6.4 Layout dan Spacing

Gunakan skala spacing berbasis kelipatan 4px. Contoh: `4`, `8`, `12`,
`16`, `24`, `32`, `48`, dan `64px`.

-   Beri jarak yang cukup antarbagian dan kelompokkan konten yang
    berkaitan.
-   Gunakan lebar konten yang terbatas untuk halaman dengan banyak teks.
-   Pertahankan padding halaman yang konsisten dan sesuaikan pada
    breakpoint.
-   Hindari layout yang terlalu padat atau terlalu banyak border.

## 7. Aksesibilitas dan Responsivitas

-   Pastikan navigasi dapat digunakan dengan keyboard.
-   Tampilkan indikator `focus-visible` yang jelas.
-   Gunakan elemen semantik HTML dan label formulir yang terhubung
    dengan input.
-   Pastikan status error, sukses, dan informasi tetap terbaca tanpa
    membedakan warna saja.
-   Sediakan area sentuh yang nyaman, khususnya pada perangkat seluler.
-   Uji tampilan pada lebar layar kecil, menengah, dan besar.
-   Hormati preferensi reduced motion jika menggunakan animasi.

## 8. Implementasi dengan Tailwind CSS

Gunakan token berikut sebagai referensi ketika mengonfigurasi theme
Tailwind. Sesuaikan sintaks dengan versi Tailwind yang digunakan proyek.

``` js
// Contoh token warna untuk konfigurasi theme Tailwind.
const kalbuColors = {
  primary: {
    light: '#FBF4FF',
    100: '#F5E6FF',
    200: '#ECD0FF',
    300: '#DEACFF',
    400: '#C977FF',
    500: '#B544FF',
    600: '#A31FFF',
    DEFAULT: '#9916EF',
    800: '#7712B7',
    900: '#621093',
    950: '#44006E',
  },
  secondary: {
    light: '#FFF2F2',
    100: '#FFE1E1',
    200: '#FFC8C8',
    300: '#FF8B8B',
    400: '#FD6C6C',
    DEFAULT: '#F53E3E',
    600: '#E22020',
    700: '#BE1717',
    800: '#9D1717',
    900: '#821A1A',
    950: '#470808',
  },
  neutral: {
    light: '#F6F6F6',
    100: '#E7E7E7',
    200: '#D1D1D1',
    300: '#B0B0B0',
    400: '#888888',
    500: '#6D6D6D',
    600: '#5D5D5D',
    700: '#4F4F4F',
    800: '#454545',
    900: '#3D3D3D',
    950: '#262626',
  },
  success: '#34BD4B',
  successLight: '#F1FCF2',
  warning: '#F5C619',
  warningLight: '#FEFCE8',
  danger: '#EA4646',
  dangerLight: '#FEF2F2',
  info: '#4B67FF',
  infoLight: '#ECF4FF',
  black: '#000000',
  white: '#FFFFFF',
}
```

Contoh penggunaan utility class:

``` html
<button class="rounded-xl bg-primary px-5 py-3 font-medium text-white hover:bg-primary-800 focus-visible:outline-2">
  Lanjutkan
</button>
```

> Catatan: contoh di atas adalah referensi token, bukan konfigurasi yang
> otomatis aktif. Daftarkan token pada konfigurasi atau mekanisme theme
> Tailwind proyek sebelum menggunakan nama utility seperti `bg-primary`.

## 9. Checklist Sebelum Merge

-   [ ] Warna berasal dari token dalam dokumen ini.
-   [ ] Tipografi mengikuti skala dan hierarki yang ditentukan.
-   [ ] Ikon menggunakan Remix Icon dan memiliki label aksesibel bila
    diperlukan.
-   [ ] Komponen memiliki state hover, focus, active, disabled, dan
    error yang relevan.
-   [ ] Kontras warna dan keterbacaan sudah diperiksa.
-   [ ] Tampilan responsif pada perangkat kecil dan besar.
-   [ ] Tidak ada penggunaan warna, font, atau pustaka ikon lain yang
    tidak konsisten tanpa alasan yang jelas.
