export interface ActionSlot {
  input: string;
  slot: string;
  actions: string[];
}

export function actionBadge(slots: ActionSlot[], selected?: string) {
  // One thumb axis can also be reported by both directions of the hat.
  const priority = (s: ActionSlot) => s.slot === selected ? 2 : Number(s.slot.endsWith("axis"));
  const assigned = new Map<string, { slot: string; name: string }>();
  for (const { input, slot, actions } of slots.slice().sort((a, b) => priority(b) - priority(a))) {
    for (const name of actions) {
      const key = JSON.stringify([input || slot, name]);
      if (!assigned.has(key)) assigned.set(key, { slot, name });
    }
  }
  const [first] = assigned.values();
  if (!first) return;
  const details = Array.from(assigned.values(), ({ slot, name }) => slots.length > 1 ? slot + " · " + name : name);
  return {
    slot: first.slot,
    direction: slots.length > 1 ? first.slot : "",
    label: first.name,
    extra: details.length - 1,
    details: details.join("\n"),
  };
}

export interface Anchor {
  x: number;
  y: number;
  height: number;
  selected: boolean;
}

// Pack from both ends and average the result to center groups of nearby labels.
function pack(points: Anchor[], edge: number, direction: number) {
  return points.map(({ y, height }) => {
    const half = height / 2;
    const center = edge + direction * Math.max(half, direction * (y - edge));
    edge = center + direction * (half + 6);
    return center;
  });
}

export function stackLabels<T extends Anchor>(points: T[], top: number, bottom: number) {
  let remaining = bottom - top + 6;
  const chosen = points.slice().sort((a, b) => Number(b.selected) - Number(a.selected))
    .filter(({ height }) => {
      if (height + 6 > remaining) return false;
      remaining -= height + 6;
      return true;
    })
    .sort((a, b) => a.y - b.y);
  const down = pack(chosen, top, 1);
  const up = pack(chosen.slice().reverse(), bottom, -1).reverse();
  const placed = new Map<T, number>();
  let start = top;
  for (const [i, point] of chosen.entries()) {
    const height = point.height;
    const offset = Math.min(remaining, Math.max(0, (down[i] + up[i] - height) / 2 - start));
    placed.set(point, start + offset + height / 2);
    remaining -= offset;
    start += height + offset + 6;
  }
  return placed;
}
