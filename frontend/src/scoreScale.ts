import type { CategoryBand, QuestionnaireVersion, SubscaleResult } from "./types";

// Acuan kategori hanya berlaku bila laporan dinilai dengan versi skoring yang sedang aktif.
export function reportBands(active: QuestionnaireVersion | null | undefined, scoringVersion: string): Record<string, CategoryBand[]> | null {
  return active?.scoringVersion === scoringVersion ? (active.scoringConfig.categories ?? null) : null;
}

// Skor bulat 0..maxScore dipetakan ke maxScore + 1 sel selebar sama (dalam persen), jadi penanda skor selalu jatuh di dalam pita kategorinya.
export function scoreScale(result: SubscaleResult, bands: CategoryBand[]) {
  const cells = (result.maxScore ?? 0) + 1;
  return {
    position: ((Math.min(result.score, cells - 1) + 0.5) / cells) * 100,
    segments: bands.map((band, index) => ({
      band,
      left: (band.min / cells) * 100,
      width: (((bands[index + 1]?.min ?? cells) - band.min) / cells) * 100
    }))
  };
}
