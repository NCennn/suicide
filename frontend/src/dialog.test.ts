// @vitest-environment jsdom
import Swal from "sweetalert2";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { choiceNoteDialog, confirmDialog, noteDialog } from "./dialog";

// Stub test: jsdom tidak punya matchMedia (ikon) dan scrollTo (saat menutup) yang dipakai SweetAlert.
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {} }));
vi.stubGlobal("scrollTo", () => {});

beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  await vi.runOnlyPendingTimersAsync();
  vi.useRealTimers();
});

describe("confirmDialog", () => {
  it("bernilai true hanya bila dikonfirmasi", async () => {
    const confirmed = confirmDialog("Hapus artikel?", "Tindakan ini tidak dapat dibatalkan.", "Hapus");
    Swal.clickConfirm();
    expect(await confirmed).toBe(true);

    const cancelled = confirmDialog("Hapus artikel?", "Tindakan ini tidak dapat dibatalkan.", "Hapus");
    Swal.clickCancel();
    expect(await cancelled).toBe(false);
  });

  it("noteDialog menolak catatan kosong dan mengembalikan teks yang dirapikan", async () => {
    const pending = noteDialog("Rujuk ke psikolog internal", "Catatan hanya terlihat oleh profesional.", "Rujuk");
    const input = Swal.getInput()!;
    input.value = "   ";
    Swal.clickConfirm();
    await vi.waitFor(() => expect(Swal.getValidationMessage()?.textContent).toBe("Catatan wajib diisi."));
    input.value = "  Perlu pendampingan lanjutan.  ";
    Swal.clickConfirm();
    expect(await pending).toBe("Perlu pendampingan lanjutan.");

    const cancelled = noteDialog("Selesai tanpa rujukan", "Teks", "Selesai");
    Swal.clickCancel();
    expect(await cancelled).toBeNull();
  });

  it("choiceNoteDialog mewajibkan pilihan dan catatan, dengan isi sebagai teks", async () => {
    const options = [
      { value: "ringan", label: "<b>Depresi ringan</b>" },
      { value: "sedang_berat", label: "Depresi sedang–berat" }
    ];
    const pending = choiceNoteDialog("Ubah status depresi", "<i>Status saat ini</i>", "Status baru", options, "Ubah status");
    expect(Swal.getPopup()?.querySelector("b, i")).toBeNull();
    const input = Swal.getInput()!;
    input.value = "Alasan.";
    Swal.clickConfirm();
    await vi.waitFor(() => expect(Swal.getValidationMessage()?.textContent).toBe("Status baru wajib dipilih."));
    Swal.getPopup()!.querySelector<HTMLInputElement>('input[value="sedang_berat"]')!.click();
    input.value = "   ";
    Swal.clickConfirm();
    await vi.waitFor(() => expect(Swal.getValidationMessage()?.textContent).toBe("Catatan wajib diisi."));
    input.value = "  Hasil peninjauan video.  ";
    Swal.clickConfirm();
    expect(await pending).toEqual({ choice: "sedang_berat", note: "Hasil peninjauan video." });

    const cancelled = choiceNoteDialog("Ubah status depresi", "Teks", "Status baru", options, "Ubah status");
    Swal.clickCancel();
    expect(await cancelled).toBeNull();
  });

  it("menampilkan isi sebagai teks, bukan HTML", async () => {
    const pending = confirmDialog('<img src=x onerror="alert(1)">', "<b>pasien</b>", "OK");
    expect(Swal.getPopup()?.querySelector("[onerror], b")).toBeNull();
    expect(Swal.getHtmlContainer()?.textContent).toBe("<b>pasien</b>");
    Swal.clickCancel();
    await pending;
  });
});
