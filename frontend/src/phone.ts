export function normalizeIndonesianPhone(value: string): string;
export function normalizeIndonesianPhone(value: string | null | undefined): string | null | undefined;
export function normalizeIndonesianPhone(value: string | null | undefined) {
  if (value == null) return value;
  const trimmed = value.trim();
  if (!/^\+?[0-9 ()-]+$/.test(trimmed)) return value;
  let digits = trimmed.replace(/[ ()-]/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  if (digits.startsWith("+62")) digits = digits.slice(1);
  return /^62[1-9][0-9]{7,12}$/.test(digits) ? digits : value;
}

export function normalizePhoneOnBlur(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  if (input.type !== "tel" || input.readOnly || input.disabled) return;
  const normalized = normalizeIndonesianPhone(input.value);
  if (normalized === input.value) return;
  input.value = normalized;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
