import { parseBindings, type Bindings } from "../domain/flight-map.js";
import { downloadJson } from "./layout-store.js";

const key = "vkb-scope:flight-map:v1";

export function loadBindings(ids: ReadonlySet<string>): Bindings {
  try {
    return parseBindings(JSON.parse(localStorage.getItem(key) ?? "null"), ids) ?? {};
  } catch {
    return {};
  }
}

export function saveBindings(data: Bindings): boolean {
  try {
    localStorage.setItem(key, JSON.stringify({ version: 1, data }));
    return true;
  } catch {
    return false;
  }
}

export function exportBindings(data: Bindings): void {
  downloadJson("vkb-scope-3d-map.json", { version: 1, data });
}
