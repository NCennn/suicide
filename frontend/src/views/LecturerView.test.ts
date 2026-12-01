// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import LecturerView from "./LecturerView.vue";

vi.mock("../api", () => ({
  api: { companions: vi.fn(), startConversation: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

async function render(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
  await router.push(path);
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(LecturerView, { global: { plugins: [router, pinia] } });
  await flushPromises();
  return { wrapper, router };
}

describe("pilihan pendamping", () => {
  beforeEach(() => vi.clearAllMocks());

  it("menampilkan daftar profesional dan orang tua terpisah, mendukung pencarian, serta membuka chat internal", async () => {
    vi.mocked(api.companions).mockResolvedValue({
      parentWhatsapp: "081234567890",
      professionals: [
        { id: "10", fullName: "Ns. Rina", role: "psychiatric_nurse" },
        { id: "11", fullName: "Dr. Budi", role: "psychiatrist" }
      ]
    });
    vi.mocked(api.startConversation).mockResolvedValue({ conversationId: "77", created: true });

    const { wrapper, router } = await render("/pilih-pendamping?hasil=7");
    expect(wrapper.text()).toContain("Ns. Rina");
    expect(wrapper.text()).toContain("Dr. Budi");
    expect(wrapper.text()).toContain("Orang Tua");
    expect(wrapper.find("a[href='/hasil/video/7?baru=1']").exists()).toBe(true);

    await wrapper.get("input[type='search']").setValue("budi");
    expect(wrapper.text()).not.toContain("Ns. Rina");
    expect(wrapper.text()).toContain("Dr. Budi");

    await wrapper.findAll("button").find((b) => b.text() === "Chat")!.trigger("click");
    await flushPromises();
    expect(api.startConversation).toHaveBeenCalledWith("token", "11");
    expect(router.currentRoute.value.fullPath).toBe("/chat?c=77");
  });

  it("mengarahkan ke profil jika nomor orang tua belum diisi", async () => {
    vi.mocked(api.companions).mockResolvedValue({
      parentWhatsapp: null,
      professionals: []
    });
    const { wrapper } = await render("/pilih-pendamping");
    expect(wrapper.find("a[href='/profil']").exists()).toBe(true);
  });
});
