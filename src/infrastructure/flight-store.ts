import { controllers, games, parseBindings, type Bindings } from "../domain/flight-map.js";
import type { GameProfile } from "../domain/game-inputs.js";
import { downloadJson } from "./layout-store.js";

const key = "vkb-scope:flight-map:v1";
const labelsKey = "vkb-scope:flight-labels:v1";
export type FlightMap = { data: Bindings; profiles: GameProfile[] };

export function loadLabelPreferences() {
  try {
    const prefs = JSON.parse(localStorage.getItem(labelsKey) ?? "null");
    return { actions: prefs?.actions === true, game: games.find((g) => g === prefs?.game) ?? games[0] };
  } catch {
    return { actions: false, game: games[0] };
  }
}

export function saveLabelPreferences(actions: boolean, game: string) {
  try {
    localStorage.setItem(labelsKey, JSON.stringify({ actions, game }));
  } catch {
    // The switch still works for the current session.
  }
}

function validProfile(value: unknown): value is GameProfile {
  if (!value || typeof value !== "object") return false;
  if (!("game" in value) || !games.some((game) => game === value.game)) return false;
  if (!("controller" in value) || !controllers.some((c) => c.id === value.controller)) return false;
  if (!("inputs" in value) || !value.inputs || typeof value.inputs !== "object" || Array.isArray(value.inputs)) return false;
  return Object.entries(value.inputs).every(([input, actions]) =>
    /^(Button \d+|Axis [\w ]+|Hat \d+ [↑↗→↘↓↙←↖])$/.test(input) && input.length <= 48 &&
    Array.isArray(actions) && actions.every((s) => typeof s === "string" && s.length <= 512),
  );
}

export function readFlightMap(raw: unknown, ids: ReadonlySet<string>): FlightMap | null {
  const data = parseBindings(raw, ids);
  if (!data || !raw || typeof raw !== "object") return null;
  const profiles = "profiles" in raw ? raw.profiles : [];
  if (!Array.isArray(profiles) || profiles.length > 4 || !profiles.every(validProfile)) return null;
  return { data, profiles };
}

export function loadBindings(ids: ReadonlySet<string>): FlightMap {
  try {
    const map = readFlightMap(JSON.parse(localStorage.getItem(key) ?? "null"), ids);
    if (map) return map;
  } catch {
    // Storage may be unavailable or corrupted.
  }
  return { data: {}, profiles: [] };
}

export function saveBindings(map: FlightMap): boolean {
  try {
    localStorage.setItem(key, JSON.stringify({ version: 1, ...map }));
    return true;
  } catch {
    return false;
  }
}

export function exportBindings(map: FlightMap): void {
  downloadJson("vkb-scope-3d-map.json", { version: 1, ...map });
}
