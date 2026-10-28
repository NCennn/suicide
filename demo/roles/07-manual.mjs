// Tangkapan layar tambahan untuk Buku Panduan (tidak direkam): halaman masuk, edukasi, hasil pasien setelah peninjauan,
// grafik perkembangan, profil pasien, dan ganti password awal akun profesional. Mulai dari snapshot s6 (semua peran sudah dijalankan).
import { session } from "../lib.mjs";

await session({ id: "07-manual", title: "Manual" }, async (d) => {
  const { page } = d;
  const logout = () => page.evaluate(() => sessionStorage.removeItem("kalbu.token"));

  await d.goto("/login");
  await page.getByText("Login dengan Google").or(page.locator("iframe")).first().waitFor({ timeout: 10000 }).catch(() => undefined);
  await d.shot("login", { marks: ["#login-email", "#login-password", page.getByRole("button", { name: "Masuk", exact: true })] });
  await d.goto("/edukasi");
  await d.shot("education-list");

  await d.login("nadia@kalbu.test");
  await d.goto("/hasil");
  await d.shot("results-history", { marks: [page.getByText("Riwayat status", { exact: true }).first()] });
  await d.click(page.locator('a[href^="/hasil/video/"]').first());
  await page.getByRole("heading", { name: "Hasil peninjauan" }).waitFor();
  await d.shot("review-report");
  await page.getByRole("heading", { name: "Hasil peninjauan" }).scrollIntoViewIfNeeded();
  await d.shot("review-report-result", { marks: [page.getByRole("heading", { name: "Hasil peninjauan" })] });
  await d.goto("/profil");
  await d.scroll(260); // kolom WhatsApp orang tua/wali ada di tepi bawah layar
  await d.shot("profile", { marks: ["#profile-faculty", "#profile-parent-wa"] });
  await logout();

  await d.login("bima@kalbu.test");
  await d.goto("/hasil");
  await page.getByRole("heading", { name: "Perkembangan" }).waitFor();
  await d.shot("results-trend", { marks: [page.getByRole("heading", { name: "Perkembangan" })] });
  await logout();

  await d.goto("/login");
  await d.type("#login-email", "fajar@kalbu.test");
  await d.type("#login-password", "KalbuDemo2026!");
  await d.click(page.getByRole("button", { name: "Masuk", exact: true }));
  await page.getByRole("heading", { name: "Ganti password" }).waitFor();
  await d.shot("change-password", { marks: ["#password-dialog-current", "#password-dialog-new", "#password-dialog-confirm"] });
});
