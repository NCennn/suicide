// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import LoginView from "./LoginView.vue";

vi.mock("vue-router", () => ({
  RouterLink: { template: "<a><slot /></a>", props: ["to"] },
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ push: vi.fn() })
}));

vi.mock("../components/GoogleSignInButton.vue", () => ({
  default: { template: "<div />" }
}));

describe("LoginView", () => {
  it("toggles password visibility when clicking the eye button", async () => {
    setActivePinia(createPinia());
    const wrapper = mount(LoginView);
    const input = wrapper.get("#login-password");
    const toggle = wrapper.get("button[aria-label='Tampilkan sandi']");

    expect(input.attributes("type")).toBe("password");
    await toggle.trigger("click");
    expect(input.attributes("type")).toBe("text");
    expect(wrapper.find("button[aria-label='Sembunyikan sandi']").exists()).toBe(true);

    await toggle.trigger("click");
    expect(input.attributes("type")).toBe("password");
  });
});
