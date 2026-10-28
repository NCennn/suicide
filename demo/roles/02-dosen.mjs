// Video 2 — Dosen (tahap pertama alur konsultasi): dashboard, nomor WhatsApp di profil, pasien saya, laporan, chat,
// riwayat dan catatan pendampingan, rujukan ke psikolog internal. Mulai dari snapshot s1 (Nadia baru selesai tes).
import { session } from "../lib.mjs";

await session({ id: "02-dosen", title: "Dosen" }, async (d, { begin }) => {
  const { page } = d;
  await d.login("lecturer@kalbu.test");
  await begin();

  await d.chapter("Dashboard dosen");
  await d.say("Video ini untuk dosen pendamping. Dosen adalah tahap pertama dalam alur konsultasi Cemilan Kalbu: setiap mahasiswa yang selesai tes didampingi dosen terlebih dahulu.");
  await d.say("Dashboard menampilkan pemberitahuan pasien baru, ringkasan jumlah pasien, dan hasil terbaru pasien yang Anda dampingi.", async () => {
    await d.hover(page.getByText(/pasien baru ditugaskan kepadamu/));
    await d.hover(page.getByText("Pasien ditugaskan"));
    await d.hover(page.getByRole("heading", { name: "Hasil terbaru pasien" }));
  });
  await d.shot("dashboard", { marks: [page.getByText(/pasien baru ditugaskan kepadamu/), page.locator("dl").first()] });

  await d.chapter("Nomor WhatsApp di profil");
  await d.say("Mahasiswa terhubung dengan Anda lewat nomor WhatsApp yang Anda isi di Profil. Pastikan nomor ini benar, lalu bagikan kepada mahasiswa bimbingan Anda.", async () => {
    await d.click(page.getByRole("link", { name: /^Profil/ }));
    await d.hover("#profile-wa");
  });
  await d.shot("profile", { marks: ["#profile-wa"] });
  await d.say("Nomor yang sama dipakai untuk notifikasi WhatsApp saat Anda mendapat pasien baru atau ada pesan yang belum dibaca.", () => d.hover("#profile-wa-hint"));

  await d.chapter("Pasien saya");
  await d.say("Buka menu Pasien saya. Pasien dibagi menjadi Dalam proses dan Selesai, dan pasien yang baru ditugaskan diberi tanda Baru.", async () => {
    await d.click(page.getByRole("link", { name: "Dashboard" }));
    await d.click(page.getByRole("link", { name: /^Pasien saya/ }));
    await d.hover(page.getByRole("tab", { name: /Dalam proses/ }));
    await d.hover(page.getByText("Baru", { exact: true }));
  });
  await d.say("Gunakan kolom pencarian untuk menemukan pasien berdasarkan nama, NIM, atau universitas.", () => d.hover("#patient-search"));
  await d.shot("patients", { marks: [page.getByRole("tablist", { name: "Status pasien" }), "#patient-search"] });

  await d.chapter("Laporan hasil tes pasien");
  await d.say("Klik nama pasien untuk membuka laporan tes terakhirnya: biodata, alur konsultasi, dan hasil skrining.", async () => {
    await d.click(page.getByRole("link", { name: /Nadia Putri Lestari/ }));
    await page.getByRole("heading", { name: "Alur konsultasi" }).waitFor();
    await d.scroll(450);
  });
  await d.shot("patient-report", { marks: [page.getByRole("button", { name: "Rujuk ke psikolog internal" }), page.getByRole("button", { name: "Selesai tanpa rujukan" })] });
  await d.say("Laporan juga memuat indikator dari rekaman video, rekaman beserta transkrip, dan skor DASS-21. Klik Putar rekaman untuk menonton rekaman tes pasien.", async () => {
    await d.click(page.getByRole("button", { name: "Putar rekaman" }));
    await page.locator('video[aria-label="Rekaman video"]').waitFor();
    await d.scroll(300);
  });
  await d.shot("patient-recording");
  await d.say("Lanjutkan membaca skor DASS-21 beserta kategori dan tabel acuannya.", () => d.scroll(800));

  await d.chapter("Chat dengan pasien");
  await d.say("Untuk menghubungi pasien, klik Chat pasien di bagian atas laporan.", async () => {
    await d.click(page.getByRole("button", { name: "Chat pasien" }));
    await page.getByText("Saya baru menyelesaikan tes").waitFor();
  });
  await d.say("Pesan dari Nadia sudah masuk. Tulis balasan, lalu tekan Enter.", async () => {
    await d.type(
      "#message-body",
      "Halo Nadia, terima kasih sudah menghubungi Ibu. Ibu sudah membaca hasil tesmu. Agar kamu mendapat pendampingan yang tepat, Ibu akan meneruskanmu ke psikolog internal kampus. Kamu tetap bisa menghubungi Ibu kapan saja.",
      { delay: 18 }
    );
    await d.press("Enter");
    await page.getByText("Ibu akan meneruskanmu").waitFor();
  });
  await d.shot("chat");
  await d.say("Daftar kontak di kiri dikelompokkan per pasien, lengkap dengan status depresi dan progres konsultasinya.", () => d.hover(page.locator("aside summary").first()));

  await d.chapter("Riwayat tes dan catatan pendampingan");
  await d.say("Untuk pasien yang sudah beberapa kali tes, buka Riwayat tes. Grafik Perkembangan menunjukkan perubahan skor dari waktu ke waktu.", async () => {
    await d.click(page.getByRole("link", { name: "Kembali ke beranda" }));
    await d.click(page.getByRole("link", { name: /^Pasien saya/ }));
    await d.click(page.getByRole("link", { name: /Bima Pratama/ }));
    await d.click(page.getByRole("link", { name: "Riwayat tes" }));
    await page.getByRole("heading", { name: "Perkembangan" }).waitFor();
    await d.hover(page.getByRole("img", { name: "Grafik skor Depresi" }));
  });
  await d.shot("history", { marks: [page.getByRole("heading", { name: "Perkembangan" })] });
  await d.say("Setiap tes memiliki catatan pendampingan. Klik Tambah catatan pendampingan, pilih status tindak lanjut, lalu tulis hasil pendampingan.", async () => {
    await d.click(page.getByRole("button", { name: "Tambah catatan pendampingan" }).first());
    await d.select(page.getByLabel("Status tindak lanjut"), "periodic_monitoring");
    await d.type(page.getByLabel("Hasil pendampingan"), "Bima rutin berolahraga dan pola tidurnya membaik. Pemantauan berkala dilanjutkan bulan depan.", { delay: 20 });
  });
  await d.shot("follow-up", { marks: [page.getByLabel("Status tindak lanjut"), page.getByLabel("Hasil pendampingan")] });
  await d.say("Catatan pendampingan hanya terlihat oleh profesional yang ditugaskan kepada pasien ini. Klik Simpan catatan.", async () => {
    await d.click(page.getByRole("button", { name: "Simpan catatan" }));
    await page.getByText("Bima rutin berolahraga").waitFor();
  });

  await d.chapter("Merujuk ke psikolog internal");
  await d.say("Kembali ke laporan Nadia. Di bagian bawah ada dua pilihan: Selesai tanpa rujukan bila pendampingan cukup sampai di sini, atau Rujuk ke psikolog internal.", async () => {
    await d.click(page.getByRole("link", { name: "Kembali ke pasien" }));
    await d.click(page.getByRole("link", { name: "Kembali ke daftar pasien" }));
    await d.click(page.getByRole("link", { name: /Nadia Putri Lestari/ }));
    await d.hover(page.getByRole("button", { name: "Selesai tanpa rujukan" }));
    await d.hover(page.getByRole("button", { name: "Rujuk ke psikolog internal" }));
  });
  await d.say("Klik Rujuk ke psikolog internal dan tuliskan alasan rujukan. Pasien dan orang tua hanya diberi tahu perubahan tahapnya, bukan isi catatan ini.", async () => {
    await d.click(page.getByRole("button", { name: "Rujuk ke psikolog internal" }));
    await d.type(
      page.locator(".swal2-textarea"),
      "Nadia melaporkan sulit memulai aktivitas dan sering cemas menjelang praktik klinik. Hasil DASS-21 menunjukkan depresi sedang. Mohon pendampingan lanjutan dari psikolog internal.",
      { delay: 16 }
    );
  });
  await d.shot("refer-dialog", { marks: [page.locator(".swal2-textarea")] });
  await d.say("Klik Rujuk. Psikolog internal yang tersedia langsung ditugaskan, dan tahap konsultasi Nadia berpindah.", async () => {
    await d.click(page.locator(".swal2-confirm"));
    await page.getByText("Konsultasi psikolog internal").first().waitFor();
    await d.scroll(-2000);
    await d.hover(page.getByRole("list", { name: "Tahapan konsultasi" }));
  });
  await d.shot("after-referral", { marks: [page.getByRole("list", { name: "Tahapan konsultasi" })] });

  await d.chapter("Artikel edukasi");
  await d.say("Dosen juga dapat menulis dan menerbitkan artikel edukasi lewat menu Kelola artikel. Cara menulis artikel ditunjukkan di video Admin.", async () => {
    await d.click(page.getByRole("link", { name: "Kelola artikel" }));
    await d.hover(page.getByRole("link", { name: "Tambah artikel" }));
  });
  await d.say("Itulah peran dosen di Cemilan Kalbu. Terima kasih telah mendampingi mahasiswa.");
});
