// Video 3 — Psikolog Internal (tahap kedua): rujukan masuk, catatan dosen, chat dengan dosen dan pasien, rujuk ke psikolog.
// Mulai dari snapshot s2 (dosen sudah merujuk Nadia).
import { session } from "../lib.mjs";

await session({ id: "03-psikolog-internal", title: "Psikolog Internal" }, async (d, { begin }) => {
  const { page } = d;
  await d.login("psychologist@kalbu.test");
  await begin();

  await d.chapter("Rujukan masuk");
  await d.say("Video ini untuk psikolog internal kampus. Psikolog internal mendampingi pasien setelah dosen pendamping merujuknya.");
  await d.say("Pasien rujukan baru muncul sebagai pemberitahuan di dashboard. Klik Lihat pasien.", async () => {
    await d.hover(page.getByText(/pasien baru ditugaskan kepadamu/));
    await d.shot("dashboard", { marks: [page.getByText(/pasien baru ditugaskan kepadamu/)] });
    await d.click(page.getByRole("link", { name: "Lihat pasien" }));
  });

  await d.chapter("Laporan dan catatan dosen");
  await d.say("Buka laporan pasien. Di sisi kanan ada Catatan profesional lain, berisi alasan rujukan yang ditulis dosen.", async () => {
    await d.click(page.getByRole("link", { name: /Nadia Putri Lestari/ }));
    await d.hover(page.getByRole("heading", { name: "Catatan profesional lain" }));
  });
  await d.shot("report-notes", { marks: [page.getByRole("region", { name: "Catatan profesional lain" })] });
  await d.say("Tinjau juga hasil skrining, rekaman dan transkrip, serta skor DASS-21 pasien.", () => d.scroll(700));

  await d.chapter("Berkoordinasi lewat chat");
  await d.say("Untuk berkoordinasi dengan dosen, klik Chat di kartu catatannya. Chat antarprofesional terbuka selama konsultasi pasien belum selesai.", async () => {
    await d.click(page.getByRole("button", { name: /^Chat Dr\. Andini/ }));
    await page.locator("#message-body").waitFor();
  });
  await d.say("Tulis pesan untuk dosen, lalu tekan Enter.", async () => {
    await d.type("#message-body", "Bu Andini, rujukan untuk Nadia sudah saya terima. Saya akan menghubungi Nadia hari ini. Terima kasih atas catatannya.", { delay: 18 });
    await d.press("Enter");
    await page.getByText("rujukan untuk Nadia sudah saya terima").waitFor();
  });
  await d.say("Untuk menghubungi pasien, buka grup pasien di daftar kontak, lalu klik Chat di sebelah nama pasien.", async () => {
    await d.click(page.locator("aside summary").filter({ hasText: "Nadia Putri Lestari" }));
    await d.click(page.getByRole("button", { name: "Chat dengan Nadia Putri Lestari" }));
    await page.locator("#message-body").waitFor();
  });
  await d.say("Perkenalkan diri dan atur jadwal konsultasi.", async () => {
    await d.type("#message-body", "Halo Nadia, saya Laras, psikolog internal kampus. Bu Andini sudah menceritakan kondisimu. Apakah kamu bisa konsultasi besok pukul 13.00?", { delay: 18 });
    await d.press("Enter");
    await page.getByText("saya Laras, psikolog internal kampus").waitFor();
  });
  await d.shot("chat", { marks: [page.locator("aside summary").filter({ hasText: "Nadia Putri Lestari" })] });

  await d.chapter("Merujuk ke psikolog");
  await d.say("Kembali ke laporan pasien. Selain merujuk, psikolog internal juga dapat mengubah status depresi setelah meninjau rekaman dan transkrip. Langkah itu ditunjukkan di video Psikiater.", async () => {
    await d.click(page.getByRole("link", { name: "Kembali ke beranda" }));
    await d.click(page.getByRole("link", { name: /^Pasien saya/ }));
    await d.click(page.getByRole("link", { name: /Nadia Putri Lestari/ }));
    await d.hover(page.getByRole("button", { name: "Ubah status depresi" }));
  });
  await d.shot("action-bar", { marks: [page.getByRole("button", { name: "Ubah status depresi" }), page.getByRole("button", { name: "Rujuk ke psikolog", exact: true })] });
  await d.say("Bila pasien memerlukan pendampingan psikolog, klik Rujuk ke psikolog dan tuliskan alasannya.", async () => {
    await d.click(page.getByRole("button", { name: "Rujuk ke psikolog", exact: true }));
    await d.type(
      page.locator(".swal2-textarea"),
      "Sudah dua sesi konseling. Keluhan sulit memulai aktivitas masih menetap dan mulai mengganggu praktik klinik. Mohon asesmen lanjutan oleh psikolog.",
      { delay: 16 }
    );
  });
  await d.say("Klik Rujuk. Psikolog yang tersedia langsung ditugaskan, dan tahap konsultasi berpindah.", async () => {
    await d.click(page.locator(".swal2-confirm"));
    await page.getByRole("button", { name: "Rujuk ke psikolog", exact: true }).waitFor({ state: "detached" });
    await d.scroll(-2000);
    await d.hover(page.getByRole("list", { name: "Tahapan konsultasi" }));
  });
  await d.say("Itulah peran psikolog internal di Cemilan Kalbu. Terima kasih telah mendampingi mahasiswa.");
});
