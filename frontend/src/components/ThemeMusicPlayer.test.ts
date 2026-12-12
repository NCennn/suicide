// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ThemeMusicPlayer from "./ThemeMusicPlayer.vue";
import ThemeMusicToggle from "./ThemeMusicToggle.vue";
import { useThemeMusicStore } from "../stores/themeMusic";

const Dummy = defineComponent({ render: () => h("div") });

async function mountWithRouter(initialPath = "/") {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: Dummy },
      { path: "/laporan/whatsapp", component: Dummy }
    ]
  });
  await router.push(initialPath);
  await router.isReady();
  const Host = defineComponent({
    setup() {
      return () => [h(ThemeMusicPlayer), h(ThemeMusicToggle)];
    }
  });
  const wrapper = mount(Host, { global: { plugins: [pinia, router] } });
  return { wrapper, router, store: useThemeMusicStore() };
}

describe("ThemeMusicPlayer & ThemeMusicToggle", () => {
  let playMock: ReturnType<typeof vi.fn>;
  let pauseMock: ReturnType<typeof vi.fn>;
  let storage: Map<string, string>;

  beforeEach(() => {
    storage = new Map();
    const fakeStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
      clear: () => {
        storage.clear();
      }
    };
    vi.stubGlobal("localStorage", fakeStorage);
    Object.defineProperty(window, "localStorage", { configurable: true, value: fakeStorage });
    playMock = vi.fn().mockResolvedValue(undefined);
    pauseMock = vi.fn();
    Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, value: playMock });
    Object.defineProperty(HTMLMediaElement.prototype, "pause", { configurable: true, value: pauseMock });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders looping theme-song.mp3 and starts playing on mount when unmuted", async () => {
    const { wrapper, store } = await mountWithRouter("/");
    await flushPromises();

    const audio = wrapper.get("audio");
    expect(audio.attributes("src")).toBe("/theme-song.mp3");
    expect(audio.attributes("loop")).toBeDefined();
    expect(playMock).toHaveBeenCalledTimes(1);
    expect(store.playing).toBe(true);
    wrapper.unmount();
  });

  it("toggles mute, pauses playback, and persists preference in localStorage", async () => {
    const { wrapper, store } = await mountWithRouter("/");
    await flushPromises();

    const toggle = wrapper.get("button");
    expect(toggle.attributes("aria-pressed")).toBe("true");
    await toggle.trigger("click");
    await flushPromises();

    expect(store.muted).toBe(true);
    expect(localStorage.getItem("kalbu_theme_music_muted")).toBe("true");
    expect(pauseMock).toHaveBeenCalled();
    expect(toggle.attributes("aria-pressed")).toBe("false");

    playMock.mockClear();
    await toggle.trigger("click");
    await flushPromises();

    expect(store.muted).toBe(false);
    expect(localStorage.getItem("kalbu_theme_music_muted")).toBe("false");
    expect(playMock).toHaveBeenCalled();
    wrapper.unmount();
  });

  it("suspends playback during video recording without muting preference and resumes afterward", async () => {
    const { wrapper, store } = await mountWithRouter("/");
    await flushPromises();

    pauseMock.mockClear();
    playMock.mockClear();
    store.suspend("video-recording");
    await flushPromises();

    expect(store.muted).toBe(false);
    expect(store.isSuspended).toBe(true);
    expect(pauseMock).toHaveBeenCalled();

    store.resume("video-recording");
    await flushPromises();
    expect(store.isSuspended).toBe(false);
    expect(playMock).toHaveBeenCalled();
    wrapper.unmount();
  });

  it("suspends automatically on /laporan/whatsapp and resumes on other routes", async () => {
    const { wrapper, router, store } = await mountWithRouter("/laporan/whatsapp");
    await flushPromises();

    expect(playMock).not.toHaveBeenCalled();
    expect(store.isSuspended).toBe(true);

    await router.push("/");
    await flushPromises();
    expect(store.isSuspended).toBe(false);
    expect(playMock).toHaveBeenCalled();
    wrapper.unmount();
  });

  it("recovers when initial autoplay is blocked and starts on user pointerdown", async () => {
    playMock.mockRejectedValueOnce(new Error("NotAllowedError")).mockResolvedValue(undefined);
    const { wrapper, store } = await mountWithRouter("/");
    await flushPromises();

    expect(store.needsInteraction).toBe(true);
    expect(store.playing).toBe(false);

    window.dispatchEvent(new Event("pointerdown"));
    await flushPromises();
    expect(playMock).toHaveBeenCalledTimes(2);
    expect(store.playing).toBe(true);
    expect(store.needsInteraction).toBe(false);
    wrapper.unmount();
  });
});
