import { describe, expect, it } from "vitest";
import { applyResults } from "./speech";

const result = (transcript: string, isFinal: boolean) => ({ isFinal, 0: { transcript } });

describe("applyResults", () => {
  it("appends final results and keeps the rest as interim text", () => {
    const results = [result("halo", true), result(" saya merasa ", true), result("lelah", false)];
    expect(applyResults("", results, 0)).toEqual({ finalText: "halo saya merasa", interim: "lelah" });
    expect(applyResults("sebelumnya", results, 2)).toEqual({ finalText: "sebelumnya", interim: "lelah" });
    expect(applyResults("a", [result("  ", true)], 0)).toEqual({ finalText: "a", interim: "" });
  });
});
