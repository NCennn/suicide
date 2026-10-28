// Isi Buku Panduan Pengguna Cemilan Kalbu: satu sumber untuk PDF dan DOCX (build.mjs).
// Blok: { p } paragraf, { h } subbagian (masuk daftar isi), { steps } langkah bernomor, { list } poin, { fig, caption, marks }
// gambar dari out/shots (marks = label penanda bernomor, urut sesuai rekaman), { note: { tone, title, text } } kotak catatan
// (tone: info | penting | privasi), { table: { head, rows, widths } }, { flow } diagram alur. **teks** = tebal.
// Teks klinis (kategori DASS-21, status depresi, alur rujukan) hanya disalin dari aplikasi, tanpa tafsiran tambahan.

export const meta = {
  product: "Cemilan Kalbu",
  title: "Buku Panduan Pengguna",
  subtitle: "Skrining awal kesehatan mental dan pendampingan mahasiswa",
  version: "1.0",
  date: "Oktober 2026"
};

export const chapters = [
  {
    id: "pengenalan",
    title: "Mengenal Cemilan Kalbu",
    intro: "Cemilan Kalbu adalah aplikasi web untuk skrining awal kesehatan mental mahasiswa, lengkap dengan edukasi dan pendampingan berjenjang dari profesional kampus.",
    blocks: [
      { h: "Tujuan aplikasi" },
      {
        p: "Mahasiswa mengikuti tes yang terdiri dari rekaman video dan kuesioner DASS-21. Hasilnya diteruskan ke dosen pendamping, yang dapat merujuk mahasiswa ke psikolog internal, psikolog, dan psikiater bila diperlukan. Seluruh proses tercatat di aplikasi, sehingga setiap profesional dapat melanjutkan pendampingan dengan informasi yang sama."
      },
      {
        note: {
          tone: "penting",
          title: "Skrining, bukan diagnosis",
          text: "Hasil skrining membantu memahami kondisi saat ini, bukan menetapkan diagnosis. Penanganan lebih lanjut tetap dilakukan oleh psikolog atau psikiater profesional."
        }
      },
      { fig: "01-pasien/landing", caption: "Halaman beranda Cemilan Kalbu." },
      { h: "Peran pengguna" },
      {
        table: {
          head: ["Peran", "Siapa", "Yang dapat dilakukan"],
          widths: [22, 26, 52],
          rows: [
            ["Pasien", "Mahasiswa; mendaftar sendiri", "Mengikuti tes, melihat hasil dan tahap konsultasi, chat dengan profesional, membaca edukasi."],
            ["Dosen", "Dosen pendamping; akun dari admin", "Mendampingi mahasiswa yang terhubung lewat nomor WhatsApp-nya, menulis catatan, merujuk ke psikolog internal, atau menyelesaikan konsultasi."],
            ["Psikolog Internal", "Psikolog kampus; akun dari admin", "Mendampingi pasien rujukan dosen, mengubah status depresi, merujuk ke psikolog, atau menyelesaikan konsultasi."],
            ["Psikolog", "Psikolog; akun dari admin", "Mendampingi pasien rujukan psikolog internal, mengubah status depresi, merujuk ke psikiater, atau menyelesaikan konsultasi."],
            ["Psikiater", "Psikiater; akun dari admin", "Mendampingi pasien rujukan psikolog, mengubah status depresi, dan menutup alur konsultasi."],
            ["Admin", "Pengelola aplikasi", "Membuat akun profesional, mengatur penugasan, mengelola kontak pimpinan kampus dan artikel edukasi."]
          ]
        }
      },
      { h: "Alur konsultasi berjenjang" },
      { flow: ["Tes selesai", "Dosen", "Psikolog Internal", "Psikolog", "Psikiater"] },
      {
        list: [
          "Setiap hasil tes didampingi **dosen** terlebih dahulu. Mahasiswa menghubungkan dosennya dengan memasukkan nomor HP dosen setelah tes.",
          "Bila diperlukan, dosen merujuk ke **psikolog internal**, lalu psikolog internal ke **psikolog**, dan psikolog ke **psikiater**.",
          "Konsultasi dapat selesai di tahap mana pun. Hanya profesional di tahap yang sedang aktif yang dapat merujuk atau menyelesaikannya, bukan pasien.",
          "Selama alur konsultasi belum selesai, mahasiswa belum dapat mengikuti tes berikutnya."
        ]
      },
      { h: "Hasil tes dan status depresi" },
      {
        p: "Hasil tes ditentukan dari kategori subskala Depresi pada kuesioner DASS-21. Skor setiap subskala adalah jumlah nilai jawaban dikali dua. Psikolog internal, psikolog, dan psikiater dapat mengubah status depresi setelah meninjau rekaman video dan transkrip; perubahan itu menghasilkan laporan peninjauan."
      },
      {
        table: {
          head: ["Kategori Depresi (DASS-21)", "Status hasil tes"],
          widths: [50, 50],
          rows: [
            ["Normal (0–9)", "Tidak depresi"],
            ["Ringan (10–13)", "Depresi ringan"],
            ["Sedang (14–20), Berat (21–27), Sangat berat (28 ke atas)", "Depresi sedang–berat"]
          ]
        }
      },
      { h: "Notifikasi WhatsApp" },
      {
        table: {
          head: ["Penerima", "Kapan", "Isi"],
          widths: [24, 32, 44],
          rows: [
            [
              "Orang tua/wali pasien",
              "Setelah tes selesai, setiap perubahan tahap konsultasi, dan setiap perubahan status depresi.",
              "Nama pasien, tahap konsultasi, dan status hasil skrining (dengan keterangan skrining awal, bukan diagnosis). Setelah tes disertai laporan hasil tes tanpa rekaman dan transkrip; setelah perubahan status disertai laporan peninjauan beserta alasannya."
            ],
            ["Pimpinan kampus", "Sama dengan orang tua/wali.", "Setara orang tua/wali. Rektorat menerima semua mahasiswa, dekan sesuai fakultas, kaprodi sesuai fakultas dan program studi."],
            ["Profesional", "Saat mendapat pasien baru dan saat ada pesan chat yang belum dibaca lebih dari 1 jam.", "Pemberitahuan singkat, dikirim ke nomor WhatsApp di profil profesional."]
          ]
        }
      },
      {
        note: {
          tone: "privasi",
          title: "Pesan bersifat rahasia",
          text: "Pesan WhatsApp dikirim otomatis dan ditandai rahasia. Rekaman video dan transkrip tidak pernah dikirim lewat WhatsApp."
        }
      }
    ]
  },
  {
    id: "persyaratan",
    title: "Persyaratan dan persiapan",
    intro: "Cemilan Kalbu berjalan di browser, baik di komputer maupun ponsel. Tidak ada aplikasi yang perlu dipasang.",
    blocks: [
      { h: "Perangkat dan browser" },
      {
        list: [
          "Browser terbaru: **Google Chrome** atau **Microsoft Edge** disarankan. Transkrip suara otomatis memerlukan browser yang mendukung pengenalan suara; di browser lain video tetap direkam tanpa transkrip langsung.",
          "**Kamera dan mikrofon** untuk tahap rekaman video dan untuk voice note atau video note di chat.",
          "Koneksi internet yang stabil, terutama saat rekaman video diunggah.",
          "Di ponsel, menu utama tampil sebagai bilah navigasi di bagian bawah layar."
        ]
      },
      { h: "Sebelum mengikuti tes" },
      {
        list: [
          "Sediakan waktu minimal **5 menit**. Tes harus selesai dalam satu sesi, paling lama **60 menit**, dan tidak dapat dijeda.",
          "Cari tempat yang tenang dengan pencahayaan cukup.",
          "Lengkapi profil: fakultas, program studi, dan nomor WhatsApp orang tua/wali wajib diisi sebelum tes.",
          "Siapkan nomor HP dosen pendamping. Nomor ini dimasukkan setelah tes untuk membuka chat dengan dosen."
        ]
      },
      {
        note: {
          tone: "penting",
          title: "Jangan pindah tab saat merekam",
          text: "Jika tab browser tidak aktif atau halaman dimuat ulang saat tes berlangsung, rekaman dihentikan dan tes harus diulang dari tahap 1."
        }
      }
    ]
  },
  {
    id: "memulai",
    title: "Memulai",
    intro: "Cara membuat akun, masuk, mengganti password awal, dan keluar dari aplikasi.",
    blocks: [
      { h: "Membuat akun mahasiswa" },
      {
        steps: [
          "Buka beranda Cemilan Kalbu, lalu klik **Daftar dan mulai skrining**.",
          "Isi **Nama lengkap**, **Email**, dan **Nomor mahasiswa** (opsional).",
          "Isi **No. WhatsApp orang tua/wali**. Nomor ini wajib; setiap perubahan tahap konsultasi dikirim otomatis ke nomor tersebut.",
          "Buat **Password** minimal 12 karakter, lalu klik **Daftar**."
        ]
      },
      { fig: "01-pasien/register", caption: "Formulir pendaftaran mahasiswa.", marks: ["Nama lengkap", "Email", "Nomor mahasiswa (opsional)", "No. WhatsApp orang tua/wali", "Password"] },
      { p: "Mahasiswa juga dapat mendaftar dan masuk dengan akun Google lewat tombol di bawah formulir. Pendaftaran selalu membuat akun berperan pasien; akun profesional dibuat oleh admin." },
      { h: "Masuk" },
      {
        steps: ["Klik **Masuk** di kanan atas halaman.", "Isi **Email** dan **Password**, lalu klik **Masuk**.", "Aplikasi membuka dashboard sesuai peran Anda."]
      },
      { fig: "07-manual/login", caption: "Halaman masuk.", marks: ["Email", "Password", "Tombol Masuk"] },
      {
        note: {
          tone: "info",
          title: "Sesi login",
          text: "Login tetap berlaku saat halaman dimuat ulang dan berakhir saat tab ditutup. Jika muncul pesan Sesi berakhir. Silakan masuk lagi., masuk kembali dengan email dan password Anda."
        }
      },
      { h: "Mengganti password awal (akun profesional)" },
      {
        p: "Akun dosen, psikolog internal, psikolog, dan psikiater dibuat admin dengan password awal. Saat pertama kali masuk, aplikasi meminta Anda menggantinya sebelum dapat memakai fitur lain."
      },
      {
        steps: [
          "Isi **Password dari admin**.",
          "Isi **Password baru** minimal 12 karakter dan berbeda dari password admin, lalu ulangi di **Ulangi password baru**.",
          "Klik **Simpan password baru**."
        ]
      },
      { fig: "07-manual/change-password", caption: "Dialog ganti password pada login pertama akun profesional.", marks: ["Password dari admin", "Password baru", "Ulangi password baru"] },
      { h: "Keluar" },
      { p: "Klik ikon **Keluar** di kanan atas (sebelah tombol Dashboard). Selalu keluar setelah memakai komputer bersama." }
    ]
  },
  {
    id: "pasien",
    title: "Panduan Pasien",
    role: "Pasien",
    intro: "Bab ini untuk mahasiswa: melengkapi profil, mengikuti tes, menghubungkan dosen pendamping, chat, dan membaca hasil.",
    can: [
      "Mengikuti tes kesehatan mental: rekaman video lalu kuesioner DASS-21.",
      "Menghubungkan dosen pendamping dengan nomor HP dosen.",
      "Chat dengan dosen dan profesional yang mendampingi, termasuk voice note dan video note.",
      "Melihat hasil tes, tahap konsultasi, laporan peninjauan, dan grafik perkembangan.",
      "Membaca artikel edukasi kesehatan mental."
    ],
    blocks: [
      { h: "Dashboard pasien" },
      { p: "Dashboard berisi menu **Mulai tes**, **Hasil skrining**, **Chat**, dan **Profil**." },
      { fig: "01-pasien/dashboard", caption: "Dashboard pasien." },
      { h: "Melengkapi profil" },
      {
        p: "Saat Anda membuka **Mulai tes** dan data wajib belum lengkap, aplikasi menampilkan dialog **Lengkapi profil sebelum tes**. Fakultas dan program studi menentukan dekan dan kaprodi yang menerima notifikasi hasil tes; tulis sesuai nama resmi."
      },
      { fig: "01-pasien/profile-dialog", caption: "Dialog melengkapi profil sebelum tes.", marks: ["Fakultas", "Program studi", "No. WhatsApp orang tua/wali"] },
      { p: "Data yang sama dapat diubah kapan saja di menu **Profil**, termasuk mengganti password." },
      { fig: "07-manual/profile", caption: "Halaman Profil pasien.", marks: ["Fakultas", "No. WhatsApp orang tua/wali"] },
      { h: "Tahap 1: rekaman video" },
      {
        steps: [
          "Baca ketentuan tes dan bagian **Persetujuan rekaman**.",
          "Klik **Setujui dan mulai**, lalu izinkan akses kamera dan mikrofon bila browser meminta.",
          "Layar berganti ke mode rekaman. Baca petunjuk, lalu tekan **Berikutnya**.",
          "Jawab setiap pertanyaan dengan bercerita secara alami sambil menatap kamera. Tekan **Berikutnya** untuk pertanyaan selanjutnya.",
          "Pada pertanyaan terakhir, tekan **Selesai**. Tunggu sampai rekaman selesai diunggah; jangan tutup halaman."
        ]
      },
      { fig: "01-pasien/test-intro", caption: "Ketentuan tes dan persetujuan rekaman.", marks: ["Persetujuan rekaman", "Tombol Setujui dan mulai"] },
      { fig: "01-pasien/video-question", caption: "Mode rekaman: pertanyaan tampil di atas pratinjau kamera. Pada panduan ini kamera diburamkan." },
      {
        table: {
          head: ["No.", "Pertanyaan rekaman video"],
          widths: [10, 90],
          rows: [
            ["–", "Petunjuk: tes mikrofon, lalu jawab 6 pertanyaan berikutnya dengan bercerita secara alami."],
            ["1", "Pertanyaan narasi: membaca kalimat narasi yang ditampilkan."],
            ["2", "Keputusasaan terkait studi."],
            ["3", "Perasaan tidak berharga dan gagal."],
            ["4", "Pola tidur, nafsu makan, dan fokus."],
            ["5", "Menarik diri atau penggunaan zat."],
            ["6", "Pikiran menyakiti diri."]
          ]
        }
      },
      {
        note: {
          tone: "penting",
          title: "Kamu tidak sendirian",
          text: "Jika Anda memiliki pikiran untuk menyakiti diri, Anda boleh menghentikan rekaman kapan saja. Segera hubungi orang yang Anda percaya, layanan darurat 112, atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8. Kontak bantuan kampus juga tercantum di aplikasi."
        }
      },
      { fig: "01-pasien/video-crisis", caption: "Pertanyaan terakhir disertai kontak bantuan." },
      {
        p: "Label **Ekspresi (eksperimen)** di layar rekaman berasal dari deteksi wajah yang berjalan di perangkat Anda. Saat browser mendukung, ucapan Anda juga tampil sebagai teks di bagian bawah layar."
      },
      { h: "Tahap 2: kuesioner DASS-21" },
      {
        steps: [
          "Baca keterangan **Sebelum mulai**, lalu klik **Setujui dan mulai kuesioner**.",
          "Untuk setiap pernyataan, pilih **Tidak pernah**, **Kadang-kadang**, **Sering**, atau **Hampir selalu**, lalu klik **Berikutnya**.",
          "Setelah 21 pernyataan, periksa jawaban di halaman **Tinjau jawabanmu**. Klik ikon pensil untuk mengubah jawaban.",
          "Klik **Simpan jawaban** lalu konfirmasi. Jawaban yang sudah disimpan tidak bisa diubah lagi."
        ]
      },
      { fig: "01-pasien/questionnaire-question", caption: "Satu pernyataan per halaman.", marks: ["Pilihan jawaban", "Tombol Berikutnya"] },
      { fig: "01-pasien/questionnaire-review", caption: "Tinjauan jawaban sebelum disimpan." },
      { h: "Menghubungkan dosen pendamping" },
      {
        steps: [
          "Setelah jawaban tersimpan, aplikasi membuka halaman **Dosen pendamping**.",
          "Isi **Nomor HP dosen**, yaitu nomor WhatsApp yang diisi dosen di profil Cemilan Kalbu-nya. Tanyakan ke dosen bila belum tahu.",
          "Klik **Verifikasi**. Bila nomor cocok, chat dengan dosen langsung terbuka."
        ]
      },
      { fig: "01-pasien/lecturer-phone", caption: "Memasukkan nomor HP dosen pendamping.", marks: ["Nomor HP dosen"] },
      {
        note: {
          tone: "privasi",
          title: "Siapa yang dapat melihat hasil Anda",
          text: "Dosen yang terhubung dapat melihat hasil tes, rekaman, dan transkrip Anda. Bila Anda dirujuk, psikolog internal, psikolog, atau psikiater yang ditugaskan juga dapat melihatnya."
        }
      },
      { h: "Chat dengan profesional" },
      {
        list: [
          "Tulis pesan lalu tekan **Enter** untuk mengirim; **Shift+Enter** untuk baris baru.",
          "Ikon mikrofon merekam **voice note**; ikon kamera merekam **video note**. Klik ikon kirim untuk mengirim rekaman atau ikon silang untuk membatalkan.",
          "Pesan baru dimuat otomatis secara berkala; klik **Muat ulang** untuk memuatnya segera. Titik berwarna menandai pesan baru.",
          "Kontak yang sedang mendampingi Anda diberi tanda **Konsultasi aktif**."
        ]
      },
      { fig: "01-pasien/chat", caption: "Percakapan pasien dengan dosen pendamping." },
      { h: "Hasil skrining dan laporan" },
      {
        p: "Menu **Hasil skrining** berisi riwayat semua tes. Setiap baris menampilkan tanggal, hasil, dan skor DASS-21. Grafik **Perkembangan** muncul setelah Anda mengisi kuesioner minimal dua kali."
      },
      { fig: "01-pasien/results", caption: "Daftar hasil skrining." },
      { fig: "07-manual/results-trend", caption: "Grafik perkembangan skor dari beberapa tes.", marks: ["Perkembangan"] },
      {
        p: "Klik satu hasil untuk membuka **Laporan hasil tes**. Laporan berisi biodata, **Alur konsultasi** (tahap Anda saat ini dan profesional pendamping), hasil skrining, indikator dari rekaman video, rekaman dan transkrip, skor DASS-21 beserta tabel kategorinya, hal yang perlu diperhatikan, rekomendasi, dan tips kesehatan mental."
      },
      { fig: "01-pasien/report-top", caption: "Bagian atas laporan hasil tes.", marks: ["Alur konsultasi", "Hasil skrining"] },
      { fig: "01-pasien/report-scores", caption: "Indikator rekaman, rekaman dan transkrip, serta skor DASS-21." },
      { list: ["Klik **Unduh PDF** untuk menyimpan laporan.", "Klik **Ulangi tes** untuk tes berikutnya. Tes baru dapat dilakukan setelah profesional menyelesaikan konsultasi dari tes sebelumnya."] },
      { h: "Laporan peninjauan profesional" },
      {
        p: "Jika psikolog internal, psikolog, atau psikiater mengubah status depresi Anda, laporan tes dibuka sebagai **Laporan peninjauan profesional**: berisi status baru, siapa yang meninjau, dan catatan alasannya, tanpa skor DASS-21, rekaman, dan transkrip. Riwayat perubahan tampil di halaman Hasil skrining; klik **Laporan sebelumnya** untuk membuka laporan sebelum perubahan."
      },
      { fig: "07-manual/results-history", caption: "Riwayat status pada daftar hasil skrining.", marks: ["Riwayat status"] },
      { fig: "07-manual/review-report-result", caption: "Hasil peninjauan pada laporan peninjauan profesional.", marks: ["Hasil peninjauan"] },
      { h: "Edukasi mental" },
      { p: "Menu **Edukasi mental** berisi artikel kesehatan mental dari tim Cemilan Kalbu dan sumber tepercaya. Halaman ini dapat dibuka tanpa login." },
      { fig: "07-manual/education-list", caption: "Daftar artikel edukasi." }
    ]
  },
  {
    id: "profesional",
    title: "Fitur bersama profesional",
    intro: "Fitur yang sama untuk dosen, psikolog internal, psikolog, dan psikiater. Bab peran berikutnya hanya membahas yang khas untuk tiap peran.",
    blocks: [
      { h: "Dashboard" },
      {
        list: [
          "Pemberitahuan **pasien baru ditugaskan kepadamu**, dengan tautan **Lihat pasien**.",
          "Ringkasan: **Pasien ditugaskan**, **Mengisi kuesioner 7 hari terakhir**, dan **Belum pernah mengisi**.",
          "**Hasil terbaru pasien**: lima hasil terakhir beserta skornya.",
          "Menu **Pasien saya**, **Chat**, **Kelola artikel edukasi**, dan **Profil**."
        ]
      },
      { fig: "02-dosen/dashboard", caption: "Dashboard profesional (contoh: dosen).", marks: ["Pemberitahuan pasien baru", "Ringkasan pasien"] },
      { h: "Profil dan nomor WhatsApp" },
      {
        p: "Isi **No. WhatsApp** di Profil untuk menerima notifikasi pasien baru dan pesan yang belum dibaca lebih dari 1 jam. Kosongkan untuk berhenti menerima notifikasi. Khusus dosen, nomor ini juga dipakai mahasiswa untuk terhubung (lihat Panduan Dosen)."
      },
      { h: "Pasien saya" },
      {
        list: [
          "Pasien dibagi dalam tab **Dalam proses** dan **Selesai**.",
          "Pasien yang baru ditugaskan diberi tanda **Baru**.",
          "Kolom pencarian menemukan pasien berdasarkan nama, NIM, atau universitas."
        ]
      },
      { fig: "02-dosen/patients", caption: "Halaman Pasien saya.", marks: ["Tab Dalam proses dan Selesai", "Pencarian pasien"] },
      { h: "Laporan pasien" },
      {
        p: "Klik nama pasien untuk membuka laporan tes terakhirnya. Di bagian atas ada ikon **Unduh PDF**, ikon **Riwayat tes**, dan tombol **Chat pasien**. Klik **Putar rekaman** untuk menonton rekaman video tes."
      },
      { fig: "02-dosen/patient-report", caption: "Laporan pasien dengan bilah aksi di bagian bawah.", marks: ["Rujuk ke tahap berikutnya", "Selesai tanpa rujukan"] },
      { fig: "02-dosen/patient-recording", caption: "Rekaman video pasien dapat diputar dari laporan (diburamkan pada panduan ini)." },
      {
        p: "Bila profesional lain sudah menulis catatan untuk tes yang sama, catatan itu tampil di panel **Catatan profesional lain** di sebelah kanan laporan. Tombol **Chat** di kartu catatan membuka chat dengan penulisnya selama konsultasi belum selesai."
      },
      { fig: "03-psikolog-internal/report-notes", caption: "Panel Catatan profesional lain berisi alasan rujukan.", marks: ["Catatan profesional lain"] },
      { h: "Chat" },
      {
        p: "Kontak dikelompokkan per pasien. Buka grup pasien untuk melihat pasien itu dan rekan profesional yang mendampinginya selama konsultasinya belum selesai. Grup menampilkan status depresi dan progres konsultasi pasien."
      },
      { fig: "03-psikolog-internal/chat", caption: "Chat profesional: kontak dikelompokkan per pasien.", marks: ["Grup pasien"] },
      { h: "Riwayat tes dan catatan pendampingan" },
      {
        steps: [
          "Dari laporan pasien, klik ikon **Riwayat tes**.",
          "Grafik **Perkembangan** menunjukkan perubahan skor bila pasien sudah beberapa kali tes.",
          "Pada tes yang dipilih, klik **Tambah catatan pendampingan**.",
          "Pilih **Status tindak lanjut** dan tulis **Hasil pendampingan**, lalu klik **Simpan catatan**. Catatan milik Anda dapat diubah lewat **Ubah catatan**."
        ]
      },
      { fig: "02-dosen/history", caption: "Riwayat tes dengan grafik perkembangan.", marks: ["Perkembangan"] },
      { fig: "02-dosen/follow-up", caption: "Formulir catatan pendampingan.", marks: ["Status tindak lanjut", "Hasil pendampingan"] },
      {
        table: {
          head: ["Status tindak lanjut", "Keterangan"],
          widths: [40, 60],
          rows: [
            ["Belum ada tindakan", "Belum ada tindak lanjut."],
            ["Pemantauan berkala", "Pasien dipantau secara berkala."],
            ["Pendampingan psikolog internal", "Pasien didampingi psikolog internal."],
            ["Pendampingan psikolog eksternal", "Pasien didampingi psikolog."],
            ["Pendampingan psikiater", "Pasien didampingi psikiater."],
            ["Selesai", "Pendampingan selesai."]
          ]
        }
      },
      { note: { tone: "privasi", title: "Catatan pendampingan", text: "Catatan pendampingan hanya terlihat oleh profesional yang ditugaskan kepada pasien. Pasien dan orang tua/wali tidak melihat isinya." } },
      { h: "Aksi tahap konsultasi" },
      {
        p: "Bilah aksi di bawah laporan hanya muncul bagi profesional di tahap yang sedang aktif. Setiap aksi wajib disertai catatan, yang disimpan sebagai catatan pendampingan tes itu."
      },
      {
        table: {
          head: ["Peran (tahap aktif)", "Rujuk ke", "Selesai tanpa rujukan", "Ubah status depresi"],
          widths: [28, 24, 24, 24],
          rows: [
            ["Dosen", "Psikolog internal", "Ya", "Tidak"],
            ["Psikolog Internal", "Psikolog", "Ya", "Ya"],
            ["Psikolog", "Psikiater", "Ya", "Ya"],
            ["Psikiater", "–", "Ya (menutup alur)", "Ya"]
          ]
        }
      },
      { p: "Setelah merujuk, profesional sebelumnya tetap dapat melihat pasien dan chat dengannya, tetapi aksi tahap berpindah ke profesional yang baru ditugaskan." },
      { h: "Artikel edukasi" },
      { p: "Semua profesional dapat menulis, memperbarui, dan menerbitkan artikel lewat **Kelola artikel**. Cara menulis artikel dijelaskan di Panduan Admin." }
    ]
  },
  {
    id: "dosen",
    title: "Panduan Dosen",
    role: "Dosen",
    intro: "Dosen adalah tahap pertama alur konsultasi: setiap mahasiswa yang selesai tes didampingi dosen terlebih dahulu.",
    can: [
      "Menerima mahasiswa yang terhubung lewat nomor WhatsApp Anda.",
      "Membaca laporan hasil tes, menonton rekaman, dan chat dengan mahasiswa.",
      "Menulis catatan pendampingan.",
      "Merujuk mahasiswa ke psikolog internal, atau menyelesaikan konsultasi tanpa rujukan."
    ],
    blocks: [
      { h: "Mengisi nomor WhatsApp" },
      {
        p: "Mahasiswa memasukkan nomor HP Anda setelah tes untuk terhubung dengan Anda sebagai dosen pendamping. Jika No. WhatsApp di Profil kosong, mahasiswa tidak dapat terhubung. Bagikan nomor ini kepada mahasiswa bimbingan Anda."
      },
      { fig: "02-dosen/profile", caption: "No. WhatsApp dosen di halaman Profil.", marks: ["No. WhatsApp"] },
      { h: "Menerima dan mendampingi mahasiswa" },
      {
        steps: [
          "Mahasiswa yang terhubung muncul sebagai pemberitahuan di dashboard dan bertanda **Baru** di Pasien saya.",
          "Buka laporannya, baca hasil skrining, dan putar rekamannya.",
          "Klik **Chat pasien** untuk menghubungi mahasiswa.",
          "Catat hasil pendampingan di **Riwayat tes**."
        ]
      },
      { fig: "02-dosen/chat", caption: "Dosen membalas pesan mahasiswa." },
      { h: "Merujuk ke psikolog internal" },
      {
        steps: [
          "Buka laporan mahasiswa dan klik **Rujuk ke psikolog internal**.",
          "Tulis alasan rujukan pada kolom **Catatan (wajib)**.",
          "Klik **Rujuk**. Psikolog internal yang tersedia langsung ditugaskan, dan tahap konsultasi berpindah."
        ]
      },
      { fig: "02-dosen/refer-dialog", caption: "Dialog rujukan dengan catatan wajib.", marks: ["Catatan rujukan"] },
      { fig: "02-dosen/after-referral", caption: "Tahap konsultasi setelah dirujuk.", marks: ["Tahapan konsultasi"] },
      {
        note: {
          tone: "info",
          title: "Menyelesaikan tanpa rujukan",
          text: "Jika pendampingan cukup sampai di tahap dosen, klik Selesai tanpa rujukan dan tulis kesimpulan pendampingan. Pasien pindah ke tab Selesai dan dapat mengikuti tes berikutnya."
        }
      },
      { p: "Pasien dan orang tua/wali hanya diberi tahu perubahan tahapnya, bukan isi catatan rujukan." }
    ]
  },
  {
    id: "psikolog-internal",
    title: "Panduan Psikolog Internal",
    role: "Psikolog Internal",
    intro: "Psikolog internal kampus mendampingi pasien setelah dosen pendamping merujuknya.",
    can: [
      "Menerima rujukan dari dosen beserta alasannya.",
      "Berkoordinasi lewat chat dengan dosen dan pasien.",
      "Mengubah status depresi setelah meninjau rekaman dan transkrip.",
      "Merujuk ke psikolog, atau menyelesaikan konsultasi tanpa rujukan."
    ],
    blocks: [
      { h: "Menerima rujukan" },
      { p: "Rujukan baru tampil sebagai pemberitahuan di dashboard. Klik **Lihat pasien**, lalu buka laporan pasien. Alasan rujukan dari dosen ada di panel **Catatan profesional lain**." },
      { fig: "03-psikolog-internal/dashboard", caption: "Pemberitahuan rujukan baru di dashboard.", marks: ["Pemberitahuan pasien baru"] },
      { h: "Berkoordinasi lewat chat" },
      {
        list: [
          "Klik **Chat** di kartu catatan dosen untuk berkoordinasi dengan dosen.",
          "Untuk menghubungi pasien, buka grup pasien di daftar kontak lalu klik **Chat** di sebelah nama pasien."
        ]
      },
      { h: "Mengubah status atau merujuk" },
      { fig: "03-psikolog-internal/action-bar", caption: "Bilah aksi psikolog internal.", marks: ["Ubah status depresi", "Rujuk ke psikolog"] },
      {
        steps: [
          "Untuk mengubah status depresi, ikuti langkah di Panduan Psikiater bagian Mengubah status depresi.",
          "Untuk merujuk, klik **Rujuk ke psikolog**, tulis alasan rujukan, lalu klik **Rujuk**.",
          "Untuk menutup konsultasi di tahap ini, klik **Selesai tanpa rujukan** dan tulis kesimpulan pendampingan."
        ]
      }
    ]
  },
  {
    id: "psikolog",
    title: "Panduan Psikolog",
    role: "Psikolog",
    intro: "Psikolog mendampingi pasien setelah psikolog internal merujuknya.",
    can: [
      "Membaca laporan, rekaman, dan catatan dari dosen serta psikolog internal.",
      "Mengubah status depresi setelah meninjau rekaman dan transkrip.",
      "Merujuk ke psikiater, atau menyelesaikan konsultasi tanpa rujukan."
    ],
    blocks: [
      { h: "Meninjau rujukan" },
      { p: "Panel **Catatan profesional lain** berisi alasan rujukan dari dosen dan psikolog internal. Ikon **Riwayat tes** membuka semua tes pasien beserta catatan pendampingan dan riwayat perubahan statusnya." },
      { fig: "04-psikolog/report-notes", caption: "Catatan dari dosen dan psikolog internal.", marks: ["Catatan profesional lain"] },
      { fig: "04-psikolog/history", caption: "Riwayat tes pasien beserta catatan pendampingan." },
      { h: "Merujuk ke psikiater" },
      {
        steps: [
          "Kembali ke laporan pasien dan klik **Rujuk ke psikiater**.",
          "Tulis alasan rujukan, lalu klik **Rujuk**. Psikiater yang tersedia langsung ditugaskan."
        ]
      },
      { fig: "04-psikolog/refer-dialog", caption: "Rujukan ke psikiater.", marks: ["Catatan rujukan"] }
    ]
  },
  {
    id: "psikiater",
    title: "Panduan Psikiater",
    role: "Psikiater",
    intro: "Psikiater adalah tahap terakhir alur konsultasi dan menutup alur setelah pendampingan selesai.",
    can: [
      "Membaca laporan, rekaman, dan seluruh catatan profesional sebelumnya.",
      "Mengubah status depresi beserta alasannya.",
      "Menutup alur konsultasi."
    ],
    blocks: [
      { h: "Mengubah status depresi" },
      {
        steps: [
          "Buka laporan pasien dan klik **Ubah status depresi**.",
          "Pilih **Status baru**. Status saat ini tidak ditawarkan.",
          "Tulis alasan perubahan dari peninjauan rekaman video dan transkrip pada **Catatan (wajib)**.",
          "Klik **Ubah status**."
        ]
      },
      { fig: "05-psikiater/status-dialog", caption: "Dialog ubah status depresi.", marks: ["Status baru", "Alasan perubahan"] },
      {
        note: {
          tone: "privasi",
          title: "Alasan perubahan dapat dibaca pasien dan keluarga",
          text: "Alasan perubahan dicantumkan di laporan peninjauan yang dapat dilihat pasien, dan dikirim ke orang tua/wali serta pimpinan kampus. Tulis dengan bahasa yang jelas dan menghormati pasien."
        }
      },
      { p: "Setelah status diubah, laporan pasien berubah menjadi **Laporan peninjauan profesional**, dan perubahan tercatat di **Riwayat status** pada Riwayat tes." },
      { fig: "05-psikiater/review-report", caption: "Laporan peninjauan profesional.", marks: ["Hasil peninjauan"] },
      { fig: "05-psikiater/status-history", caption: "Riwayat status pada Riwayat tes.", marks: ["Riwayat status"] },
      { h: "Menutup alur konsultasi" },
      {
        steps: [
          "Di laporan pasien, klik **Selesai tanpa rujukan**.",
          "Tulis kesimpulan pendampingan, lalu klik **Selesai**.",
          "Alur konsultasi tertutup; seluruh tahap bertanda selesai dan pasien dapat mengikuti tes berikutnya."
        ]
      },
      { fig: "05-psikiater/completed", caption: "Alur konsultasi yang sudah selesai.", marks: ["Tahapan konsultasi"] }
    ]
  },
  {
    id: "admin",
    title: "Panduan Admin",
    role: "Admin",
    intro: "Admin mengelola akun profesional, penugasan, kontak pimpinan kampus, dan artikel edukasi. Admin tidak memiliki akses ke data klinis pasien.",
    can: [
      "Melihat statistik pengguna dan penugasan.",
      "Membuat akun dosen, psikolog internal, psikolog, dan psikiater.",
      "Membuat dan mengakhiri penugasan.",
      "Mengelola kontak pimpinan kampus penerima notifikasi.",
      "Menulis, menerbitkan, dan menghapus artikel edukasi."
    ],
    blocks: [
      { h: "Dashboard admin" },
      { p: "Dashboard menampilkan **Pasien aktif**, **Profesional aktif**, **Penugasan aktif**, dan **Pasien belum didampingi**, serta menu Pengguna, Penugasan, Pimpinan kampus, Kelola artikel edukasi, dan Profil." },
      { fig: "06-admin/dashboard", caption: "Dashboard admin.", marks: ["Statistik"] },
      { h: "Membuat akun profesional" },
      {
        steps: [
          "Buka **Pengguna**.",
          "Isi **Nama lengkap**, **Email**, **Peran**, dan **Password awal** (minimal 12 karakter).",
          "Klik **Buat akun**. Akun baru tampil di tabel **Semua pengguna**.",
          "Berikan password awal secara langsung kepada pemilik akun. Saat pertama masuk, ia wajib menggantinya."
        ]
      },
      { fig: "06-admin/create-user", caption: "Formulir pembuatan akun profesional.", marks: ["Nama lengkap", "Email", "Peran", "Password awal"] },
      { note: { tone: "info", title: "Akun mahasiswa", text: "Mahasiswa mendaftar sendiri lewat halaman Daftar atau akun Google; admin tidak membuat akun pasien." } },
      { h: "Penugasan" },
      {
        p: "Penugasan menentukan profesional yang mendampingi pasien. Penugasan dibuat otomatis saat mahasiswa menghubungkan dosen dan saat pasien dirujuk. Admin juga dapat membuatnya secara manual."
      },
      {
        steps: [
          "Buka **Penugasan**.",
          "Pilih **Pasien** dan **Profesional**, tambahkan **Catatan untuk profesional** bila perlu.",
          "Klik **Buat penugasan**. Profesional langsung dapat melihat hasil pasien itu.",
          "Untuk mengakhiri penugasan, klik **Akhiri** pada daftar penugasan."
        ]
      },
      { fig: "06-admin/assignment", caption: "Membuat penugasan manual.", marks: ["Pasien", "Profesional"] },
      {
        note: {
          tone: "info",
          title: "Batas penugasan manual",
          text: "Pasien dapat ditugaskan ke dosen kapan saja. Penugasan ke psikolog internal, psikolog, atau psikiater hanya bisa untuk pasien yang sudah dirujuk ke tahap tersebut, karena penugasan langsung membuka chat dan akses ke hasil pasien."
        }
      },
      { h: "Pimpinan kampus" },
      {
        p: "Kontak pimpinan kampus menerima notifikasi WhatsApp setara orang tua/wali. **Rektorat** menerima semua mahasiswa, **Dekan** sesuai fakultas, dan **Kaprodi** sesuai fakultas dan program studi."
      },
      {
        steps: [
          "Buka **Pimpinan kampus**.",
          "Isi **Nama**, pilih **Jabatan**, lalu isi **Fakultas** (dekan dan kaprodi) dan **Program studi** (kaprodi).",
          "Isi **No. WhatsApp**, lalu klik **Tambah kontak**.",
          "Untuk menghapus kontak, klik ikon tempat sampah pada tabel Penerima notifikasi."
        ]
      },
      { fig: "06-admin/campus-leader", caption: "Menambah kontak pimpinan kampus.", marks: ["Jabatan", "Fakultas", "Program studi", "No. WhatsApp"] },
      { note: { tone: "penting", title: "Tulis nama fakultas dan prodi sama persis", text: "Fakultas dan program studi harus ditulis sama persis dengan yang diisi mahasiswa, agar notifikasi sampai ke dekan dan kaprodi yang tepat." } },
      { h: "Menulis dan menerbitkan artikel" },
      {
        steps: [
          "Buka **Kelola artikel**, lalu klik **Tambah artikel**.",
          "Tulis judul. Susun isi per blok: ketik **/** di blok kosong untuk memilih jenis blok, atau klik **Tambah blok**.",
          "Di panel **Pengaturan artikel**, isi **Ringkasan** (wajib, maksimal 600 karakter), serta **Sumber** dan **URL gambar sampul** bila ada.",
          "Klik **Pratinjau** untuk melihat tampilan artikel.",
          "Klik **Terbitkan**, atau **Simpan draft** bila belum siap. Artikel terbit tampil di halaman Edukasi mental."
        ]
      },
      { fig: "06-admin/article-editor", caption: "Editor artikel.", marks: ["Judul", "Tambah blok", "Ringkasan"] },
      {
        table: {
          head: ["Jenis blok", "Kegunaan"],
          widths: [32, 68],
          rows: [
            ["Paragraf", "Teks biasa. Awali baris dengan - untuk poin, **teks** untuk tebal."],
            ["Heading", "Judul bagian."],
            ["Paragraf pembuka", "Teks pembuka berukuran besar."],
            ["Callout", "Kotak sorotan."],
            ["Divider", "Garis pemisah."],
            ["Daftar poin", "Daftar berbutir."],
            ["Kotak berikon", "Kotak abu-abu dengan judul dan ikon."],
            ["Langkah berikon", "Ikon bulat dengan judul."],
            ["Kartu / Kartu info", "Kartu berjudul ungu atau biru."],
            ["Video YouTube", "Menyematkan video YouTube."],
            ["Penutup", "Kotak penutup di tengah."]
          ]
        }
      },
      { p: "Tekan **Enter** di baris kosong terakhir untuk membuat blok baru, dan **Backspace** di blok kosong untuk menghapusnya. Ikon panah di atas blok aktif memindahkan blok ke atas atau ke bawah." },
      { fig: "06-admin/article-published", caption: "Artikel yang sudah terbit di halaman Edukasi mental." }
    ]
  },
  {
    id: "privasi",
    title: "Privasi dan keamanan data",
    intro: "Ringkasan siapa yang dapat melihat data dan bagaimana data diproses.",
    blocks: [
      { h: "Akses data" },
      {
        table: {
          head: ["Data", "Dapat dilihat oleh"],
          widths: [36, 64],
          rows: [
            ["Hasil tes dan skor DASS-21", "Pasien dan profesional yang ditugaskan; laporan hasil tes juga dikirim ke orang tua/wali dan pimpinan kampus lewat WhatsApp."],
            ["Rekaman video dan transkrip", "Hanya pasien dan profesional yang ditugaskan kepada pasien."],
            ["Catatan pendampingan dan catatan rujukan", "Profesional yang ditugaskan kepada pasien."],
            ["Alasan perubahan status depresi", "Pasien dan profesional yang ditugaskan; dikirim ke orang tua/wali dan pimpinan kampus dalam laporan peninjauan."],
            ["Pesan chat", "Hanya kedua pihak dalam percakapan."],
            ["No. handphone pasien", "Pasien dan profesional yang ditugaskan."],
            ["Daftar akun", "Admin (nama, email, peran, status); admin tidak melihat data klinis."]
          ]
        }
      },
      { h: "Rekaman dan transkrip" },
      {
        list: [
          "Rekaman video disimpan di penyimpanan privat dan hanya dapat diputar oleh pasien dan profesional yang ditugaskan.",
          "Transkrip diproses di perangkat bila browser mendukung, atau melalui layanan pengenalan suara browser (misalnya Google pada Chrome dan Edge). Hal ini dijelaskan di persetujuan tes.",
          "Deteksi ekspresi wajah berjalan di perangkat; gambar kamera tidak dikirim untuk deteksi ini.",
          "Rekaman video dan transkrip tidak pernah dikirim lewat WhatsApp."
        ]
      },
      { h: "Kebiasaan aman" },
      {
        list: [
          "Jangan bagikan password. Gunakan password minimal 12 karakter.",
          "Keluar setelah memakai komputer bersama; login juga berakhir saat tab ditutup.",
          "Profesional: pastikan nomor WhatsApp di profil benar, karena notifikasi pasien dikirim ke nomor itu.",
          "Admin: berikan password awal secara langsung, bukan lewat grup percakapan."
        ]
      },
      {
        note: {
          tone: "penting",
          title: "Bantuan darurat",
          text: "Jika Anda atau orang di sekitar Anda dalam bahaya, hubungi layanan darurat 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8. Kontak bantuan kampus tercantum di aplikasi."
        }
      }
    ]
  },
  {
    id: "faq",
    title: "Tanya jawab dan pemecahan masalah",
    intro: "Masalah yang paling sering ditemui beserta cara mengatasinya.",
    blocks: [
      {
        table: {
          head: ["Masalah", "Penyebab dan solusi"],
          widths: [34, 66],
          rows: [
            ["Kamera atau mikrofon tidak terdeteksi", "Izinkan akses kamera dan mikrofon di pengaturan situs browser, tutup aplikasi lain yang memakai kamera, lalu klik Mulai rekam ulang."],
            ["Transkrip tidak muncul saat merekam", "Browser tidak mendukung pengenalan suara atau aksesnya ditolak. Video tetap direkam; gunakan Chrome atau Edge terbaru untuk transkrip langsung."],
            ["Rekaman berhenti sendiri", "Tab browser menjadi tidak aktif atau halaman dimuat ulang. Tes tidak dapat dijeda; ulangi dari pertanyaan pertama dan tetap di tab yang sama."],
            ["Rekaman gagal diunggah", "Periksa koneksi internet, lalu rekam ulang. Jangan tutup halaman sebelum rekaman tersimpan."],
            ["Tombol Setujui dan mulai membuka formulir profil", "Fakultas, program studi, atau nomor WhatsApp orang tua/wali belum diisi. Lengkapi lalu simpan profil."],
            ["Muncul Kamu masih dalam masa konsultasi", "Tes berikutnya baru bisa dilakukan setelah profesional menyelesaikan konsultasi dari tes sebelumnya."],
            ["Nomor dosen tidak cocok", "Pastikan nomor sama dengan No. WhatsApp di profil dosen. Minta dosen memeriksa profilnya. Chat dapat dicoba lagi lewat tombol Buka chat di laporan."],
            ["Dosen tidak menerima mahasiswa", "No. WhatsApp di profil dosen masih kosong atau berbeda dengan yang dimasukkan mahasiswa."],
            ["Tombol rujuk atau selesai tidak muncul", "Bilah aksi hanya untuk profesional di tahap yang sedang aktif. Setelah merujuk, aksi berpindah ke profesional berikutnya."],
            ["Sesi berakhir. Silakan masuk lagi.", "Masa login habis atau tab ditutup. Masuk kembali."],
            ["Lupa password", "Fitur atur ulang password belum tersedia di aplikasi. Hubungi pengelola Cemilan Kalbu."]
          ]
        }
      }
    ]
  },
  {
    id: "glosarium",
    title: "Glosarium",
    intro: "Istilah yang dipakai di aplikasi dan panduan ini.",
    blocks: [
      {
        table: {
          head: ["Istilah", "Arti"],
          widths: [30, 70],
          rows: [
            ["DASS-21", "Kuesioner 21 pernyataan untuk skrining depresi, kecemasan, dan stres."],
            ["Skrining", "Pemeriksaan awal untuk mengenali tanda masalah; bukan diagnosis."],
            ["Alur konsultasi", "Tahap pendampingan satu tes: dosen, lalu bila perlu psikolog internal, psikolog, dan psikiater."],
            ["Tahap aktif", "Tahap alur konsultasi yang sedang berjalan; hanya profesional di tahap ini yang dapat merujuk atau menyelesaikan."],
            ["Rujukan", "Pemindahan pendampingan ke tahap berikutnya, disertai alasan."],
            ["Status depresi", "Hasil tes: Tidak depresi, Depresi ringan, atau Depresi sedang–berat; dapat diubah profesional setelah peninjauan."],
            ["Laporan hasil tes", "Laporan setelah tes: hasil skrining, indikator rekaman, skor DASS-21, rekomendasi."],
            ["Laporan peninjauan", "Laporan setelah status depresi diubah profesional, berisi status baru dan alasannya."],
            ["Catatan pendampingan", "Catatan profesional untuk satu tes; hanya terlihat oleh profesional yang ditugaskan."],
            ["Penugasan", "Hubungan pasien dengan profesional yang mendampinginya."],
            ["Voice note / video note", "Pesan suara atau video singkat di chat."],
            ["Transkrip", "Teks hasil pengenalan ucapan pada rekaman video."],
            ["Pimpinan kampus", "Rektorat, dekan, dan kaprodi yang menerima notifikasi WhatsApp hasil tes."]
          ]
        }
      }
    ]
  }
];
