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

const saved: PatientProfileData = { studentId: null, university: null, sex: null, age: 21, activity: "Kuliah", phone: null, parentWhatsapp: "6281234567890", faculty: "Teknik", studyProgram: "Informatika" };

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
    const wrapper = render({ ...saved, age: null, activity: null, phone: null });
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    expect((wrapper.get("#profile-dialog-parentWhatsapp").element as HTMLInputElement).value).toBe("6281234567890");
    // Isian terisi diberi tanda (garis hijau + centang); yang kosong tidak.
    expect(wrapper.get("#profile-dialog-parentWhatsapp").classes()).toContain("bg-successLight/40");
    for (const field of ["university", "faculty", "studyProgram"]) {
      expect(wrapper.find(`#profile-dialog-${field}`).exists()).toBe(false);
    }
    expect(wrapper.get("#profile-dialog-age").classes()).not.toContain("bg-successLight/40");

    await wrapper.get("#profile-dialog-age").setValue("22");
    await wrapper.get("#profile-dialog-activity").setValue("Bekerja");
    await wrapper.get("#profile-dialog-phone").setValue("08123456789");
    await wrapper.get("#profile-dialog-phone").trigger("blur");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    // Semua isian Profil ikut tersimpan; jenis kelamin kosong dikirim null seperti halaman Profil.
    expect(api.updateProfile).toHaveBeenCalledWith("token", {
      fullName: "",
      studentId: "",
      sex: null,
      age: 22,
      activity: "Bekerja",
      phone: "628123456789",
      parentWhatsapp: "6281234567890"
    });
    for (const field of ["university", "faculty", "studyProgram"]) {
      expect(vi.mocked(api.updateProfile).mock.calls[0]![1]).not.toHaveProperty(field);
    }
    expect(wrapper.get("dialog").attributes("open")).toBeUndefined();
    expect(wrapper.emitted("saved")).toEqual([[saved]]);
  });

  it("galat server tampil di dalam modal, modal tetap terbuka dan isian tidak hilang", async () => {
    vi.mocked(api.updateProfile).mockRejectedValue(new Error("parentWhatsapp format is invalid"));
    const wrapper = render(null);
    await wrapper.get("#profile-dialog-parentWhatsapp").setValue("123");
    await wrapper.get("#profile-dialog-parentWhatsapp").trigger("blur");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.get("[role=alert]").text()).toContain("parentWhatsapp format is invalid");
    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    expect((wrapper.get("#profile-dialog-parentWhatsapp").element as HTMLInputElement).value).toBe("123");
    expect(wrapper.emitted("saved")).toBeUndefined();
  });

  it("mewajibkan umur dan aktivitas serta menempatkan aktivitas di baris setelah umur", async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({ user: { fullName: "" } as never, profile: saved });
    const wrapper = render({ ...saved, age: 20, activity: "Kuliah" });
    expect((wrapper.get("#profile-dialog-age").element as HTMLInputElement).value).toBe("20");
    expect((wrapper.get("#profile-dialog-activity").element as HTMLInputElement).value).toBe("Kuliah");
    await wrapper.get("#profile-dialog-age").setValue("21");
    await wrapper.get("#profile-dialog-activity").setValue("Kuliah dan organisasi");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(api.updateProfile).toHaveBeenLastCalledWith("token", expect.objectContaining({ age: 21, activity: "Kuliah dan organisasi" }));
    await wrapper.get("#profile-dialog-age").setValue("");
    await wrapper.get("#profile-dialog-activity").setValue("");
    const age = wrapper.get("#profile-dialog-age").element as HTMLInputElement;
    const activity = wrapper.get("#profile-dialog-activity").element as HTMLInputElement;
    expect(age.required).toBe(true);
    expect(activity.required).toBe(true);
    expect(age.checkValidity()).toBe(false);
    expect(activity.checkValidity()).toBe(false);
    await wrapper.get("#profile-dialog-activity").setValue("   ");
    expect(activity.checkValidity()).toBe(false);
    expect(age.closest(".field")?.classList.contains("sm:col-span-2")).toBe(true);
    expect(age.closest(".field")?.nextElementSibling).toBe(activity.closest(".field"));
    expect(activity.closest(".field")?.classList.contains("sm:col-span-2")).toBe(true);
  });
});
