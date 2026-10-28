// Video 4 — Psikolog (tahap ketiga): rujukan masuk, catatan profesional sebelumnya, riwayat tes, rujuk ke psikiater.
// Mulai dari snapshot s3 (psikolog internal sudah merujuk Nadia).
import { session } from "../lib.mjs";

await session({ id: "04-psikolog", title: "Psikolog" }, async (d, { begin }) => {
  const { page } = d;
  await d.login("external-psychologist@kalbu.test");
  await begin();

  await d.chapter("Rujukan masuk");
  await d.say("Video ini untuk psikolog. Psikolog menerima pasien setelah psikolog internal kampus merujuknya.");
  await d.say("Klik Lihat pasien pada pemberitahuan di dashboard, lalu buka laporan pasien.", async () => {
    await d.hover(page.getByText(/pasien baru ditugaskan kepadamu/));
    await d.click(page.getByRole("link", { name: "Lihat pasien" }));
    await d.click(page.getByRole("link", { name: /Nadia Putri Lestari/ }));
  });

  await d.chapter("Catatan profesional sebelumnya");
  await d.say("Catatan profesional lain kini berisi alasan rujukan dari dosen dan dari psikolog internal. Klik Chat di kartu catatan bila perlu berkoordinasi.", async () => {
    await d.hover(page.getByRole("heading", { name: "Catatan profesional lain" }));
    await d.hover(page.getByRole("button", { name: /^Chat Laras/ }));
  });
  await d.shot("report-notes", { marks: [page.getByRole("region", { name: "Catatan profesional lain" })] });
  await d.say("Ikon Riwayat tes membuka semua tes pasien beserta catatan pendampingan dan riwayat perubahan statusnya.", async () => {
    await d.click(page.getByRole("link", { name: "Riwayat tes" }));
    await page.getByRole("heading", { name: /Riwayat tes Nadia/ }).waitFor();
    await d.scroll(400);
  });
  await d.shot("history");

  await d.chapter("Merujuk ke psikiater");
  await d.say("Kembali ke laporan. Bila pasien memerlukan penanganan psikiater, klik Rujuk ke psikiater dan tuliskan alasannya. Bila tidak, pilih Selesai tanpa rujukan.", async () => {
    await d.click(page.getByRole("link", { name: "Kembali ke pasien" }));
    await d.hover(page.getByRole("button", { name: "Selesai tanpa rujukan" }));
    await d.click(page.getByRole("button", { name: "Rujuk ke psikiater" }));
    await d.type(
      page.locator(".swal2-textarea"),
      "Hasil asesmen menunjukkan gejala depresi yang menetap disertai gangguan tidur. Mohon evaluasi psikiater untuk pertimbangan penanganan lanjutan.",
      { delay: 16 }
    );
  });
  await d.shot("refer-dialog", { marks: [page.locator(".swal2-textarea")] });
  await d.say("Klik Rujuk. Psikiater yang tersedia ditugaskan, dan pasien serta orang tuanya diberi tahu perubahan tahap ini.", async () => {
    await d.click(page.locator(".swal2-confirm"));
    await page.getByRole("button", { name: "Rujuk ke psikiater" }).waitFor({ state: "detached" });
    await d.scroll(-2000);
    await d.hover(page.getByRole("list", { name: "Tahapan konsultasi" }));
  });
  await d.say("Itulah peran psikolog di Cemilan Kalbu. Terima kasih telah mendampingi mahasiswa.");
});
