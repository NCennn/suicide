// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import { alertDialog } from "../dialog";
import LecturerView from "./LecturerView.vue";

vi.mock("../api", () => ({ api: { assignLecturer: vi.fn() }, readStoredToken: () => "token", storeToken: vi.fn() }));
vi.mock("../dialog", () => ({ alertDialog: vi.fn() }));

async function render(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
  await router.push(path);
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(LecturerView, { global: { plugins: [router, pinia] } });
  return { wrapper, router };
}

describe("nomor HP dosen setelah tes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("nomor yang cocok membuka chat dengan dosen itu", async () => {
    vi.mocked(api.assignLecturer).mockResolvedValue({ conversationId: "77" });
    const { wrapper, router } = await render("/dosen?hasil=7");
    // Tombol verifikasi dan tautan lewati ke laporan hasil tes.
    expect(wrapper.findAll("button").map((button) => button.text())).toEqual(["Verifikasi"]);
    expect(wrapper.find("a[href='/hasil/video/7?baru=1']").exists()).toBe(true);

    await wrapper.get("#lecturer-phone").setValue("0812-3456-7890");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(api.assignLecturer).toHaveBeenCalledWith("token", "0812-3456-7890");
    expect(router.currentRoute.value.fullPath).toBe("/chat?c=77");
  });

  it("nomor yang salah setelah tes langsung membuka laporan hasil tes, bukan chat", async () => {
    vi.mocked(api.assignLecturer).mockRejectedValue(new Error("No active lecturer uses this phone number."));
    const { wrapper, router } = await render("/dosen?hasil=7");

    await wrapper.get("#lecturer-phone").setValue("0899");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(alertDialog).toHaveBeenCalledWith("error", "No active lecturer uses this phone number.");
    expect(router.currentRoute.value.fullPath).toBe("/hasil/video/7?baru=1");
  });

  it("dari chat (tanpa laporan tes) nomor yang salah tetap di halaman ini untuk dicoba lagi", async () => {
    vi.mocked(api.assignLecturer).mockRejectedValue(new Error("No active lecturer uses this phone number."));
    const { wrapper, router } = await render("/dosen");

    await wrapper.get("#lecturer-phone").setValue("0899");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(alertDialog).toHaveBeenCalledWith("error", "No active lecturer uses this phone number.");
    expect(router.currentRoute.value.fullPath).toBe("/dosen");
    expect(wrapper.get("button[type='submit']").attributes("disabled")).toBeUndefined();
  });
});
