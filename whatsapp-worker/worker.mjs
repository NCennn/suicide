// Worker WhatsApp Kalbu: mengambil antrean dari API backend lalu mengirimnya lewat whatsapp-web.js.
// Tidak mencatat nomor tujuan maupun isi pesan ke log.
import qrcode from "qrcode-terminal";
import whatsapp from "whatsapp-web.js";
import { renderReport } from "./renderReport.mjs";
import { sendParentOtps } from "./parentOtp.mjs";
import { pollingInterval, serialSender, startPollingLoop } from "./polling.mjs";

const { Client, LocalAuth, MessageMedia } = whatsapp;

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const apiUrl = requireEnv("KALBU_API_URL").replace(/\/$/, "");
// URL aplikasi (frontend) tempat laporan hasil tes dicetak (/laporan/whatsapp).
const appUrl = requireEnv("KALBU_APP_URL").replace(/\/$/, "");
const reportFileName = "laporan-hasil-tes-lenntera.pdf";
const token = requireEnv("WHATSAPP_WORKER_TOKEN");
const pollIntervalMs = pollingInterval(process.env.POLL_INTERVAL_MS, 30000);
const otpPollIntervalMs = pollingInterval(process.env.OTP_POLL_INTERVAL_MS, 2000);
const sendInOrder = serialSender();
// MOCK (development): pesan tidak dikirim, hanya ditandai terkirim.
const dryRun = process.env.WHATSAPP_DRY_RUN === "true";

async function api(path, init = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
  });
  if (!response.ok) throw new Error(`API ${path} -> HTTP ${response.status}`);
  return (await response.json()).data;
}

// Tes lama (consent v0.4): PDF ringkasan tanpa skor dari backend.
async function fetchReport(id) {
  const response = await fetch(`${apiUrl}/whatsapp-outbox/${id}/report.pdf`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`report #${id} -> HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer()).toString("base64");
  return new MessageMedia("application/pdf", data, reportFileName);
}

// Tes dengan consent v0.5: laporan hasil tes yang sama dengan di aplikasi, dicetak dengan browser milik WhatsApp Web.
async function attachment(client, message) {
  if (!message.fullReport) return message.withReport ? fetchReport(message.id) : null;
  const { report } = await api(`/whatsapp-outbox/${message.id}/report`);
  // MOCK tidak membuka WhatsApp Web, jadi tidak ada browser untuk mencetak; datanya tetap diambil agar endpoint ikut teruji.
  if (dryRun) return null;
  const pdf = await renderReport(client.pupBrowser, appUrl, report);
  return new MessageMedia("application/pdf", pdf.toString("base64"), reportFileName);
}

async function send(client, message) {
  // PDF diambil juga saat MOCK agar endpoint laporan ikut teruji.
  const report = await attachment(client, message);
  if (dryRun) return;
  await sendInOrder(async () => {
    if (message.expiresAt && Date.parse(message.expiresAt) <= Date.now()) return;
    const chatId = await client.getNumberId(message.to);
    if (!chatId) throw new Error("number is not registered on WhatsApp");
    // Satu pesan (PDF + teks sebagai keterangan) agar percobaan ulang tidak menggandakan teks.
    if (report) await client.sendMessage(chatId._serialized, report, { caption: message.body, sendMediaAsDocument: true });
    else await client.sendMessage(chatId._serialized, message.body);
  });
}

async function pollParentOtps(client) {
  if (dryRun) return; // OTP tidak boleh dianggap terkirim dalam mode MOCK.
  const { messages } = await api("/whatsapp-outbox/parent-otp/pending");
  for (const message of messages) {
    let sent = false;
    try { await send(client, message); sent = true; }
    catch { console.error("Parent login OTP delivery failed"); }
    await api(`/whatsapp-outbox/parent-otp/${message.id}/result`, { method: "POST", body: JSON.stringify({ sent }) });
  }
}

async function poll(client) {
  const { messages } = await api("/whatsapp-outbox/pending?limit=10");
  for (const message of messages) {
    let result;
    try {
      await send(client, message);
      result = { sent: true };
      console.log(`${dryRun ? "[MOCK] " : ""}outbox #${message.id} sent`);
    } catch (error) {
      result = { sent: false, error: error instanceof Error ? error.message : String(error) };
      console.error(`outbox #${message.id} failed: ${result.error}`);
    }
    await api(`/whatsapp-outbox/${message.id}/result`, { method: "POST", body: JSON.stringify(result) });
    // Jeda antarpesan agar tidak terlihat seperti spam oleh WhatsApp.
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}

let pollingStarted = false;
function startPolling(client) {
  if (pollingStarted) return;
  pollingStarted = true;
  if (!dryRun) startPollingLoop(() => sendParentOtps(api, send, client, false), otpPollIntervalMs,
    () => console.error("OTP polling failed; check backend and WhatsApp connection"));
  startPollingLoop(() => poll(client), pollIntervalMs,
    () => console.error("Notification polling failed; check backend and WhatsApp connection"));
}

if (dryRun) {
  console.log("[MOCK] WHATSAPP_DRY_RUN=true: messages are not sent");
  startPolling(null);
} else {
  const client = await initializeClient(() => {
    const client = new Client({
      // Folder sesi = kredensial akun WhatsApp; simpan privat, jangan di-commit.
      authStrategy: new LocalAuth({ dataPath: process.env.WHATSAPP_SESSION_PATH ?? "./.wwebjs_auth" }),
      puppeteer: { headless: true, args: process.env.PUPPETEER_NO_SANDBOX === "true" ? ["--no-sandbox", "--disable-setuid-sandbox"] : [] }
    });
    client.on("qr", (qr) => {
      console.log("Scan QR ini dari WhatsApp > Perangkat tertaut:");
      qrcode.generate(qr, { small: true });
    });
    client.on("auth_failure", () => {
      console.error("WhatsApp authentication failed; check linked devices and restart the worker");
      process.exit(1);
    });
    // Keluar agar process manager (PM2/cron) menjalankan ulang worker.
    client.on("disconnected", (reason) => {
      console.error(`WhatsApp disconnected: ${reason}`);
      process.exit(1);
    });
    return client;
  });
  // Koneksi Puppeteer ke Chromium bisa putus (mis. setelah laptop sleep) tanpa event di atas; tanpa ini tiap kirim gagal
  // "Attempted to use detached Frame" dan menghabiskan jatah percobaan sampai pesan ditandai failed.
  client.pupBrowser.on("disconnected", () => {
    console.error("Chromium connection lost; restart the worker");
    process.exit(1);
  });
  console.log("WhatsApp ready");
  startPolling(client);
}
