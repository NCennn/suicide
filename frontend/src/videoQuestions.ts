// Daftar pertanyaan rekaman video (sumber: daftar-pertanyaan-kalbu.md dari pemilik proyek).
// Ubah teks/urutan => naikkan versi, karena timeline yang tersimpan merujuk ke index di versi ini.
export const videoQuestionSet = {
  version: "kalbu-video-questions-v1",
  questions: [
    {
      title: "Petunjuk: ",
      text: "Silakan tes mikrofon Anda terlebih dahulu. Setelah itu, jawab 6 pertanyaan berikutnya dengan bercerita secara alami. Selama menjawab, usahakan untuk menatap kamera agar proses perekaman berjalan dengan baik."
    },
    {
      title: "Pertanyaan narasi",
      text: 'Silakan baca narasi ini: "Saat ini saya menjelaskan kondisi keseharian dan emosi saya secara jujur, termasuk hal yang membuat saya tertekan atau kehilangan harapan."'
    },
    {
      title: "Keputusasaan terkait aktivitas",
      text: "Dalam 2 minggu terakhir, apakah Anda merasa putus asa atau merasa tidak akan berhasil menjalani rencana atau tujuan Anda?"
    },
    {
      title: "Perasaan tidak berharga dan gagal",
      text: "Apakah Anda sering merasa tidak berharga, bersalah, atau merasa selalu gagal dalam menjalani keseharian?"
    },
    {
      title: "Pola tidur, nafsu makan, dan fokus",
      text: "Bagaimana pola tidur, nafsu makan, dan kemampuan fokus Anda akhir-akhir ini?"
    },
    {
      title: "Menarik diri atau penggunaan zat",
      text: "Apakah Anda cenderung menarik diri dari teman atau orang sekitar, atau memakai zat tertentu untuk menenangkan diri?"
    },
    {
      title: "Pikiran menyakiti diri",
      text: "Apakah pernah muncul pikiran menyakiti diri atau merasa lebih baik jika semuanya berakhir?",
      crisisHelp: true
    }
  ]
} as const;
