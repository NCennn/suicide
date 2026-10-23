// @vitest-environment jsdom
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import AppLoading from "./AppLoading.vue";

describe("AppLoading", () => {
  it("mengumumkan teks lewat role=status dan menyembunyikan spinner dari pembaca layar", () => {
    const wrapper = mount(AppLoading, { slots: { default: "Memuat artikel…" }, attrs: { class: "mt-8" } });
    expect(wrapper.attributes("role")).toBe("status");
    expect(wrapper.text()).toBe("Memuat artikel…");
    expect(wrapper.classes()).toContain("mt-8");
    expect(wrapper.find("span.animate-spin").attributes("aria-hidden")).toBe("true");
  });
});
