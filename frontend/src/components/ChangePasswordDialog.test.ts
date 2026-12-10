// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import ChangePasswordDialog from "./ChangePasswordDialog.vue";

vi.mock("../api", () => ({ api: { changePassword: vi.fn() }, readStoredToken: () => "token", storeToken: vi.fn() }));

// jsdom belum punya showModal/close untuk <dialog>.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
};

function render() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.user = { id: "7", email: "perawat@example.com", fullName: "Ns. Sari", role: "psychiatric_nurse", status: "active", mustChangePassword: true };
  return { wrapper: mount(ChangePasswordDialog, { global: { plugins: [pinia] } }), auth };
}

async function fill(wrapper: ReturnType<typeof render>["wrapper"], confirm: string) {
  await wrapper.get("#password-dialog-current").setValue("password-dari-admin");
  await wrapper.get("#password-dialog-new").setValue("password-baru-saya");
  await wrapper.get("#password-dialog-confirm").setValue(confirm);
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("modal ganti password login pertama", () => {
  beforeEach(() => vi.clearAllMocks());

  it("terbuka otomatis, tidak tertutup lewat Esc, dan menghapus kewajiban setelah berhasil", async () => {
    vi.mocked(api.changePassword).mockResolvedValue({ success: true });
    const { wrapper, auth } = render();
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    const cancel = new Event("cancel", { cancelable: true });
    wrapper.get("dialog").element.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    // Bila browser tetap menutupnya (Chrome tanpa interaksi), dialog dibuka lagi.
    wrapper.get("dialog").element.removeAttribute("open");
    await wrapper.get("dialog").trigger("close");
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();

    await fill(wrapper, "password-baru-saya");
    expect(api.changePassword).toHaveBeenCalledWith("token", { currentPassword: "password-dari-admin", newPassword: "password-baru-saya" });
    expect(wrapper.get("dialog").attributes("open")).toBeUndefined();
    expect(auth.user?.mustChangePassword).toBe(false);
  });

  it("konfirmasi berbeda atau galat server tampil di modal dan kewajiban tetap", async () => {
    const { wrapper, auth } = render();
    await fill(wrapper, "beda");
    expect(api.changePassword).not.toHaveBeenCalled();
    expect(wrapper.get("[role=alert]").text()).toContain("Konfirmasi password tidak sama");

    vi.mocked(api.changePassword).mockRejectedValue(new Error("Current password is incorrect"));
    await fill(wrapper, "password-baru-saya");
    expect(wrapper.get("[role=alert]").text()).toContain("Current password is incorrect");
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    expect(auth.user?.mustChangePassword).toBe(true);
  });

  it("tombol Keluar meminta logout", async () => {
    const { wrapper } = render();
    await wrapper.get("button.btn-ghost").trigger("click");
    expect(wrapper.emitted("logout")).toHaveLength(1);
  });
});
