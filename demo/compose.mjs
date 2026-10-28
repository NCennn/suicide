// Penyuntingan video: out/raw/<id>.mp4 + .json -> out/video/Kalbu-Demo-NN-<Peran>.mp4 (kartu pembuka, isi, kartu penutup) dengan
// narasi (-16 LUFS), subtitle .srt (juga tertanam), chapter (tertanam + daftar untuk YouTube), thumbnail, dan cuplikan frame per 10 detik.
//   node compose.mjs [01-pasien 02-dosen ...]   tanpa argumen: semua peran yang sudah direkam
import { chromium } from "playwright";
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { DEMO_DIR, OUT, parseSrt } from "./lib.mjs";

const run = promisify(execFile);
const ROLES = {
  "01-pasien": { n: 1, role: "Pasien", subtitle: "Mendaftar, mengikuti tes, dan berkonsultasi dengan dosen pendamping.", shot: "dashboard" },
  "02-dosen": { n: 2, role: "Dosen", subtitle: "Mendampingi mahasiswa sebagai tahap pertama konsultasi.", shot: "patient-report" },
  "03-psikolog-internal": { n: 3, role: "Psikolog Internal", subtitle: "Menerima rujukan dosen dan melanjutkan pendampingan.", shot: "report-notes" },
  "04-psikolog": { n: 4, role: "Psikolog", subtitle: "Asesmen lanjutan dan rujukan ke psikiater.", shot: "report-notes" },
  "05-psikiater": { n: 5, role: "Psikiater", subtitle: "Meninjau status depresi dan menutup alur konsultasi.", shot: "review-report" },
  "06-admin": { n: 6, role: "Admin", subtitle: "Mengelola akun, penugasan, pimpinan kampus, dan artikel edukasi.", shot: "dashboard" }
};
const INTRO = 4.5;
const OUTRO = 5.5;
const FADE = 0.6;
// Isi dimulai 600 ms setelah kilatan sinkronisasi (kilatan tampil 300 ms).
const LEAD_MS = 600;
// Kebalikan ejaan mesin suara di lib.mjs: subtitle memakai tulisan aslinya.
const WRITTEN = [
  [/DASS dua puluh satu/g, "DASS-21"],
  [/\bnim\b/g, "NIM"]
];
const VIDEO_DIR = join(OUT, "video");

const fileName = (id) => `Kalbu-Demo-${id.slice(0, 2)}-${ROLES[id].role.replace(/ /g, "-")}`;
const clock = (seconds, srt = false) => {
  const ms = Math.round(seconds * 1000);
  const pad = (value, size = 2) => String(value).padStart(size, "0");
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return srt ? `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}` : `${h ? `${h}:` : ""}${pad(m)}:${pad(s)}`;
};

/** Detik pertama kilatan magenta di rekaman mentah = titik nol timeline. */
async function findFlash(raw) {
  const frames = await new Promise((resolve, reject) => {
    const chunks = [];
    const ffmpeg = spawn("ffmpeg", ["-v", "error", "-t", "15", "-i", raw, "-vf", "fps=30,scale=16:9,format=rgb24", "-f", "rawvideo", "-"]);
    ffmpeg.stdout.on("data", (chunk) => chunks.push(chunk));
    ffmpeg.on("error", reject);
    ffmpeg.on("close", () => resolve(Buffer.concat(chunks)));
  });
  const size = 16 * 9 * 3;
  for (let i = 0; i * size < frames.length; i++) {
    let r = 0, g = 0, b = 0;
    for (let p = i * size; p < (i + 1) * size; p += 3) [r, g, b] = [r + frames[p], g + frames[p + 1], b + frames[p + 2]];
    const n = size / 3;
    if (r / n > 200 && g / n < 70 && b / n > 200) return i / 30;
  }
  throw new Error(`[DEMO] kilatan sinkronisasi tidak ditemukan di ${raw}`);
}

/** Potongan timeline (ms) dengan kecepatannya; bagian "fast" dipercepat. */
function pieces(timeline) {
  const list = [];
  let cursor = LEAD_MS;
  for (const fast of [...timeline.fast].sort((a, b) => a.startMs - b.startMs)) {
    if (fast.startMs > cursor) list.push({ from: cursor, to: fast.startMs, speed: 1 });
    list.push({ from: fast.startMs, to: fast.endMs, speed: fast.speed });
    cursor = fast.endMs;
  }
  list.push({ from: cursor, to: timeline.endAt, speed: 1 });
  return list;
}

/** Waktu timeline (ms) -> detik di bagian isi video final. */
function mapTime(list, ms) {
  return list.reduce((sum, piece) => sum + Math.max(0, Math.min(piece.to, ms) - piece.from) / piece.speed, 0) / 1000;
}

/** Kalimat panjang dipecah dua cue (waktu sebanding panjang teks), lalu dibungkus maksimal dua baris. */
function subtitleCues(start, cues) {
  const out = [];
  for (const cue of cues) {
    const text = WRITTEN.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), cue.text).trim();
    const begin = start + cue.startMs / 1000;
    const end = start + cue.endMs / 1000;
    const parts = [text];
    if (text.length > 110) {
      const middle = text.length / 2;
      const cuts = [...text.matchAll(/[,;:] /g)].map((match) => match.index + 1);
      const cut = (cuts.length ? cuts : [...text.matchAll(/ /g)].map((match) => match.index)).reduce((best, at) => (Math.abs(at - middle) < Math.abs(best - middle) ? at : best));
      parts.splice(0, 1, text.slice(0, cut).trim(), text.slice(cut).trim());
    }
    let at = begin;
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    for (const part of parts) {
      const until = at + ((end - begin) * part.length) / total;
      out.push({ begin: at, end: until, text: wrap(part) });
      at = until;
    }
  }
  return out;
}

function wrap(text, width = 58) {
  if (text.length <= width) return text;
  const middle = text.length / 2;
  const spaces = [...text.matchAll(/ /g)].map((match) => match.index);
  const cut = spaces.reduce((best, at) => (Math.abs(at - middle) < Math.abs(best - middle) ? at : best));
  return `${text.slice(0, cut)}\n${text.slice(cut + 1)}`;
}

async function renderCards(id, browser) {
  const meta = ROLES[id];
  const dir = join(OUT, "cards");
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const files = {};
  for (const type of ["intro", "outro"]) {
    const url = pathToFileURL(join(DEMO_DIR, "cards", "card.html"));
    const shot = join(OUT, "shots", id, `${meta.shot}.png`);
    url.search = new URLSearchParams({ type, n: meta.n, total: Object.keys(ROLES).length, role: meta.role, subtitle: meta.subtitle, ...(existsSync(shot) ? { shot: `../out/shots/${id}/${meta.shot}.png` } : {}) });
    await page.goto(url.href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    files[type] = join(dir, `${id}-${type}.png`);
    await page.screenshot({ path: files[type] });
  }
  await page.close();
  return files;
}

async function compose(id, browser) {
  const raw = join(OUT, "raw", `${id}.mp4`);
  const timeline = JSON.parse(await readFile(join(OUT, "raw", `${id}.json`), "utf8"));
  const flash = await findFlash(raw);
  const list = pieces(timeline);
  const main = mapTime(list, timeline.endAt);
  const total = INTRO + main + OUTRO;
  const at = (ms) => INTRO + mapTime(list, ms);
  const cards = await renderCards(id, browser);
  const name = fileName(id);
  await mkdir(VIDEO_DIR, { recursive: true });

  // Subtitle dan chapter.
  const cues = timeline.clips.flatMap((clip) => subtitleCues(at(clip.atMs), clip.cues));
  const srt = cues.map((cue, i) => `${i + 1}\n${clock(cue.begin, true)} --> ${clock(cue.end, true)}\n${cue.text}\n`).join("\n");
  await writeFile(join(VIDEO_DIR, `${name}.srt`), srt);
  // YouTube: chapter pertama di 00:00 (kartu pembuka masuk chapter pertama), tiap chapter minimal 10 detik.
  const chapters = timeline.chapters.map((chapter, i) => ({ title: chapter.title, start: i === 0 ? 0 : at(chapter.atMs) }));
  chapters.forEach((chapter, i) => (chapter.end = chapters[i + 1]?.start ?? total));
  const short = chapters.filter((chapter) => chapter.end - chapter.start < 10);
  if (short.length) console.warn(`[DEMO] ${id}: chapter < 10 detik (YouTube menolak daftar chapter): ${short.map((c) => c.title).join(", ")}`);
  await writeFile(join(VIDEO_DIR, `${name}-chapters.txt`), chapters.map((chapter) => `${clock(chapter.start)} ${chapter.title}`).join("\n") + "\n");
  const title = `Cemilan Kalbu — Video Demo Peran ${ROLES[id].role}`;
  const ffmeta = [
    ";FFMETADATA1",
    `title=${title}`,
    "comment=Semua nama, nomor, dan data dalam video ini fiktif. Hasil skrining bukan diagnosis.",
    ...chapters.flatMap((chapter) => ["[CHAPTER]", "TIMEBASE=1/1000", `START=${Math.round(chapter.start * 1000)}`, `END=${Math.round(chapter.end * 1000)}`, `title=${chapter.title}`])
  ].join("\n");
  const metaFile = join(OUT, "cards", `${id}.ffmeta`);
  await writeFile(metaFile, ffmeta + "\n");

  // Gambar: potongan isi (dipercepat bila perlu) diapit kartu pembuka dan penutup, masing-masing dengan fade.
  const video = [
    `[0:v]split=${list.length}${list.map((_, i) => `[s${i}]`).join("")}`,
    ...list.map((piece, i) => `[s${i}]trim=start=${(flash + piece.from / 1000).toFixed(3)}:end=${(flash + piece.to / 1000).toFixed(3)},setpts=(PTS-STARTPTS)/${piece.speed}[p${i}]`),
    `${list.map((_, i) => `[p${i}]`).join("")}concat=n=${list.length}:v=1:a=0,fps=30,format=yuv420p,setsar=1,fade=t=in:st=0:d=${FADE},fade=t=out:st=${(main - FADE).toFixed(3)}:d=${FADE}[main]`,
    `[1:v]format=yuv420p,setsar=1,fade=t=in:st=0:d=${FADE},fade=t=out:st=${INTRO - FADE}:d=${FADE}[intro]`,
    `[2:v]format=yuv420p,setsar=1,fade=t=in:st=0:d=${FADE},fade=t=out:st=${OUTRO - FADE}:d=${FADE}[outro]`,
    "[intro][main][outro]concat=n=3:v=1:a=0[v]"
  ];
  // Suara: setiap klip narasi diletakkan di waktunya, digabung, lalu loudness -16 LUFS.
  const clipInput = 3;
  const audio = [
    ...timeline.clips.map((clip, i) => `[${clipInput + i}:a]aformat=sample_rates=48000:channel_layouts=mono,adelay=${Math.round(at(clip.atMs) * 1000)}:all=1[a${i}]`),
    `${timeline.clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${timeline.clips.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo[a]`
  ];
  const srtInput = clipInput + timeline.clips.length;
  const output = join(VIDEO_DIR, `${name}.mp4`);
  await run(
    "ffmpeg",
    [
      "-y", "-v", "error",
      "-i", raw,
      "-loop", "1", "-framerate", "30", "-t", String(INTRO), "-i", cards.intro,
      "-loop", "1", "-framerate", "30", "-t", String(OUTRO), "-i", cards.outro,
      ...timeline.clips.flatMap((clip) => ["-i", clip.file]),
      "-i", join(VIDEO_DIR, `${name}.srt`),
      "-i", metaFile,
      "-filter_complex", [...video, ...audio].join(";"),
      "-map", "[v]", "-map", "[a]", "-map", `${srtInput}:s`,
      "-map_metadata", String(srtInput + 1), "-map_chapters", String(srtInput + 1),
      "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30", "-g", "60",
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
      "-c:s", "mov_text", "-metadata:s:s:0", "language=ind", "-metadata:s:s:0", "title=Bahasa Indonesia",
      "-movflags", "+faststart", "-t", total.toFixed(3), output
    ],
    { maxBuffer: 1 << 26 }
  );

  await run("ffmpeg", ["-y", "-v", "error", "-i", cards.intro, "-vf", "scale=1280:720", join(VIDEO_DIR, `${name}-thumbnail.png`)]);
  const frames = join(OUT, "frames", id);
  await rm(frames, { recursive: true, force: true });
  await mkdir(frames, { recursive: true });
  await run("ffmpeg", ["-v", "error", "-i", output, "-vf", "fps=1/10,scale=960:-1", "-q:v", "4", join(frames, "%03d.jpg")]);
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height,r_frame_rate:format=duration", "-of", "compact", output]);
  console.log(`[DEMO] ${name}.mp4  ${clock(total)}  ${chapters.length} chapter, ${timeline.clips.length} narasi, ${cues.length} subtitle\n  ${stdout.trim().replace(/\n/g, "\n  ")}`);
}

// Pemeriksaan logika waktu dan subtitle tanpa ffmpeg: node compose.mjs --self-check
function selfCheck() {
  const list = pieces({ fast: [{ startMs: 2000, endMs: 6000, speed: 4 }], endAt: 10000 });
  assert.deepEqual(list.map((p) => [p.from, p.to, p.speed]), [[600, 2000, 1], [2000, 6000, 4], [6000, 10000, 1]]);
  assert.equal(mapTime(list, 2000), 1.4);
  assert.equal(mapTime(list, 6000), 2.4);
  assert.equal(mapTime(list, 10000), 6.4);
  const long = "Kuesioner DASS dua puluh satu berisi dua puluh satu pernyataan, satu per halaman, dan ini kalimat yang cukup panjang untuk dipecah menjadi dua.";
  const cues = subtitleCues(10, [{ startMs: 0, endMs: 4000, text: long }]);
  assert.equal(cues.length, 2);
  assert.ok(cues[0].text.startsWith("Kuesioner DASS-21 berisi"));
  assert.ok(cues.every((cue) => cue.text.split("\n").every((line) => line.length <= 70)));
  assert.ok(Math.abs(cues[1].end - 14) < 1e-9 && cues[0].end === cues[1].begin);
  assert.deepEqual(parseSrt("1\n00:00:00,100 --> 00:00:03,400\nHalo.\n\n2\n00:00:03,350 --> 00:00:05,000\nDua."), [
    { startMs: 100, endMs: 3400, text: "Halo." },
    { startMs: 3350, endMs: 5000, text: "Dua." }
  ]);
  assert.equal(clock(83.5), "01:23");
  assert.equal(clock(3.25, true), "00:00:03,250");
  console.log("[DEMO] self-check compose OK");
}

if (process.argv.includes("--self-check")) selfCheck();
else {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ROLES).filter((id) => existsSync(join(OUT, "raw", `${id}.json`)));
  const browser = await chromium.launch();
  try {
    for (const id of ids) await compose(id, browser);
  } finally {
    await browser.close();
  }
}
