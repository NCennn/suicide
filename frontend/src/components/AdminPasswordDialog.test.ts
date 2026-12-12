// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";
import type { AdminUser } from "../types";
import AdminPasswordDialog from "./AdminPasswordDialog.vue";

vi.mock("../api", () => ({
  api: { adminGetUserPassword: vi.fn(), adminUpdateUserPassword: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));
vi.mock("../dialog", () => ({
  alertDialog: vi.fn()
}));

HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
  this.dispatchEvent(new Event("close"));
};

const sampleUser: AdminUser = {
  id: "12",
  email: "pasien@kalbu.test",
  fullName: "Rina Remaja",
  role: "adolescent",
  status: "active",
  hasStoredPassword: true
};

function renderDialog(user: AdminUser = sampleUser) {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = { id: "1", email: "admin@kalbu.test", fullName: "Admin", role: "admin", status: "active" };
  return mount(AdminPasswordDialog, { props: { user }, global: { plugins: [pinia] } });
}

describe("AdminPasswordDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads current password, toggles visibility, and displays fallback when null", async () => {
    vi.mocked(api.adminGetUserPassword).mockResolvedValueOnce({ id: "12", password: "PasswordLama123!" });
    const wrapper = renderDialog();
    await flushPromises();

    expect(api.adminGetUserPassword).toHaveBeenCalledWith("token", "12");
    const currentInput = wrapper.get("input[aria-label='Password pengguna saat ini']");
    expect(currentInput.attributes("type")).toBe("password");
    expect((currentInput.element as HTMLInputElement).value).toBe("PasswordLama123!");

    await wrapper.get("button[aria-label='Tampilkan password saat ini']").trigger("click");
    expect(currentInput.attributes("type")).toBe("text");

    vi.mocked(api.adminGetUserPassword).mockResolvedValueOnce({ id: "12", password: null });
    const emptyWrapper = renderDialog();
    await flushPromises();
    expect(emptyWrapper.text()).toContain("Password akun lama belum tersimpan");
  });

  it("validates confirmation mismatch and saves new password", async () => {
    vi.mocked(api.adminGetUserPassword).mockResolvedValue({ id: "12", password: null });
    vi.mocked(api.adminUpdateUserPassword).mockResolvedValue({ id: "12", hasStoredPassword: true });

    const wrapper = renderDialog();
    await flushPromises();

    await wrapper.get("#admin-new-password").setValue("PasswordBaru1234!");
    await wrapper.get("#admin-confirm-password").setValue("BedaPassword1234!");
    await wrapper.get("form").trigger("submit");
    expect(api.adminUpdateUserPassword).not.toHaveBeenCalled();
    expect(wrapper.get("[role='alert']").text()).toContain("Konfirmasi password tidak sama");

    await wrapper.get("#admin-confirm-password").setValue("PasswordBaru1234!");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(api.adminUpdateUserPassword).toHaveBeenCalledWith("token", "12", "PasswordBaru1234!");
    expect(wrapper.emitted("updated")).toEqual([["12"]]);
    expect(alertDialog).toHaveBeenCalledWith("success", expect.stringContaining("langsung aktif"));
    const updatedInput = wrapper.get("input[aria-label='Password pengguna saat ini']");
    expect((updatedInput.element as HTMLInputElement).value).toBe("PasswordBaru1234!");
  });
});
