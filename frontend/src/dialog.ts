import Swal from "sweetalert2";

// Gaya bawaan SweetAlert diganti kelas app (btn-*, skala Title/Body) agar seragam dengan halaman lain.
const dialog = Swal.mixin({
  buttonsStyling: false,
  reverseButtons: true,
  customClass: {
    popup: "rounded-surface",
    title: "text-title-lg text-neutral-950",
    htmlContainer: "text-body-lg text-neutral-600",
    actions: "gap-3",
    confirmButton: "btn-primary",
    cancelButton: "btn-outline"
  }
});

// Isi selalu lewat titleText/text, bukan title/html: bisa memuat nama pasien, judul artikel, atau pesan server.
export async function confirmDialog(titleText: string, text: string, confirmButtonText: string, cancelButtonText = "Batal") {
  const { isConfirmed } = await dialog.fire({ icon: "warning", titleText, text, confirmButtonText, cancelButtonText, showCancelButton: true, focusCancel: true });
  return isConfirmed;
}

export function alertDialog(icon: "success" | "error", text: string) {
  void dialog.fire({ icon, titleText: icon === "success" ? "Berhasil" : "Gagal", text });
}
