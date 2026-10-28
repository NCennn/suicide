// Video 6 — Admin: statistik, akun profesional, penugasan, pimpinan kampus, serta menulis dan menerbitkan artikel.
// Mulai dari snapshot s5 (alur Nadia sudah selesai).
import { session } from "../lib.mjs";

await session({ id: "06-admin", title: "Admin" }, async (d, { begin }) => {
  const { page } = d;
  await d.login("admin@kalbu.test");
  await begin();

  await d.chapter("Dashboard admin");
  await d.say("Video ini untuk admin Cemilan Kalbu. Admin mengelola akun profesional, penugasan, kontak pimpinan kampus, dan artikel edukasi.");
  await d.say("Dashboard menampilkan jumlah pasien aktif, profesional aktif, penugasan aktif, dan pasien yang belum didampingi.", () => d.hover(page.locator("dl").first()));
  await d.shot("dashboard", { marks: [page.locator("dl").first()] });

  await d.chapter("Membuat akun profesional");
  await d.say("Buka menu Pengguna. Akun dosen, psikolog internal, psikolog, dan psikiater dibuat oleh admin; mahasiswa mendaftar sendiri.", () =>
    d.click(page.getByRole("link", { name: /^Pengguna/ }))
  );
  await d.say("Isi nama lengkap, email, peran, dan password awal, lalu klik Buat akun.", async () => {
    await d.type("#staff-name", "Fajar Nugroho, M.Pd");
    await d.type("#staff-email", "fajar@kalbu.test");
    await d.select("#staff-role", "lecturer");
    await d.type("#staff-password", "KalbuDemo2026!", { delay: 30 });
  });
  await d.shot("create-user", { marks: ["#staff-name", "#staff-email", "#staff-role", "#staff-password"] });
  await d.say("Berikan password awal secara langsung kepada pemilik akun. Saat pertama masuk, ia wajib menggantinya dengan password sendiri.", async () => {
    await d.click(page.getByRole("button", { name: "Buat akun" }));
    await d.click(page.locator(".swal2-confirm"));
    await d.hover(page.getByRole("cell", { name: "fajar@kalbu.test" }));
  });

  await d.chapter("Penugasan");
  await d.say("Menu Penugasan menampilkan siapa mendampingi siapa. Penugasan dibuat otomatis saat mahasiswa menghubungkan dosen atau saat pasien dirujuk.", async () => {
    await d.click(page.getByRole("link", { name: "Dashboard" }));
    await d.click(page.getByRole("link", { name: /^Penugasan/ }));
    await d.hover(page.getByRole("heading", { name: "Daftar penugasan" }));
  });
  await d.say("Admin juga dapat menugaskan profesional secara manual, misalnya menambah dosen pendamping. Penugasan ke psikolog internal, psikolog, dan psikiater hanya bisa untuk pasien yang sudah dirujuk ke tahap itu.", async () => {
    await d.select("#assign-patient", "Salsa Aulia (salsa@kalbu.test)");
    await d.select("#assign-professional", "Fajar Nugroho, M.Pd, Dosen");
    await d.type("#assign-notes", "Dosen pendamping tambahan selama praktik klinik.", { delay: 20 });
  });
  await d.say("Klik Buat penugasan. Profesional langsung dapat melihat hasil pasien tersebut.", async () => {
    await d.shot("assignment", { marks: ["#assign-patient", "#assign-professional"] });
    await d.click(page.getByRole("button", { name: "Buat penugasan" }));
    await d.click(page.locator(".swal2-confirm"));
  });

  await d.chapter("Pimpinan kampus");
  await d.say("Menu Pimpinan kampus berisi nomor WhatsApp penerima notifikasi hasil tes. Rektorat menerima semua mahasiswa, dekan sesuai fakultas, dan kaprodi sesuai program studi.", async () => {
    await d.click(page.getByRole("link", { name: "Dashboard" }));
    await d.click(page.getByRole("link", { name: /^Pimpinan kampus/ }));
    await d.hover(page.getByRole("heading", { name: "Penerima notifikasi" }));
  });
  await d.say("Untuk menambah kontak, isi nama dan jabatan. Tulis fakultas dan program studi sama persis dengan yang diisi mahasiswa.", async () => {
    await d.type("#leader-name", "Ns. Dewi Kartika, M.Keb");
    await d.select("#leader-level", "head_of_program");
    await d.type("#leader-faculty", "Fakultas Ilmu Kesehatan", { delay: 22 });
    await d.type("#leader-program", "S1 Kebidanan", { delay: 22 });
    await d.type("#leader-wa", "0810-2026-0304");
  });
  await d.shot("campus-leader", { marks: ["#leader-level", "#leader-faculty", "#leader-program", "#leader-wa"] });
  await d.say("Klik Tambah kontak.", async () => {
    await d.click(page.getByRole("button", { name: "Tambah kontak" }));
    await d.click(page.locator(".swal2-confirm"));
  });

  await d.chapter("Menulis artikel edukasi");
  await d.say("Terakhir, artikel edukasi. Buka Kelola artikel, lalu klik Tambah artikel.", async () => {
    await d.click(page.getByRole("link", { name: "Kelola artikel" }));
    await d.click(page.getByRole("link", { name: "Tambah artikel" }));
  });
  await d.say("Tulis judul. Isi artikel disusun per blok: ketik garis miring untuk memilih jenis blok, misalnya paragraf pembuka, heading, atau callout.", async () => {
    await d.type("#article-title", "Tips Mengelola Stres Menjelang Ujian", { delay: 30 });
    await d.click(page.getByText("Mulai menulis, atau ketik / untuk memilih blok"));
    await d.page.keyboard.type("/lead", { delay: 90 });
    await d.wait(500);
    await d.press("Enter");
    await d.page.keyboard.type("Ujian sering membuat kita tegang. Beberapa langkah sederhana berikut dapat membantu kamu tetap tenang dan fokus.", { delay: 14 });
  });
  await d.say("Klik Tambah blok untuk menambah bagian baru.", async () => {
    await d.click(page.getByRole("button", { name: "Tambah blok" }));
    await d.page.keyboard.type("heading", { delay: 80 });
    await d.press("Enter");
    await d.page.keyboard.type("Atur jadwal belajar", { delay: 30 });
    await d.press("Enter");
    await d.page.keyboard.type("Bagi materi menjadi bagian kecil dan sisihkan waktu istirahat setiap satu jam.", { delay: 14 });
    await d.click(page.getByRole("button", { name: "Tambah blok" }));
    await d.page.keyboard.type("callout", { delay: 80 });
    await d.press("Enter");
    await d.page.keyboard.type("**Ingat:** tidur yang cukup sama pentingnya dengan belajar.", { delay: 14 });
  });
  await d.shot("article-editor", { marks: ["#article-title", page.getByRole("button", { name: "Tambah blok" }), "#article-excerpt"] });
  await d.say("Di panel kanan, isi ringkasan yang tampil di daftar artikel. Sumber dan gambar sampul bersifat opsional.", async () => {
    await d.type("#article-excerpt", "Langkah sederhana untuk tetap tenang dan fokus menjelang ujian.", { delay: 18 });
    await d.type("#article-source", "Team Cemilan Kalbu", { delay: 18 });
    await d.type("#article-cover", "/articles/3.webp", { delay: 25 });
  });
  await d.say("Klik Pratinjau untuk melihat tampilan artikel, lalu klik Terbitkan. Simpan draft bila artikel belum siap.", async () => {
    await d.click(page.getByRole("button", { name: "Pratinjau" }));
    await d.wait(1200);
    await d.click(page.getByRole("button", { name: "Terbitkan" }));
    await d.click(page.locator(".swal2-confirm"));
    await page.getByRole("button", { name: "Lihat" }).waitFor();
  });
  await d.say("Artikel langsung tampil di halaman Edukasi mental untuk semua pengunjung.", async () => {
    await d.click(page.getByRole("button", { name: "Lihat" }));
    await d.scroll(400);
  });
  await d.shot("article-published");
  await d.say("Itulah tugas admin di Cemilan Kalbu. Terima kasih telah mengelola layanan ini.");
});
