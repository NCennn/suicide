// @vitest-environment jsdom
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import PageBackground from "./PageBackground.vue";

describe("PageBackground", () => {
  it("renders responsive hero, dashboard, and chat assets with hero-scrim by default", () => {
    const hero = mount(PageBackground, { props: { variant: "hero", priority: true } });
    expect(hero.findAll("source").map((s) => s.attributes("srcset"))).toEqual([
      "/Hero-ilustration%202.webp",
      "/Hero-ilustration%203.webp"
    ]);
    expect(hero.get("img").attributes("src")).toBe("/Hero-ilustration%201.webp");
    expect(hero.get("img").attributes("fetchpriority")).toBe("high");
    expect(hero.get("picture").classes()).toContain("print:hidden");
    expect(hero.get("div").classes()).toContain("from-black/60");

    const dashboard = mount(PageBackground, { props: { variant: "dashboard" } });
    expect(dashboard.findAll("source").map((s) => s.attributes("srcset"))).toEqual([
      "/dashboard-illustration-1.webp",
      "/dashboard-illustration-2.webp"
    ]);
    expect(dashboard.get("img").attributes("src")).toBe("/dashboard-illustration-3.webp");
    expect(dashboard.get("div").classes()).toContain("from-black/60");

    const chat = mount(PageBackground, { props: { variant: "chat", overlay: "dark" } });
    expect(chat.findAll("source").map((s) => s.attributes("srcset"))).toEqual([
      "/wallpaper-chat-3.webp",
      "/wallpaper-chat-1.webp"
    ]);
    expect(chat.get("img").attributes("src")).toBe("/wallpaper-chat-2.webp");
    expect(chat.get("div").classes()).toContain("bg-primary-950/70");

    const plain = mount(PageBackground, { props: { variant: "dashboard", overlay: "none" } });
    expect(plain.find("div").exists()).toBe(false);
  });
});
