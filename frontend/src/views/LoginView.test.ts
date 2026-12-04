// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import LoginView from "./LoginView.vue";

const push = vi.hoisted(() => vi.fn());
const query = vi.hoisted(() => ({} as Record<string, string>));
vi.mock("vue-router", () => ({
  RouterLink: { template: "<a><slot /></a>", props: ["to"] },
  useRoute: () => ({ query }),
  useRouter: () => ({ push })
}));

vi.mock("../components/GoogleSignInButton.vue", () => ({
  default: { template: '<div data-testid="google" />' }
}));

describe("LoginView", () => {
  const wrappers: ReturnType<typeof mount>[] = [];
  beforeEach(() => {
    setActivePinia(createPinia());
    sessionStorage.clear();
    push.mockClear();
    for (const key of Object.keys(query)) delete query[key];
  });
  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.length = 0;
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  async function parent() {
    const wrapper = mount(LoginView, { attachTo: document.body });
    wrappers.push(wrapper);
    await wrapper.get('button[role="tab"][aria-selected="false"]').trigger("click");
    await wrapper.get("#parent-phone").setValue("6281234567890");
    return wrapper;
  }
  const queued = { message: "private server message", retryAfterSeconds: 60, expiresInSeconds: 300 };

  it("opens the parent tab for compatible parent login links", () => {
    query.method = "parent";
    const wrapper = mount(LoginView);
    wrappers.push(wrapper);
    expect(wrapper.get("#login-tab-parent").attributes("aria-selected")).toBe("true");
    expect(wrapper.find("#parent-phone").exists()).toBe(true);
    expect(wrapper.find("#login-email").exists()).toBe(false);
  });

  it("switches accessible login tabs using arrows, Home and End", async () => {
    const wrapper = mount(LoginView, { attachTo: document.body });
    wrappers.push(wrapper);
    const emailTab = wrapper.get("#login-tab-email");
    const parentTab = wrapper.get("#login-tab-parent");
    expect(emailTab.attributes("aria-selected")).toBe("true");
    expect(parentTab.attributes("tabindex")).toBe("-1");
    await emailTab.trigger("keydown", { key: "ArrowRight" });
    expect(parentTab.attributes("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(parentTab.element);
    expect(wrapper.get('[role="tabpanel"]').attributes("aria-labelledby")).toBe("login-tab-parent");
    expect(wrapper.find("#parent-phone").exists()).toBe(true);
    await parentTab.trigger("keydown", { key: "Home" });
    expect(wrapper.find("#login-email").exists()).toBe(true);
    await emailTab.trigger("keydown", { key: "End" });
    expect(parentTab.attributes("aria-selected")).toBe("true");
    await parentTab.trigger("keydown", { key: "ArrowLeft" });
    expect(emailTab.attributes("aria-selected")).toBe("true");
  });

  it("shows the unregistered parent message without opening the OTP form or starting a timer", async () => {
    vi.useFakeTimers();
    vi.spyOn(api, "requestParentOtp").mockRejectedValue(new Error("Nomor WhatsApp tidak terdaftar sebagai orang tua."));
    const wrapper = await parent();
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Nomor WhatsApp tidak terdaftar sebagai orang tua.");
    expect(wrapper.find("#parent-code").exists()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });

  it("accepts formatted phone numbers and rejects non-phone text", async () => {
    const request = vi.spyOn(api, "requestParentOtp").mockResolvedValue(queued);
    const wrapper = await parent();
    await wrapper.get("#parent-phone").setValue("not a phone");
    await wrapper.get("form").trigger("submit");
    expect(request).not.toHaveBeenCalled();
    await wrapper.get("#parent-phone").setValue("+62 812-3456-7890");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(request).toHaveBeenCalledWith("6281234567890");
    expect((wrapper.get("#parent-phone").element as HTMLInputElement).value).toBe("6281234567890");
    await wrapper.get("#parent-code").setValue("012345");
    await wrapper.get("#parent-phone").trigger("blur");
    expect((wrapper.get("#parent-code").element as HTMLInputElement).value).toBe("012345");
    expect(wrapper.find("#parent-code").exists()).toBe(true);
  });

  it("normalizes on blur, leaves invalid input intact, and sends the updated model", async () => {
    const request = vi.spyOn(api, "requestParentOtp").mockResolvedValue(queued);
    const wrapper = await parent();
    const input = wrapper.get("#parent-phone");
    await input.setValue("0812junk34567890");
    await input.trigger("blur");
    expect((input.element as HTMLInputElement).value).toBe("0812junk34567890");
    await wrapper.get("form").trigger("submit");
    expect(request).not.toHaveBeenCalled();
    await input.setValue("0812-3456-7890");
    await input.trigger("blur");
    expect((input.element as HTMLInputElement).value).toBe("6281234567890");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(request).toHaveBeenCalledWith("6281234567890");
  });

  it.each(["0812-3456-7890", "+62 812-3456-7890"])("keeps OTP visible after submitting focused %s without blur", async (input) => {
    const request = vi.spyOn(api, "requestParentOtp").mockResolvedValue(queued);
    const wrapper = await parent();
    const phone = wrapper.get("#parent-phone");
    (phone.element as HTMLInputElement).focus();
    await phone.setValue(input);
    expect(document.activeElement).toBe(phone.element);
    // Submit seperti Enter: input masih fokus sampai respons memindahkan fokus ke kode.
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(request).toHaveBeenCalledWith("6281234567890");
    expect((phone.element as HTMLInputElement).value).toBe("6281234567890");
    expect(document.activeElement).toBe(wrapper.get("#parent-code").element);
    expect(wrapper.text()).toContain("antrean WhatsApp");
    await wrapper.get("#parent-code").setValue("012345");
    await phone.trigger("blur");
    expect((wrapper.get("#parent-code").element as HTMLInputElement).value).toBe("012345");
  });

  it("queues generically, validates six digits, and establishes the server session without storing OTP", async () => {
    vi.spyOn(api, "requestParentOtp").mockResolvedValue(queued);
    const user = { id: "1", role: "parent" as const, fullName: "Parent", status: "active", email: "parent@example.test", mustChangePassword: false };
    const verify = vi.spyOn(api, "verifyParentOtp").mockResolvedValue({ token: "parent-token", user });
    const wrapper = await parent();
    expect(wrapper.find('[data-testid="google"]').exists()).toBe(false);
    expect(wrapper.find('a[to="/register"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("didaftarkan oleh admin");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(api.requestParentOtp).toHaveBeenCalledWith("6281234567890");
    expect(wrapper.text()).toContain("antrean WhatsApp");
    expect(wrapper.text()).not.toContain(queued.message);
    expect(document.activeElement?.id).toBe("parent-code");
    await wrapper.get("#parent-code").setValue("12345a");
    await wrapper.get("form").trigger("submit");
    expect(verify).not.toHaveBeenCalled();
    await wrapper.get("#parent-code").setValue("012345");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(verify).toHaveBeenCalledWith("6281234567890", "012345");
    expect(useAuthStore().user?.mustChangePassword).toBe(false);
    expect(useAuthStore().token).toBe("parent-token");
    expect(push).toHaveBeenCalledWith("/dashboard");
    expect((wrapper.get("#parent-code").element as HTMLInputElement).value).toBe("");
    expect({ ...sessionStorage }).toEqual({ "kalbu.token": "parent-token" });
  });

  it("uses elapsed time for resend and expiry, and cleans up on phone changes and unmount", async () => {
    vi.useFakeTimers();
    vi.spyOn(api, "requestParentOtp").mockResolvedValue(queued);
    const wrapper = await parent();
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    const resend = () => wrapper.findAll("button").find((button) => button.text().startsWith("Kirim ulang"))!;
    expect(resend().attributes("disabled")).toBeDefined();
    vi.setSystemTime(Date.now() + 61000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(resend().attributes("disabled")).toBeUndefined();
    await wrapper.get("#parent-code").setValue("123456");
    vi.setSystemTime(Date.now() + 300000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.text()).toContain("Kode kedaluwarsa");
    expect((wrapper.get("#parent-code").element as HTMLInputElement).value).toBe("");
    await resend().trigger("click");
    await flushPromises();
    await wrapper.get("#parent-code").setValue("123456");
    await wrapper.get("#parent-phone").setValue("6289999999999");
    expect(wrapper.find("#parent-code").exists()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    wrapper.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores a late request after changing phone and handles request and verification failures", async () => {
    let resolve!: (value: typeof queued) => void;
    const request = vi.spyOn(api, "requestParentOtp").mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    const wrapper = await parent();
    await wrapper.get("form").trigger("submit");
    await wrapper.get("#parent-phone").setValue("6289999999999");
    resolve(queued);
    await flushPromises();
    expect(wrapper.find("#parent-code").exists()).toBe(false);
    request.mockRejectedValueOnce(new Error("private details"));
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Permintaan kode gagal");
    expect(wrapper.text()).not.toContain("private details");
    request.mockResolvedValue(queued);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    vi.spyOn(api, "verifyParentOtp").mockRejectedValue(new Error("wrong OTP"));
    await wrapper.get("#parent-code").setValue("123456");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Kode tidak dapat diverifikasi");
    expect(useAuthStore().loading).toBe(false);
    expect(useAuthStore().token).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("discards queued responses after switching login choices or unmounting", async () => {
    vi.useFakeTimers();
    let resolve!: (value: typeof queued) => void;
    vi.spyOn(api, "requestParentOtp").mockImplementation(() => new Promise((done) => { resolve = done; }));
    const wrapper = await parent();
    await wrapper.get("form").trigger("submit");
    await wrapper.get('button[role="tab"][aria-selected="false"]').trigger("click");
    resolve(queued);
    await flushPromises();
    expect(wrapper.find("#login-email").exists()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await wrapper.get('button[role="tab"][aria-selected="false"]').trigger("click");
    expect(wrapper.find("#parent-code").exists()).toBe(false);
    await wrapper.get("form").trigger("submit");
    wrapper.unmount();
    resolve(queued);
    await flushPromises();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps password login unchanged", async () => {
    const wrapper = mount(LoginView);
    wrappers.push(wrapper);
    const login = vi.spyOn(useAuthStore(), "login").mockResolvedValue();
    await wrapper.get("#login-email").setValue("user@example.test");
    await wrapper.get("#login-password").setValue("password");
    await wrapper.get("form").trigger("submit");
    expect(login).toHaveBeenCalledWith("user@example.test", "password");
    expect(wrapper.find('[data-testid="google"]').exists()).toBe(true);
  });

  it("toggles password visibility when clicking the eye button", async () => {
    const wrapper = mount(LoginView);
    wrappers.push(wrapper);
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
