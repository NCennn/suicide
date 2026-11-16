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

// Catatan wajib sebelum aksi; null bila dibatalkan. Isian kosong ditolak di dialog, server tetap memvalidasi ulang.
export async function noteDialog(titleText: string, text: string, confirmButtonText: string) {
  const { isConfirmed, value } = await dialog.fire({
    titleText,
    text,
    input: "textarea",
    inputLabel: "Catatan (wajib)",
    inputAttributes: { maxlength: "5000" },
    inputValidator: (note: string) => (note.trim() ? null : "Catatan wajib diisi."),
    confirmButtonText,
    cancelButtonText: "Batal",
    showCancelButton: true
  });
  return isConfirmed ? String(value).trim() : null;
}

// Pilihan wajib lalu catatan wajib dalam satu dialog (mis. status baru + alasan); null bila dibatalkan.
// Opsi dibuat lewat DOM, bukan string HTML, agar label tetap teks; fokus awal di opsi pertama karena daftar ada di atas catatan.
export async function choiceNoteDialog<T extends string>(titleText: string, text: string, legend: string, options: Array<{ value: T; label: string }>, confirmButtonText: string) {
  const fieldset = document.createElement("fieldset");
  fieldset.className = "mt-4 grid gap-2 text-left";
  fieldset.append(Object.assign(document.createElement("legend"), { className: "field-label mb-1", textContent: legend }));
  for (const option of options) {
    const label = fieldset.appendChild(document.createElement("label"));
    // Sama dengan pilihan jawaban di QuestionnaireView.
    label.className =
      "flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-neutral-200 px-4 py-3 text-label-lg text-neutral-800 transition-colors hover:border-primary-300 hover:bg-primary-light has-[:checked]:border-primary-dark has-[:checked]:bg-primary-light has-[:checked]:text-primary-900 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-dark";
    label.append(Object.assign(document.createElement("input"), { type: "radio", name: "choice", value: option.value, className: "h-5 w-5 accent-primary-dark" }), option.label);
  }
  fieldset.querySelector("input")?.setAttribute("autofocus", "");
  const body = document.createElement("div");
  body.append(text, fieldset);
  const choice = () => fieldset.querySelector<HTMLInputElement>(":checked")?.value as T | undefined;
  const { isConfirmed, value } = await dialog.fire({
    titleText,
    html: body,
    input: "textarea",
    inputLabel: "Catatan (wajib)",
    inputAttributes: { maxlength: "5000" },
    inputAutoFocus: false,
    inputValidator: (note: string) => (!choice() ? `${legend} wajib dipilih.` : note.trim() ? null : "Catatan wajib diisi."),
    confirmButtonText,
    cancelButtonText: "Batal",
    showCancelButton: true
  });
  return isConfirmed ? { choice: choice()!, note: String(value).trim() } : null;
}

export function alertDialog(icon: "success" | "error", text: string) {
  void dialog.fire({ icon, titleText: icon === "success" ? "Berhasil" : "Gagal", text });
}
