import type { DeviceInfo, InputSnapshot } from "./device.js";

export const controllers = [
  { id: "mcgu", pid: 0x0125, name: "Gunfighter Mk.IV · MCG Ultimate" },
  { id: "stecs", pid: 0x012e, name: "STECS Max Mk.II" },
] as const;

export function controllerIndex(info: DeviceInfo | null): number {
  if (!info || info.vendorId !== 0x231d) return -1;
  return controllers.findIndex((c) => c.pid === info.productId);
}

export const games = ["Star Citizen", "Elite Dangerous"] as const;
export type Game = (typeof games)[number];
export type Binding = { input: string } & Partial<Record<Game, string>>;
export type Bindings = Record<string, Binding>;

export function parseBindings(raw: unknown, ids: ReadonlySet<string>): Bindings | null {
  if (!raw || typeof raw !== "object" || !("version" in raw) || raw.version !== 1) return null;
  if (!("data" in raw) || !raw.data || typeof raw.data !== "object" || Array.isArray(raw.data)) return null;
  const bindings: Bindings = {};
  for (const [id, value] of Object.entries(raw.data)) {
    if (!ids.has(id) || !value || typeof value.input !== "string" || value.input.length > 48) return null;
    const item: Binding = { input: value.input };
    for (const game of games) {
      if (!(game in value)) continue;
      if (typeof value[game] !== "string" || value[game].length > 140) return null;
      item[game] = value[game];
    }
    bindings[id] = item;
  }
  return bindings;
}

// A shared preset supplies physical inputs only. Keep the owner's game actions.
export function missingInputs(saved: Bindings, preset: Bindings): Bindings {
  const additions: Bindings = {};
  for (const [id, { input }] of Object.entries(preset)) {
    if (input && !saved[id]?.input) additions[id] = { ...saved[id], input };
  }
  return additions;
}

const directions = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];

// Keep one baseline per field. Separate input reports can omit fields and a
// held switch in the first report must never count as a fresh button press.
export class InputChanges {
  private buttons = new Map<string, boolean>();
  private hats = new Map<string, number | null>();
  private axes = new Map<string, number>();
  private labels = new Map<string, string>();

  private readonly axisThreshold: number;

  constructor(info: DeviceInfo, axisThreshold = 0.19) {
    this.axisThreshold = axisThreshold;
    for (const layout of info.layouts) {
      for (const b of layout.buttons) this.labels.set(b.id, `Button ${b.number}`);
      for (const h of layout.hats) this.labels.set(h.id, h.label);
      for (const a of layout.axes) {
        const peers = layout.axes.filter((other) => other.label === a.label);
        const suffix = peers.length > 1 ? ` ${peers.indexOf(a) + 1}` : "";
        this.labels.set(a.id, `Axis ${a.label}${suffix}`);
      }
    }
  }

  resetAxes(): void {
    this.axes.clear();
  }

  read(next: InputSnapshot): string[] {
    const inputs: string[] = [];
    for (const [id, pressed] of next.buttons) {
      if (pressed && this.buttons.get(id) === false) inputs.push(this.labels.get(id) ?? id);
      this.buttons.set(id, pressed);
    }
    for (const [id, angle] of next.hats) {
      if (angle !== null && this.hats.has(id) && angle !== this.hats.get(id)) {
        inputs.push(`${this.labels.get(id)} ${directions[angle / 45] ?? angle + "°"}`);
      }
      this.hats.set(id, angle);
    }
    for (const [id, position] of next.axes) {
      const start = this.axes.get(id);
      if (start === undefined) this.axes.set(id, position);
      else if (Math.abs(position - start) >= this.axisThreshold) {
        inputs.push(this.labels.get(id) ?? id);
        this.axes.set(id, position);
      }
    }
    return inputs;
  }
}
