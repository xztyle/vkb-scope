import assert from "node:assert/strict";
import { test } from "node:test";
import { DevicePair } from "../src/application/devices.ts";

function fakeDevice() {
  const info = { vendorId: 0x231d, productId: 0x125, productName: "VKB", layouts: [] };
  const device = {
    info,
    closed: false,
    unplug: () => {},
    onUnplug(fn: () => void) {
      this.unplug = fn;
    },
    onSnapshot() {},
    async disconnect() {
      this.closed = true;
    },
  };
  return { identity: {}, info, open: async () => device, device };
}

test("two physical interfaces can share a product ID and close independently", async () => {
  const pair = new DevicePair();
  const left = fakeDevice();
  const right = fakeDevice();
  const a = await pair.connect(left, assert.fail);
  await pair.connect(right, assert.fail);
  await assert.rejects(pair.connect(fakeDevice(), assert.fail), /Disconnect one/);
  await pair.disconnect(a);
  assert.ok(left.device.closed);
  assert.ok(!right.device.closed);
  await pair.connect(fakeDevice(), assert.fail);
});

test("unplug frees one slot and a late unplug cannot remove the replacement", async () => {
  const pair = new DevicePair();
  const stick = fakeDevice();
  const throttle = fakeDevice();
  let removed = 0;
  await pair.connect(stick, () => removed++);
  await pair.connect(throttle, assert.fail);
  const unplug = stick.device.unplug;
  unplug();
  assert.equal(removed, 1);
  await pair.connect({ ...fakeDevice(), identity: stick.identity }, assert.fail);
  unplug();
  assert.equal(removed, 1);
  assert.ok(!throttle.device.closed);
  await assert.rejects(pair.connect(fakeDevice(), assert.fail), /Disconnect one/);
});

test("a pending open rejects duplicate selections and a failed open frees its slot", async () => {
  const pair = new DevicePair();
  const source = fakeDevice();
  const first = pair.connect(source, assert.fail);
  await assert.rejects(pair.connect({ ...source }, assert.fail), /already connected/);
  await first;
  const broken = {
    ...fakeDevice(),
    open: async () => {
      throw new Error("offline");
    },
  };
  await assert.rejects(pair.connect(broken, assert.fail), /offline/);
  await pair.connect(fakeDevice(), assert.fail);
});
