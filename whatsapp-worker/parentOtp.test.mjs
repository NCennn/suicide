import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { sendParentOtps } from "./parentOtp.mjs";

test("dry-run never fetches or acknowledges real OTPs", async () => {
  const api = mock.fn();
  const send = mock.fn();
  await sendParentOtps(api, send, null, true);
  assert.equal(api.mock.callCount(), 0);
  assert.equal(send.mock.callCount(), 0);
});

test("an unavailable OTP queue does not abort polling for other notifications or log private errors", async () => {
  const api = mock.fn(async () => { throw new Error("HTTP 500: private database details"); });
  const send = mock.fn();
  const log = mock.method(console, "error", () => {});
  try {
    await sendParentOtps(api, send, null, false);
    assert.equal(api.mock.callCount(), 1);
    assert.equal(send.mock.callCount(), 0);
    assert.deepEqual(log.mock.calls.map((call) => call.arguments), [["WhatsApp OTP queue unavailable; check backend migrations and logs"]]);
  } finally { log.mock.restore(); }
});

test("skips expired messages and acknowledges success and failure by generation without leaking errors", async () => {
  const message = (id, expiresAt) => ({ id, expiresAt, generation: String(id).repeat(64), body: "test-only-code", to: "test-only-phone" });
  const messages = [message(1, new Date(Date.now() - 1000)), message(2, new Date(Date.now() + 60000)), message(3, new Date(Date.now() + 60000))];
  const api = mock.fn(async (path) => path.endsWith("/pending") ? { messages } : {});
  const send = mock.fn(async (_client, entry) => { if (entry.id === 3) throw new Error("private-code-and-number"); });
  const log = mock.method(console, "error", () => {});
  try {
    await sendParentOtps(api, send, null, false);
    assert.deepEqual(send.mock.calls.map((call) => call.arguments[1].id), [2, 3]);
    assert.deepEqual(api.mock.calls.slice(1).map((call) => [call.arguments[0], JSON.parse(call.arguments[1].body)]), [
      ["/whatsapp-outbox/parent-otp/2/result", { generation: "2".repeat(64), sent: true }],
      ["/whatsapp-outbox/parent-otp/3/result", { generation: "3".repeat(64), sent: false }]
    ]);
    assert.deepEqual(log.mock.calls.map((call) => call.arguments), [["WhatsApp OTP delivery failed"]]);
  } finally { log.mock.restore(); }
});
