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

## Keputusan 2026-10-12: chat bebas pilih kontak
Mengikuti web lama, pasien boleh memulai chat dengan dosen aktif mana pun. **Diperbarui 2026-10-13:** chat ke psikolog hanya untuk psikolog yang ditugaskan (setelah rekomendasi dosen, lihat alur konsultasi berurutan di bawah) (`GET /collaboration/contacts`, `POST /collaboration/conversations`). Profesional hanya dapat memulai chat dengan pasien yang ditugaskan kepadanya, tetapi tetap dapat membalas percakapan yang dimulai pasien. Percakapan dua orang dipakai ulang, termasuk saat admin membuat assignment.

Chat **tidak** memberi akses ke laporan: profesional hanya membaca hasil kuesioner dan catatan pendampingan pasien dengan assignment aktif (`/care/*`). Menutup assignment (`PATCH /collaboration/assignments/:id/close`) mencabut akses laporan; riwayat chat tetap tersimpan bagi anggotanya.

**Diperbarui 2026-10-23:** daftar chat (riwayat dan kontak) menandai kontak yang sedang dalam proses konsultasi dengan garis ungu di kiri dan label teks. Pasien: profesional dengan assignment aktif selama alur konsultasi terbarunya belum selesai (`inConsultation` di `GET /collaboration/contacts`, label "Konsultasi aktif"). Profesional: pasien yang belum selesai, sama dengan tab "Dalam proses" di Pasien saya, plus label status depresi dan progres ("Dalam proses"/"Selesai"). Data profesional dibaca dari `GET /care/patients`, bukan dari endpoint chat, sehingga aturan assignment dan rujukan tetap berlaku.

**Diperbarui 2026-10-24:** label status memakai kode warna lewat komponen `StatusBadge` (titik warna token di latar terang; label teks tetap ada). Status depresi mengikuti warna laporan hasil tes: hijau = tidak depresi, biru = ringan, kuning = sedang–berat. Progres: ungu = "Dalam proses"/"Konsultasi aktif" (sama dengan garis penanda), hijau = "Selesai" (juga di Pasien saya).

**Diperbarui 2026-10-25:** menu *Riwayat chat* dihapus; daftar chat hanya berisi kontak (profesional: akordeon per pasien; pasien: satu daftar). Status depresi dan progres pasien pindah ke judul akordeonnya (tidak lagi di baris kontak). `GET /collaboration/conversations` kini memuat `unread`: pesan terakhir dari lawan bicara lebih baru dari `last_read_at` (atau `joined_at` bila percakapan belum pernah dibuka, sama dengan pengingat WhatsApp); membuka percakapan (GET pesan terbaru) menandainya dibaca. Pesan baru tampil sebagai titik merah (warna sekunder) di baris kontak dan di judul akordeon yang memuatnya; daftar dimuat ulang tiap 10 detik selama tab terlihat. Lawan bicara di luar kontak (mis. pasien yang menghubungi dosen yang tidak ditugaskan kepadanya, rekan setelah kasus selesai, atau penugasan yang ditutup) tampil di akordeon *Percakapan lain* (pasien: di akhir daftar), agar percakapan dan pesan barunya tetap terlihat tanpa menu riwayat. Percakapan lama yang belum pernah dibuka sejak kolom `last_read_at` ada dihitung belum dibaca sampai dibuka sekali.

**Diperbarui 2026-10-24: kontak rekan pendamping.** Di tab Kontak, kontak profesional dikelompokkan per pasien: grup bernama pasien itu berisi pasiennya dan profesional lain yang mendampinginya (dosen, psikolog internal, psikolog, psikiater), untuk menanyakan kondisi pasien lewat chat dua orang (grup hanya pengelompokan kontak, bukan grup chat). Pencarian kontak profesional mencocokkan nama pasien atau anggota grup dan menampilkan grupnya utuh (disaring di frontend, `contactGroups`). Rekan tampil selama kasus pasien (alur konsultasi tes terbaru) belum selesai dan keduanya dapat melihat pasien itu (assignment aktif + aturan rujukan, jadi profesional tahap berikutnya yang belum dirujuk tidak ikut). `POST /collaboration/conversations` antar-profesional memakai aturan yang sama (`careTeam` di `collaborationService`). Riwayat chat antar-rekan tetap tersimpan dan dapat dibalas setelah kasus selesai. Profesional tahap sebelumnya tetap dapat melihat progres pasien (`/care/*`) selama kasus berjalan; setelah kasus selesai hanya profesional yang menutupnya yang masih melihat pasien itu (`visiblePatientIds`). Tes baru membuka kasus baru. Menutup assignment tetap langsung mencabut akses.

Belum real-time: halaman chat mengambil pesan baru setiap 10 detik saat tab terlihat. Socket.IO tetap pekerjaan berikutnya setelah dukungan WebSocket hosting diverifikasi.

## Catatan pendampingan
Tabel `follow_up_notes` (status: belum ada tindakan, pemantauan berkala, pendampingan psikolog internal, pendampingan psikolog eksternal, pendampingan psikiater, selesai). Sejak 2026-10-24 catatan juga dibuat (wajib) saat profesional merujuk atau menyelesaikan alur; lihat alur konsultasi di bawah. Hanya profesional dengan assignment aktif yang dapat membaca/menambah; hanya penulis yang dapat mengubah. Isi catatan tidak ditulis ke audit log. Pasien dan admin belum dapat melihat catatan; ini keputusan terbuka.

## Keputusan 2026-10-13: prediksi kelas dan penugasan otomatis
Setiap laporan DASS-21 memuat prediksi kelas dari kategori Depresi: Normal → "Tidak depresi", Ringan → "Depresi ringan", Sedang/Berat/Sangat berat → "Depresi sedang - berat". **Diganti oleh alur konsultasi berurutan di bawah.** Semula: setelah laporan tersimpan, pasien otomatis ditugaskan ke dosen (tidak depresi/ringan) atau psikolog (sedang-berat) yang penugasan aktifnya paling sedikit (`assigned_by` NULL = otomatis). Penugasan yang sudah ada tidak ditutup; jika pasien memburuk, psikolog ditambahkan dan dosen tetap terhubung sampai admin mengakhirinya. Jika tidak ada profesional aktif dengan peran itu, laporan tetap tersimpan tanpa penugasan.

## Keputusan 2026-10-13: alur konsultasi berurutan dan WhatsApp orang tua
Ditetapkan pemilik proyek. Setiap laporan DASS-21 baru membuat satu `consultation_flows` dalam transaksi yang sama dengan laporan:

| Prediksi | Jalur (`track`) | Tahapan stepper |
|---|---|---|
| Tidak depresi, Depresi ringan | `lecturer_only` | Hasil skrining → Konsultasi dosen → Selesai |
| Depresi sedang - berat | `lecturer_then_psychologist` | Hasil skrining → Konsultasi dosen → Rekomendasi dosen → Konsultasi psikolog → Rekomendasi psikolog → Konsultasi psikiater → Selesai |

- Pasien selalu ditugaskan otomatis ke dosen (paling sedikit penugasan aktif). Psikolog hanya ditugaskan saat dosen dengan assignment aktif memanggil `POST /care/consultations/:flowId/recommend-psychologist`, dan hanya untuk jalur `lecturer_then_psychologist` (jalur ringan ditolak 409). Jika belum ada psikolog aktif, rekomendasi ditolak 409 dan status tidak berubah.
- `POST /care/consultations/:flowId/complete`: dosen menutup tahap dosen (pada jalur sedang-berat berarti "selesai tanpa rujukan"; tahap rujukan ditandai *tidak diperlukan*), psikolog menutup tahap psikolog. Transisi memakai update bersyarat pada status lama sehingga aksi bersamaan tidak ganda.
- Pasien hanya dapat memulai chat dengan psikolog/psikiater yang ditugaskan kepadanya. **Diperbarui 2026-10-24:** karena penugasan langsung membuka chat, admin tidak dapat menugaskan psikolog internal, psikolog, atau psikiater sebelum pasien dirujuk ke tahapnya (`POST /collaboration/assignments` → 409 `PATIENT_NOT_REFERRED`), jadi pasien sedang-berat selalu konsultasi dengan dosen dulu. Penugasan otomatis dari rujukan tidak terpengaruh. Penugasan yang dibuat sebelum aturan ini (otomatis sedang-berat langsung ke psikolog sebelum 2026-10-13, atau penugasan admin) tidak diubah: kontaknya tetap tampil sampai admin mengakhiri penugasan, dan riwayat chatnya tetap tersimpan.

**Diperbarui 2026-10-14: tahap psikiater.** Role baru `psychiatrist` (Psikiater), dibuat admin seperti akun staf lain; aksesnya sama dengan psikolog (data pasien hanya lewat assignment aktif). Hanya psikolog internal yang ditugaskan dapat merujuk ke psikiater lewat `POST /care/consultations/:flowId/recommend-psychiatrist`, dan hanya saat status `with_psychologist` (status menjadi `with_psychiatrist`, kolom `psychiatrist_recommended_by/at`). Jika belum ada psikiater aktif, ditolak 409 `NO_PSYCHIATRIST_AVAILABLE`. Hanya profesional di tahap aktif (dosen, psikolog, psikiater) yang dapat menutup alur; pasien tidak dapat menutup sendiri. Alur boleh selesai di tahap mana pun bila pasien dinilai tidak memerlukan konsultasi lanjutan; tahap yang tidak dilalui ditandai *tidak diperlukan* di stepper. Nama track `lecturer_then_psychologist` dipertahankan agar data lama tidak perlu dimigrasi. Migration: `20261014000100-add-psychiatrist-stage.cjs`.
- Laporan lama (sebelum migrasi) tidak punya alur dan tidak menampilkan stepper; tidak ada backfill.

**Diperbarui 2026-10-21: tahap psikolog di antara psikolog internal dan psikiater.** Ditetapkan pemilik proyek: alur sedang-berat menjadi dosen → psikolog internal → psikolog → psikiater. Role `psychologist` kini berlabel *Psikolog Internal*; role baru `external_psychologist` berlabel *Psikolog*. Stepper: Hasil skrining → Konsultasi dosen → Rekomendasi dosen → Konsultasi psikolog internal → Rekomendasi psikolog internal → Konsultasi psikolog → Rekomendasi psikolog → Konsultasi psikiater → Selesai. Psikolog internal merujuk lewat `POST /care/consultations/:flowId/recommend-external-psychologist` saat status `with_psychologist` (status menjadi `with_external_psychologist`, kolom `external_psychologist_recommended_by/at`; 409 `NO_EXTERNAL_PSYCHOLOGIST_AVAILABLE` bila belum ada psikolog aktif). `recommend-psychiatrist` kini hanya untuk psikolog saat `with_external_psychologist`. Psikolog baru melihat pasien setelah dirujuk psikolog internal. Alur lama yang sudah dirujuk langsung ke psikiater sebelum perubahan ini tetap berjalan, tetapi stepper-nya menampilkan tahap psikolog sebagai selesai (tidak ada backfill). Migration: `20261021000100-add-external-psychologist-stage.cjs`.

**Diperbarui 2026-10-24: halaman pasien untuk profesional.** `/pasien/:id` menampilkan laporan lengkap tes terakhir (laporan video bila ada, selain itu laporan DASS-21) dengan header: kembali, judul *Laporan Hasil Tes*, tanggal tes, ikon unduh PDF, ikon Riwayat tes, dan tombol utama *Chat pasien*. Status depresi saat ini ada di bawah laporan (dihapus 2026-10-25; status terbaru sudah tampil di laporan video, sebagai hasil skrining atau hasil peninjauan). 2026-10-25: catatan pendampingan profesional lain untuk tes itu (catatan sendiri tetap di Riwayat tes) tampil di kanan laporan di desktop, dan di ponsel/tablet lewat ikon catatan di header yang membuka sheet bawah; di ponsel/tablet judul dan tanggal disembunyikan agar header satu baris (label *Chat* di ponsel). Tiap kartu catatan punya tombol chat ke penulisnya selama alur belum ditutup (aturan rekan pendamping di server). Bilah bawah (sticky, hanya untuk profesional di tahap aktif; tombol selebar kontainer header) berisi *Ubah status depresi* untuk psikolog internal, psikolog, dan psikiater (2026-10-25: modal berisi daftar status baru, tanpa status saat ini, dan alasan wajib; menggantikan formulir di bawah laporan; setelah merujuk tidak tampil lagi, Docs/06 keputusan S), *Rujuk ke …* (bila ada tahap berikutnya), dan *Selesai tanpa rujukan*; rujuk dan selesai wajib catatan. Catatan disimpan dalam transaksi yang sama dengan perubahan tahap sebagai catatan pendampingan laporan DASS-21 alur itu (status pendampingan psikolog internal/psikolog eksternal/psikiater, atau selesai), hanya terlihat profesional yang ditugaskan dan tampil di Riwayat tes; isinya tidak ditulis ke audit log dan tidak dikirim lewat WhatsApp. Alur lama tanpa laporan DASS-21 ditolak 409 `CONSULTATION_NOTE_UNAVAILABLE`. Migration: `20261024000100-add-psychologist-referral-follow-up-status.cjs` (belum dijalankan di MySQL lokal).

**Diperbarui 2026-10-24: profesional yang perlu dihubungi.** Halaman laporan DASS-21 dan video (pasien maupun profesional) menampilkan baris *Konsultasi dengan* di bawah stepper selama alur belum selesai: nama dan peran profesional dengan assignment aktif terbaru yang perannya sesuai tahap saat ini (dosen, psikolog internal, psikolog, psikiater), atau *Belum ditetapkan* bila tahap itu belum punya assignment. Data `consultation.professional` hanya dikirim di laporan lengkap (`GET /questionnaires/reports/:reportId`, `GET /videos/sessions/:sessionId`, `GET /care/patients/:patientId/reports/:reportId`, `GET /care/patients/:patientId/videos/:sessionId`), tidak di daftar laporan.

**Pesan WhatsApp orang tua (2026-10-21; format daftar sejak 2026-10-25)** memakai bahasa formal; data dari aplikasi ditulis per baris agar mudah dibaca. Baris profesional pendamping dan status hasil skrining hanya muncul bila ada, pimpinan kampus menerima `Nama: Budi` tanpa "ananda", dan saat alur ditutup tertulis `Tahap: Selesai`. Contoh:

```text
Yth. Bapak/Ibu, kami informasikan bahwa pendampingan mahasiswa di aplikasi Kalbu atas nama:

Nama: ananda Budi
Tahap: Konsultasi psikolog internal
Profesional pendamping: Bu Ani
Status hasil skrining: Depresi ringan (skrining awal, bukan diagnosis)

Pesan ini bersifat rahasia dan dikirim otomatis, mohon tidak dibalas.
```

**WhatsApp orang tua.** Nomor WhatsApp orang tua/wali (`patient_profiles.parent_whatsapp`, digit berawalan kode negara) wajib saat registrasi dan sebelum memulai kuesioner (akun Google/lama diminta melengkapi di profil). Setiap perubahan status alur (dibuat, ke psikolog, ke psikiater, selesai) menambah baris `whatsapp_outbox` dalam transaksi yang sama. Isi pesan menyebut nama pasien dan nama tahap (baris "Tahap: Konsultasi psikolog"), tanpa skor; label hasil skrining hanya untuk alur tes terpadu (Docs/06 keputusan D). Pemberitahuan ini ditampilkan di form registrasi dan profil.

Pengiriman dilakukan worker terpisah `whatsapp-worker/` (whatsapp-web.js, login scan QR) yang menarik antrean lewat `GET /whatsapp-outbox/pending` dan melapor lewat `POST /whatsapp-outbox/:id/result` dengan token bersama `WHATSAPP_WORKER_TOKEN`. Gagal dicoba ulang pada polling berikutnya hingga 5 kali lalu ditandai `failed`. Worker tidak memakai kredensial database.

Risiko yang diterima pemilik proyek: status pendampingan kesehatan mental mahasiswa (data pribadi spesifik menurut UU PDP) dikirim ke orang tua tanpa opsi menolak; whatsapp-web.js tidak resmi sehingga nomor pengirim dapat diblokir WhatsApp (gunakan nomor khusus).
