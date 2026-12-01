// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import LecturerView from "./LecturerView.vue";

vi.mock("../api", () => ({
  api: { companions: vi.fn() },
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

  it("menampilkan 4 opsi pendamping dengan tautan WhatsApp dan tautan ke hasil tes", async () => {
    vi.mocked(api.companions).mockResolvedValue({
      parentWhatsapp: "081234567890",
      professionals: [
        { id: "10", fullName: "Ns. Rina", role: "psychiatric_nurse", whatsapp: "628111111111" },
        { id: "11", fullName: "Dr. Budi", role: "psychiatrist", whatsapp: "628222222222" }
      ]
    });
    const { wrapper } = await render("/pilih-pendamping?hasil=7");
    expect(wrapper.text()).toContain("Orang Tua");
    expect(wrapper.text()).toContain("Perawat");
    expect(wrapper.text()).toContain("Psikolog");
    expect(wrapper.text()).toContain("Psikiater");
    expect(wrapper.find("a[href='https://wa.me/6281234567890']").exists()).toBe(true);
    expect(wrapper.find("a[href='https://wa.me/628111111111']").exists()).toBe(true);
    expect(wrapper.find("a[href='https://wa.me/628222222222']").exists()).toBe(true);
    expect(wrapper.find("a[href='/hasil/video/7?baru=1']").exists()).toBe(true);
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
