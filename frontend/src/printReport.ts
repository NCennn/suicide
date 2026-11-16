// Ekspor laporan memakai dialog cetak browser ("Simpan sebagai PDF"); judul dokumen menjadi nama file default.
export function printReport(testDate: string | null | undefined) {
  const title = document.title;
  const date = testDate ? new Date(testDate).toISOString().slice(0, 10) : "";
  document.title = `Laporan Hasil Tes Lenntera ${date}`.trim();
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  window.print();
}
