// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MediaNoteRecorder from "./MediaNoteRecorder.vue";

// jsdom tidak punya kamera maupun MediaRecorder: keduanya dipalsukan.
const stopTrack = vi.fn();
class FakeRecorder {
  state = "inactive";
  mimeType = "video/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["rekaman"]) });
    this.onstop?.();
  }
}

beforeEach(() => {
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }) }
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  stopTrack.mockClear();
  document.body.innerHTML = "";
});

async function startVideo() {
  const wrapper = mount(MediaNoteRecorder, { attachTo: document.body });
  await wrapper.get('button[aria-label="Rekam video note"]').trigger("click");
  await flushPromises();
  return wrapper;
}

describe("MediaNoteRecorder", () => {
  it("membuka video note sebagai overlay: layar penuh di ponsel & tablet, menutupi jendela chat di desktop, fokus ke Batal", async () => {
    const wrapper = await startVideo();
    expect(wrapper.get('[role="dialog"]').classes()).toEqual(expect.arrayContaining(["fixed", "inset-0", "lg:absolute"]));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Batalkan rekaman");
    await wrapper.get('button[aria-label="Kirim rekaman"]').trigger("click");
    expect(wrapper.emitted("recorded")?.[0][0]).toBeInstanceOf(Blob);
    expect(stopTrack).toHaveBeenCalled();
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
  });

  it("Esc membatalkan rekaman tanpa mengirim", async () => {
    const wrapper = await startVideo();
    await wrapper.get('[role="dialog"]').trigger("keydown", { key: "Escape" });
    expect(wrapper.emitted("recorded")).toBeUndefined();
    expect(stopTrack).toHaveBeenCalled();
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
  });

  it("dilepas saat merekam (mis. pindah percakapan) membatalkan rekaman dan mematikan kamera", async () => {
    const wrapper = await startVideo();
    const emitted = wrapper.emitted();
    wrapper.unmount();
    expect(emitted.recorded).toBeUndefined();
    expect(stopTrack).toHaveBeenCalled();
  });
});
