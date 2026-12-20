import assert from "node:assert/strict";
import { test } from "node:test";
import {
  actionCount, actionLabel, gameInput, identifyController, importedAction, mergeProfiles, starBinding, unmatched,
  type GameProfile,
} from "../src/domain/game-inputs.ts";

test("VKB identifiers work in both games without assuming joystick order", () => {
  assert.equal(identifyController("231D0125"), "mcgu");
  assert.equal(identifyController("231d:012e"), "stecs");
  assert.equal(identifyController("{012E231D-0000-0000-0000-504944564944}"), "stecs");
  assert.equal(identifyController("S-TECS MODERN THROTTLE MAX STEM"), "stecs");
  assert.equal(identifyController("VKBSim Gunfighter MCG Ultimate"), "mcgu");
  assert.equal(identifyController("Joystick 1"), undefined);
});

test("Star Citizen ignores cleared actions and preserves chords and joystick numbers", () => {
  assert.equal(starBinding("js2_ "), undefined);
  assert.equal(starBinding("kb1_space"), undefined);
  assert.equal(starBinding("mo1_mouse1"), undefined);
  assert.deepEqual(starBinding("js2_button128"), { id: "js2", key: "button128", mods: [] });
  assert.deepEqual(starBinding("js1_button3+js2_x"), { id: "js2", key: "x", mods: ["js1 Button 3"] });
  assert.deepEqual(starBinding("js3_lshift+hat1_up"), { id: "js3", key: "hat1_up", mods: ["Lshift"] });
});

test("game buttons, rotation axes, sliders and hats share the calibrated signal names", () => {
  for (const [star, elite, input] of [
    ["button1", "Joy_1", "Button 1"],
    ["button71", "Joy_71", "Button 71"],
    ["rotz", "Joy_RZAxis", "Axis Rz"],
    ["x", "Joy_XAxis", "Axis X"],
    ["slider1", "Joy_UAxis", "Axis Slider"],
    ["slider2", "Pos_Joy_VAxis", "Axis Dial"],
    ["hat1_up", "Joy_POV1Up", "Hat 1 ↑"],
    ["hat2_down_left", "Joy_POV2DownLeft", "Hat 2 ↙"],
  ]) {
    assert.equal(gameInput(star), input);
    assert.equal(gameInput(elite), input);
  }
  assert.equal(gameInput("Joy_0"), undefined);
  assert.equal(gameInput("Key_U"), undefined);
});

test("actions have readable labels and unknown identifiers keep their meaning", () => {
  assert.equal(actionLabel("UseBoostJuice"), "Boost");
  assert.equal(actionLabel("v_power_toggle"), "Toggle power");
  assert.equal(importedAction("Star Citizen", "Power toggle"), "Toggle power");
  assert.equal(importedAction("Elite Dangerous", "Power toggle"), "Power toggle");
  assert.equal(importedAction("Star Citizen", "Custom title"), "Custom title");
  assert.equal(actionLabel("v_ifcs_speed_limiter_abs"), "Speed limiter");
  assert.equal(actionLabel("PitchAxisRaw"), "Pitch Axis");
  assert.equal(actionLabel("v_some_new_action"), "Some new action");
  assert.equal(actionLabel("UI_Left"), "UI Left");
});

test("reimport only replaces the selected controller and game, even for a shared button", () => {
  const stick: GameProfile = { game: "Star Citizen", controller: "mcgu", inputs: { "Button 4": ["Roll"] } };
  const throttle: GameProfile = { ...stick, controller: "stecs", inputs: { "Button 4": ["Throttle"] } };
  const elite: GameProfile = { ...stick, game: "Elite Dangerous", inputs: { "Button 4": ["Select", "UI Up"] } };
  const replacement = { ...stick, inputs: { "Button 70": ["New action"] } };
  const merged = mergeProfiles([stick, throttle, elite], [replacement]);
  assert.deepEqual(merged, [replacement, throttle, elite]);
  assert.equal(actionCount(merged), 4);
  assert.deepEqual(unmatched(replacement.inputs, ["Button 4"]), ["Button 70"]);
  assert.deepEqual(unmatched(replacement.inputs, ["Button 70"]), []);
});
