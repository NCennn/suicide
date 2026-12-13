// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { useThemeMusicStore } from "../stores/themeMusic";
import LandingView from "./LandingView.vue";

vi.mock("../api", () => ({
  api: { articles: vi.fn().mockResolvedValue({ articles: [] }) },
  readStoredToken: () => null,
  storeToken: vi.fn()
}));

describe("LandingView", () => {
  it("renders the local introduction video in the about section instead of a Google Drive embed", async () => {
    setActivePinia(createPinia());
    vi.mocked(api.articles).mockResolvedValue({ articles: [] });
    const wrapper = mount(LandingView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>", props: ["to"] } } }
    });
    await flushPromises();

    expect(wrapper.find("section#tentang iframe").exists()).toBe(false);
    const video = wrapper.get("section#tentang video");
    expect(video.attributes("src")).toBe("/intro-lenntera.mp4");
    expect(video.attributes("controls")).toBeDefined();
    expect(video.attributes("playsinline")).toBeDefined();
    expect(video.attributes("preload")).toBe("metadata");
    expect(video.attributes("aria-label")).toBe("Video pengenalan Lenntera");
  });

  it("suspends background theme music while the introduction video plays", async () => {
    setActivePinia(createPinia());
    const themeMusic = useThemeMusicStore();
    vi.mocked(api.articles).mockResolvedValue({ articles: [] });
    const wrapper = mount(LandingView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>", props: ["to"] } } }
    });
    await flushPromises();

    const video = wrapper.get("section#tentang video");
    await video.trigger("play");
    expect(themeMusic.suspendedReasons).toContain("intro-video");

    await video.trigger("pause");
    expect(themeMusic.suspendedReasons).not.toContain("intro-video");

    await video.trigger("play");
    await video.trigger("ended");
    expect(themeMusic.suspendedReasons).not.toContain("intro-video");

    await video.trigger("play");
    expect(themeMusic.suspendedReasons).toContain("intro-video");
    wrapper.unmount();
    expect(themeMusic.suspendedReasons).not.toContain("intro-video");
  });
});
