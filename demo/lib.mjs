// Alat perekam video demo dan tangkapan layar Buku Panduan.
// Chromium berjalan di layar virtual Xvfb 1920x1080 (perbesaran 1,25 agar teks terbaca), layar direkam ffmpeg x11grab.
// Narasi edge-tts menentukan tempo: setiap langkah menunggu narasinya selesai. Mode:
//   node roles/NN.mjs            latihan: tanpa rekaman, membuat narasi (cache) dan tangkapan layar manual
//   node roles/NN.mjs --record   rekam: out/raw/NN.mp4 + out/raw/NN.json (timeline langkah)
import { chromium } from "playwright";
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
export const DEMO_DIR = dirname(fileURLToPath(import.meta.url));
export const OUT = join(DEMO_DIR, "out");
export const APP = "http://localhost:5173";
export const API = "http://localhost:4100/api/v1";
export const PASSWORD = "ChangeMe123!";
const SCREEN = { width: 1920, height: 1080 };
const SCALE = 1.25;
const VOICE = "id-ID-GadisNeural";
const RATE = "+8%";
// Ejaan untuk mesin suara saja; teks subtitle tetap memakai tulisan aslinya.
const SPOKEN = [
  [/DASS-21/g, "DASS dua puluh satu"],
  [/\bNIM\b/g, "nim"]
];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const RECORD = process.argv.includes("--record");
const SPEED = 4;

// Lapisan demo di atas halaman (top layer lewat popover, jadi tetap di atas <dialog> modal dan layar penuh):
// kursor tiruan + efek klik, judul bagian, blur kamera, blur nomor kontak krisis asli, dan kilatan sinkronisasi rekaman.
function overlayScript() {
  const PHONE = /\+62[\s-]?8\d{2}[\s-]?\d{3,4}[\s-]?\d{3,4}/g;
  const css = `
    #demo-layer{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:visible;pointer-events:none;font-family:Poppins,system-ui,sans-serif}
    #demo-layer *{pointer-events:none;box-sizing:border-box}
    #demo-cursor{position:absolute;left:0;top:0;width:28px;height:28px;transform:translate(-3px,-2px);transition:opacity .2s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
    .demo-ripple{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #9916EF;background:rgba(153,22,239,.18);animation:demo-ripple .55s ease-out forwards}
    @keyframes demo-ripple{from{transform:scale(.3);opacity:1}to{transform:scale(1.5);opacity:0}}
    #demo-chapter{position:absolute;left:32px;bottom:32px;display:flex;align-items:center;gap:14px;padding:14px 22px 14px 14px;border-radius:16px;background:rgba(28,10,46,.9);color:#fff;box-shadow:0 10px 30px rgba(28,10,46,.35);opacity:0;transform:translateY(12px);transition:opacity .45s,transform .45s}
    #demo-chapter.show{opacity:1;transform:none}
    #demo-chapter b{display:grid;place-items:center;min-width:40px;height:40px;padding:0 10px;border-radius:12px;background:#9916EF;font-size:18px;font-weight:600}
    #demo-chapter span{font-size:20px;font-weight:600;letter-spacing:.01em}
    .demo-blur{position:absolute;border-radius:4px;backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);background:rgba(255,255,255,.25)}
    .demo-cam{position:absolute;padding:6px 12px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font-size:13px;font-weight:500}
    #demo-flash{position:absolute;inset:0;background:#ff00ff;display:none}
    #demo-fast{position:absolute;left:50%;top:84px;translate:-50% 0;display:none;padding:8px 18px;border-radius:999px;background:rgba(28,10,46,.88);color:#fff;font-size:16px;font-weight:600}
    video{filter:blur(28px) grayscale(1) brightness(.5);clip-path:inset(0 round 16px)}
  `;
  const state = JSON.parse(sessionStorage.getItem("demo-state") || '{"x":-50,"y":-50}');
  let layer, cursor, chapter, ranges = [], boxes = [], cams = [];

  function raise() {
    if (!layer?.isConnected) return;
    try {
      layer.hidePopover();
      layer.showPopover();
    } catch {
      /* popover belum didukung: lapisan tetap fixed */
    }
  }
  function mount() {
    if (document.getElementById("demo-layer")) return;
    document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
    // Dibangun lewat DOM API: aplikasi mewajibkan Trusted Types, jadi innerHTML ditolak.
    const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
    layer = el("div", { id: "demo-layer" });
    layer.setAttribute("popover", "manual");
    chapter = el("div", { id: "demo-chapter" });
    chapter.append(el("b"), el("span"));
    const svg = "http://www.w3.org/2000/svg";
    cursor = document.createElementNS(svg, "svg");
    cursor.id = "demo-cursor";
    cursor.setAttribute("viewBox", "0 0 28 28");
    const arrow = document.createElementNS(svg, "path");
    Object.entries({ d: "M4 2 L4 22 L9.5 17 L13.5 26 L17 24.5 L13 15.8 L20.5 15.8 Z", fill: "#fff", stroke: "#1c0a2e", "stroke-width": "1.6", "stroke-linejoin": "round" })
      .forEach(([key, value]) => arrow.setAttribute(key, value));
    cursor.append(arrow);
    layer.append(el("div", { id: "demo-flash" }), el("div", { id: "demo-fast", textContent: "⏩ Dipercepat 4×" }), chapter, cursor);
    document.body.append(layer);
    move(state.x, state.y);
    raise();
    new MutationObserver(scan).observe(document.body, { subtree: true, childList: true, characterData: true });
    scan();
    requestAnimationFrame(frame);
  }
  function move(x, y) {
    state.x = x;
    state.y = y;
    if (cursor) cursor.style.translate = `${x}px ${y}px`;
    sessionStorage.setItem("demo-state", JSON.stringify(state));
  }
  // Nomor kontak krisis asli di disclaimer DASS-21 disamarkan (keputusan pemilik proyek), tanpa mengubah DOM aplikasi.
  function scan() {
    ranges = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (layer?.contains(node)) continue;
      for (const match of node.data.matchAll(PHONE)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        ranges.push(range);
      }
    }
  }
  function place(pool, rects, className, text) {
    while (pool.length < rects.length) pool.push(layer.appendChild(Object.assign(document.createElement("div"), { className, textContent: text ?? "" })));
    pool.forEach((el, i) => {
      const r = rects[i];
      el.style.display = r ? "" : "none";
      if (r) Object.assign(el.style, r.style);
    });
  }
  function frame() {
    const rects = ranges.flatMap((range) => [...range.getClientRects()]).map((r) => ({
      style: { left: `${r.left - 3}px`, top: `${r.top - 2}px`, width: `${r.width + 6}px`, height: `${r.height + 4}px` }
    }));
    place(boxes, rects, "demo-blur");
    const videos = [...document.querySelectorAll("video")].map((v) => v.getBoundingClientRect()).filter((r) => r.width > 120 && r.height > 80);
    place(cams, videos.map((r) => ({ style: { left: `${r.left + 16}px`, top: `${r.bottom - 44}px` } })), "demo-cam", "Kamera diburamkan (demo)");
    requestAnimationFrame(frame);
  }
  document.addEventListener("mousemove", (e) => move(e.clientX, e.clientY), true);
  document.addEventListener(
    "mousedown",
    (e) => {
      if (!layer) return;
      const ripple = layer.appendChild(Object.assign(document.createElement("div"), { className: "demo-ripple" }));
      Object.assign(ripple.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
      setTimeout(() => ripple.remove(), 600);
    },
    true
  );
  const showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function (...args) {
    showModal.apply(this, args);
    raise();
  };
  document.addEventListener("fullscreenchange", raise);
  window.__demo = {
    chapter(number, title) {
      chapter.querySelector("b").textContent = number;
      chapter.querySelector("span").textContent = title;
      chapter.classList.add("show");
      clearTimeout(chapter.timer);
      chapter.timer = setTimeout(() => chapter.classList.remove("show"), 3800);
    },
    // Untuk tangkapan layar manual: hanya kursor dan judul bagian; blur nomor dan label kamera tetap tampil.
    hide(value) {
      cursor.style.opacity = value ? "0" : "1";
      chapter.style.visibility = value ? "hidden" : "";
    },
    flash(on) {
      layer.querySelector("#demo-flash").style.display = on ? "block" : "none";
      raise();
    },
    fast(on) {
      layer.querySelector("#demo-fast").style.display = on ? "block" : "none";
    }
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
}

async function startXvfb() {
  for (let display = 99; display < 110; display++) {
    if (existsSync(`/tmp/.X${display}-lock`)) continue;
    const proc = spawn("Xvfb", [`:${display}`, "-screen", "0", `${SCREEN.width}x${SCREEN.height}x24`, "-nolisten", "tcp", "-nocursor"], { stdio: "ignore" });
    await sleep(800);
    if (proc.exitCode === null) return { display: `:${display}`, proc };
  }
  throw new Error("[DEMO] Xvfb gagal dijalankan");
}

async function launch(display) {
  const profile = join(OUT, "profile");
  await rm(profile, { recursive: true, force: true });
  await mkdir(join(profile, "Default"), { recursive: true });
  // Tanpa tawaran simpan password, terjemahan halaman, dan garis merah ejaan (kamus bahasa Inggris menandai teks Indonesia).
  await writeFile(
    join(profile, "Default", "Preferences"),
    JSON.stringify({
      credentials_enable_service: false,
      profile: { password_manager_enabled: false },
      translate: { enabled: false },
      browser: { enable_spellchecking: false },
      spellcheck: { dictionaries: [], use_spelling_service: false }
    })
  );
  // Tanpa WAYLAND_DISPLAY dan dengan ozone x11: jendela harus ke Xvfb, bukan ke layar desktop pengguna.
  const { WAYLAND_DISPLAY: _wayland, ...env } = process.env;
  const context = await chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: null,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    permissions: ["camera", "microphone"],
    ignoreDefaultArgs: ["--enable-automation"],
    env: { ...env, DISPLAY: display },
    args: [
      "--ozone-platform=x11",
      "--kiosk",
      "--window-position=0,0",
      // Ukuran jendela dalam DIP: 1536x864 x 1,25 = layar 1920x1080.
      `--window-size=${SCREEN.width / SCALE},${SCREEN.height / SCALE}`,
      `--force-device-scale-factor=${SCALE}`,
      "--lang=id-ID",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--disable-features=Translate,MediaRouter",
      "--hide-scrollbars"
    ]
  });
  await context.addInitScript(overlayScript);
  const page = context.pages()[0] ?? (await context.newPage());
  return { context, page };
}

// Narasi di-cache per teks: latihan membuatnya, rekaman tinggal memakai.
async function narration(text) {
  const spoken = SPOKEN.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
  const id = createHash("sha1").update(`${VOICE}|${RATE}|${spoken}`).digest("hex").slice(0, 16);
  const dir = join(OUT, "tts");
  const mp3 = join(dir, `${id}.mp3`);
  const meta = join(dir, `${id}.json`);
  if (existsSync(meta)) return JSON.parse(await readFile(meta, "utf8"));
  await mkdir(dir, { recursive: true });
  const edge = join(DEMO_DIR, ".venv", "bin", "edge-tts");
  for (let attempt = 1; ; attempt++) {
    try {
      // Layanan edge-tts kadang macet tanpa galat; batas waktu memicu percobaan ulang.
      await run(edge, ["--voice", VOICE, `--rate=${RATE}`, "--text", spoken, "--write-media", mp3, "--write-subtitles", `${mp3}.srt`], { timeout: 45000 });
      break;
    } catch (error) {
      if (attempt === 3) throw new Error(`[DEMO] edge-tts gagal: ${error.message}`);
      await sleep(2000 * attempt);
    }
  }
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3]);
  const cues = parseSrt(await readFile(`${mp3}.srt`, "utf8"));
  const clip = { id, file: mp3, text, durationMs: Math.round(Number(stdout) * 1000), cues };
  await writeFile(meta, JSON.stringify(clip, null, 2));
  return clip;
}

export function parseSrt(srt) {
  const ms = (t) => {
    const [h, m, s] = t.replace(",", ".").split(":");
    return Math.round((Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000);
  };
  return srt
    .trim()
    .split(/\r?\n\r?\n/)
    .map((block) => block.split(/\r?\n/))
    .filter((lines) => lines.length >= 3)
    .map(([, time, ...text]) => {
      const [start, end] = time.split(" --> ");
      return { startMs: ms(start), endMs: ms(end), text: text.join(" ") };
    });
}

async function startCapture(display, file) {
  await mkdir(dirname(file), { recursive: true });
  const ffmpeg = spawn(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-f", "x11grab", "-framerate", "30", "-video_size", `${SCREEN.width}x${SCREEN.height}`, "-draw_mouse", "0", "-i", `${display}.0`,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", "-g", "60", file],
    { stdio: ["pipe", "inherit", "inherit"] }
  );
  await sleep(1500);
  if (ffmpeg.exitCode !== null) throw new Error("[DEMO] ffmpeg x11grab gagal mulai");
  return {
    stop: () =>
      new Promise((resolve) => {
        ffmpeg.on("exit", resolve);
        ffmpeg.stdin.end("q");
      })
  };
}

/** Satu video/peran: role = { id: "01-pasien", title: "Pasien" }; script menerima objek demo `d`. */
export async function session(role, script) {
  const xvfb = await startXvfb();
  const { context, page } = await launch(xvfb.display);
  const shotsDir = join(OUT, "shots", role.id);
  if (!RECORD) await rm(shotsDir, { recursive: true, force: true });
  const timeline = { role, chapters: [], clips: [], fast: [], syncAt: null, endAt: null };
  let capture = null;
  let origin = 0;
  let chapterNo = 0;
  const now = () => performance.now() - origin;
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => message.type() === "error" && errors.push(`console: ${message.text()} (${message.location().url})`));
  page.on("response", (response) => response.status() >= 400 && errors.push(`HTTP ${response.status()} ${response.url()}`));

  const resolve = (target) => (typeof target === "string" ? page.locator(target).first() : target);

  async function moveTo(x, y) {
    const from = await page.evaluate(() => JSON.parse(sessionStorage.getItem("demo-state") || '{"x":760,"y":430}'));
    const distance = Math.hypot(x - from.x, y - from.y);
    const steps = Math.max(10, Math.min(40, Math.round(distance / 22)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      await page.mouse.move(from.x + (x - from.x) * ease, from.y + (y - from.y) * ease);
      await sleep(9);
    }
  }

  async function reveal(locator) {
    await locator.waitFor({ state: "visible", timeout: 20000 });
    const box = await locator.boundingBox();
    const view = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    if (!box || box.y < 70 || box.y + box.height > view.h - 20) {
      await locator.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
      await sleep(750);
    }
    return locator.boundingBox();
  }

  const d = {
    page,
    recording: RECORD,
    /** Judul bagian di layar + chapter video. */
    async chapter(title) {
      chapterNo += 1;
      if (RECORD) timeline.chapters.push({ title, atMs: Math.round(now()) });
      await page.evaluate(([n, t]) => window.__demo?.chapter(String(n), t), [chapterNo, title]);
    },
    /** Narasi + aksi berjalan bersamaan; langkah selesai setelah keduanya selesai. */
    async say(text, action = async () => {}) {
      const clip = await narration(text);
      if (!RECORD) return action();
      const atMs = Math.round(now()) + 250;
      timeline.clips.push({ ...clip, atMs });
      await Promise.all([action(), sleep(clip.durationMs + 250)]);
      await sleep(350);
    },
    /** Aksi berulang tanpa narasi; dipercepat SPEED kali saat compose, dengan penanda di layar. */
    async fast(action) {
      if (!RECORD) return action();
      await page.evaluate(() => window.__demo?.fast(true));
      const startMs = Math.round(now());
      await action();
      await sleep(300);
      timeline.fast.push({ startMs, endMs: Math.round(now()), speed: SPEED });
      await page.evaluate(() => window.__demo?.fast(false));
    },
    // networkidle bisa tidak pernah tercapai (skrip Google Sign-In tetap membuka koneksi), jadi dibatasi.
    async goto(path) {
      await page.goto(`${APP}${path}`, { waitUntil: "load" });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined);
    },
    async press(key) {
      await page.keyboard.press(key);
      await sleep(250);
    },
    async click(target, { pause = 180 } = {}) {
      const locator = resolve(target);
      const box = await reveal(locator);
      await moveTo(box.x + box.width / 2, box.y + box.height / 2);
      await sleep(pause);
      await locator.click();
      await sleep(250);
    },
    async hover(target, { pause = 600 } = {}) {
      const locator = resolve(target);
      const box = await reveal(locator);
      await moveTo(box.x + Math.min(box.width / 2, 120), box.y + box.height / 2);
      await sleep(pause);
    },
    async type(target, text, { delay = 38, clear = false } = {}) {
      const locator = resolve(target);
      await d.click(locator, { pause: 120 });
      if (clear) await locator.fill("");
      await locator.pressSequentially(text, { delay });
      await sleep(200);
    },
    async select(target, value) {
      const locator = resolve(target);
      const box = await reveal(locator);
      await moveTo(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();
      await locator.selectOption(value);
      await sleep(300);
    },
    async scroll(pixels) {
      await page.evaluate((top) => window.scrollBy({ top, behavior: "smooth" }), pixels);
      await sleep(900);
    },
    wait: sleep,
    /** Tangkapan layar Buku Panduan (hanya mode latihan); marks = elemen yang diberi nomor di manual. */
    async shot(name, { marks = [] } = {}) {
      if (RECORD) return;
      await mkdir(shotsDir, { recursive: true });
      await page.evaluate(() => document.fonts.ready);
      await sleep(450);
      await page.evaluate(() => window.__demo?.hide(true));
      await sleep(300); // transisi opacity kursor 0,2 detik
      const boxes = [];
      for (const mark of marks) {
        const box = await resolve(mark).boundingBox();
        if (!box) throw new Error(`[DEMO] penanda tidak ditemukan untuk ${name}`);
        boxes.push({ x: box.x * SCALE, y: box.y * SCALE, width: box.width * SCALE, height: box.height * SCALE });
      }
      await page.screenshot({ path: join(shotsDir, `${name}.png`) });
      await writeFile(join(shotsDir, `${name}.json`), JSON.stringify({ width: SCREEN.width, height: SCREEN.height, marks: boxes }));
      await page.evaluate(() => window.__demo?.hide(false));
    },
    /** Masuk lewat formulir login seperti pengguna. */
    async login(email) {
      await d.goto("/login");
      await d.type("#login-email", email);
      await d.type("#login-password", PASSWORD, { delay: 30 });
      await d.click(page.getByRole("button", { name: "Masuk", exact: true }));
      await page.waitForURL(/\/(dashboard|dosen)/);
      await page.locator("#dashboard-title, #lecturer-title").first().waitFor();
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined);
    }
  };

  try {
    if (RECORD) {
      capture = await startCapture(xvfb.display, join(OUT, "raw", `${role.id}.mp4`));
    }
    await script(d, {
      // Dipanggil skrip setelah halaman pembuka siap: kilatan magenta menandai titik nol timeline untuk compose.
      async begin() {
        if (!RECORD) return;
        await sleep(600);
        await page.evaluate(() => window.__demo.flash(true));
        origin = performance.now();
        await sleep(300);
        await page.evaluate(() => window.__demo.flash(false));
        timeline.syncAt = 0;
        await sleep(700);
      }
    });
    if (RECORD) {
      await sleep(1200);
      timeline.endAt = Math.round(now());
    }
  } catch (error) {
    await page.screenshot({ path: join(OUT, `gagal-${role.id}.png`) }).catch(() => undefined);
    throw error;
  } finally {
    await capture?.stop();
    await context.close().catch(() => undefined);
    xvfb.proc.kill();
  }
  if (RECORD) await writeFile(join(OUT, "raw", `${role.id}.json`), JSON.stringify(timeline, null, 2));
  const unexpected = errors.filter((line) => !/favicon|expression detector|gsi|google|TensorFlow Lite/i.test(line));
  console.log(`[DEMO] ${role.id} ${RECORD ? "direkam" : "latihan"} selesai.${unexpected.length ? ` Error di halaman:\n  ${unexpected.join("\n  ")}` : " Tanpa error halaman."}`);
}

/** Panggilan API langsung untuk menyiapkan data (bukan untuk direkam). */
export async function api(path, { token, method = "GET", body, headers = {} } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { ...(body && !(body instanceof Uint8Array) ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`[DEMO] ${method} ${path} -> ${response.status} ${json.error?.code ?? ""} ${json.error?.message ?? ""}`);
  return json.data;
}
