// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ request: vi.fn(), verify: vi.fn(), push: vi.fn() }));
vi.mock("vue-router", () => ({ useRouter: () => ({ push: mocks.push }), RouterLink: { template: "<a><slot /></a>" } }));
vi.mock("../api", () => ({ api: { requestParentOtp: mocks.request, verifyParentOtp: mocks.verify }, readStoredToken: () => null, storeToken: vi.fn() }));
import ParentLoginView from "./ParentLoginView.vue";
import { useAuthStore } from "../stores/auth";
beforeEach(() => { vi.clearAllMocks(); setActivePinia(createPinia()); });
describe("parent login gate", () => {
  it("requests a WhatsApp code and starts a parent session after verification", async () => {
    mocks.request.mockResolvedValue({ challengeId: "challenge-test", message: "Jika nomor terdaftar, kode akan dikirim." });
    const user = { id: "10", role: "parent", fullName: "Orang Tua Demo" };
    mocks.verify.mockResolvedValue({ token: "parent-token", user });
    const wrapper = mount(ParentLoginView);
    await wrapper.get("#parent-phone").setValue("081234567890");
    await wrapper.get("form").trigger("submit"); await flushPromises();
    expect(mocks.request).toHaveBeenCalledWith("081234567890");
    expect(wrapper.get("#parent-phone").attributes("readonly")).toBeDefined();
    expect(wrapper.text()).toContain("Kirim ulang dalam 60 detik");
    await wrapper.get("#parent-otp").setValue("123456");
    await wrapper.get("form").trigger("submit"); await flushPromises();
    expect(mocks.verify).toHaveBeenCalledWith("challenge-test", "123456");
    expect(useAuthStore().user).toEqual(user);
    expect(mocks.push).toHaveBeenCalledWith("/dashboard");
    wrapper.unmount();
  });
  it("shows request failures inline without starting a session", async () => {
    mocks.request.mockRejectedValue(new Error("Login WhatsApp belum tersedia"));
    const wrapper = mount(ParentLoginView);
    await wrapper.get("form").trigger("submit"); await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain("belum tersedia");
    expect(useAuthStore().token).toBeNull();
    expect(mocks.push).not.toHaveBeenCalled();
    wrapper.unmount();
  });
  it("shows invalid OTP errors and permits changing the number without retaining the code", async () => {
    mocks.request.mockResolvedValue({ challengeId: "challenge-test", message: "Kode diminta" });
    mocks.verify.mockRejectedValue(new Error("Kode tidak valid"));
    const wrapper = mount(ParentLoginView);
    await wrapper.get("form").trigger("submit"); await flushPromises();
    await wrapper.get("#parent-otp").setValue("111111");
    await wrapper.get("form").trigger("submit"); await flushPromises();
    expect(wrapper.text()).toContain("Kode tidak valid");
    expect(useAuthStore().token).toBeNull();
    await wrapper.findAll("button").find((b) => b.text() === "Ganti nomor")!.trigger("click");
    expect(wrapper.find("#parent-otp").exists()).toBe(false);
    wrapper.unmount();
  });
});
