// @vitest-environment jsdom
import Swal from "sweetalert2";
import { describe, expect, it, vi } from "vitest";
import { confirmDialog } from "./dialog";

// Stub test: jsdom tidak punya matchMedia (ikon) dan scrollTo (saat menutup) yang dipakai SweetAlert.
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {} }));
vi.stubGlobal("scrollTo", () => {});

describe("confirmDialog", () => {
  it("bernilai true hanya bila dikonfirmasi", async () => {
    const confirmed = confirmDialog("Hapus artikel?", "Tindakan ini tidak dapat dibatalkan.", "Hapus");
    Swal.clickConfirm();
    expect(await confirmed).toBe(true);

    const cancelled = confirmDialog("Hapus artikel?", "Tindakan ini tidak dapat dibatalkan.", "Hapus");
    Swal.clickCancel();
    expect(await cancelled).toBe(false);
  });

  it("menampilkan isi sebagai teks, bukan HTML", async () => {
    const pending = confirmDialog('<img src=x onerror="alert(1)">', "<b>pasien</b>", "OK");
    expect(Swal.getPopup()?.querySelector("[onerror], b")).toBeNull();
    expect(Swal.getHtmlContainer()?.textContent).toBe("<b>pasien</b>");
    Swal.clickCancel();
    await pending;
  });
});
