"use strict";

/**
 * Paket 10 artikel edukasi kesehatan mental remaja LennTera (diadaptasi dari draf 10 Desember 2026).
 * Catatan publikasi: draf untuk tinjauan psikolog klinis dan uji keterbacaan remaja; verifikasi akses dan jam layanan bantuan saat publikasi.
 * Tata letak memakai format blok di frontend/src/articleBlocks.ts dengan ikon valid di frontend/src/articleIcons.ts.
 * Idempoten: hanya menyisipkan artikel yang slug-nya belum ada di tabel articles.
 */

const helplineCard = `::card info Kalau kamu butuh bantuan sekarang
Ceritakan kepada orang dewasa yang kamu percaya atau tenaga kesehatan. Healing119: telepon **119 ekstensi 8** atau kunjungi **healing119.id**. Untuk keadaan darurat medis, hubungi **112**. Dalam aplikasi LennTera yang sudah beroperasi, gunakan fitur bantuan sesuai prosedur pendampingan.`;

const articles = [
  {
    slug: "kalau-hari-ini-terasa-berat-sekali",
    title: "Kalau hari ini terasa berat sekali",
    source_name: "LennTera · Bantuan segera (3 menit)",
    cover_image_url: "/articles/lenntera-01.webp",
    excerpt:
      "Kamu tidak harus menyelesaikan semuanya malam ini. Cukup lewati sepuluh menit ke depan: lakukan satu langkah kecil, lalu cari teman bicara.",
    body: `::lead
Kamu tidak harus menyelesaikan semuanya malam ini. Cukup lewati sepuluh menit ke depan.

Kalau kamu membuka halaman ini karena dadamu sesak, pikiranmu riuh, atau kamu merasa tidak sanggup lagi: kamu sudah melakukan satu hal yang benar, yaitu mencari sesuatu yang bisa membantu. Perasaan seberat ini terasa seperti akan selamanya. Pada kenyataannya ia naik dan turun, dan bagian paling berat biasanya tidak bertahan lama kalau kamu tidak menghadapinya sendirian.

## Lakukan ini dulu, sepuluh menit saja
- **Beri tahu satu orang** bahwa kamu sedang tidak baik-baik saja. Tidak perlu penjelasan panjang. Kalimat “Aku lagi berat banget, boleh temani aku?” sudah cukup. Orang itu bisa orang tua, kakak, guru, teman, atau konselor Healing119.
- **Pindah tempat.** Keluar kamar, duduk di dekat orang lain, atau ke teras. Mengubah tempat mengubah sedikit cara otak bekerja.
- **Tarik napas empat hitungan, tahan empat, embuskan enam.** Ulangi sepuluh kali. Ini bukan menyembuhkan apa pun; ini menurunkan alarm tubuh supaya kamu bisa berpikir.
- **Minum air dan makan sesuatu** kalau sudah lama tidak makan. Lapar dan lelah membuat semua pikiran terasa lebih gelap daripada kenyataannya.
- **Tunda keputusan besar apa pun sampai besok**, setelah kamu bicara dengan seseorang. Pikiran yang muncul saat sangat lelah bukan pikiran yang paling bisa dipercaya.

## Kalau pikiranmu mengarah untuk menyakiti diri atau mengakhiri hidup
Itu tanda rasa sakitmu sudah lebih besar daripada tenaga yang tersisa, bukan tanda kamu lemah atau rusak. Ini saatnya melibatkan orang dewasa sekarang, bukan nanti. Tekan tombol “Butuh bantuan sekarang” di aplikasi ini, atau telepon 119 lalu pilih ekstensi 8. Konselor di sana terbiasa mendengar hal seperti ini dan tidak akan kaget atau memarahi.

Kalau ada hal di sekitarmu yang membuat pikiran itu terasa lebih mudah dilakukan, minta orang lain menyimpannya untuk sementara. Kamu tidak perlu menjelaskan alasannya kalau belum sanggup.

## Besok
Setelah malam ini lewat, buka menu Rencana di aplikasi dan isi bersama psikolog. Itu daftar yang kamu buat saat tenang untuk dipakai saat tidak tenang, supaya lain kali kamu tidak perlu mengingat-ingat lagi.

${helplineCard}`
  },
  {
    slug: "ini-bukan-sekadar-hari-yang-buruk",
    title: "Ini bukan sekadar hari yang buruk",
    source_name: "LennTera · Mengenali diri (3 menit)",
    cover_image_url: "/articles/lenntera-02.webp",
    excerpt:
      "Semua orang punya hari jelek. Ada bedanya kalau hari jelek itu sudah berminggu-minggu. Kenali perubahan suasana hati dan kapan perlu bantuan.",
    body: `::lead
Semua orang punya hari jelek. Ada bedanya kalau hari jelek itu sudah berminggu-minggu.

Hari yang buruk biasanya punya sebab yang jelas dan membaik setelah tidur, cerita, atau akhir pekan. Yang perlu diperhatikan adalah ketika perasaan berat itu menetap, tidak lagi jelas sebabnya, dan mulai mengubah cara kamu menjalani hari.

## Tanda yang sebaiknya tidak kamu abaikan, apalagi kalau berlangsung lebih dari dua minggu:
- Hal yang dulu kamu suka terasa hambar: game, musik, nongkrong, semuanya terasa sama saja.
- Tidur berubah jauh: sulit tidur, bangun jam tiga pagi, atau tidur terus tapi tetap lelah.
- Kamu menarik diri tanpa sadar: chat tidak dibalas, ajakan ditolak, lebih banyak di kamar.
- Pikiran tentang dirimu jadi kejam: “aku beban”, “aku tidak berguna”, “semua lebih baik tanpa aku”.
- Mudah marah atau menangis karena hal kecil, lalu merasa bersalah setelahnya.
- Nilai turun, tugas menumpuk, dan kamu tidak peduli, padahal dulu peduli.
- Badan ikut mengeluh: sakit kepala, perut, nafsu makan berubah, tanpa sebab medis yang jelas.
- Kamu mulai memikirkan tidak ingin bangun lagi, menghilang, atau mengakhiri hidup, walau hanya sekilas.

Tidak semua tanda harus ada. Dua atau tiga tanda yang bertahan lama sudah cukup alasan untuk bicara dengan seseorang. Tanda terakhir cukup satu kali untuk langsung bicara hari ini juga.

## Kenapa ini sering terlewat
Remaja sering menyimpulkan “aku cuma malas” atau “aku lebay”. Keluarga sering menyimpulkan “namanya juga puber”. Keduanya membuat bantuan datang terlambat. Perasaan berat yang menetap bukan sifat buruk dan bukan fase yang harus dilewati sendirian; ia kondisi yang bisa ditangani, dan makin cepat makin ringan penanganannya.

## Yang bisa kamu lakukan minggu ini
::step chart Isi check-in harian di aplikasi selama tujuh hari
Pola yang terlihat di grafik lebih mudah dipercaya daripada ingatan.

::step chat Tulis satu kalimat: “Sejak kapan aku merasa begini?”
Jawabannya membantu psikolog memahami lebih cepat.

::step help Ceritakan pola itu ke satu orang dewasa yang kamu percaya
Atau langsung lewat chat psikolog di aplikasi.

${helplineCard}`
  },
  {
    slug: "rencana-keselamatanmu-lima-langkah",
    title: "Rencana keselamatanmu: lima langkah",
    source_name: "LennTera · Alat bantu (4 menit)",
    cover_image_url: "/articles/lenntera-03.webp",
    excerpt:
      "Dibuat saat kamu tenang, dipakai saat kamu tidak tenang. Lima menit mengisi peta dukungan ini bisa menyelamatkan malam yang sulit.",
    body: `::lead
Dibuat saat kamu tenang, dipakai saat kamu tidak tenang. Lima menit mengisi, bisa menyelamatkan malam yang sulit.

Rencana keselamatan adalah daftar pendek yang kamu tulis sendiri (idealnya bersama psikolog) tentang apa yang akan kamu lakukan kalau pikiran berat datang lagi. Saat krisis, otak sulit mengingat pilihan; rencana ini mengingatkannya untukmu. Di aplikasi, rencana ini ada di menu Rencana dan bisa dibaca psikolog serta perawat yang mendampingimu.

::step alert Langkah 1 · Tanda peringatanku
Apa yang biasanya terjadi sebelum pikiranmu memburuk? Contoh: tidak tidur dua malam, berhenti membalas chat, mulai menyalahkan diri sendiri, lebih sering sendirian. Tulis tiga yang paling sering. Ini alarm pribadimu.

::step smile Langkah 2 · Yang bisa kulakukan sendiri
Hal yang mengalihkan perhatian selama 20–30 menit, tanpa orang lain: mandi, jalan keluar, memutar satu playlist tertentu, menggambar, main dengan kucing, latihan napas di aplikasi. Pilih yang pernah terbukti membantu, bukan yang “seharusnya” membantu.

::step users Langkah 3 · Orang dan tempat yang membuatku lebih ringan
Siapa yang bisa kamu temui atau chat tanpa harus cerita masalahnya? Tempat mana yang membuatmu tenang: ruang tamu, rumah sepupu, masjid atau gereja, kantin sekolah? Tulis nama dan tempatnya.

::step phone Langkah 4 · Orang yang kuberi tahu kalau aku butuh bantuan
Minimal dua orang dewasa dengan nomor telepon: orang tua atau wali, guru BK, perawat, psikolog LennTera, dan Healing119 (119 ekstensi 8). Urutkan dari yang paling mudah dihubungi.

::step medkit Langkah 5 · Membuat sekitarku lebih aman
Kalau ada benda atau tempat yang membuat pikiran menyakiti diri terasa lebih dekat, sepakati dengan orang dewasa yang kamu percaya untuk menyimpannya atau menjauhkannya sementara. Kamu tidak perlu menyebutkan detailnya di artikel atau chat; cukup bicarakan langsung dengan psikolog atau orang tua.

## Cara memakainya
Saat tanda di langkah 1 muncul, jalankan langkah 2 dulu. Kalau 30 menit kemudian belum membaik, lanjut ke langkah 3, lalu 4. Tidak ada aturan harus berurutan; kalau kamu sudah tahu butuh manusia, loncat langsung ke langkah 4. Perbarui rencana ini setiap kali ada yang berubah, misalnya ada orang baru yang bisa diandalkan.

::note
**Satu hal untuk diingat:** rencana ini bukan janji bahwa kamu tidak akan pernah merasa berat lagi. Ini janji bahwa kamu tidak akan menghadapinya tanpa peta.

${helplineCard}`
  },
  {
    slug: "temanmu-bilang-ingin-menghilang",
    title: "Temanmu bilang ingin menghilang",
    source_name: "LennTera · Teman dan keluarga (4 menit)",
    cover_image_url: "/articles/lenntera-04.webp",
    excerpt:
      "Kamu tidak perlu jadi psikolog. Kamu cukup jadi teman yang tidak pergi, belajar mendengarkan, dan tahu orang dewasa yang harus dihubungi.",
    body: `::lead
Kamu tidak perlu jadi psikolog. Kamu cukup jadi teman yang tidak pergi dan tahu siapa yang harus dihubungi.

Kadang kalimatnya langsung: “Aku capek hidup.” Kadang samar: “Kalau aku nggak ada juga nggak ada yang nyariin.” Kadang hanya story yang gelap atau tiba-tiba membagikan barang-barangnya. Apa pun bentuknya, anggap serius. Lebih baik salah menganggap serius daripada salah menganggap bercanda.

## Yang bisa kamu lakukan
::step chat Tanyakan langsung, dengan tenang
“Kamu lagi kepikiran buat nyakitin diri atau mengakhiri hidup?” Bertanya tidak menanamkan ide; justru memberi izin untuk jujur. Kalau jawabannya ya, jangan panik di depannya. Katakan: “Makasih udah jujur. Aku di sini.”

::step heart Dengarkan lebih banyak daripada bicara
Jangan buru-buru memberi solusi, menasihati, atau membandingkan (“banyak yang lebih susah”). Kalimat yang membantu: “Kedengarannya berat banget.” “Sejak kapan?” “Apa yang paling bikin capek?”

::step users Libatkan orang dewasa, dan katakan padanya kamu akan melakukannya
Ini bagian yang paling sulit karena temanmu mungkin minta dirahasiakan. Jawab: “Aku sayang kamu, makanya aku nggak bisa simpan ini sendiri. Kita cari orang dewasa bareng, kamu pilih siapa.” Orang dewasa itu bisa orang tuanya, orang tuamu, guru BK, perawat sekolah, atau psikolog di aplikasi ini.

::step phone Kalau bahayanya terasa dekat malam ini
Jangan tinggalkan dia sendirian dan hubungi orang dewasa sekarang, atau telepon 119 ekstensi 8 bersama-sama. Kalau ada luka, 112.

::step seedling Tetap ada setelahnya
Chat biasa beberapa hari kemudian, ajak makan, duduk bareng di kelas. Yang membuat orang bertahan sering kali bukan percakapan besar, tapi kehadiran yang biasa.

## Yang tidak perlu kamu lakukan
- Menjanjikan rahasia yang tidak bisa kamu pegang.
- Memikul semuanya sendiri. Kamu teman, bukan penjaga 24 jam.
- Menantang atau meremehkan (“ah, kamu nggak berani”). Kalimat seperti ini berbahaya.
- Membagikan ceritanya ke grup atau media sosial.
- Menyalahkan diri kalau kamu tidak melihat tandanya lebih awal.

## Jaga dirimu juga
Menemani teman yang sedang berat itu melelahkan. Ceritakan ke orang dewasa yang kamu percaya bahwa kamu sedang menemani seseorang, tanpa harus membuka detail. Kalau kamu sendiri ikut terbawa, pakai menu Pendamping atau chat psikolog di aplikasi untuk dirimu sendiri.

${helplineCard}`
  },
  {
    slug: "yang-sering-salah-dipahami-tentang-bunuh-diri",
    title: "Yang sering salah dipahami tentang bunuh diri",
    source_name: "LennTera · Mengenali diri (4 menit)",
    cover_image_url: "/articles/lenntera-05.webp",
    excerpt:
      "Beberapa hal yang dianggap semua orang benar justru membuat orang yang sedang berat makin sulit minta tolong. Pahami fakta tanpa prasangka.",
    body: `::lead
Beberapa hal yang “semua orang tahu” justru membuat orang yang sedang berat makin sulit minta tolong.

::box chat “Orang yang membicarakannya tidak akan melakukannya.”
**Keliru.** Sebagian besar orang yang berada dalam bahaya memberi tanda lebih dulu, lewat kata-kata, tulisan, atau perubahan perilaku. Membicarakannya adalah cara meminta tolong, bukan cari perhatian.

::box help “Kalau ditanya, nanti malah terpikir.”
**Keliru.** Penelitian berulang menunjukkan bertanya langsung dan tenang tidak menambah risiko; yang terjadi justru sebaliknya, orang merasa lega karena ada yang mau mendengar.

::box brain “Itu pilihan orang yang egois atau lemah.”
**Keliru.** Pikiran mengakhiri hidup biasanya muncul ketika rasa sakit terasa lebih besar daripada tenaga untuk menanggungnya, sering disertai kondisi seperti depresi yang mengubah cara berpikir. Itu kondisi yang bisa ditangani, bukan cacat karakter.

::box alert “Kalau sudah memutuskan, tidak ada yang bisa mencegah.”
**Keliru.** Krisis paling tajam biasanya berlangsung singkat. Banyak orang yang pernah berada di titik itu kemudian lega karena ada yang menahan mereka, dan melanjutkan hidup. Jeda beberapa jam, ditemani, sering kali mengubah segalanya.

::box pulse “Setelah terlihat membaik, bahayanya lewat.”
**Tidak selalu.** Masa setelah krisis, termasuk setelah pulang dari rumah sakit, tetap memerlukan pendampingan. Itu sebabnya aplikasi ini terus menjadwalkan sesi dan check-in meski kamu sudah merasa lebih baik.

::box users “Anak-anak dan remaja tidak mungkin serius.”
**Keliru**, dan anggapan ini membuat banyak remaja tidak didengar. Perasaan remaja sama nyatanya dengan perasaan orang dewasa; yang berbeda hanya pengalaman menghadapinya, dan itu bisa dibantu.

## Yang benar dan layak diingat
- Pikiran seperti ini lebih umum daripada yang terlihat; kamu tidak aneh kalau pernah memilikinya.
- Pikiran bukan tindakan. Memilikinya bukan berarti kamu akan melakukannya, dan bukan alasan untuk malu meminta bantuan.
- Bantuan yang tepat bekerja: bicara dengan psikolog, dukungan keluarga, dan kadang pengobatan dari psikiater mengubah cara pikiran itu datang dan pergi.
- Kamu boleh meminta tolong sebelum “cukup parah”. Tidak ada ambang minimal untuk layak dibantu.

${helplineCard}`
  },
  {
    slug: "bicara-ke-orang-tua-tanpa-drama",
    title: "Bicara ke orang tua tanpa drama",
    source_name: "LennTera · Teman dan keluarga (3 menit)",
    cover_image_url: "/articles/lenntera-06.webp",
    excerpt:
      "Kamu tidak butuh kalimat sempurna. Kamu butuh satu kalimat pembuka dan waktu yang tepat untuk memulai percakapan penting dengan orang tua.",
    body: `::lead
Kamu tidak butuh kalimat sempurna. Kamu butuh satu kalimat pembuka dan waktu yang tepat.

Banyak remaja menunda bicara ke orang tua karena takut reaksinya: panik, marah, menyalahkan, atau malah menyepelekan. Ketakutan itu masuk akal. Tetapi orang tua yang tidak tahu tidak bisa membantu, dan kebanyakan orang tua lebih takut kehilangan anaknya daripada apa pun yang akan kamu ceritakan.

## Pilih waktu dan tempat
Bukan saat mereka baru pulang kerja atau sedang marah soal lain. Lebih mudah bicara sambil melakukan sesuatu: di mobil, saat mencuci piring, jalan ke warung. Tidak harus menatap mata.

::box chat Kalimat pembuka yang bisa dipakai
- “Ma/Pa, aku mau cerita sesuatu yang berat. Aku butuh didengar dulu, belum butuh dinasihati.”
- “Akhir-akhir ini aku sering merasa sangat sedih dan capek, dan aku nggak tahu kenapa.”
- “Aku ikut program di sekolah/rumah sakit yang namanya LennTera, dan psikolognya menyarankan aku cerita ke kalian.”
- Kalau lisan terlalu sulit: tulis di kertas atau chat, lalu bilang “tolong baca, nanti kita ngobrol.”

Kalau kamu sedang memikirkan menyakiti diri atau mengakhiri hidup, katakan itu juga, walau sulit. Orang tua perlu tahu untuk bisa menjagamu. Kalimatnya boleh sesederhana: “Aku pernah kepikiran nggak mau hidup lagi. Aku takut, dan aku butuh bantuan.”

## Kalau reaksinya tidak seperti harapanmu
Sebagian orang tua kaget lalu bereaksi keras, bukan karena tidak peduli, tapi karena takut. Beri mereka waktu satu dua hari; banyak yang kembali dengan sikap berbeda. Kalau tetap tidak bisa diajak bicara, kamu tidak harus berhenti di situ: ada wali lain, guru BK, perawat, atau psikolog di aplikasi ini yang bisa membantu menjembatani, termasuk lewat chat bersama orang tua yang dibuka psikolog.

## Yang boleh kamu minta
Kamu boleh meminta mereka tidak langsung menceramahi, tidak membandingkan dengan saudara, dan tidak menyita ponsel sebagai reaksi pertama. Kamu juga boleh meminta mereka ikut menemui psikolog. Permintaan yang jelas lebih mudah dipenuhi daripada harapan yang tidak diucapkan.

${helplineCard}`
  },
  {
    slug: "apa-yang-terjadi-saat-bertemu-psikolog",
    title: "Apa yang terjadi saat bertemu psikolog",
    source_name: "LennTera · Mencari bantuan (3 menit)",
    cover_image_url: "/articles/lenntera-07.webp",
    excerpt:
      "Bukan tes, bukan sidang, bukan tempat orang yang dianggap aneh. Cari tahu apa yang biasanya terjadi di pertemuan pertama dengan psikolog.",
    body: `::lead
Bukan tes, bukan sidang, bukan tempat orang “gila”. Begini pertemuan pertama biasanya berjalan.

::box chat Sebelum bertemu
Kamu tidak perlu menyiapkan cerita rapi. Psikolog terbiasa memulai dari “aku nggak tahu mau mulai dari mana.” Kalau membantu, bawa catatan check-in dari aplikasi atau satu kalimat tentang sejak kapan kamu merasa begini.

::box users Pertemuan pertama, kira-kira 45–60 menit
Psikolog akan menjelaskan dulu apa yang dirahasiakan dan apa yang tidak. Yang tidak bisa dirahasiakan hanya satu jenis: kalau ada bahaya nyata bagi keselamatanmu atau orang lain, psikolog akan melibatkan orang tua atau wali, dan biasanya memberitahumu dulu sebelum melakukannya. Selebihnya, cerita tentang sekolah, teman, keluarga, pacar, atau apa pun tetap di ruangan itu.

::box help Pertanyaan yang diajukan psikolog
Setelah itu psikolog bertanya tentang apa yang kamu rasakan, sejak kapan, apa yang berubah, bagaimana tidur dan makan, dan apakah pernah ada pikiran menyakiti diri. Pertanyaan terakhir itu rutin ditanyakan ke semua orang, bukan karena kamu dicurigai. Jawab sejujurnya; itu satu-satunya cara bantuan yang kamu dapat sesuai dengan yang kamu butuhkan.

::box ban Yang tidak akan terjadi
Tidak ada yang memarahi, mendiagnosis dalam lima menit, memaksamu menangis, atau langsung memberi obat. Kalau psikolog menilai kamu perlu bertemu psikiater, itu dibicarakan denganmu dan orang tuamu dulu, dan psikiater pun memulai dengan bicara, bukan resep.

::box seedling Setelah pertemuan
Biasanya ada kesepakatan kecil: jadwal berikutnya, satu dua hal untuk dicoba, dan rencana keselamatan kalau kamu pernah punya pikiran berat. Kalau kamu merasa tidak cocok dengan psikolognya, itu boleh dikatakan dan boleh ganti. Cocok itu penting, dan bukan kegagalan siapa pun.

::note
**Kalau kamu malu atau takut dicap:** datang ke psikolog sama wajarnya dengan ke dokter gigi; bedanya hanya bagian tubuh yang dirawat. Kebanyakan orang yang pernah datang menyesal satu hal saja: tidak datang lebih awal.

${helplineCard}`
  },
  {
    slug: "tidur-layar-dan-suasana-hati",
    title: "Tidur, layar, dan suasana hati",
    source_name: "LennTera · Kebiasaan harian (3 menit)",
    cover_image_url: "/articles/lenntera-08.webp",
    excerpt:
      "Bukan ceramah soal HP. Ini tentang satu kebiasaan yang paling cepat mengubah perasaanmu dan cara menjaga tidur dengan perubahan kecil yang realistis.",
    body: `::lead
Bukan ceramah soal HP. Ini tentang satu hal yang paling cepat mengubah perasaanmu, dan paling sering diabaikan.

Kalau ada satu kebiasaan yang paling kuat memengaruhi suasana hati remaja, itu tidur. Kurang tidur dua tiga malam berturut-turut membuat semua hal terasa lebih berat, lebih menyebalkan, dan lebih tanpa harapan; bukan karena hidupmu berubah, tapi karena otak yang lelah menilai segalanya lebih gelap. Remaja butuh sekitar 8–10 jam, dan jam biologis remaja memang bergeser lebih malam, jadi ini bukan soal malas.

## Kenapa layar ikut dibahas
Bukan karena layar itu jahat. Tiga hal yang terjadi kalau ponsel ikut ke tempat tidur: cahaya dan konten yang seru menunda kantuk; scroll tanpa akhir mencuri satu dua jam tanpa terasa; dan malam adalah saat pikiran paling rentan, sehingga konten sedih atau perbandingan dengan hidup orang lain mendarat lebih keras daripada di siang hari.

## Tiga perubahan kecil yang terbukti membantu
::step bed Jam bangun yang sama setiap hari
Termasuk akhir pekan, selisih maksimal satu jam. Ini lebih penting daripada jam tidur, karena jam bangun yang mengatur kantuk malam berikutnya.

::step phone Ponsel di luar jangkauan tangan 30 menit sebelum tidur
Taruh di meja, bukan di bantal. Pakai alarm biasa kalau perlu. Kalau sulit, mulai dari 10 menit.

::step smile Satu rutinitas penutup yang sama
Cuci muka, matikan lampu besar, baca beberapa halaman, atau latihan napas di aplikasi. Otak belajar bahwa urutan itu berarti “selesai”.

## Kalau kamu tidak bisa tidur karena pikiran berputar
Bangun, duduk di tempat lain dengan lampu redup, tulis pikiran itu di kertas (bukan di ponsel), lalu kembali saat mengantuk. Tempat tidur sebaiknya hanya untuk tidur, bukan untuk berdebat dengan pikiran sendiri. Kalau ini terjadi hampir setiap malam selama dua minggu, ceritakan ke psikolog; sulit tidur yang menetap sering menjadi bagian dari perasaan berat yang perlu ditangani bersama.

::box medkit Catatan untuk yang sedang dirawat atau minum obat
Beberapa obat dan kondisi medis mengubah tidur. Jangan mengubah jam minum obat sendiri; bicarakan dengan dokter atau perawatmu.

${helplineCard}`
  },
  {
    slug: "sakit-yang-lama-dan-perasaan-yang-ikut-berat",
    title: "Sakit yang lama dan perasaan yang ikut berat",
    source_name: "LennTera · Penyakit kronis (4 menit)",
    cover_image_url: "/articles/lenntera-09.webp",
    excerpt:
      "Tubuhmu sedang bekerja keras. Wajar kalau perasaanmu ikut lelah, dan itu juga layak dirawat bersama tim medis serta pendamping.",
    body: `::lead
Tubuhmu sedang bekerja keras. Wajar kalau perasaanmu ikut lelah, dan itu juga layak dirawat.

Hidup dengan penyakit yang lama, seperti kanker, ginjal, jantung, atau penyakit autoimun, berarti hidup dengan jadwal rumah sakit, obat yang membuat badan tidak nyaman, sekolah yang tertinggal, dan teman yang kadang tidak tahu harus bersikap bagaimana. Di tengah semua itu, perasaan sedih, marah, takut, atau kosong bukan tanda kamu “tidak kuat”. Itu reaksi yang masuk akal terhadap situasi yang memang berat.

## Perasaan yang sering muncul dan jarang dibicarakan
- Merasa jadi beban keluarga, apalagi kalau melihat orang tua lelah atau soal biaya.
- Marah pada tubuh sendiri, atau iri pada teman yang hidupnya “normal”.
- Takut pada hasil pemeriksaan berikutnya, dan lelah terus-menerus takut.
- Kehilangan hal yang dulu jadi identitasmu: olahraga, rambut, kegiatan sekolah.
- Kadang berpikir “kalau aku tidak ada, semua jadi lebih ringan.” Pikiran ini cukup sering muncul pada orang yang sakit lama. Ia perlu diceritakan, bukan disimpan, karena ada bantuan khusus untuknya.

## Yang membantu, menurut remaja lain yang pernah di posisimu
::step medkit Pisahkan nyeri tubuh dari nyeri perasaan saat bercerita ke tim medis
Perawat dan dokter sering bertanya “ada keluhan?” dan maksudnya tubuh. Kamu boleh menjawab: “Badan oke, tapi perasaanku lagi berat.” Tim medismu bisa menghubungkanmu dengan psikolog; itu bagian dari perawatan, bukan tambahan.

::step heart Pegang satu hal yang tetap milikmu, sekecil apa pun
Playlist, menggambar, satu teman yang selalu kabari, satu serial yang ditonton bareng orang tua. Saat banyak hal diambil penyakit, satu hal yang tetap jadi jangkar.

::step smile Boleh marah, boleh sedih, tidak harus “tetap semangat” setiap hari
Orang di sekitarmu mungkin memintamu kuat karena mereka sendiri takut. Kamu boleh bilang: “Hari ini aku lagi nggak bisa semangat, temani aja.”

::step search Tanya yang ingin kamu tahu tentang penyakitmu ke dokter
Bukan ke internet tengah malam. Ketidakpastian lebih melelahkan daripada kabar yang jelas, bahkan kabar yang sulit.

::step chart Pakai check-in harian di aplikasi walau sedang dirawat
Perawat jiwa dan psikolog yang mendampingimu melihatnya, dan itu cara termudah memberi tahu “hari ini berat” tanpa harus mengucapkannya.

## Untuk hari-hari di ruang rawat
Minta jendela atau kursi di dekat orang lain, bukan menghadap tembok. Atur satu waktu tetap untuk video call teman. Minta sekolah memberi tugas kecil yang bisa dikerjakan, supaya tetap merasa menjadi murid, bukan hanya pasien.

${helplineCard}`
  },
  {
    slug: "kosong-bosan-merasa-tidak-berguna",
    title: "Kosong, bosan, merasa tidak berguna",
    source_name: "LennTera · Kebiasaan harian (3 menit)",
    cover_image_url: "/articles/lenntera-10.webp",
    excerpt:
      "Saat tidak ada yang terasa menarik, menunggu mood datang tidak bekerja. Lima menit tindakan kecil tetap berarti untuk memulai lagi.",
    body: `::lead
Saat tidak ada yang terasa menarik, menunggu “mood” datang tidak bekerja. Yang bekerja justru kebalikannya.

Ada jenis berat yang bukan sedih meledak-ledak, melainkan datar: bangun tanpa alasan, scroll tanpa menikmati, semua terasa percuma. Dari luar terlihat seperti malas; dari dalam terasa seperti baterai yang tidak mau terisi. Pola ini umum pada perasaan berat yang menetap, dan ia punya jebakan: makin sedikit yang kamu lakukan, makin sedikit tenaga yang kembali, makin kuat pikiran “aku memang tidak berguna”.

## Yang berhasil memutus lingkaran itu
Bukan motivasi. Motivasi biasanya datang setelah bergerak, bukan sebelumnya. Jadi urutannya dibalik: lakukan hal yang sangat kecil dulu, perasaannya menyusul.

::step run Pilih satu tindakan yang selesai dalam lima menit dan tidak butuh mood
Merapikan satu sudut meja, menyiram tanaman, keluar sampai pagar, membalas satu chat, mandi. Bukan “belajar dua jam”.

::step plus Tulis sebelum melakukannya, centang setelahnya
Menu Jurnal di aplikasi bisa dipakai. Centang itu bukti kecil yang melawan kalimat “aku tidak melakukan apa-apa”.

::step smile Satu hal yang menyenangkan, satu hal yang berguna, setiap hari
Keduanya kecil. Menyenangkan: lagu, kucing, matahari sore. Berguna: satu soal, satu piring dicuci.

::step users Bertemu manusia walau tidak ingin
Duduk di ruang keluarga saja sudah dihitung. Isolasi memperkuat rasa kosong lebih cepat daripada apa pun.

::step seedling Ulangi besok
Bukan tambah; ulangi. Setelah satu minggu, baru tambah satu.

## Tentang kalimat “aku tidak berguna”
Pikiran itu terdengar seperti kesimpulan, padahal ia gejala: ia muncul saat tenaga habis, dan menghilang saat tenaga kembali. Kamu tidak perlu membantahnya dengan argumen; cukup tidak mengambil keputusan besar berdasarkan kalimat yang hanya muncul saat kamu paling lelah. Kalau kalimat itu mulai berubah menjadi “lebih baik aku tidak ada”, itu bukan lagi soal kebiasaan harian; itu saatnya bicara dengan psikolog hari ini juga.

## Kapan ini perlu lebih dari langkah kecil
Kalau dua minggu langkah kecil tidak mengubah apa pun, atau kamu bahkan tidak sanggup memulai yang lima menit, itu informasi penting, bukan kegagalan. Ceritakan ke psikolog di aplikasi; ada pendekatan lain yang bisa dipakai bersama.

${helplineCard}`
  }
];

module.exports = {
  articles,
  async up(queryInterface) {
    const [admins] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id LIMIT 1"
    );
    if (!admins[0]) throw new Error("Seeder artikel membutuhkan minimal satu admin aktif sebagai penulis.");

    const slugs = articles.map((article) => article.slug);
    const [existingRows] = await queryInterface.sequelize.query(
      "SELECT slug FROM articles WHERE slug IN (:slugs)",
      { replacements: { slugs } }
    );
    const existingSlugs = new Set(existingRows.map((row) => row.slug));
    const missing = articles.filter((article) => !existingSlugs.has(article.slug));
    if (missing.length === 0) return;

    const now = new Date();
    await queryInterface.bulkInsert(
      "articles",
      missing.map((article) => {
        const index = articles.findIndex((item) => item.slug === article.slug);
        return {
          ...article,
          author_id: admins[0].id,
          status: "published",
          published_at: new Date(now.getTime() - index * 60_000),
          created_at: now,
          updated_at: now
        };
      })
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("articles", {
      slug: { [Sequelize.Op.in]: articles.map((article) => article.slug) }
    });
  }
};
