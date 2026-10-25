// @vitest-environment jsdom
import { mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import StatusBadge from "./StatusBadge.vue";
import StatusHistory from "./StatusHistory.vue";
import type { DepressionStatusChange } from "../types";

const change: DepressionStatusChange = {
  id: "9",
  reportId: "12",
  from: "ringan",
  to: "sedang_berat",
  note: "Afek datar di rekaman.",
  changedAt: "2026-10-24T12:20:00.000Z",
  changedBy: { fullName: "dr. Sari", role: "psychiatrist" }
};

describe("StatusHistory", () => {
  it("menampilkan status lama dan baru dengan warna status serta siapa yang mengubah", () => {
    const wrapper = mount(StatusHistory, { props: { changes: [change] } });
    const item = wrapper.find("li");
    // Warna badge sama dengan warna status di laporan (ringan: info, sedang–berat: warning), label teks tetap ada.
    expect(wrapper.findAllComponents(StatusBadge).map((badge) => [badge.text(), badge.props("tone")])).toEqual([
      ["Depresi ringan", "info"],
      ["Depresi sedang–berat", "warning"]
    ]);
    expect(item.text()).toContain("dr. Sari (Psikiater)");
    // Panah hanya visual; pembaca layar membaca "menjadi".
    expect(item.find(".sr-only").text()).toBe("menjadi");
  });

  it("tombol Laporan sebelumnya membuka laporan sebelum tiap perubahan", () => {
    const newer: DepressionStatusChange = { ...change, id: "10", from: "sedang_berat", to: "tidak_depresi" };
    const wrapper = mount(StatusHistory, {
      props: { changes: [newer, change], reportPath: "/hasil/video/7" },
      global: { stubs: { RouterLink: RouterLinkStub } }
    });
    const links = wrapper.findAllComponents(RouterLinkStub);
    expect(links.map((link) => link.text())).toEqual(["Laporan sebelumnya", "Laporan sebelumnya"]);
    // Perubahan terbaru: laporan peninjauan perubahan sebelumnya; perubahan pertama: laporan hasil tes awal.
    expect(links.map((link) => link.props("to"))).toEqual([
      { path: "/hasil/video/7", query: { perubahan: "9" } },
      { path: "/hasil/video/7", query: { perubahan: "awal" } }
    ]);
  });

  it("tidak tampil bila tes belum pernah diubah statusnya", () => {
    expect(mount(StatusHistory, { props: { changes: [] } }).find("li").exists()).toBe(false);
  });
});
