// Video 1 — Pasien (mahasiswa): daftar, lengkapi profil, tes terpadu, hubungkan dosen, chat, hasil, edukasi.
// Tokoh fiktif "Nadia Putri Lestari". Jawaban DASS-21 dipilih agar hasilnya Depresi sedang–berat (rujukan berjenjang di video berikutnya).
import { session } from "../lib.mjs";

// Nilai per nomor butir DASS-21 kalbu-v1: subskala Depresi 18 (Sedang). Butir "hidup tidak berarti" dijawab "Tidak pernah".
const ANSWERS = [2, 1, 1, 0, 2, 1, 1, 1, 1, 1, 1, 0, 2, 2, 1, 1, 1, 1, 0, 1, 1];
const LABELS = ["Tidak pernah", "Kadang-kadang", "Sering", "Hampir selalu"];

await session({ id: "01-pasien", title: "Pasien" }, async (d, { begin }) => {
  const { page } = d;
  await d.goto("/");
  await begin();

  await d.chapter("Mengenal Cemilan Kalbu");
  await d.say("Halo! Video ini memandu kamu, mahasiswa, memakai Cemilan Kalbu: mulai dari mendaftar, mengikuti tes, sampai berkonsultasi dengan dosen pendamping.", () =>
    d.hover(page.getByRole("heading", { name: "Cemilan Kalbu", level: 1 }))
  );
  await d.say("Cemilan Kalbu adalah ruang skrining awal kesehatan mental. Hasilnya membantu kamu memahami kondisi saat ini, bukan menetapkan diagnosis.", () =>
    d.hover(page.getByText("Hasil skrining membantu kamu memahami"))
  );
  await d.shot("landing");

  await d.chapter("Membuat akun");
  await d.say("Untuk mulai, klik Daftar dan mulai skrining.", () => d.click(page.getByRole("link", { name: "Daftar dan mulai skrining" }).first()));
  await d.say("Isi nama lengkap, email, dan nomor mahasiswa bila ada.", async () => {
    await d.type("#register-name", "Nadia Putri Lestari");
    await d.type("#register-email", "nadia@kalbu.test");
    await d.type("#register-student-id", "2301001");
  });
  await d.say("Lalu isi nomor WhatsApp orang tua atau wali. Nomor ini wajib, karena setiap perubahan tahap konsultasimu dikirim otomatis ke nomor tersebut, tanpa skor dan hasil skrining.", async () => {
    await d.type("#register-parent-wa", "0810-2026-0201");
    await d.hover("#register-parent-wa-hint");
  });
  await d.say("Buat password minimal dua belas karakter, lalu klik Daftar.", async () => {
    await d.type("#register-password", "ChangeMe123!", { delay: 30 });
    await d.shot("register", { marks: ["#register-name", "#register-email", "#register-student-id", "#register-parent-wa", "#register-password"] });
    await d.click(page.getByRole("button", { name: "Daftar", exact: true }));
    await page.waitForURL(/\/dashboard/);
  });

  await d.chapter("Dashboard pasien");
  await d.say("Setelah mendaftar, kamu masuk ke dashboard. Dari sini kamu bisa mulai tes, melihat hasil skrining, membuka chat, dan memperbarui profil.", async () => {
    for (const name of ["Mulai tes", "Hasil skrining", "Chat", "Profil"]) await d.hover(page.getByRole("link", { name: new RegExp(`^${name}`) }), { pause: 350 });
  });
  await d.shot("dashboard");

  await d.chapter("Melengkapi profil");
  await d.say("Klik Mulai tes. Bila datamu belum lengkap, Cemilan Kalbu memintanya lebih dulu.", async () => {
    await d.click(page.getByRole("link", { name: /^Mulai tes/ }));
    await page.getByRole("heading", { name: "Lengkapi profil sebelum tes" }).waitFor();
  });
  await d.say("Fakultas dan program studi wajib diisi, karena menentukan pimpinan kampus yang menerima notifikasi hasil tesmu.", async () => {
    await d.select("#profile-dialog-sex", "female");
    await d.type("#profile-dialog-university", "Universitas Kalbu Nusantara", { delay: 25 });
    await d.type("#profile-dialog-faculty", "Fakultas Ilmu Kesehatan", { delay: 25 });
    await d.type("#profile-dialog-studyProgram", "S1 Keperawatan", { delay: 25 });
  });
  await d.shot("profile-dialog", { marks: ["#profile-dialog-faculty", "#profile-dialog-studyProgram", "#profile-dialog-parentWhatsapp"] });
  await d.say("Klik Simpan profil.", async () => {
    await d.click(page.getByRole("button", { name: "Simpan profil" }));
    await d.click(page.locator(".swal2-confirm"));
  });

  await d.chapter("Tahap 1: rekaman video");
  await d.say("Sebelum mulai, baca ketentuan tes. Tes terdiri dari dua tahap, yaitu rekaman video lalu kuesioner DASS-21, dan harus diselesaikan dalam satu sesi tanpa jeda.", () =>
    d.hover(page.getByText("Tes terdiri dari 2 tahap"))
  );
  await d.say("Bagian persetujuan menjelaskan siapa saja yang dapat melihat rekamanmu dan laporan apa yang dikirim. Jika setuju, klik Setujui dan mulai.", async () => {
    await d.hover(page.getByText("Persetujuan rekaman"));
    await d.shot("test-intro", { marks: [page.getByText("Persetujuan rekaman"), page.getByRole("button", { name: "Setujui dan mulai" })] });
    await d.click(page.getByRole("button", { name: "Setujui dan mulai" }));
    await page.getByRole("button", { name: "Pertanyaan berikutnya" }).waitFor();
  });
  const next = page.getByRole("button", { name: "Pertanyaan berikutnya" });
  await d.say("Kamera dan mikrofon menyala, dan layar berganti ke mode rekaman. Di video demo ini, gambar kamera sengaja diburamkan.", () => d.hover(page.getByText(/^Merekam/)));
  await d.shot("video-instruction");
  await d.say("Ikuti petunjuk di layar. Setelah itu, jawab setiap pertanyaan dengan bercerita secara alami sambil menatap kamera, lalu tekan Berikutnya.", () => d.click(next));
  await d.shot("video-question");
  await d.say("Ada enam pertanyaan, misalnya tentang perasaanmu terhadap studi, pola tidur, dan cara kamu menenangkan diri.");
  await d.fast(async () => {
    for (let i = 0; i < 5; i++) {
      await d.wait(2200);
      await d.click(next);
    }
  });
  await d.say("Pertanyaan terakhir disertai kontak bantuan. Jika kamu memiliki pikiran untuk menyakiti diri, kamu boleh berhenti kapan saja dan segera menghubungi 112, atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.", () =>
    d.hover(page.getByText("Kamu tidak sendirian").first())
  );
  await d.shot("video-crisis");
  await d.say("Tekan Selesai untuk menyimpan rekaman. Tunggu sampai rekaman selesai diunggah.", async () => {
    await d.click(page.getByRole("button", { name: "Selesai dan simpan rekaman" }));
    await page.getByRole("button", { name: /Setujui dan mulai kuesioner/ }).waitFor({ timeout: 60000 });
  });

  await d.chapter("Tahap 2: kuesioner DASS-21");
  await d.say("Tahap kedua adalah kuesioner DASS-21 berisi dua puluh satu pernyataan, satu per halaman. Ini skrining awal, bukan diagnosis.", () => d.hover(page.getByText("21 pertanyaan, satu per halaman.")));
  await d.shot("questionnaire-intro");
  const answer = async (index) => {
    await d.click(page.getByRole("radio", { name: LABELS[ANSWERS[index]] }), { pause: 120 });
    await d.click(page.getByRole("button", { name: index === ANSWERS.length - 1 ? "Tinjau jawaban" : "Berikutnya" }), { pause: 120 });
  };
  await d.say("Klik Setujui dan mulai kuesioner. Pilih jawaban yang paling sesuai dengan kondisimu, lalu tekan Berikutnya.", async () => {
    await d.click(page.getByRole("button", { name: "Setujui dan mulai kuesioner" }));
    await d.click(page.getByRole("radio", { name: LABELS[ANSWERS[0]] }));
    await d.shot("questionnaire-question", { marks: [page.getByRole("radio", { name: LABELS[ANSWERS[0]] }), page.getByRole("button", { name: "Berikutnya" })] });
    await d.click(page.getByRole("button", { name: "Berikutnya" }));
  });
  await d.fast(async () => {
    for (let i = 1; i < ANSWERS.length; i++) await answer(i);
  });
  await d.say("Sebelum disimpan, periksa kembali semua jawabanmu. Klik ikon pensil untuk mengubah jawaban.", async () => {
    await d.hover(page.getByRole("button", { name: "Ubah jawaban pertanyaan 1", exact: true }));
    await d.scroll(900);
  });
  await d.shot("questionnaire-review");
  await d.say("Jika sudah yakin, klik Simpan jawaban. Jawaban yang sudah disimpan tidak bisa diubah lagi.", async () => {
    await d.click(page.getByRole("button", { name: "Simpan jawaban" }));
    await d.click(page.locator(".swal2-confirm"));
    await page.waitForURL(/\/dosen/);
  });

  await d.chapter("Menghubungkan dosen pendamping");
  await d.say("Tes selesai. Sekarang hubungkan dosen pendampingmu dengan memasukkan nomor HP dosen yang terdaftar di Cemilan Kalbu.", () => d.type("#lecturer-phone", "0810-2026-0101", { delay: 60 }));
  await d.shot("lecturer-phone", { marks: ["#lecturer-phone"] });
  await d.say("Klik Verifikasi. Dosen yang terhubung dapat melihat hasil tes, rekaman, dan transkripmu.", async () => {
    await d.click(page.getByRole("button", { name: "Verifikasi" }));
    await page.waitForURL(/\/chat\?c=/);
    await page.locator("#message-body").waitFor();
  });

  await d.chapter("Chat dengan dosen");
  await d.say("Percakapan dengan dosen langsung terbuka. Selain pesan teks, kamu juga bisa mengirim voice note dan video note.", async () => {
    await d.hover(page.getByRole("button", { name: "Rekam voice note" }), { pause: 500 });
    await d.hover(page.getByRole("button", { name: "Rekam video note" }), { pause: 500 });
  });
  await d.say("Tulis pesanmu, lalu tekan Enter atau tombol kirim.", async () => {
    await d.type("#message-body", "Selamat siang, Bu Andini. Saya Nadia dari S1 Keperawatan. Saya baru menyelesaikan tes di Cemilan Kalbu dan ingin berkonsultasi tentang hasilnya.", { delay: 22 });
    await d.press("Enter");
    await page.getByText("Saya baru menyelesaikan tes").waitFor();
  });
  await d.shot("chat");

  await d.chapter("Melihat hasil tes");
  await d.say("Hasil tes bisa dibuka kapan saja dari menu Hasil skrining.", async () => {
    await d.click(page.getByRole("link", { name: "Kembali ke beranda" }));
    await d.click(page.getByRole("link", { name: /^Hasil skrining/ }));
    await page.locator('a[href^="/hasil/video/"]').first().waitFor();
  });
  await d.shot("results");
  await d.say("Buka hasil terbaru. Bagian Alur konsultasi menunjukkan tahapmu: kamu didampingi dosen terlebih dahulu, dan bila perlu dosen dapat meneruskan ke psikolog internal.", async () => {
    await d.click(page.locator('a[href^="/hasil/video/"]').first());
    await d.hover(page.getByRole("list", { name: "Tahapan konsultasi" }));
  });
  await d.shot("report-top", { marks: [page.getByRole("list", { name: "Tahapan konsultasi" }), page.getByRole("heading", { name: "Hasil skrining" })] });
  await d.say("Di bawahnya ada hasil skrining, indikator dari rekaman video, rekaman dan transkrip, serta skor DASS-21 beserta kategorinya.", async () => {
    await d.scroll(700);
    await d.scroll(700);
  });
  await d.shot("report-scores");
  await d.say("Bagian akhir laporan berisi hal yang perlu diperhatikan, rekomendasi, dan tips kesehatan mental. Laporan juga dapat diunduh lewat tombol Unduh PDF.", async () => {
    await d.scroll(800);
    await d.hover(page.getByRole("button", { name: "Unduh PDF" }));
  });

  await d.chapter("Edukasi mental");
  await d.say("Kamu juga bisa membaca artikel kesehatan mental di menu Edukasi mental.", async () => {
    await d.click(page.getByRole("link", { name: "Edukasi mental" }).first());
    await d.click(page.getByRole("link", { name: /^Baca selengkapnya: Manajemen Stres/ }));
    await d.scroll(500);
  });
  await d.shot("education");
  await d.say("Itulah alur utama Cemilan Kalbu untuk mahasiswa. Jaga dirimu, dan jangan ragu mencari bantuan saat kamu membutuhkannya.");
});
