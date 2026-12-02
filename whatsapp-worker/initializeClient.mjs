import { setTimeout as delay } from "node:timers/promises";

export async function initializeClient(createClient) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const client = createClient();
    let timer;
    let onReady;
    try {
      const ready = new Promise((resolve, reject) => {
        onReady = resolve;
        client.once("ready", onReady);
        timer = setTimeout(() => reject(new Error("WhatsApp ready timeout")), 120000);
      });
      // initialize() can finish before ready, or fail after ready; neither may start polling alone.
      await Promise.all([client.initialize(), ready]);
      return client;
    } catch (error) {
      try {
        await client.destroy(); // Close Chromium without logging out or deleting LocalAuth.
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], "Could not close failed WhatsApp client; stop before retrying");
      }
      const navigationFailure = /Execution context was destroyed|Cannot find context with specified id/i.test(String(error?.message ?? error));
      if (!navigationFailure || attempt === 3) throw error;
      console.warn(`WhatsApp navigated during startup; retry ${attempt}/2 (session retained)`);
    } finally {
      clearTimeout(timer);
      client.off("ready", onReady);
    }
    await delay(2000);
  }
}
