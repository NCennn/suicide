"use strict";

/**
 * Artikel edukasi dari web lama (https://kalbu.my.id/articles, diambil 2026-10-13), teks disalin apa adanya.
 * Tata letak (kotak, langkah berikon, kartu, video, sorotan) memakai format blok di frontend/src/articleBlocks.ts.
 * Sampul disalin ke frontend/public/articles/ (dikonversi ke WebP). Butuh migration 20261013000300.
 * Penulis = admin aktif pertama; seed gagal jika belum ada admin (jalankan seeder demo-users atau buat admin dulu).
 */

const articles = [
  {
    slug: "apakah-pikiran-dan-perilaku-saya-normal",
    title: "Apakah Pikiran dan Perilaku Saya Normal? Memahami dan Mengatasi Keraguan Diri",
    source_name: "Satu Persen - Indonesian Life School",
    cover_image_url: "/articles/1.webp",
    excerpt:
      "Merupakan pengalaman umum manusia untuk bertanya-tanya apakah pikiran, perasaan, atau perilaku kita \"normal.\" Pertanyaan ini sering muncul dalam berbagai situasi, mulai dari diskusi online hingga refleksi pribadi...",
    body: `::lead
Merupakan pengalaman umum manusia untuk bertanya-tanya apakah pikiran, perasaan, atau perilaku kita "normal." Pertanyaan ini sering muncul dalam berbagai situasi, mulai dari diskusi online hingga refleksi pribadi. Alasan mendasar di balik rasa ingin tahu ini adalah kebutuhan bawaan kita untuk berhubungan dengan orang lain. Kita khawatir jika kita terlalu berbeda, kita mungkin tidak dapat terhubung dengan orang lain, dan mereka mungkin tidak dapat terhubung dengan kita.

::video MKJppZ18FYU Memahami dan Mengatasi Keraguan Diri

## Mengapa Kita Mempertanyakan Kenormalan Kita?
Terus-menerus mempertanyakan kenormalan diri sendiri tidak serta merta menjadi pertanda bahwa Anda tidak normal, tetapi bisa jadi tidak sehat bagi kesejahteraan mental Anda. "Normal" seringkali relatif terhadap lingkungan dan orang-orang yang Anda bandingkan dengan diri Anda. Namun, tindakan terus-menerus mempertanyakan diri sendiri dapat berasal dari beberapa faktor:

::box dot Kurangnya Hubungan Dekat
Jika Anda tidak memiliki hubungan yang mendalam dengan orang lain, akan lebih sulit untuk mengukur apa yang tipikal atau memahami bagaimana orang lain berpikir dan berperilaku. Hal ini dapat menyebabkan Anda bertanya-tanya apakah Anda mirip dengan mereka.

::box dot Hidup dengan Kecemasan
Pengalaman masa lalu yang sering disalahkan atau hidup dengan individu yang toksik dapat menimbulkan ketakutan untuk membuat kesalahan. Ketakutan ini dapat bermanifestasi sebagai terus-menerus bertanya-tanya apakah tindakan atau pikiran Anda "normal" untuk menghindari kesalahan yang dirasakan.

::box dot Overthinking
Sederhananya, Anda mungkin terlalu banyak berpikir. Jika Anda merasa sulit untuk menenangkan pikiran dan sering memikirkan kejadian masa lalu atau masa depan, Anda mungkin cenderung terlalu menganalisis kenormalan Anda sendiri.

## Apa yang Harus Dilakukan?
Meskipun pertanyaan tentang kenormalan diri mungkin terasa sangat personal, inti masalahnya adalah kecenderungan untuk terus-menerus mempertanyakan diri sendiri yang perlu diperhatikan.

::card primary Untuk Kekhawatiran Serius
Jika pertanyaan Anda melibatkan pikiran dan emosi inti Anda, kemungkinan ada masalah yang lebih dalam yang sedang terjadi. Mencari jawaban cepat di internet mungkin tidak cukup. Disarankan untuk berbicara dengan seseorang yang dapat membantu Anda membongkar kecemasan yang mendasari ini. Jika Anda tidak memiliki seseorang yang Anda percayai, mencari konsultasi profesional dapat sangat bermanfaat.

::card info Untuk Kekhawatiran yang Tampaknya Kecil
Jika Anda menemukan diri Anda terobsesi dengan hal-hal yang tampaknya sepele, ini bisa menjadi indikator kuat dari overthinking. Berkonsultasi dengan seseorang juga dapat membantu dalam situasi ini, karena mereka dapat membantu Anda mengembangkan strategi untuk mengelola pikiran berlebih.

## Membangun Pola Pikir yang Lebih Sehat
Kami mendorong Anda untuk:

::step heart Menumbuhkan Kedamaian Batin
Berusahalah menenangkan pikiran Anda melalui teknik relaksasi, meditasi, atau aktivitas yang Anda nikmati.

::step users Membangun Hubungan yang Sehat
Membina hubungan yang dekat dan suportif dengan orang-orang di sekitar Anda. Koneksi yang bermakna dapat memberikan perspektif dan dukungan emosional yang berharga.

::note
**Pikiran yang tenang dan hubungan yang sehat adalah kunci** untuk menjalani hidup yang memuaskan dan mengurangi kecenderungan untuk terus-menerus mempertanyakan diri sendiri.

::closing Terakhir, jika Anda merasa sendirian dalam mempertanyakan kenormalan Anda, ingatlah bahwa banyak orang lain mengalami hal yang sama.
Anda tidak sendirian dalam kekhawatiran Anda.`
  },
  {
    slug: "seberapa-penting-kesehatan-mental-untuk-kita",
    title: "Seberapa Penting Kesehatan Mental Untuk Kita?",
    source_name: "Mikoo Animation",
    cover_image_url: "/articles/2.webp",
    excerpt:
      "Kesehatan mental adalah keadaan sejahtera di mana pikiran dan kondisi batin seseorang normal, damai, dan tenang, memungkinkan mereka untuk melakukan aktivitas dan menikmati hidup secara normal dan damai. Ini mencakup kesejahteraan emosional, psikologis, dan sosial, membantu individu berpikir...",
    body: `## Pentingnya Kesehatan Mental

::lead
Kesehatan mental adalah keadaan sejahtera di mana pikiran dan kondisi batin seseorang normal, damai, dan tenang, memungkinkan mereka untuk melakukan aktivitas dan menikmati hidup secara normal dan damai. Ini mencakup kesejahteraan emosional, psikologis, dan sosial, membantu individu berpikir, merasa, dan bertindak dalam menanggapi stres, berhubungan dengan orang lain, dan membuat keputusan yang tepat. Kesehatan mental adalah komponen penting dalam setiap tahap kehidupan, dari masa kanak-kanak hingga usia tua. Oleh karena itu, menjaga kesehatan mental yang baik sangat penting untuk menghindari stres, kesulitan mengendalikan emosi, dan gangguan dalam berpikir, merasa, bertindak, dan mengambil keputusan.

::video MvSkn9svGGw Pentingnya Kesehatan Mental

## Faktor-faktor yang Mempengaruhi Kesehatan Mental
Kesehatan mental seseorang dapat berfluktuasi dari waktu ke waktu, tergantung pada berbagai faktor kehidupan. Misalnya, berbagai tuntutan dan beban dapat menyebabkan memburuknya kesehatan mental dan peningkatan stres. Faktor-faktor lain yang dapat mengganggu kesehatan mental meliputi:

::box dot Faktor biologis
Genetika atau ketidakseimbangan kimia di otak dapat mempengaruhi kesehatan mental seseorang.

::box dot Pengalaman hidup
Menjadi korban kekerasan atau pelecehan dapat berdampak signifikan pada kesehatan mental seseorang.

::box dot Riwayat keluarga
Riwayat masalah kesehatan mental dalam keluarga dapat meningkatkan risiko seseorang mengalami masalah serupa.

::box dot Pilihan gaya hidup
Pilihan gaya hidup yang buruk dapat memperburuk kondisi kesehatan mental seseorang.

## Cara Menjaga Kesehatan Mental
Berikut adalah beberapa cara untuk menjaga kesehatan mental yang baik:

::step chat Curhat kepada individu terpercaya
Berbagi perasaan dengan orang yang membuat Anda merasa nyaman dan didukung.

::step run Tetap aktif secara fisik
Aktivitas fisik secara teratur dapat meningkatkan mood dan mengurangi stres.

::step food Mengadopsi gaya hidup sehat
Makan makanan bergizi, tidur cukup, dan menjaga keseimbangan hidup.

::step ban Hindari alkohol, merokok, dan narkoba
Zat-zat ini dapat memperburuk masalah kesehatan mental yang ada.

::step users Bersosialisasi dengan teman dan keluarga
Menjaga hubungan sosial yang sehat dapat memberikan dukungan emosional yang penting.

::step help Jangan ragu untuk meminta bantuan
Mencari bantuan profesional saat diperlukan adalah tanda kekuatan, bukan kelemahan.

::step smile Selalu berpikir positif
Mengembangkan pola pikir positif dapat membantu mengatasi tantangan hidup.

::step heart Menerima dan bersyukur
Bersyukur atas apa yang Anda miliki dapat meningkatkan kesejahteraan mental.

::step medkit Latih penyembuhan diri
Teknik seperti meditasi, yoga, atau mindfulness dapat membantu menenangkan pikiran.

::note
**Kesehatan mental yang baik adalah fondasi penting** untuk menjalani kehidupan yang seimbang dan memuaskan. Jangan ragu untuk memprioritaskan kesejahteraan mental Anda.

::closing Ingatlah bahwa menjaga kesehatan mental sama pentingnya dengan menjaga kesehatan fisik.
Anda berhak untuk merasa baik secara mental dan emosional.`
  },
  {
    slug: "manajemen-stres-untuk-kehidupan-kampus-yang-seimbang",
    title: "Manajemen Stres untuk Kehidupan Kampus yang Seimbang",
    source_name: "Team Cemilan Kalbu",
    cover_image_url: "/articles/3.webp",
    excerpt:
      "Di tengah kesibukan dan tekanan hidup modern, sering kali kita lupa bahwa kesehatan mental sama pentingnya dengan kesehatan fisik. Banyak orang terbiasa mengejar kesuksesan dan produktivitas tanpa memberi ruang bagi diri sendiri untuk berhenti sejenak...",
    body: `## Langkah Awal Menuju Hidup yang Lebih Seimbang

::lead
Di tengah kesibukan dan tekanan hidup modern, sering kali kita lupa bahwa kesehatan mental sama pentingnya dengan kesehatan fisik. Banyak orang terbiasa mengejar kesuksesan dan produktivitas tanpa memberi ruang bagi diri sendiri untuk berhenti sejenak dan bertanya: "Apakah aku benar-benar merasa baik-baik saja?" Artikel ini akan membahas langkah awal yang bisa diambil untuk mulai membangun hidup yang lebih seimbang—secara fisik, mental, dan emosional.

::box balance 1. Mengenali Arti Seimbang
Hidup seimbang bukan berarti semua aspek kehidupan harus sempurna setiap saat. Hidup seimbang berarti mampu mengatur waktu dan energi antara pekerjaan, keluarga, relasi sosial, istirahat, dan waktu untuk diri sendiri. Hidup seimbang adalah tentang kesadaran diri, bukan kesempurnaan.

::box brain 2. Memahami Pentingnya Kesehatan Mental
Kesehatan mental mencakup kondisi emosional, psikologis, dan sosial kita. Hal ini memengaruhi cara kita berpikir, merasa, dan bertindak. Saat mental kita sehat, kita dapat menghadapi tantangan, membangun relasi yang positif, dan membuat keputusan yang baik.
Sayangnya, banyak orang baru menyadari pentingnya kesehatan mental saat sudah berada di titik lelah atau stres yang berat. Oleh karena itu, edukasi sejak dini menjadi kunci.

## 3. Langkah-Langkah Praktis Memulai Perubahan

::step heart a. Kenali dan Terima Emosi
Bukan hal memalukan untuk merasa sedih, marah, atau cemas. Emosi adalah bagian alami dari hidup. Belajarlah mengenali apa yang sedang dirasakan dan mengapa. Menuliskannya dalam jurnal atau membicarakannya dengan orang yang dipercaya bisa sangat membantu.

::step run b. Jaga Pola Hidup Sehat
Olahraga ringan, tidur cukup, dan pola makan seimbang sangat berpengaruh terhadap kondisi mental. Aktivitas fisik seperti berjalan kaki 30 menit sehari bisa meningkatkan hormon endorfin yang memicu rasa bahagia.

::step phone c. Atur Waktu Istirahat dan Digital Detox
Terlalu lama di depan layar atau tenggelam dalam pekerjaan tanpa jeda dapat menyebabkan kelelahan mental. Sisihkan waktu khusus untuk beristirahat, berdoa, meditasi, atau sekadar menikmati alam.

::step help d. Jangan Takut Minta Bantuan
Jika merasa kewalahan, tidak ada salahnya untuk berkonsultasi dengan psikolog atau konselor. Membicarakan perasaan dengan tenaga profesional bukan tanda kelemahan, melainkan langkah cerdas untuk menjaga diri.

::box users 4. Bangun Support System
Lingkungan yang positif sangat memengaruhi kesehatan mental. Kelilingi diri dengan orang-orang yang mendukung, mau mendengar, dan tidak menghakimi. Jika belum menemukannya, pertimbangkan bergabung dalam komunitas atau kelompok support.

::box seedling 5. Mulai dari Hal Kecil
Perubahan besar tidak terjadi dalam semalam. Mulailah dari kebiasaan kecil: bangun pagi dengan rasa syukur, menulis tiga hal yang disyukuri setiap hari, atau sekadar mengatakan "tidak" ketika memang perlu istirahat.

::note
**Ingatlah bahwa menjaga keseimbangan hidup adalah proses,** bukan tujuan akhir. Bersabarlah dengan diri sendiri dan rayakan setiap kemajuan kecil yang Anda buat.`
  },
  {
    slug: "pentingnya-pola-tidur-sehat-bagi-kesehatan-mental",
    title: "Pentingnya Pola Tidur Sehat bagi Kesehatan Mental",
    source_name: "Team Cemilan Kalbu",
    cover_image_url: "/articles/4.webp",
    excerpt:
      "Tidur bukan hanya tentang mengistirahatkan tubuh—tetapi juga pikiran. Sayangnya, di tengah gaya hidup cepat dan padat saat ini, banyak orang menganggap kurang tidur sebagai hal biasa. Padahal, tidur yang cukup dan berkualitas adalah fondasi...",
    body: `## Tidur dan Kesehatan Mental

::lead
Tidur bukan hanya tentang mengistirahatkan tubuh—tetapi juga pikiran. Sayangnya, di tengah gaya hidup cepat dan padat saat ini, banyak orang menganggap kurang tidur sebagai hal biasa. Padahal, tidur yang cukup dan berkualitas adalah fondasi penting bagi kesehatan mental kita.

::box brain 1. Tidur dan Otak: Hubungan yang Tidak Bisa Dipisahkan
Selama tidur, otak tidak benar-benar "mati". Justru, otak bekerja keras memproses informasi, memperkuat ingatan, dan mengatur ulang sistem saraf. Ini menjelaskan mengapa tidur yang cukup dapat membantu kita berpikir lebih jernih, fokus, dan merasa lebih tenang saat bangun keesokan harinya.

::box alert 2. Dampak Kurang Tidur terhadap Kesehatan Mental
Beberapa dampak negatif kurang tidur terhadap kondisi psikologis dan emosional antara lain:

::step rain Meningkatkan Risiko Depresi dan Kecemasan
Penelitian menunjukkan bahwa orang dengan gangguan tidur kronis memiliki risiko lebih tinggi mengalami depresi dan gangguan kecemasan.

::step bolt Menurunkan Kemampuan Mengelola Emosi
Kurang tidur membuat seseorang lebih mudah marah, tersinggung, dan sulit mengendalikan emosi, bahkan dalam situasi kecil.

::step chart Memperburuk Kondisi Mental yang Sudah Ada
Jika seseorang sudah memiliki gangguan mental (seperti bipolar atau PTSD), tidur yang tidak teratur bisa memperburuk gejalanya.

::step memory Gangguan Konsentrasi dan Daya Ingat
Otak yang kurang istirahat akan kesulitan fokus, menyerap informasi baru, atau mengingat hal-hal penting.

::box plus 3. Manfaat Pola Tidur yang Sehat
Sebaliknya, tidur yang teratur dan cukup membawa berbagai manfaat luar biasa untuk kesehatan mental, seperti:
- **Meningkatkan suasana hati (mood)** - Tidur yang cukup membantu menjaga keseimbangan hormon-hormon yang memengaruhi suasana hati, seperti serotonin dan dopamin.
- **Mengurangi stres dan tekanan emosional** - Tubuh dan pikiran yang pulih lewat tidur malam yang baik membuat kita lebih siap menghadapi tantangan harian.
- **Meningkatkan kemampuan membuat keputusan** - Dengan istirahat yang cukup, otak dapat menganalisis dan merespons dengan lebih rasional, bukan emosional.

::box bed 4. Tips Membentuk Pola Tidur Sehat
Jika kamu mengalami kesulitan tidur atau tidur tidak berkualitas, berikut beberapa tips yang bisa membantu:
- Tidur dan bangun di jam yang sama setiap hari, bahkan di akhir pekan.
- Hindari layar gadget 1 jam sebelum tidur.
- Ciptakan suasana kamar yang nyaman: gelap, tenang, dan sejuk.
- Kurangi konsumsi kafein dan gula di malam hari.
- Lakukan relaksasi sebelum tidur, seperti membaca buku ringan, meditasi, atau mendengarkan musik tenang.
- Batasi tidur siang maksimal 30 menit.

::note
**Ingatlah bahwa tidur berkualitas adalah investasi untuk kesehatan mental Anda.** Jangan anggap remeh pentingnya istirahat yang cukup dalam menjaga keseimbangan hidup.`
  },
  {
    slug: "burnout-bukan-cuma-capek",
    title: "Burnout Bukan Cuma Capek",
    source_name: "Team Cemilan Kalbu",
    cover_image_url: "/articles/5.webp",
    excerpt:
      "Banyak orang mengira burnout hanyalah rasa lelah biasa. Padahal, burnout adalah kondisi kelelahan emosional, fisik, dan mental yang berkepanjangan, biasanya disebabkan oleh tekanan atau stres yang terus-menerus—terutama dari pekerjaan...",
    body: `## Memahami Burnout Lebih Dalam

::lead
Banyak orang mengira burnout hanyalah rasa lelah biasa. Padahal, burnout adalah kondisi kelelahan emosional, fisik, dan mental yang berkepanjangan, biasanya disebabkan oleh tekanan atau stres yang terus-menerus—terutama dari pekerjaan atau tanggung jawab yang berat.

::box search Apa Itu Burnout?
Burnout diakui oleh WHO sebagai fenomena yang berkaitan dengan pekerjaan, bukan sekadar stres harian. Ini terjadi ketika seseorang merasa kehilangan semangat kerja atau motivasi, energi mentalnya terkuras terus-menerus, merasa sinis, apatis, atau tidak peduli lagi terhadap tugas, dan tidak percaya diri atau merasa tidak produktif.

::box alert Gejala Burnout
Kenali tanda-tandanya sejak awal:

::step pulse Fisik
Sakit kepala, kelelahan ekstrem, sulit tidur

::step brain Emosi
Mudah marah, cemas, putus asa

::step cogs Mental
Sulit fokus, kehilangan motivasi, merasa gagal

Jika dibiarkan, burnout dapat berdampak buruk pada hubungan, karier, dan kesehatan mental secara keseluruhan.

::box tools Cara Mengatasi Burnout
Berikut beberapa langkah sederhana untuk mulai pulih:
- **Sadari & akui** - Mengakui bahwa kamu sedang mengalami burnout adalah langkah awal yang penting.
- **Ambil jeda sejenak** - Beri ruang untuk istirahat. Cuti, rehat dari rutinitas, atau bahkan sekadar tidur cukup bisa membantu.
- **Kurangi beban kerja** - Delegasikan tugas bila memungkinkan dan belajar mengatakan "tidak".
- **Cari dukungan** - Bicarakan dengan teman, keluarga, atau profesional seperti psikolog. Jangan pendam sendiri.
- **Bangun rutinitas sehat** - Tidur cukup, olahraga ringan, makan bergizi, dan jauhi gadget di luar jam kerja.

::box balance Burnout Bisa Dicegah
Keseimbangan hidup adalah kunci. Tentukan batasan yang sehat antara pekerjaan dan kehidupan pribadi. Luangkan waktu untuk hal-hal yang kamu nikmati dan jangan merasa bersalah untuk merawat diri.

::note
**Ingatlah bahwa merawat kesehatan mental sama pentingnya dengan merawat kesehatan fisik.** Jangan tunggu sampai burnout parah sebelum mengambil tindakan.`
  }
];

module.exports = {
  async up(queryInterface) {
    const [admins] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id LIMIT 1"
    );
    if (!admins[0]) throw new Error("Seeder artikel membutuhkan minimal satu admin aktif sebagai penulis.");

    const now = new Date();
    await queryInterface.bulkInsert(
      "articles",
      articles.map((article, index) => ({
        ...article,
        author_id: admins[0].id,
        status: "published",
        // Urutan tampil (terbaru dulu) mengikuti urutan web lama.
        published_at: new Date(now.getTime() - index * 60_000),
        created_at: now,
        updated_at: now
      }))
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("articles", { slug: { [Sequelize.Op.in]: articles.map((article) => article.slug) } });
  }
};
