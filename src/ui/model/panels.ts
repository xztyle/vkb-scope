import type { Object3D } from "three";
import {
  actuator,
  print,
  tag,
  satin,
  dark,
  group,
  box,
  disc,
  knob,
  button,
  control,
  led,
  ring,
  key,
  black,
  edge,
  rubber,
  white,
  gray,
  red,
  steel,
  pi,
  dial,
  hat,
  label,
  screw,
} from "./parts.js";

export function stem(p: Object3D) {
  box(p, 0, 4, -226, 119, 8, 85);
  for (const x of [-37, 37]) box(p, x, 47, -230, 13, 93, 18, black, 3).rotation.x = -0.29;
  const g = group(p, 0, 105, -235);
  g.rotation.x = -0.52;
  box(g, 0, 0, -17, 169, 140, 36, black, 5);
  for (const [x, w] of [
    [-32, 42],
    [22, 62],
    [69, 29],
  ]) {
    box(g, x, -3, 1, w, 130, 3, satin);
    for (const a of [-1, 1]) for (const b of [-1, 1]) screw(g, x + a * (w / 2 - 4), -3 + b * 60, 3);
  }
  led(g, -41, 63, 2, 10, 4, 0x004fff);
  label(g, "STEM ON", -23, 63, 2, 4);
  const toggle = control(g, "TGL", -69, 36, 2, "Up|Down");
  disc(toggle, 0, 0, 1, 7, 4, steel);
  knob(actuator(toggle), 0, 0, 2, 3.5, 19, 0xc19d75);
  label(g, "TGL UP", -69, 55, 2, 5);
  label(g, "TGL DN", -69, 17, 2, 5);
  const gear = control(g, "Gear lever", -69, -23, 2, "Up|Center|Down|Axis");
  box(gear, 0, 0, 0, 9, 24, 5, rubber);
  box(actuator(gear), 0, 0, 13, 10, 5, 25, white);
  tag(g, "UP", -69, -43, 1.55, 4);
  tag(g, "DN", -69, -55, 1.55, 4);
  switches(g);
}

function switches(g: Object3D) {
  for (let i = 0; i < 2; i++) {
    const y = 26 - 60 * i,
      x = 8 + 27 * i;
    const en = control(g, "EN" + (1 + i), -32, y, 3, "Press|" + dial);
    knob(actuator(en), 0, 0, 0, 9, 13, white);
    ring(en, 0, 0, 0.1, 14, 0.65, white, 4.6).rotation.z = -0.72;
    label(g, en.name, -32, y + 20, 3, 5);
    const sw = control(g, "SW" + (1 + i), x, 22, 3, "Up|Press|Down");
    box(sw, 0, 0, 1, 19, 39, 5, rubber);
    const rocker = actuator(sw);
    box(rocker, 0, 0, 5, 17, 37, 7, white, 2);
    box(rocker, 0, 0, 9, 10, 6, 3, gray);
    for (let j = 0; j < 5; j++)
      for (const a of [-1, 1]) box(rocker, 0, a * (9 + j * 1.8), 8.6, 16, 0.7, 0.6, white);
    tag(g, sw.name, x, 52, 2.95, 5);
    tag(g, "UP", x, 45, 2.95, 3.8);
    tag(g, "DN", x, -4, 2.95, 3.8);
    key(g, "A" + (i + 1), x, -25, 4);
  }
  for (let i = 0; i < 5; i++) {
    key(g, "B" + (i + 1), 69, 41 - i * 23, 4, edge, 18, 12);
    box(g, 69, 52 - i * 23, 5, 27, 2, 7, satin);
  }
  box(g, 25, -49, 3, 50, 13, 2, edge);
  button(g, "C1", 15, -49, 4, red, 7);
  label(g, "C1", 37, -49, 4.1, 5);
}

export function atem(p: Object3D) {
  const g = group(p, 0, 35, 106);
  g.rotation.x = -1.23;
  box(g, 0, 0, -12, 145, 49, 25, black, 4);
  for (const i of [-1, 1]) {
    const name = i === 1 ? "SAFE" : "ARMED";
    const b = key(g, name, 57 * i, 0, 3, black, 24, 33, "");
    const cap = b.getObjectByName("actuator") ?? b;
    print(cap, 0, 0, 4.28, 21, 29, (ctx, _w, _h) => {
      ctx.fillStyle = "#eee";
      for (let i = -5; i < 5; i++) {
        ctx.save();
        ctx.rotate(-0.82);
        ctx.fillRect(-80, i * 14, 200, 7);
        ctx.restore();
      }
    });
    box(cap, 0, 0, 4.44, 20, 5, 0.25, dark);
    label(cap, name, 0, 0, 4.63, 4);
    disc(g, 57 * i, 19, 3, 3, 22, black).rotation.set(0, 0, pi / 2);
  }
  for (let i = 0; i < 4; i++)
    key(g, "ATEM " + (i + 1), -31 + (i % 2) * 17, i < 2 ? 10 : -10, 2, edge, 14, 16, String(i + 1));
  const multi = control(g, "Multi-stick", 19, 0, 2, hat + "|" + dial);
  knob(multi, 0, 0, 0, 15, 6, gray, 54);
  disc(multi, 0, 0, 6, 9, 2, white);
  label(multi, "PUSH", 0, 0, 7.1, 5, "#24272b");
}
