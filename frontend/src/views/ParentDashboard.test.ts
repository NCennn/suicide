// @vitest-environment jsdom
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { expect, it, vi } from "vitest";
vi.mock("../api", () => ({ api: {}, readStoredToken: () => null, storeToken: vi.fn() }));
vi.mock("vue-router", () => ({ RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' } }));
import DashboardView from "./DashboardView.vue";
import AppBottomNav from "../components/AppBottomNav.vue";
import { useAuthStore } from "../stores/auth";
it("shows a parent dashboard and mobile navigation without patient or staff actions", () => {
  setActivePinia(createPinia());
  const auth = useAuthStore();
  auth.token = "parent-test-token";
  auth.user = { id: "10", email: "parent@example.test", fullName: "Wali Demo", role: "parent", status: "active", tutorialSeen: false };
  const dashboard = mount(DashboardView, { global: { stubs: { TutorialVideoDialog: true } } });
  expect(dashboard.text()).toContain("Dashboard Orang Tua");
  expect(dashboard.findAll("a").map((a) => a.attributes("href"))).toEqual(["/chat", "/profil"]);
  expect(dashboard.text()).not.toContain("Video panduan");
  expect(dashboard.find("tutorial-video-dialog-stub").exists()).toBe(false);
  const nav = mount(AppBottomNav);
  expect(nav.findAll("a").map((a) => a.attributes("href"))).toEqual(["/dashboard", "/edukasi", "/profil"]);
  dashboard.unmount(); nav.unmount();
});
