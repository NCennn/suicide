import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { test, mock } from "node:test";
import { pollingInterval, serialSender, startPollingLoop } from "./polling.mjs";

test("polling intervals default to 2 seconds for OTP and reject unsafe values", () => {
  assert.equal(pollingInterval(undefined, 2000), 2000);
  assert.equal(pollingInterval("30000", 2000), 30000);
  for (const value of ["", "invalid", "0", "-1", "1000", "2000.5"]) assert.throws(() => pollingInterval(value, 2000));
});

test("OTP keeps polling while reports are blocked, without overlapping OTP runs", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let release;
  const report = mock.fn(() => new Promise((resolve) => { release = resolve; }));
  const otp = mock.fn(async () => {});
  const onError = mock.fn();
  const stopReport = startPollingLoop(report, 30000, onError);
  const stopOtp = startPollingLoop(otp, 2000, onError);
  await setImmediate();
  t.mock.timers.tick(2000);
  await setImmediate();
  assert.equal(otp.mock.callCount(), 2);
  assert.equal(report.mock.callCount(), 1);
  stopReport(); stopOtp(); release();
  await setImmediate();
  t.mock.timers.tick(60000);
  await setImmediate();
  assert.equal(otp.mock.callCount(), 2);
  assert.equal(report.mock.callCount(), 1);
  assert.equal(onError.mock.callCount(), 0);
});

test("slow requests never overlap and failures retry on the next interval", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let reject;
  const poll = mock.fn(() => new Promise((_resolve, fail) => { reject = fail; }));
  const onError = mock.fn();
  const stop = startPollingLoop(poll, 2000, onError);
  t.mock.timers.tick(10000);
  await setImmediate();
  assert.equal(poll.mock.callCount(), 1);
  reject(new Error("private detail"));
  await setImmediate();
  assert.equal(onError.mock.callCount(), 1);
  assert.deepEqual(onError.mock.calls[0].arguments, []);
  t.mock.timers.tick(2000);
  await setImmediate();
  assert.equal(poll.mock.callCount(), 2);
  stop(); reject(new Error("test cleanup"));
  await setImmediate();
});

test("WhatsApp sends are serialized and a failed send does not block subsequent messages", async () => {
  const send = serialSender();
  let release;
  const order = [];
  const first = send(() => new Promise((resolve) => { order.push("report"); release = resolve; }));
  const second = send(async () => { order.push("otp"); throw new Error("test failure"); });
  const rejected = assert.rejects(second);
  const third = send(async () => { order.push("next otp"); });
  await setImmediate();
  assert.deepEqual(order, ["report"]);
  release();
  await Promise.all([first, rejected, third]);
  assert.deepEqual(order, ["report", "otp", "next otp"]);
});
