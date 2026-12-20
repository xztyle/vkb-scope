import type { Object3D } from "three";
import { stick } from "./caps.js";
import * as T from "three";
import {
  actuator,
  gripRed,
  dark,
  satin,
  group,
  box,
  disc,
  ring,
  knob,
  button,
  control,
  led,
  black,
  edge,
  rubber,
  white,
  gray,
  red,
  steel,
  pi,
  dial,
  analog,
  label,
  screw,
  tag,
} from "./parts.js";

import { plate, turned, skin } from "./surfaces.js";

import { stem, atem } from "./panels.js";

function base(p: Object3D) {
  box(p, 0, 2, 24, 146, 4, 216, black, 2);
  box(p, 0, 24, 0, 145, 40, 162, black, 4);
  box(p, 0, 44, 0, 144, 3, 161, satin);
  for (const side of [-1, 1])
    for (let j = 0; j < 23; j++) box(p, 72.5 * side, 17, j * 6 - 66, 0.6, 20, 2, dark);
  box(p, 0, 9, -142, 65, 13, 148);
  details(p);
  const g = group(p, 54, 46, 0);
  g.rotation.x = -pi / 2;
  box(g, 0, 0, 1, 32, 151, 4, black);
  button(g, "START", 0, 38, 3, red, 6);
  label(g, "START", 0, 51, 3.1, 4);
  led(g, 4, 63, 3.4, 5, 4, 0x0055ff);
  button(g, "SYS", 0, -36, 3, gray, 6);
  const mode = control(g, "Mode", 0, 0, 4, "1|2|3|4|5");
  ring(g, 0, 0, 3.1, 11.5, 0.8, rubber);
  disc(mode, 0, 0, 4, 11, 9, white, 10);
  box(mode, 0, 0, 10, 7, 20, 8, white, 2);
  box(mode, 0, 0, 14, 0.55, 17, 0.35, gray, 0.16);
  for (let j = -2; j <= 2; j++) label(g, String(j + 3), 15 * Math.sin(j), 15 * Math.cos(j), 3.2, 4);
  led(g, -9, -61, 4, 6, 13, 0x55caff);
  led(g, 9, -61, 4, 5, 5, 0x00fa89);
  box(g, 0, -61, 4, 5, 7, 1, gray);
  label(g, "DNT", 0, -67, 4, 3);
  label(g, "LOCK", 9, -67, 4, 3);
}
const railProfile = [
  [0, -50],
  [51, -50],
  [52.5, -49.6],
  [53, -49],
  [53, 49],
  [52.5, 49.6],
  [51, 50],
  [0, 50],
];

function rail(p: Object3D) {
  const g = group(p, -17, 20, 0);
  const railAxis = group(g);
  railAxis.rotation.y = pi / 2;
  turned(railAxis, 0, 0, 0, railProfile, satin, 112);
  for (const dx of [-1, 1]) {
    const strip = group(g, dx * 16);
    disc(strip, 0, 0, 0, 53.65, 13, dark).rotation.set(0, 0, pi / 2);
    for (const axis of [-1, 1]) ring(railAxis, 0, 0, dx * 16 + axis * 6, 53, 0.55, rubber);
  }
  for (const x of [-3.4, 3.4]) disc(g, x, 0, 0, 54.65, 6, white).rotation.set(0, 0, pi / 2);
  disc(g, 0, 0, 0, 54.4, 1.55, dark).rotation.set(0, 0, pi / 2);
  for (const x of [-30, 30]) {
    const strip = group(g, x);
    disc(strip, 0, 0, 0, 54, 15, edge).rotation.set(0, 0, pi / 2);

    for (let i = -10; i <= 10; i++) {
      const tick = group(strip);
      tick.rotation.x = i * 0.094;
      box(tick, 0, 54, 0, i % 5 ? 7 : 13, 0.45, 0.7, white);
      if (!(i % 5)) label(tick, String(50 - i * 5), 0, 54.4, 2.7, 3.7).rotation.x = -pi / 2;
    }
  }
  for (const x of [-32, 0, 32]) {
    const bolt = group(g, x, 25, -68);
    bolt.rotation.x = -pi / 2;
    knob(bolt, 0, 0, 1, 5.7, 7, steel, 38);
  }
}

// Side view, with positive horizontal pointing toward the monitor.
const shell = [
  [-30, -43],
  [-30, 1],
  [-30, 19, -16, 31, 1, 31],
  [18, 31, 30, 19, 30, 2],
  [30, -18],
  [27, -22],
  [6, -43],
];

function palm(p: Object3D, w: number) {
  const layers = [];
  for (let j = 0; j <= 36 * 6; j++) {
    const angle = -1.025 + j * 0.01;
    const r = 33.26 + 0.39 * Math.cos((j * pi) / 3);
    const limit = (w - 6) / 2 - Math.max(0, 1.4 - Math.min(j, 216 - j) * 0.4);
    layers.push(
      [-limit - 0.55, -limit, limit, limit + 0.55].map((x, i) => {
        const radius = i === 0 || i === 3 ? 30.3 : r;
        return [x, Math.cos(angle) * radius, Math.sin(angle) * radius];
      }),
    );
  }
  skin(p, layers, gripRed, true).material.side = T.DoubleSide;
}

function column(p: Object3D, x: number, h: number) {
  const g = group(p, x, 0, 0);
  box(g, 0, (h + 52) / 2, 0, 15, h - 52, 23, satin, 2);
  box(g, 0, 56, 0, 18, 14, 29, black, 2);
  for (let i = -2; i <= 2; i++) box(g, 2.4 * i, (h + 52) / 2, 11.5, 0.89, h - 52, 0.66, black, 0.3);
  for (let i = -4; i <= 4; i++) box(g, 7.45, (h + 52) / 2, 2.2 * i, 1, h - 52, 1.34, black, 0.45);
  for (const y of [77, 94]) screw(g, 7.9, y, y === 77 ? 4 : -4, 0.72).rotation.y = pi / 2;
}

function aftTrigger(local: Object3D, name: string, right: boolean, w: number) {
  const aft = control(local, name + " aft trigger", (right ? -1 : 1) * (w / 2 - 11), -9, 31.5);
  aft.rotation.x = -0.48;
  box(aft, 0, -6, -1, 7, 18, 5, rubber, 1);
  box(aft, 0, 0, 4, 19, 25, 3.8, satin, 1.86);
  for (let j = -6; j <= 6; j++) box(aft, 0, j * 1.44, 6, 18.5, 1.06, 1.16, satin, 0.49);
  label(local, "TRIG " + name[0], right ? 6 : -6, -3, 31.48, 3.9);
  box(local, 0, -6, 31.43, w - 2, 0.32, 0.15, dark, 0.07);
  for (const x of [-1, 1]) screw(local, x * (w / 2 - 6), -36, 31.5, 0.7);
}

function grip(p: Object3D, right: boolean) {
  const w = right ? 55 : 47;
  const name = right ? "Right" : "Left";
  const pivot = control(p, name + " throttle", -17, 20, 0, "Axis");
  column(pivot, right ? 17 : -17, right ? 94 : 89);
  const g = group(pivot, 0, 128, 0);
  g.rotation.z = 0.165;
  const local = group(g, (right ? 1 : -1) * (w / 2 + 1.1));
  const cover = plate(local, shell, w, black, 1.4);
  cover.rotation.y = pi / 2;
  palm(local, w);
  for (const i of [-1, 1]) {
    screw(local, i * (w / 2 - 5), 6, 31.15, 1.05);
    const bolt = screw(local, i * (w / 2 - 5), 10, -30.18, 1.03);
    bolt.rotation.y = pi;
  }
  aftTrigger(local, name, right, w);
  const face = group(g);
  face.rotation.y = pi;
  if (right) {
    thumb(g);
    rightFace(face);
  } else leftFace(face);
}

function thumbAxis(g: Object3D) {
  const axis = control(g, "Thumb axis", -26, -36, 2, "Axis");
  axis.rotation.y = -0.79;
  turned(
    axis,
    0,
    0,
    0,
    [
      [8, -5],
      [8, 4],
      [7, 6],
      [6, 7],
      [0, 7],
    ],
    black,
  );
  knob(actuator(axis), 0, 0, 6, 6.5, 10, gray, 15);
}

function thumbGuard(g: Object3D) {
  const hood = [];
  for (let i = 0; i <= 48; i++) {
    const a = -0.3 + i * 0.051,
      h = 1 + 9 * Math.sin((pi * i) / 48) ** 0.7;
    hood.push(
      [
        [31, -7],
        [32, h - 0.6],
        [31.45, h],
        [30.5, h],
        [29, 1],
      ].map(([r, z]) => [r * Math.cos(a), r * Math.sin(a), z]),
    );
  }
  skin(g, hood, satin).material.side = T.DoubleSide;
}

const thumbCover = [
  [-29, -43],
  [-29, 0],
  [-29, 16, -16, 30, 0, 30],
  [16, 30, 29, 16, 29, 0],
  [29, -15],
  [5, -43],
];

function thumb(p: Object3D) {
  const g = group(p, 62, 0, 0);
  g.rotation.y = pi / 2;
  plate(g, shell, 8, satin, 1).position.z = -3;
  plate(g, thumbCover, 2, black, 0.4).position.z = 1.45;
  thumbGuard(g);
  stick(g, "OTS", 10, 8, 3, 10.8, "cone", analog);
  label(g, "OTS", -3, 25, 2.55, 4.4);
  stick(g, "RADIO", -17, -3, 3, 6.2, "grid");
  label(g, "RADIO", -19, 10, 2.55, 3.8);
  stick(g, "BRK", 1, -18, 3, 6.7, "cross");
  label(g, "BRK", 14, -13, 2.55, 3.4);
  button(g, "OP EXEC", -10, -32, 3, gray, 4.6);
  label(g, "OP", 2, -31, 2.55, 3.3);
  label(g, "EXEC", 2, -34, 2.55, 3.3);
  led(g, 10, -25, 2.6, 4, 1.5, 0xff0022);
  for (const [x, y] of [
    [-11, 24],
    [6, 26],
    [25, -2],
    [-16, -27],
    [-4, -36],
  ])
    screw(g, x, y, 2.6, 0.84);
  thumbAxis(g);
}

function forwardButton(p: Object3D, name: string, x: number) {
  const g = button(p, name, x, 1, 30, gray, 5.7);
  ring(g, 0, 0, 1, 8.7, 0.52, dark);
  label(p, name, x - 12, -1, 31.46, 3.5);
}

function rightFace(g: Object3D) {
  forwardButton(g, "ENT", -24);
  stick(g, "MB1", -40, -20, 30, 6.7, "mini", analog);
  stick(g, "MB2", -15, -20, 30, 6.1, "grid");
  label(g, "MB1", -45, -8, 31.46, 3.3);
  label(g, "MB2", -19, -8, 31.46, 3.3);
}

function frontTriggers(g: Object3D) {
  for (const [name, x] of [
    ["Left", 39],
    ["Right", 18],
  ] as const) {
    const t = control(g, name + " forward trigger", Number(x), -42, 19);
    plate(
      t,
      [
        [0, 1],
        [11, 2],
        [17, 6, 19, 17, 24, 20],
        [26, 19],
        [21, -1, 15, -4, 1, -4],
      ],
      13,
      black,
      0.86,
    ).rotation.y = -pi / 2;
    const pad = group(t, 0, 13, 23);
    pad.rotation.x = 0.39;
    box(pad, 0, 0, 0, 14, 23, 2.4, edge, 1.16);
    for (let j = 0; j < 5; j++)
      for (let i = -2; i <= 2; i++) disc(pad, i * 2.5, j * 2.4, 1.33, 1, 1, gray, 0.48, 5);
  }
}

function leftFace(g: Object3D) {
  forwardButton(g, "RST", 25);
  const wheel = control(g, "Ring encoder", 9, -19, 30, dial);
  wheel.rotation.y = pi / 2;
  knob(wheel, 0, 0, -4, 10, 8, gray);
  const enc = control(g, "Side encoder", 49, 0, 0, dial);
  enc.rotation.y = pi / 2;
  disc(enc, 0, 0, 0, 24, 3, black);
  knob(actuator(enc), 0, 0, 1, 20, 9, gray, 60);
  const shelf = group(g, 40, -16, 33);
  shelf.rotation.x = -0.79;
  disc(shelf, 0, 0, -5, 10, 12, black);
  const b = button(shelf, "Weapon select", 0, 0, 1, red, 6);
  disc(b.children[b.children.length - 1], 0, 0, 5.22, 1.5, 0.1, gray);
  frontTriggers(g);
}

export function stecs() {
  const p = new T.Group();
  base(p);
  rail(p);
  stem(p);
  atem(p);
  grip(p, false);
  grip(p, true);
  return p;
}

function details(p: Object3D) {
  const side = group(p, 72.87, 35, 0);
  side.rotation.y = pi / 2;
  label(side, "1 - CALIBRATION", 0, 3, 0, 3.5);
  label(side, "3 - GRIP AUTOCONFIG", 0, 0, 0, 3.5);
  label(side, "5 - DEFAULT & AUTOCONFIG", 0, -3, 0, 3.5);
  label(side, "CHANGE", -59, 2, 0, 3);
  label(side, "DNT PROFILE", -59, -2, 0, 3);
  label(side, "END CALIBRATION", 58, 0, 0, 3);
  for (const i of [-1, 1]) {
    label(side, "↑   ↑", 37 * i, 0, 0, 8);
    for (const j of [-1, 1]) {
      const bolt = group(p, i * 66, 4.2, j * 98 + 24);
      bolt.rotation.x = -pi / 2;
      disc(bolt, 0, 0, 0, 3.4, 0.44, dark);
      ring(bolt, 0, 0, 0.25, 3.4, 0.32, edge);
    }
  }
  const back = group(p, -20, 34, -82);
  back.rotation.y = pi;
  tag(back, "FRICTION", 0, 0, 0, 3.6);
  label(back, "INCR  DECR", 32, 0, 0, 3.3);
  label(back, "INCR  DECR", -32, 0, 0, 3.3);
}
