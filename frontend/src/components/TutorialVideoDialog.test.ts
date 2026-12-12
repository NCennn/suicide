// @vitest-environment jsdom
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it } from "vitest";
import { useAuthStore } from "../stores/auth";
import TutorialVideoDialog from "./TutorialVideoDialog.vue";

// jsdom belum punya showModal/close untuk <dialog>.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
  this.dispatchEvent(new Event("close"));
};

describe("modal video panduan", () => {
  it("memutar video sesuai peran dan memberi tahu induk saat ditutup", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    useAuthStore().user = { id: "7", email: "psikiater@example.com", fullName: "Psikiater", role: "psychiatrist", status: "active", tutorialSeen: false };
    const wrapper = mount(TutorialVideoDialog, { global: { plugins: [pinia] } });

    expect(wrapper.get("dialog").attributes("open")).toBeDefined();
    expect(wrapper.get("h2").text()).toBe("Video panduan Psikiater");
    expect(wrapper.get("iframe").attributes("src")).toBe("https://www.youtube-nocookie.com/embed/jMDBiBOyTtk");
    expect(wrapper.find("[role='status']").text()).toBe("Memuat video…");
    await wrapper.get("iframe").trigger("load");
    expect(wrapper.find("[role='status']").exists()).toBe(false);

    await wrapper.get("button[aria-label='Tutup']").trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("memutar video panduan terbaru untuk peran remaja dan remaja dengan kanker", () => {
    for (const role of ["adolescent", "adolescent_cancer"] as const) {
      const pinia = createPinia();
      setActivePinia(pinia);
      useAuthStore().user = { id: "8", email: "pasien@example.com", fullName: "Pasien", role, status: "active", tutorialSeen: false };
      const wrapper = mount(TutorialVideoDialog, { global: { plugins: [pinia] } });

      expect(wrapper.get("h2").text()).toBe(role === "adolescent" ? "Video panduan Remaja" : "Video panduan Remaja dengan Kanker");
      expect(wrapper.get("iframe").attributes("src")).toBe("https://www.youtube-nocookie.com/embed/sq_GCXrZ5iY");
    }
  });
});
