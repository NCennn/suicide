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
});
