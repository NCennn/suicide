import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Op } from "sequelize";
import { describe, expect, it, vi } from "vitest";
import { validateArticleInput } from "../src/validators/articleValidators.js";

const seeder = createRequire(import.meta.url)("../seeders/20261211000100-articles-lenntera-remaja-v1.cjs") as {
  articles: Array<{
    slug: string;
    title: string;
    source_name: string;
    cover_image_url: string;
    excerpt: string;
    body: string;
  }>;
  up: (queryInterface: unknown) => Promise<void>;
  down: (queryInterface: unknown, sequelizePkg: { Op: typeof Op }) => Promise<void>;
};

const frontendArticlesDir = fileURLToPath(new URL("../../frontend/public", import.meta.url));

function mockDb(adminId: number | null, existingSlugs: string[] = []) {
  const query = vi.fn(async (sql: string) => {
    if (sql.includes("FROM users")) {
      return [adminId !== null ? [{ id: adminId }] : []];
    }
    if (sql.includes("FROM articles")) {
      return [existingSlugs.map((slug) => ({ slug }))];
    }
    return [[]];
  });
  return {
    sequelize: { query },
    bulkInsert: vi.fn(),
    bulkDelete: vi.fn()
  };
}

describe("20261211000100-articles-lenntera-remaja-v1 seeder", () => {
  it("contains 10 valid articles with unique slugs and existing WebP cover images", () => {
    expect(seeder.articles).toHaveLength(10);
    const slugs = new Set<string>();
    for (const article of seeder.articles) {
      expect(slugs.has(article.slug)).toBe(false);
      slugs.add(article.slug);

      const validated = validateArticleInput({
        title: article.title,
        excerpt: article.excerpt,
        body: article.body,
        coverImageUrl: article.cover_image_url,
        sourceName: article.source_name,
        status: "published"
      });
      expect(validated.coverImageUrl).toMatch(/^\/articles\/lenntera-\d{2}\.webp$/);

      const diskPath = path.join(frontendArticlesDir, article.cover_image_url.replace(/^\//, ""));
      expect(existsSync(diskPath)).toBe(true);
    }
  });

  it("inserts all 10 articles when none exist and skips existing slugs on re-run", async () => {
    const db = mockDb(7);
    await seeder.up(db);
    expect(db.bulkInsert).toHaveBeenCalledTimes(1);
    const [table, rows] = db.bulkInsert.mock.calls[0] as [string, Array<{ slug: string; author_id: number; status: string }>];
    expect(table).toBe("articles");
    expect(rows).toHaveLength(10);
    expect(rows.every((row) => row.author_id === 7 && row.status === "published")).toBe(true);

    const partialDb = mockDb(7, [seeder.articles[0].slug, seeder.articles[1].slug]);
    await seeder.up(partialDb);
    expect(partialDb.bulkInsert).toHaveBeenCalledTimes(1);
    expect((partialDb.bulkInsert.mock.calls[0][1] as unknown[]).length).toBe(8);

    const fullDb = mockDb(7, seeder.articles.map((item) => item.slug));
    await seeder.up(fullDb);
    expect(fullDb.bulkInsert).not.toHaveBeenCalled();
  });

  it("throws when no active admin exists and removes only the 10 slugs on down", async () => {
    const noAdminDb = mockDb(null);
    await expect(seeder.up(noAdminDb)).rejects.toThrow("minimal satu admin aktif");
    expect(noAdminDb.bulkInsert).not.toHaveBeenCalled();

    const db = mockDb(1);
    await seeder.down(db, { Op });
    expect(db.bulkDelete).toHaveBeenCalledWith("articles", {
      slug: { [Op.in]: seeder.articles.map((item) => item.slug) }
    });
  });
});
