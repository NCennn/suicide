// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { api } from "./api";
import { useAuthStore } from "./stores/auth";
import { router } from "./router";

vi.mock("./views/TestView.vue", () => ({ default: { template: "<div />" } }));
vi.mock("./api", () => ({ api: { me: vi.fn() }, readStoredToken: () => null, storeToken: vi.fn() }));

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

it("redirects the old parent URL to the parent login tab, rejecting an expired session", async () => {
  const auth = useAuthStore();
  auth.token = "expired-token";
  vi.mocked(api.me).mockRejectedValue(new Error("Expired"));
  await router.push("/login/orang-tua?expired=1");
  expect(router.currentRoute.value.path).toBe("/login");
  expect(router.currentRoute.value.query).toEqual({ method: "parent", expired: "1" });
  expect(auth.token).toBeNull();
  expect(auth.user).toBeNull();
  await router.push("/profil");
  expect(router.currentRoute.value.path).toBe("/login");
});

it("applies the guest guard to the old parent URL for an authenticated user", async () => {
  const auth = useAuthStore();
  auth.token = "valid-token";
  auth.user = { id: "1", fullName: "Parent", email: "parent@example.test", role: "parent", status: "active" };
  await router.push("/login/orang-tua");
  expect(router.currentRoute.value.path).toBe("/dashboard");
});
