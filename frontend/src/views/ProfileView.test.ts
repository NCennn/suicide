// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { Role } from "../types";
import ProfileView from "./ProfileView.vue";
import DashboardView from "./DashboardView.vue";

vi.mock("../dialog", () => ({ alertDialog: vi.fn() }));
vi.mock("vue-router", () => ({ RouterLink: { template: "<a><slot /></a>", props: ["to"] } }));
vi.mock("../components/TutorialVideoDialog.vue", () => ({ default: { template: "<div />" } }));

const wrappers: ReturnType<typeof mount>[] = [];
beforeEach(() => { sessionStorage.clear(); setActivePinia(createPinia()); });
afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount());
  wrappers.length = 0;
  vi.restoreAllMocks();
});
function session(role: Role) {
  const auth = useAuthStore();
  auth.token = "test-token";
  auth.user = { id: "1", fullName: "Test", email: "test@example.test", role, status: "active", whatsapp: "6281234567890" };
  return auth.user;
}

it("shows parent WhatsApp read-only, hides passwords, and saves only the name", async () => {
  const user = session("parent");
  vi.spyOn(api, "profile").mockResolvedValue({ user, profile: null });
  const save = vi.spyOn(api, "updateProfile").mockResolvedValue({ user, profile: null });
  const wrapper = mount(ProfileView);
  wrappers.push(wrapper);
  await flushPromises();
  const phone = wrapper.get("#profile-parent-login-wa");
  expect(phone.attributes("readonly")).toBeDefined();
  expect((phone.element as HTMLInputElement).value).toBe(user.whatsapp);
  expect(wrapper.text()).toContain("Hubungi admin");
  expect(wrapper.text()).toContain("kode OTP WhatsApp");
  expect(wrapper.find("#profile-wa").exists()).toBe(false);
  expect(wrapper.find("#current-password").exists()).toBe(false);
  await wrapper.get("#profile-name").setValue("New Name");
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(save).toHaveBeenCalledWith("test-token", { fullName: "New Name" });
});

it("keeps professional phone editing and password form", async () => {
  const user = session("psychologist");
  vi.spyOn(api, "profile").mockResolvedValue({ user, profile: null });
  const wrapper = mount(ProfileView);
  wrappers.push(wrapper);
  await flushPromises();
  expect(wrapper.get("#profile-wa").attributes("readonly")).toBeUndefined();
  expect(wrapper.find("#current-password").exists()).toBe(true);
});

it("uses the parent dashboard title and profile copy without password changes", () => {
  session("parent");
  const wrapper = mount(DashboardView);
  wrappers.push(wrapper);
  expect(wrapper.text()).toContain("Dashboard Orang Tua");
  expect(wrapper.text()).toContain("lihat nomor WhatsApp terdaftar");
  expect(wrapper.text()).not.toContain("ganti password");
  expect(wrapper.text()).not.toContain("Kelola artikel");
});

it("memuat dan menyimpan umur serta aktivitas wajib, dengan aktivitas di bawah umur", async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.token = "token";
  auth.user = { id: "1", email: "patient@kalbu.test", fullName: "Pasien Demo", role: "patient", status: "active" };
  const result = { user: auth.user, profile: { studentId: null, university: null, sex: null, phone: null, age: 20, activity: "Kuliah" } };
  vi.spyOn(api, "profile").mockResolvedValue(result);
  vi.spyOn(api, "updateProfile").mockResolvedValue(result);
  const wrapper = mount(ProfileView, { global: { plugins: [pinia], stubs: { PageHeader: true } } });
  wrappers.push(wrapper);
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
