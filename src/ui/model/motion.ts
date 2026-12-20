import type { Object3D } from "three";

const hints: Record<string, string> = {
  Up: "↑",
  Down: "↓",
  Left: "←",
  Right: "→",
  Clockwise: "↻",
  Counterclockwise: "↺",
  Twist: "↔",
  "X axis": "↔",
  "Y axis": "↕",
  Axis: "↕",
  Center: "–",
  Safe: "↑",
  Armed: "↓",
};

export function cue(s: string, n: string) {
  if (n === "Mode") return s;
  if (n === "Brake lever" || n === "Main trigger") return "→";
  if (n === "Thumb axis") return "↻";
  return hints[s] || "◎";
}

function lever(part: Object3D, name: string, s: string, t: number) {
  if (name === "Brake lever") part.rotateZ((s === "Low" ? 0.12 : 0.25) * t);
  else if (name === "Flip trigger" && s === "Safe") part.rotateZ(2.15 * t);
  else if (name === "Flip trigger" && s === "Armed") part.rotateZ(2.15 * (1 - t));
  else if (name.startsWith("Main") || name.startsWith("Flip"))
    part.rotateZ((s === "Stage 1" ? -0.1 : -0.23) * t);
  else part.rotateX(-0.15 * t);
}

export function motion(obj: Object3D, slot: string) {
  const part = obj.children.find((c) => c.name === "actuator") ?? obj;
  const origin = part.position.clone(),
    rotation = part.quaternion.clone();
  const name = obj.name;
  const restore = () => {
    part.position.copy(origin);
    part.quaternion.copy(rotation);
  };
  const move = (t: number) => {
    restore();
    const a = /Left|Down|Counter|Low/.test(slot) ? -t : t;
    if (name === "Grip") {
      if (slot === "Twist") part.rotateY(0.27 * a);
      else if (slot === "X axis") part.rotateZ(-0.1 * a);
      else part.rotateX(-0.12 * a);
    } else if (name.endsWith("throttle")) part.rotateX(-0.24 * t);
    else if (name.includes("trigger") || name === "Brake lever") lever(part, name, slot, t);
    else if (name === "Mode") part.rotateZ(slot === "3" ? 1 - t : (3 - Number(slot)) * t);
    else if (name === "Gear lever") part.rotateX(-0.42 * (slot === "Center" ? 1 - t : a));
    else if (slot.endsWith("lockwise") || name === "Thumb axis") part.rotateZ(-1.25 * a);
    else if (/Left|Right|X axis/.test(slot)) part.rotateY(0.32 * a);
    else if (/Up|Down|Y axis|Axis|Center/.test(slot)) part.rotateX(-0.33 * a);
    else part.translateZ(-1.95 * t);
  };
  return { move, restore, part };
}
