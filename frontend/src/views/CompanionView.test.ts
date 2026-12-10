// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import CompanionView from "./CompanionView.vue";

vi.mock("../api", () => ({
  api: { companions: vi.fn(), startConversation: vi.fn(), startParentChat: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

async function render(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
  await router.push(path);
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(CompanionView, { global: { plugins: [router, pinia] } });
  await flushPromises();
  return { wrapper, router };
}

describe("pilihan pendamping", () => {
  beforeEach(() => vi.clearAllMocks());

  it("menampilkan daftar profesional dan orang tua terpisah, mendukung pencarian, serta membuka chat internal", async () => {
    vi.mocked(api.companions).mockResolvedValue({
      parentWhatsapp: "081234567890",
      parents: [{ id: "20", fullName: "Ibu Ani", role: "parent" }],
      professionals: [
        { id: "10", fullName: "Ns. Rina", role: "psychiatric_nurse" },
        { id: "11", fullName: "Dr. Budi", role: "psychiatrist" }
      ]
    });
    vi.mocked(api.startConversation).mockResolvedValue({ conversationId: "77", created: true });

    const { wrapper, router } = await render("/pilih-pendamping?hasil=7");
    expect(wrapper.text()).toContain("Ns. Rina");
    expect(wrapper.text()).toContain("Dr. Budi");
    expect(wrapper.text()).toContain("Ibu Ani");
    expect(wrapper.text()).not.toContain("Orang Tua (Profil)");
    const sections = wrapper.findAll('section[aria-labelledby]');
    expect(sections.findIndex((section) => section.attributes('aria-labelledby') === 'parent-title')).toBeLessThan(sections.findIndex((section) => section.attributes('aria-labelledby') === 'professionals-title'));
    expect(wrapper.findAll('button').filter((button) => button.text() === 'Chat')).toHaveLength(3);
    expect(wrapper.find("a[href='/hasil/video/7?baru=1']").exists()).toBe(true);

    await wrapper.get("input[type='search']").setValue("budi");
    expect(wrapper.text()).not.toContain("Ns. Rina");
    expect(wrapper.text()).toContain("Dr. Budi");

    await wrapper.get('section[aria-labelledby="professionals-title"]').findAll("button").find((b) => b.text() === "Chat")!.trigger("click");
    await flushPromises();
    expect(api.startConversation).toHaveBeenCalledWith("token", "11");
    expect(router.currentRoute.value.fullPath).toBe("/chat?c=77");
  });

  it("keeps parent chat available without a duplicate profile card", async () => {
    vi.mocked(api.companions).mockResolvedValue({ parentWhatsapp: "6281234567890", parents: [], professionals: [] });
    vi.mocked(api.startParentChat).mockResolvedValue({ conversationId: "88", created: true });
    const { wrapper, router } = await render("/pilih-pendamping");
    expect(wrapper.text()).not.toContain("Orang Tua (Profil)");
    await wrapper.findAll('button').find((button) => button.text() === 'Chat orang tua')!.trigger('click');
    await flushPromises();
    expect(api.startParentChat).toHaveBeenCalledWith("token");
    expect(router.currentRoute.value.fullPath).toBe("/chat?c=88");
  });

  it("links to the profile when the parent number is missing", async () => {
    vi.mocked(api.companions).mockResolvedValue({ parentWhatsapp: null, parents: [], professionals: [] });
    const { wrapper } = await render("/pilih-pendamping");
    expect(wrapper.get('a[href="/profil"]').text()).toBe("Isi nomor orang tua");
    expect(wrapper.text()).not.toContain("Orang Tua (Profil)");
  });
});
