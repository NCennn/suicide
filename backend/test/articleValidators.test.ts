import { describe, expect, it } from "vitest";
import { HttpError } from "../src/errors/httpError.js";
import { validateArticleInput } from "../src/validators/articleValidators.js";

describe("article validators", () => {
  it("accepts a complete draft article", () => {
    expect(validateArticleInput({ title: "Tidur yang cukup", excerpt: "Ringkasan singkat", body: "Isi edukasi yang lengkap.", status: "draft" })).toMatchObject({ status: "draft" });
  });

  it("rejects invalid publishing status", () => {
    expect(() => validateArticleInput({ title: "A", excerpt: "B", body: "C", status: "archived" })).toThrow(HttpError);
  });

  it("accepts local or https cover images and rejects other schemes", () => {
    const base = { title: "A", excerpt: "B", body: "C" };
    expect(validateArticleInput({ ...base, coverImageUrl: "/articles/1.webp", sourceName: "Tim Kalbu" })).toMatchObject({ coverImageUrl: "/articles/1.webp", sourceName: "Tim Kalbu" });
    expect(validateArticleInput({ ...base, coverImageUrl: "" })).toMatchObject({ coverImageUrl: null, sourceName: null });
    expect(() => validateArticleInput({ ...base, coverImageUrl: "javascript:alert(1)" })).toThrow(HttpError);
    expect(() => validateArticleInput({ ...base, coverImageUrl: "http://example.com/a.png" })).toThrow(HttpError);
  });
});
