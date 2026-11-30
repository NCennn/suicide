// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import type { PatientProfileData } from "../types";
import ProfileCompletionDialog from "./ProfileCompletionDialog.vue";

vi.mock("../api", () => ({ api: { updateProfile: vi.fn() }, readStoredToken: () => "token", storeToken: vi.fn() }));

// jsdom belum punya showModal/close untuk <dialog>.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
};

const saved: PatientProfileData = { studentId: null, university: null, sex: null, phone: null, parentWhatsapp: "6281234567890", faculty: "Teknik", studyProgram: "Informatika" };

function render(profile: PatientProfileData | null) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(ProfileCompletionDialog, { props: { profile }, global: { plugins: [pinia] } });
  (wrapper.vm as unknown as { open: () => void }).open();
  return wrapper;
}

describe("modal lengkapi profil sebelum tes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("memakai isian yang ada, menyimpan semua isian profil, lalu menutup dan mengirim profil baru", async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({ user: { fullName: "" } as never, profile: saved });
    const wrapper = render({ ...saved, faculty: null, studyProgram: null });
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    expect((wrapper.get("#profile-dialog-parentWhatsapp").element as HTMLInputElement).value).toBe("6281234567890");
    // Isian terisi diberi tanda (garis hijau + centang); yang kosong tidak.
    expect(wrapper.get("#profile-dialog-parentWhatsapp").classes()).toContain("bg-successLight/40");
    expect(wrapper.get("#profile-dialog-faculty").classes()).not.toContain("bg-successLight/40");

    await wrapper.get("#profile-dialog-faculty").setValue("Teknik");
    await wrapper.get("#profile-dialog-studyProgram").setValue("Informatika");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    // Semua isian Profil ikut tersimpan; jenis kelamin kosong dikirim null seperti halaman Profil.
    expect(api.updateProfile).toHaveBeenCalledWith("token", {
      fullName: "",
      studentId: "",
      sex: null,
      university: "",
      faculty: "Teknik",
      studyProgram: "Informatika",
      phone: "",
      parentWhatsapp: "6281234567890"
    });
    expect(wrapper.get("dialog").attributes("open")).toBeUndefined();
    expect(wrapper.emitted("saved")).toEqual([[saved]]);
  });

  it("galat server tampil di dalam modal, modal tetap terbuka dan isian tidak hilang", async () => {
    vi.mocked(api.updateProfile).mockRejectedValue(new Error("parentWhatsapp format is invalid"));
    const wrapper = render(null);
    await wrapper.get("#profile-dialog-parentWhatsapp").setValue("123");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.get("[role=alert]").text()).toContain("parentWhatsapp format is invalid");
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    expect((wrapper.get("#profile-dialog-parentWhatsapp").element as HTMLInputElement).value).toBe("123");
    expect(wrapper.emitted("saved")).toBeUndefined();
  });
});
