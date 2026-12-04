// OTP terpisah dari laporan agar mode MOCK tidak mengakui kode yang tidak pernah dikirim.
export async function sendParentOtps(api, send, client, dryRun) {
  if (dryRun) return;
  const pending = await api("/whatsapp-outbox/parent-otp/pending").catch(() => {
    console.error("WhatsApp OTP queue unavailable; check backend migrations and logs");
    return null;
  });
  // Antrean OTP yang belum siap tidak boleh menghentikan polling notifikasi lain.
  if (!pending) return;
  const { messages } = pending;
  for (const message of messages) {
    if (Date.parse(message.expiresAt) <= Date.now()) continue;
    let sent = false;
    try {
      await send(client, message);
      sent = true;
    } catch {
      // Error library dapat memuat nomor atau isi pesan; jangan tulis detail OTP ke log.
      console.error("WhatsApp OTP delivery failed");
    }
    await api(`/whatsapp-outbox/parent-otp/${message.id}/result`, {
      method: "POST", body: JSON.stringify({ generation: message.generation, sent })
    });
  }
}
