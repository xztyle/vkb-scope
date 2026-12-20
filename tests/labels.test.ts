import assert from "node:assert/strict";
import { test } from "node:test";
import { actionBadge, stackLabels } from "../src/ui/model/labels.ts";

test("unassigned controls stay blank and a manual label works without a button ID", () => {
  const slot = { input: "", slot: "Press", actions: [] };
  assert.equal(actionBadge([slot]), undefined);
  const badge = actionBadge([{ ...slot, actions: ["Toggle power"] }]);
  assert.equal(badge?.label, "Toggle power");
  assert.equal(badge?.direction, "");
  assert.equal(badge?.extra, 0);
});

test("show the selected direction and retain other actions in the details", () => {
  const slots = [
    { input: "Button 1", slot: "Press", actions: [] },
    { input: "Button 2", slot: "Up", actions: ["Move up", "Menu up"] },
    { input: "Button 3", slot: "Down", actions: ["Move down"] },
  ];
  assert.equal(actionBadge(slots, "Press")?.label, "Move up");
  const badge = actionBadge(slots, "Down");
  assert.equal(badge?.label, "Move down");
  assert.equal(badge?.direction, "Down");
  assert.equal(badge?.extra, 2);
  assert.equal(badge?.details, "Down · Move down\nUp · Move up\nUp · Menu up");
});

test("count a shared axis action once and keep distinct manual labels", () => {
  const slots = ["Up", "Down", "Y axis"].map((slot) => ({
    input: "Axis Slider", slot, actions: ["Strafe up / down"],
  }));
  assert.equal(actionBadge(slots)?.slot, "Y axis");
  assert.equal(actionBadge(slots)?.extra, 0);
  slots[0].actions.unshift("Climb");
  assert.equal(actionBadge(slots, "Up")?.label, "Climb");
  assert.equal(actionBadge(slots, "Up")?.extra, 1);
});

test("nearby labels stay ordered and clear the camera and caption", () => {
  for (const y of [0, 170, 390]) {
    const points = [42, 32, 48, 32].map((height, i) => ({ x: 130, y: y + i, height, selected: false }));
    const placed = stackLabels(points.slice().reverse(), 75, 320);
    assert.equal(placed.size, 4);
    let edge = 75;
    for (const point of points) {
      const center = placed.get(point);
      assert.ok(center !== undefined);
      assert.ok(center - point.height / 2 >= edge);
      edge = center + point.height / 2 + 6;
      assert.ok(edge - 6 <= 320);
    }
  }
});

test("the selected control stays visible when there is only room for one label", () => {
  const points = [false, false, true].map((selected) => ({ x: 50, y: 100, height: 38, selected }));
  const placed = stackLabels(points, 80, 118);
  assert.equal(placed.size, 1);
  assert.equal(placed.get(points[2]), 99);
});
