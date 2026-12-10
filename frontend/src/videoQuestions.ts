// Daftar pertanyaan rekaman video (versi 2 — Panduan Penelitian Remaja).
// Ubah teks/urutan => naikkan versi, karena timeline yang tersimpan merujuk ke index di versi ini.
export const videoQuestionSet = {
  version: "lenntera-remaja-kanker-a-v1",
  questions: [
    {
      title: "Petunjuk: ",
      text: "Silakan tes mikrofon Anda terlebih dahulu. Setelah itu, jawab 9 pertanyaan berikutnya dengan bercerita secara alami. Selama menjawab, usahakan untuk menatap kamera agar proses perekaman berjalan dengan baik."
    },
    {
      title: "A1",
      text: "Ceritakan bagaimana harimu hari ini."
    },
    {
      title: "A2",
      text: "Bagaimana kondisi badanmu dan pengobatanmu minggu ini?"
    },
    {
      title: "A3",
      text: "Bagaimana tidurmu belakangan ini, dan apa yang kamu pikirkan kalau tidak bisa tidur?"
    },
    {
      title: "A4",
      text: "Apa yang paling berat buatmu akhir-akhir ini?"
    },
    {
      title: "A5",
      text: "Pernahkah kamu merasa keadaan ini tidak akan membaik, atau merasa terjebak?"
    },
    {
      title: "A6",
      text: "Bagaimana perasaanmu tentang keluargamu dan orang-orang di sekitarmu selama kamu sakit?"
    },
    {
      title: "A7",
      text: "Adakah yang berubah dari kebiasaanmu belakangan ini, misalnya barang, pesan, atau rencana yang kamu ubah?"
    },
    {
      title: "A8",
      text: "Akhir-akhir ini, pernahkah kamu merasa ingin semuanya berhenti, atau berpikir tentang kematian?",
      crisisHelp: true
    },
    {
      title: "A9",
      text: "Apa satu hal yang masih kamu tunggu, atau alasanmu untuk bertahan?"
    }
  ]
} as const;
