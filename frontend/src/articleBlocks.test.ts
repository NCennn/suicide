import { describe, expect, it } from "vitest";
import { filterBlocks, newBlock, parseArticle, parseInline, toBody, toEditBlocks, youtubeId } from "./articleBlocks";

describe("articleBlocks", () => {
  it("parses headings, directives, lists and bold text", () => {
    const blocks = parseArticle(
      "## Judul\nParagraf setelah judul\n\n::box heart Kotak\nIsi\n- **Poin** - detail\n- kedua\n\n::card info Kartu\nTeks\n\n::video https://www.youtube.com/embed/MKJppZ18FYU Video A"
    );
    expect(blocks.map((block) => block.type)).toEqual(["heading", "text", "box", "card", "video"]);
    expect(blocks[2]).toEqual({
      type: "box",
      icon: "heart",
      title: "Kotak",
      content: [
        { kind: "p", parts: [{ text: "Isi", bold: false }] },
        { kind: "ul", items: [[{ text: "Poin", bold: true }, { text: " - detail", bold: false }], [{ text: "kedua", bold: false }]] }
      ]
    });
    expect(blocks[4]).toEqual({ type: "video", videoId: "MKJppZ18FYU", title: "Video A" });
    expect(parseArticle("A\n\n---\n\nB").map((block) => block.type)).toEqual(["text", "divider", "text"]);
  });

  it("keeps plain text and unknown or invalid directives as text", () => {
    expect(parseArticle("Teks biasa\n\n::unknown x\n\n::video javascript:alert(1)").map((block) => block.type)).toEqual(["text", "text", "text"]);
  });

  it("only accepts YouTube ids or URLs", () => {
    expect(youtubeId("MKJppZ18FYU")).toBe("MKJppZ18FYU");
    expect(youtubeId("https://youtu.be/MKJppZ18FYU?t=3")).toBe("MKJppZ18FYU");
    expect(youtubeId("https://evil.com/embed/MKJppZ18FYU")).toBeNull();
    expect(parseInline("a **b** c")).toEqual([{ text: "a ", bold: false }, { text: "b", bold: true }, { text: " c", bold: false }]);
  });

  it("round-trips every block type through the visual editor model", () => {
    const body = [
      "::lead\nPembuka **tebal**",
      "::video MKJppZ18FYU Judul video",
      "## Judul",
      "Paragraf\n- poin",
      "::box dot Kotak\nIsi",
      "::step heart Langkah\nIsi",
      "::card info Kartu\nIsi",
      "---",
      "::note\n**A** b",
      "::closing Penutup\nAkhir"
    ].join("\n\n");
    const blocks = toEditBlocks(body);
    expect(blocks.map((block) => block.type)).toEqual(["lead", "video", "heading", "text", "box", "step", "card", "divider", "note", "closing"]);
    expect(toBody(blocks)).toBe(body);
  });

  it("drops empty blocks and inner blank lines when saving", () => {
    expect(toBody([newBlock(), newBlock({ type: "heading" }), newBlock({ text: "A\n\nB" })])).toBe("A\nB");
    expect(filterBlocks("call").map((option) => option.key)).toEqual(["callout"]);
  });
});
