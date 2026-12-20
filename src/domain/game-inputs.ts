import type { controllers, Game } from "./flight-map.js";

export type Controller = (typeof controllers)[number]["id"];
export type Actions = Record<string, string[]>;
export type GameProfile = { game: Game; controller: Controller; inputs: Actions };

export interface GameDevice {
  id: string;
  name: string;
  inputs: Actions;
  unsupported: Set<string>;
}

export function starBinding(input: string) {
  const parts = input.trim().toLowerCase().split("+").map((s) => s.trim());
  const main = parts.pop();
  if (!main) return;
  const match = /^(js\d+)_(.+)$/.exec(main);
  const id = match?.[1] ?? /^(js\d+)_/.exec(parts[0] ?? "")?.[1];
  if (!id || /^(kb|mo|gp)\d+_/.test(main)) return;
  const mods = parts.map((part) => {
    const prefix = /^(js\d+)_/.exec(part)?.[1];
    const key = part.replace(/^(js|kb)\d+_/, "");
    return (prefix && prefix !== id ? prefix + " " : "") + (gameInput(key) ?? actionLabel(key));
  });
  return { id, key: match?.[2] ?? main, mods };
}

export function identifyController(product: string): Controller | undefined {
  const name = product.replace(/[^a-z0-9]/gi, "").toUpperCase();
  // Elite uses vendor then product. Star Citizen includes the reverse pair in a GUID.
  if (/231D0125|0125231D|MCGULTIMATE|GUNFIGHTER/.test(name)) return "mcgu";
  if (/231D012E|012E231D|STECS/.test(name)) return "stecs";
  return undefined;
}

const axes = new Map(Object.entries({
  x: "X", y: "Y", z: "Z", rx: "Rx", ry: "Ry", rz: "Rz",
  u: "Slider", v: "Dial", slider: "Slider", slider1: "Slider", slider2: "Dial", dial: "Dial",
}));
const directions = new Map(Object.entries({
  up: "↑", upright: "↗", rightup: "↗", right: "→", downright: "↘", rightdown: "↘",
  down: "↓", downleft: "↙", leftdown: "↙", left: "←", upleft: "↖", leftup: "↖",
}));

export function gameInput(raw: string): string | undefined {
  const code = raw.trim().toLowerCase().replace(/^(pos_|neg_)/, "");
  const button = /^(?:button|joy_)([1-9]\d{0,3})$/.exec(code);
  if (button) return "Button " + button[1];
  const hat = /^(?:hat|joy_pov)(\d+)_?([a-z_]+)$/.exec(code);
  if (hat) {
    const arrow = directions.get(hat[2].replaceAll("_", ""));
    return arrow && "Hat " + hat[1] + " " + arrow;
  }
  const axis = axes.get(code.replace(/^joy_/, "").replace(/axis$/, "").replace(/^rot/, "r"));
  return axis && "Axis " + axis;
}

const titles = new Map(Object.entries({
  v_atc_request: "Request landing / takeoff",
  v_ifcs_throttle_swap_mode: "Switch throttle mode",
  v_ifcs_vector_decoupling_toggle: "Toggle decoupled mode",
  v_ifcs_speed_limiter_abs: "Speed limiter",
  v_toggle_qdrive_engagement: "Toggle quantum drive",
  v_toggle_landing_system: "Toggle landing gear",
  v_deploy_landing_system: "Deploy landing gear",
  v_retract_landing_system: "Retract landing gear",
  v_master_mode_cycle: "Cycle master mode",
  v_master_mode_set_nav: "Switch to NAV mode",
  v_master_mode_set_scm: "Switch to SCM mode",
  v_strafe_longitudinal: "Strafe forward / back",
  v_strafe_lateral: "Strafe left / right",
  v_strafe_vertical: "Strafe up / down",
  v_power_toggle: "Toggle power",
  v_power_toggle_shields: "Toggle shield power",
  v_power_toggle_thrusters: "Toggle thruster power",
  v_power_toggle_weapons: "Toggle weapon power",
  UseBoostJuice: "Boost",
  HyperSuperCombination: "Frame shift drive",
  ExplorationFSSEnter: "Enter FSS mode",
  SetSpeedZero: "Set speed to zero",
  ToggleButtonUpInput: "Silent running",
}));

export function actionLabel(raw: string): string {
  const label = raw.replace(/^(v|pl|ui)_/, "").replace(/Raw$/, "")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/_+/g, " ").trim();
  return titles.get(raw) ?? (label.charAt(0).toUpperCase() + label.slice(1));
}

// Older Star Citizen imports saved generated titles. Keep those maps usable without a fresh import.
const previousTitles = new Map([
  ["Power toggle", "v_power_toggle"],
  ["Deploy landing system", "v_deploy_landing_system"],
  ["Retract landing system", "v_retract_landing_system"],
  ["Master mode cycle", "v_master_mode_cycle"],
]);

export function importedAction(game: string, title: string): string {
  const original = game === "Star Citizen" && previousTitles.get(title);
  return original ? actionLabel(original) : title;
}

export function mergeProfiles(existing: GameProfile[], incoming: GameProfile[]): GameProfile[] {
  const updated = new Map<string, GameProfile>();
  for (const profile of [...existing, ...incoming]) {
    updated.set(profile.game + "/" + profile.controller, profile);
  }
  return [...updated.values()];
}

export function actionCount(profiles: GameProfile[]) {
  return profiles.flatMap((p) => Object.values(p.inputs).flat()).length;
}

// Actions follow the reported input, including when the owner corrects a calibration later.
export function unmatched(inputs: Actions, mapped: string[]): string[] {
  const known = new Set(mapped);
  return Object.keys(inputs).filter((input) => !known.has(input));
}
