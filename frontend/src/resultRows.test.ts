import { describe, expect, it } from "vitest";
import { resultRows } from "./resultRows";
import type { QuestionnaireReport } from "./types";

const report = (id: string, createdAt: string, videoSessionId: string | null) => ({ id, createdAt, videoSessionId }) as QuestionnaireReport;
const video = (id: string, recordedAt: string) => ({ id, recordedAt });

describe("resultRows", () => {
  it("merges a report with its video, keeps unlinked ones, and sorts newest first", () => {
    const rows = resultRows(
      [report("1", "2026-10-23T08:10:00.000Z", "9"), report("2", "2026-10-01T08:00:00.000Z", null)],
      [video("9", "2026-10-23T08:00:00.000Z"), video("5", "2026-10-10T08:00:00.000Z")]
    );
    expect(rows.map((row) => [row.key, row.videoId, row.video?.id ?? null])).toEqual([
      ["report-1", "9", "9"],
      ["video-5", "5", "5"],
      ["report-2", null, null]
    ]);
  });

  it("still links to the video report when the video is missing from the list", () => {
    // Daftar profesional hanya berisi rekaman yang punya laporan model.
    const [row] = resultRows([report("1", "2026-10-23T08:10:00.000Z", "9")], []);
    expect(row).toMatchObject({ videoId: "9", video: null });
  });
});
