// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
beforeEach(() => setActivePinia(createPinia()));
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
