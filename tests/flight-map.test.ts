import assert from "node:assert/strict";
import { test } from "node:test";
import { InputChanges, controllerIndex, missingInputs, parseBindings } from "../src/domain/flight-map.ts";
import mcguMap from "../src/maps/mcg-ultimate.json" with { type: "json" };
import stecsMap from "../src/maps/stecs-max-mk2.json" with { type: "json" };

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

test("the MCG Ultimate preset keeps the recorded reset directions and trigger inputs", () => {
  const ids = new Set(Object.keys(mcguMap.data).filter((id) => id.startsWith("mcgu/")));
  const preset = parseBindings(mcguMap, ids);
  assert.ok(preset);
  assert.equal(ids.size, 40);
  assert.equal(preset["mcgu/Reset/Down"].input, "Button 12");
  assert.equal(preset["mcgu/Reset/Left"].input, "Button 13");
  assert.equal(preset["mcgu/Main trigger/Stage 1"].input, "Axis Dial");
  assert.equal(preset["mcgu/Brake lever/Axis"].input, "Axis Dial");
  assert.equal(preset["mcgu/Flip trigger/Axis"], undefined);
});

test("loading both presets in either order keeps custom inputs and game actions", () => {
  const custom = {
    "mcgu/Grip/Twist": { input: "Axis Rx" },
    "mcgu/AP OFF/Press": { input: "", "Star Citizen": "Boost", "Elite Dangerous": "Lights" },
  };
  const grip = { ...custom, ...missingInputs(custom, mcguMap.data) };
  const throttle = { ...custom, ...missingInputs(custom, stecsMap.data) };
  const both = { ...grip, ...missingInputs(grip, stecsMap.data) };
  assert.deepEqual(both, { ...throttle, ...missingInputs(throttle, mcguMap.data) });
  assert.equal(Object.keys(both).length, 127);
  assert.deepEqual(both["mcgu/Grip/Twist"], custom["mcgu/Grip/Twist"]);
  assert.deepEqual(both["mcgu/AP OFF/Press"], { ...custom["mcgu/AP OFF/Press"], input: "Button 4" });
  assert.deepEqual(missingInputs(both, mcguMap.data), {});
});

test("the STECS export preserves the recorded inputs, including shared button numbers", () => {
  const ids = new Set(Object.keys(stecsMap.data).filter((id) => id.startsWith("stecs/")));
  const preset = parseBindings(stecsMap, ids);
  assert.ok(preset);
  assert.equal(ids.size, 87);
  assert.equal(preset["stecs/Left throttle/Axis"].input, "Axis Y");
  assert.equal(preset["stecs/Right throttle/Axis"].input, "Axis X");
  assert.equal(preset["stecs/Mode/1"].input, "Button 4");
  assert.equal(preset["stecs/Mode/2"].input, "Button 4");
  assert.equal(preset["stecs/SW1/Up"].input, "Button 64");
  assert.equal(preset["stecs/EN1/Counterclockwise"].input, "Button 64");
});

test("the preset fills only missing inputs and leaves both games and the stick alone", () => {
  const saved = {
    "mcgu/AP OFF/Press": { input: "Button 2" },
    "stecs/SYS/Press": { input: "Button 128" },
    "stecs/START/Press": { input: "", "Star Citizen": "Boost", "Elite Dangerous": "Lights" },
  };
  const additions = missingInputs(saved, stecsMap.data);
  assert.equal(Object.keys(additions).length, 86);
  assert.equal(additions["stecs/SYS/Press"], undefined);
  assert.deepEqual(additions["stecs/START/Press"], { ...saved["stecs/START/Press"], input: "Button 2" });
  assert.deepEqual(additions["stecs/B5/Press"], { input: "Button 55" });
  assert.equal(additions["mcgu/AP OFF/Press"], undefined);
  assert.deepEqual(missingInputs({ ...saved, ...additions }, stecsMap.data), {});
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
