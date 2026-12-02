// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { expect, it, vi } from "vitest";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import ProfileView from "./ProfileView.vue";

vi.mock("../api", () => ({ api: { profile: vi.fn(), updateProfile: vi.fn() }, readStoredToken: () => "token", storeToken: vi.fn() }));
vi.mock("../dialog", () => ({ alertDialog: vi.fn() }));

it("memuat dan menyimpan umur serta aktivitas wajib, dengan aktivitas di bawah umur", async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.user = { id: "1", email: "patient@kalbu.test", fullName: "Pasien Demo", role: "patient", status: "active" };
  const result = { user: auth.user, profile: { studentId: null, university: null, sex: null, phone: null, age: 20, activity: "Kuliah" } };
  vi.mocked(api.profile).mockResolvedValue(result);
  vi.mocked(api.updateProfile).mockResolvedValue(result);
  const wrapper = mount(ProfileView, { global: { plugins: [pinia], stubs: { PageHeader: true } } });
  await flushPromises();
  for (const field of ["university", "faculty", "study-program"]) {
    expect(wrapper.find(`#profile-${field}`).exists()).toBe(false);
  }
  expect((wrapper.get("#profile-age").element as HTMLInputElement).value).toBe("20");
  expect((wrapper.get("#profile-activity").element as HTMLInputElement).value).toBe("Kuliah");
  await wrapper.get("#profile-age").setValue("21");
  await wrapper.get("#profile-activity").setValue("Bekerja");
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(api.updateProfile).toHaveBeenLastCalledWith("token", expect.objectContaining({ age: 21, activity: "Bekerja" }));
  const payload = vi.mocked(api.updateProfile).mock.calls.at(-1)![1];
  for (const field of ["university", "faculty", "studyProgram"]) {
    expect(payload).not.toHaveProperty(field);
  }
  await wrapper.get("#profile-age").setValue("");
  await wrapper.get("#profile-activity").setValue("");
  const age = wrapper.get("#profile-age").element as HTMLInputElement;
  const activity = wrapper.get("#profile-activity").element as HTMLInputElement;
  expect(age.required).toBe(true);
  expect(activity.required).toBe(true);
  expect(age.checkValidity()).toBe(false);
  expect(activity.checkValidity()).toBe(false);
  await wrapper.get("#profile-activity").setValue("   ");
  expect(activity.checkValidity()).toBe(false);
  expect(age.closest(".field")?.nextElementSibling).toBe(activity.closest(".field"));
  expect(age.closest(".field")?.parentElement?.classList.contains("sm:grid-cols-2")).toBe(false);
});


it("menampilkan profil orang tua dengan login OTP tanpa formulir password atau nomor profesional", async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.token = "parent-test-token";
  auth.user = { id: "10", email: "parent@example.test", fullName: "Wali Demo", role: "parent", status: "active" };
  vi.mocked(api.profile).mockResolvedValue({ user: auth.user, profile: null });
  const wrapper = mount(ProfileView, { global: { plugins: [pinia], stubs: { PageHeader: true } } });
  await flushPromises();
  expect(wrapper.text()).toContain("kode OTP WhatsApp");
  expect(wrapper.find("#profile-wa").exists()).toBe(false);
  expect(wrapper.find("#current-password").exists()).toBe(false);
  wrapper.unmount();
});
