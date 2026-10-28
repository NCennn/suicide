// Video 5 — Psikiater (tahap terakhir): tinjau laporan, ubah status depresi beserta alasan (laporan peninjauan + riwayat status),
// lalu tutup alur konsultasi. Mulai dari snapshot s4 (psikolog sudah merujuk Nadia).
import { session } from "../lib.mjs";

await session({ id: "05-psikiater", title: "Psikiater" }, async (d, { begin }) => {
  const { page } = d;
  await d.login("psychiatrist@kalbu.test");
  await begin();

  await d.chapter("Rujukan masuk");
  await d.say("Video ini untuk psikiater, tahap terakhir dalam alur konsultasi Cemilan Kalbu.");
  await d.say("Buka pasien dari pemberitahuan di dashboard, lalu baca laporan dan catatan dari dosen, psikolog internal, dan psikolog.", async () => {
    await d.click(page.getByRole("link", { name: "Lihat pasien" }));
    await d.click(page.getByRole("link", { name: /Nadia Putri Lestari/ }));
    await d.hover(page.getByRole("heading", { name: "Catatan profesional lain" }));
  });

  await d.chapter("Mengubah status depresi");
  await d.say("Setelah meninjau rekaman video, transkrip, dan hasil konsultasi, Anda dapat mengubah status depresi pasien. Klik Ubah status depresi.", async () => {
    await d.click(page.getByRole("button", { name: "Ubah status depresi" }));
    await d.click(page.getByRole("radio", { name: "Depresi ringan" }));
  });
  await d.say("Pilih status baru dan tuliskan alasannya. Alasan ini dicantumkan di laporan peninjauan yang dapat dilihat pasien, dan dikirim ke orang tua atau wali serta pimpinan kampus.", () =>
    d.type(
      page.locator(".swal2-textarea"),
      "Berdasarkan sesi konsultasi dan peninjauan rekaman, gejala yang muncul lebih sesuai dengan kategori depresi ringan. Nadia disarankan melanjutkan pemantauan berkala bersama dosen pendamping.",
      { delay: 15 }
    )
  );
  await d.shot("status-dialog", { marks: [page.getByRole("radio", { name: "Depresi ringan" }), page.locator(".swal2-textarea")] });
  await d.say("Klik Ubah status.", async () => {
    await d.click(page.locator(".swal2-confirm"));
    await d.click(page.locator(".swal2-confirm"));
  });
  await d.say("Laporan pasien kini menjadi Laporan peninjauan profesional, berisi hasil peninjauan dan catatan Anda, tanpa skor DASS-21 dan rekaman.", async () => {
    await d.scroll(-2000);
    await d.hover(page.getByRole("heading", { name: "Hasil peninjauan" }));
  });
  await d.shot("review-report", { marks: [page.getByRole("heading", { name: "Hasil peninjauan" })] });
  await d.say("Setiap perubahan tercatat di Riwayat tes, lengkap dengan status sebelum dan sesudahnya. Laporan sebelum perubahan tetap bisa dibuka.", async () => {
    await d.click(page.getByRole("link", { name: "Riwayat tes" }));
    await d.hover(page.getByText("Riwayat status", { exact: true }).first());
  });
  await d.shot("status-history", { marks: [page.getByText("Riwayat status", { exact: true }).first()] });

  await d.chapter("Menutup alur konsultasi");
  await d.say("Sebagai tahap terakhir, psikiater menutup alur konsultasi. Kembali ke laporan, klik Selesai tanpa rujukan, lalu tuliskan kesimpulan pendampingan.", async () => {
    await d.click(page.getByRole("link", { name: "Kembali ke pasien" }));
    await d.click(page.getByRole("button", { name: "Selesai tanpa rujukan" }));
    await d.type(
      page.locator(".swal2-textarea"),
      "Pendampingan tahap psikiater selesai. Nadia memahami rencana perawatan dan bersedia mengulang tes bulan depan bersama dosen pendamping.",
      { delay: 16 }
    );
  });
  await d.say("Klik Selesai. Alur konsultasi ditutup, dan pasien dapat mengikuti tes berikutnya.", async () => {
    await d.click(page.locator(".swal2-confirm"));
    await page.getByRole("button", { name: "Selesai tanpa rujukan" }).waitFor({ state: "detached" });
    await d.scroll(-2000);
    await d.hover(page.getByRole("list", { name: "Tahapan konsultasi" }));
  });
  await d.shot("completed", { marks: [page.getByRole("list", { name: "Tahapan konsultasi" })] });
  await d.say("Itulah peran psikiater di Cemilan Kalbu. Terima kasih telah mendampingi mahasiswa.");
});
