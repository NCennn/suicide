export function pollingInterval(value, fallback) {
  const interval = Number(value ?? fallback);
  if (!Number.isSafeInteger(interval) || interval < 2000) throw new Error("Polling interval must be an integer of at least 2000 ms");
  return interval;
}

// Jadwalkan ulang setelah pekerjaan selesai agar satu antrean tidak diproses bertumpuk.
export function startPollingLoop(poll, intervalMs, onError) {
  let stopped = false;
  let timer;
  const run = async () => {
    try { await poll(); }
    catch { onError(); }
    if (!stopped) timer = setTimeout(run, intervalMs);
  };
  void run();
  return () => { stopped = true; clearTimeout(timer); };
}

// Render PDF boleh berjalan bersamaan dengan polling OTP; hanya transport WhatsApp yang diurutkan.
export function serialSender() {
  let pending = Promise.resolve();
  return (send) => {
    const result = pending.then(send);
    pending = result.catch(() => {});
    return result;
  };
}
