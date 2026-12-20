import assert from "node:assert/strict";
import { test } from "node:test";
import { InputChanges, controllerIndex, parseBindings } from "../src/domain/flight-map.ts";

const device = {
  vendorId: 0x231d,
  productId: 0x0125,
  layouts: [
    {
      buttons: [{ id: "btn-128", number: 128 }],
      axes: [{ id: "a", label: "X" }],
      hats: [{ id: "hat-0", label: "Hat 1" }],
    },
  ],
};
const report = (down: boolean, x: number, hat: number | null = null) => ({
  buttons: new Map([["btn-128", down]]),
  axes: new Map([["a", x]]),
  hats: new Map([["hat-0", hat]]),
});

test("device matching requires both IDs", () => {
  assert.equal(controllerIndex(device), 0);
  assert.equal(controllerIndex({ ...device, productId: 0x012e }), 1);
  assert.equal(controllerIndex({ ...device, vendorId: 0x1234 }), -1);
  assert.equal(controllerIndex(null), -1);
});

test("initial holds, releases, unrelated reports and jitter don't advance the guide", () => {
  const inputs = new InputChanges(device);
  assert.deepEqual(inputs.read(report(true, 0.3)), []);
  assert.deepEqual(inputs.read(report(false, 0.31)), []);
  assert.deepEqual(inputs.read({ buttons: new Map(), axes: new Map(), hats: new Map() }), []);
  assert.deepEqual(inputs.read(report(true, 0.32)), ["Button 128"]);
  assert.deepEqual(inputs.read(report(true, 0.32)), []);
});

test("multiple signals are available to confirm, including slow axis sweeps", () => {
  const inputs = new InputChanges(device);
  inputs.read(report(false, 0));
  inputs.read(report(false, 0.1));
  assert.deepEqual(inputs.read(report(true, 0.2, 90)), ["Button 128", "Hat 1 →", "Axis X"]);
  inputs.resetAxes();
  assert.deepEqual(inputs.read(report(true, 0.7, 90)), []);
  assert.deepEqual(inputs.read(report(false, 0.69)), []);
  assert.deepEqual(inputs.read(report(false, 0.69, 315)), ["Hat 1 ↖"]);
});

test("bindings keep both games and reject unknown controls or malformed entries", () => {
  const id = "mcgu/AP OFF/Press";
  const ids = new Set([id]);
  const data = { [id]: { input: "Button 19", "Star Citizen": "Boost", "Elite Dangerous": "Lights" } };
  assert.deepEqual(parseBindings({ version: 1, data }, ids), data);
  assert.equal(parseBindings({ version: 1, data }, new Set()), null);
  assert.equal(parseBindings({ version: 2, data }, ids), null);
  assert.equal(parseBindings({ version: 1, data: { [id]: null } }, ids), null);
  assert.equal(
    parseBindings({ version: 1, data: { [id]: { input: "Button 1", "Star Citizen": [] } } }, ids),
    null,
  );
});

test("two analog controls with the same label can be mapped independently", () => {
  const axes = [
    { id: "a", label: "Slider" },
    { id: "b", label: "Slider" },
  ];
  const inputs = new InputChanges({ ...device, layouts: [{ ...device.layouts[0], axes }] });
  const start = report(false, 0);
  start.axes.set("b", 0);
  inputs.read(start);
  const end = report(false, 1);
  end.axes.set("b", 1);
  assert.deepEqual(inputs.read(end), ["Axis Slider 1", "Axis Slider 2"]);
});
