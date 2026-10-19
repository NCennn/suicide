// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyResults, startTranscriber } from "./speech";

const result = (transcript: string, isFinal: boolean) => ({ isFinal, 0: { transcript } });

describe("applyResults", () => {
  it("appends final results and keeps the rest as interim text", () => {
    const results = [result("halo", true), result(" saya merasa ", true), result("lelah", false)];
    expect(applyResults("", results, 0)).toEqual({ finalText: "halo saya merasa", interim: "lelah" });
    expect(applyResults("sebelumnya", results, 2)).toEqual({ finalText: "sebelumnya", interim: "lelah" });
    expect(applyResults("a", [result("  ", true)], 0)).toEqual({ finalText: "a", interim: "" });
  });
});

// Pengganti SpeechRecognition untuk test: start() mencatat jumlah panggilan; event dipicu manual.
class FakeRecognition {
  static last: FakeRecognition;
  starts = 0;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.starts++;
  }
  stop() {
    this.onend?.();
  }
  fail(error: string) {
    this.onerror?.({ error });
    this.onend?.();
  }
}

describe("startTranscriber", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("retries transient errors and gives up after repeated failures with the error code", () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const onError = vi.fn();
    startTranscriber("cloud", () => undefined, onError);
    const recognition = FakeRecognition.last;
    for (let i = 0; i < 3; i++) recognition.fail("network");
    expect(onError).not.toHaveBeenCalled();
    expect(recognition.starts).toBe(4);
    recognition.fail("network");
    expect(onError).toHaveBeenCalledWith(expect.stringContaining("kode: network"));
    expect(recognition.starts).toBe(4);
  });

  it("resets the failure count after a result and stops at once when permission is denied", () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    const onError = vi.fn();
    startTranscriber("cloud", () => undefined, onError);
    const recognition = FakeRecognition.last;
    for (let i = 0; i < 3; i++) recognition.fail("network");
    recognition.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "halo" } }] });
    recognition.fail("network");
    expect(onError).not.toHaveBeenCalled();
    recognition.fail("not-allowed");
    expect(onError).toHaveBeenCalledWith(expect.stringContaining("Izin pengenalan suara ditolak"));
  });
});
