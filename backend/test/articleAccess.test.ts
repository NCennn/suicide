import { beforeEach, describe, expect, it, vi } from "vitest";

const findOne = vi.fn();
const findAll = vi.fn();

vi.mock("../src/models/index.js", () => ({ Article: { findOne, findAll } }));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { deleteArticle, listMyArticles } = await import("../src/services/articleService.js");
const admin = { id: "1", role: "admin" as const };
const lecturer = { id: "2", role: "lecturer" as const };

beforeEach(() => vi.clearAllMocks());

describe("article access control", () => {
  it("lets admins manage every article but limits other editors to their own", async () => {
    await listMyArticles(admin);
    expect(findAll).toHaveBeenLastCalledWith(expect.objectContaining({ where: {} }));
    await listMyArticles(lecturer);
    expect(findAll).toHaveBeenLastCalledWith(expect.objectContaining({ where: { authorId: "2" } }));
  });

  it("hides another author's article from a non-admin delete", async () => {
    findOne.mockResolvedValue(null);
    await expect(deleteArticle(lecturer, "9")).rejects.toMatchObject({ status: 404, code: "ARTICLE_NOT_FOUND" });
    expect(findOne).toHaveBeenCalledWith({ where: { id: "9", authorId: "2" } });
  });

  it("deletes any article for an admin", async () => {
    const destroy = vi.fn();
    findOne.mockResolvedValue({ id: 9, destroy });
    await deleteArticle(admin, "9");
    expect(findOne).toHaveBeenCalledWith({ where: { id: "9" } });
    expect(destroy).toHaveBeenCalled();
  });
});
