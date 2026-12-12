// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { api } from "../api";
import LandingView from "./LandingView.vue";

vi.mock("../api", () => ({
  api: { articles: vi.fn().mockResolvedValue({ articles: [] }) },
  readStoredToken: () => null,
  storeToken: vi.fn()
}));

describe("LandingView", () => {
  it("embeds the Google Drive introduction video in the about section", async () => {
    setActivePinia(createPinia());
    vi.mocked(api.articles).mockResolvedValue({ articles: [] });
    const wrapper = mount(LandingView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>", props: ["to"] } } }
    });
    await flushPromises();

    const iframe = wrapper.get("section#tentang iframe");
    expect(iframe.attributes("src")).toBe("https://drive.google.com/file/d/1Rdd9PWcemGNkIRZCK4nqJm_v5WlCCiX_/preview");
    expect(iframe.attributes("title")).toBe("Video pengenalan Lenntera");
  });
});
