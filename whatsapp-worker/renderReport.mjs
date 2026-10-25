// Mencetak laporan hasil tes dari halaman aplikasi (/laporan/whatsapp) menjadi PDF, jadi isinya sama dengan laporan yang dilihat pasien.
// Data disisipkan sebelum halaman dimuat: halaman tidak memanggil API dan tidak perlu login.
export async function renderReport(browser, appUrl, report) {
  const page = await browser.newPage();
  try {
    await page.evaluateOnNewDocument((data) => {
      window.__KALBU_REPORT__ = data;
    }, report);
    await page.goto(`${appUrl}/laporan/whatsapp`, { waitUntil: "load" });
    await page.waitForSelector("#video-result-title");
    await page.evaluate(() => document.fonts.ready);
    return Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
  } finally {
    await page.close();
  }
}
