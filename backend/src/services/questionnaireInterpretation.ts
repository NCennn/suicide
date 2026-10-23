// Interpretasi skor dibaca dari scoringConfig versi instrumen yang disahkan;
// tidak ada ambang atau label yang ditulis langsung di kode.

export type AnswerOption = { value: number; label: string };
export type SubscaleConfig = { key: string; label: string };
export type CategoryBand = { label: string; min: number; max: number | null };

export type ScoringConfig = {
  multiplier: number;
  options: AnswerOption[];
  subscales: SubscaleConfig[];
  categories: Record<string, CategoryBand[]>;
};

export type SubscaleResult = {
  key: string;
  label: string;
  score: number;
  maxScore: number | null;
  category: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readScoringConfig(raw: unknown): ScoringConfig {
  const config = isRecord(raw) ? raw : {};
  const multiplier = typeof config.multiplier === "number" && config.multiplier > 0 ? config.multiplier : 1;
  const options = Array.isArray(config.options)
    ? config.options.filter((option): option is AnswerOption => isRecord(option) && typeof option.value === "number" && typeof option.label === "string")
    : [];
  const subscales = Array.isArray(config.subscales)
    ? config.subscales.filter((item): item is SubscaleConfig => isRecord(item) && typeof item.key === "string" && typeof item.label === "string")
    : [];
  const categories: Record<string, CategoryBand[]> = {};
  if (isRecord(config.categories)) {
    for (const [key, bands] of Object.entries(config.categories)) {
      if (!Array.isArray(bands)) continue;
      categories[key] = bands.filter(
        (band): band is CategoryBand =>
          isRecord(band) && typeof band.label === "string" && typeof band.min === "number" && (band.max === null || typeof band.max === "number")
      );
    }
  }
  return { multiplier, options, subscales, categories };
}

export function categorize(score: number, bands: CategoryBand[] | undefined): string | null {
  const band = bands?.find((item) => score >= item.min && (item.max === null || score <= item.max));
  return band?.label ?? null;
}

export function interpretScores(
  scores: Record<string, number>,
  config: ScoringConfig,
  itemsPerSubscale: Record<string, number> = {}
): SubscaleResult[] {
  const highestOption = config.options.length ? Math.max(...config.options.map((option) => option.value)) : null;
  const known = config.subscales.length ? config.subscales : Object.keys(scores).map((key) => ({ key, label: key }));
  return known
    .filter((subscale) => typeof scores[subscale.key] === "number")
    .map((subscale) => {
      const items = itemsPerSubscale[subscale.key];
      return {
        key: subscale.key,
        label: subscale.label,
        score: scores[subscale.key],
        maxScore: highestOption !== null && items ? items * highestOption * config.multiplier : null,
        category: categorize(scores[subscale.key], config.categories[subscale.key])
      };
    });
}

// Kunci kelas = status depresi alur konsultasi (sama dengan kelas model video).
export const depressionClasses = {
  tidak_depresi: { label: "Tidak depresi", track: "lecturer_only" },
  ringan: { label: "Depresi ringan", track: "lecturer_only" },
  sedang_berat: { label: "Depresi sedang - berat", track: "lecturer_then_psychologist" }
} as const;
export type DepressionClass = keyof typeof depressionClasses;
export type DepressionPrediction = { status: DepressionClass; label: string; track: "lecturer_only" | "lecturer_then_psychologist" };

// Aturan pemilik proyek (2026-10-13): kelas dari kategori Depresi. Semua ke dosen dulu;
// sedang-berat boleh lanjut ke psikolog setelah rekomendasi dosen.
export function predictDepressionClass(results: SubscaleResult[]): DepressionPrediction | null {
  const category = results.find((result) => result.key === "depression")?.category?.toLowerCase();
  if (!category) return null;
  const status: DepressionClass | null =
    category === "normal" ? "tidak_depresi" : category === "ringan" ? "ringan" : ["sedang", "berat", "sangat berat"].includes(category) ? "sedang_berat" : null;
  return status && { status, ...depressionClasses[status] };
}
