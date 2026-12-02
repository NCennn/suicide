import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { initializeClient } from "./initializeClient.mjs";

function client(initialize) {
  const instance = new EventEmitter();
  instance.destroyed = false;
  instance.initialize = () => initialize(instance);
  instance.destroy = async () => { instance.destroyed = true; };
  return instance;
}

test("waits for ready even when initialize resolves first", async () => {
  const instance = client(async () => {});
  let resolved = false;
  const pending = initializeClient(() => instance).then((result) => { resolved = true; return result; });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(resolved, false);
  instance.emit("ready");
  assert.equal(await pending, instance);
  assert.equal(instance.destroyed, false);
  assert.equal(instance.listenerCount("ready"), 0);
});

test("closes the failed browser before retrying with a fresh client", async () => {
  const first = client(async (instance) => {
    instance.emit("ready");
    throw new Error("Protocol error: Execution context was destroyed.");
  });
  const second = client(async (instance) => instance.emit("ready"));
  let calls = 0;
  const result = await initializeClient(() => {
    if (calls++ === 0) return first;
    assert.equal(first.destroyed, true);
    return second;
  });
  assert.equal(result, second);
  assert.equal(calls, 2);
  assert.equal(first.listenerCount("ready"), 0);
});

test("stops after three navigation failures", async () => {
  const instances = [];
  await assert.rejects(initializeClient(() => {
    const instance = client(async () => { throw new Error("Execution context was destroyed"); });
    instances.push(instance);
    return instance;
  }), /Execution context was destroyed/);
  assert.equal(instances.length, 3);
  assert.ok(instances.every((instance) => instance.destroyed));
});

test("does not retry unrelated errors or failed browser cleanup", async () => {
  let calls = 0;
  await assert.rejects(initializeClient(() => {
    calls++;
    return client(async () => { throw new Error("Browser launch failed"); });
  }), /Browser launch failed/);
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(initializeClient(() => {
    calls++;
    const instance = client(async () => { throw new Error("Execution context was destroyed"); });
    instance.destroy = async () => { throw new Error("Could not close browser"); };
    return instance;
  }), AggregateError);
  assert.equal(calls, 1);
});

test("closes the browser if ready never arrives", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const instance = client(async () => {});
  const rejected = assert.rejects(initializeClient(() => instance), /WhatsApp ready timeout/);
  t.mock.timers.tick(120000);
  await rejected;
  assert.equal(instance.destroyed, true);
  assert.equal(instance.listenerCount("ready"), 0);
});
