import type { QuestionnaireReport } from "./types";

export type ResultRow<V> = { key: string; date: string; report: QuestionnaireReport | null; videoId: string | null; video: V | null };

// Satu baris per tes: laporan DASS-21 digabung dengan rekaman video dari tes yang sama.
// Rekaman tanpa laporan (tes lama, kuesioner belum dikirim) dan laporan tanpa rekaman (tes lama) tetap tampil sendiri.
export function resultRows<V extends { id: string; recordedAt: string | null }>(reports: QuestionnaireReport[], videos: V[]): ResultRow<V>[] {
  const unlinked = new Map(videos.map((video) => [String(video.id), video]));
  const rows: ResultRow<V>[] = reports.map((report) => {
    const videoId = report.videoSessionId ? String(report.videoSessionId) : null;
    const video = (videoId && unlinked.get(videoId)) || null;
    if (videoId) unlinked.delete(videoId);
    return { key: `report-${report.id}`, date: report.createdAt, report, videoId, video };
  });
  for (const video of unlinked.values()) {
    rows.push({ key: `video-${video.id}`, date: video.recordedAt ?? "", report: null, videoId: String(video.id), video });
  }
  // Tanggal ISO dari server, jadi urutan teks sama dengan urutan waktu.
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
