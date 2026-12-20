import type { Object3D } from "three";
import * as T from "three";
import {
  black,
  edge,
  gray,
  steel,
  chrome,
  red,
  rubber,
  satin,
  dark,
  white,
  pi,
  mesh,
  box,
  disc,
  ring,
  button,
  group,
  control,
  screw,
  led,
  label,
  tag,
  analog,
} from "./parts.js";
import { cast, line, turned, plate } from "./surfaces.js";
import { guarded, stick } from "./caps.js";

// The forward wall rolls over the triggers. The aft wall blends into
// the thumb controls and leans away at their upper edge.
const body = [
  [82, -0.2, 0.2, 0, 0.2, 0.98],
  [82.5, -15, 15, -17, 18, 0.85],
  [84, -17, 17, -18, 19, 0.88],
  [90, -17, 17, -18, 20, 0.9],
  [111, -17, 17, -14, 24, 0.95],
  [130, -17.3, 17.3, -12, 26, 0.96],
  [149, -16.8, 16.8, -12, 25, 0.92],
  [163, -16, 16, -14, 23, 0.88],
  [178, -16, 15, -19, 19, 0.85],
  [187, -17, 14, -24, 16, 0.8],
  [191, -18, 14, -29, 15, 0.76],
  [194, -23, 16, -45, 14, 0.66],
  [195.5, -32, 20, -53, 13, 0.63],
  [198, -39, 23, -56, 12, 0.62],
  [203, -44, 25, -58, 11, 0.58],
  [210, -47, 27, -59, 9, 0.54],
  [220, -47.5, 28, -59, 6, 0.54],
  [233, -47, 28, -57, 2, 0.55],
  [244, -46, 28, -54, -1, 0.6],
  [251, -43, 27, -50, -3.5, 0.65],
  [256, -38, 25, -44, -6, 0.7],
  [258.5, -31, 20, -39, -10, 0.73],
  [259.8, -19, 10, -34, -15, 0.82],
  [260, -6, -5, -25, -24, 0.9],
];

function contour(row: number[], [x, y, z]: number[]) {
  const [_, l, r, f, b] = row;
  const inset = Math.max(0, 1 - Math.abs(y - 181) / 0.5) * 0.28;
  const blend = Math.max(0, Math.min(1, (y - 191) / 16));
  const front = Math.max(0, Math.min(1, ((z - (b + f) / 2) / (b - f)) * 2));
  // Flatten the face under the control sockets but retain the shoulder rolls.
  const faceZ = z + (b - z) * blend * front ** 3 * 0.93;
  return [x - ((x - (l + r) / 2) * inset) / 16, y, faceZ - (inset * (z - (f + b) / 2)) / 18];
}
const bootProfile = [
  [0, 53],
  [31, 53],
  [31, 55],
  [35, 57],
  [36, 58.5],
  [36.2, 59.6],
  [35.6, 60.7],
  [34, 61.6],
  [30, 62],
  [26, 63],
  [25, 64],
  [26, 65],
  [29.4, 67.5],
  [30.5, 69],
  [30.6, 70],
  [30, 70.7],
  [28, 71.5],
  [23, 72],
  [21.5, 73.2],
  [21, 77],
  [20.4, 78.5],
  [19, 79.5],
  [16, 80],
  [15, 79],
  [0, 79],
];

function boot(g: Object3D) {
  turned(g, 0, 0, 0, bootProfile, rubber, 112);
  disc(g, 0, 0, 81, 15, 6, satin);
  ring(g, 0, 0, 80.4, 14.8, 0.7, black);
}
const outline = [
  [-96, -73],
  [-96, -28],
  [-96, -23, -90, -22],
  [-85, -21, -85, -16],
  [-85, 16],
  [-85, 21, -90, 22],
  [-96, 23, -96, 28],
  [-96, 73],
  [-96, 79, -90, 79],
  [90, 79],
  [96, 79, 96, 73],
  [96, 28],
  [96, 23, 90, 22],
  [85, 21, 85, 16],
  [85, -16],
  [85, -21, 90, -22],
  [96, -23, 96, -28],
  [96, -73],
  [96, -79, 90, -79],
  [-90, -79],
  [-96, -79, -96, -73],
];

function pedestalLayers(g: Object3D) {
  for (const [z, w, d, c, r] of [
    [27, 82, 48, black, 6],
    [50, 82, 1, dark, 0.4],
    [51, 82, 1.5, edge, 0.5],
    [53, 81, 3, rubber, 1.2],
  ]) {
    const path = new T.Shape().moveTo(-w / 2 + 8, -w / 2);
    const half = w / 2;
    path
      .lineTo(half - 8, -half)
      .quadraticCurveTo(half, -half, half, -half + 8)
      .lineTo(half, half - 8)
      .quadraticCurveTo(half, half, half - 8, half);
    path
      .lineTo(-half + 8, half)
      .quadraticCurveTo(-half, half, -half, half - 8)
      .lineTo(-half, -half + 8)
      .quadraticCurveTo(-half, -half, -half + 8, -half);
    const b = Math.min(1, r);
    mesh(
      g,
      new T.ExtrudeGeometry(path, { depth: d - 2 * b, bevelSegments: 4, bevelSize: b, bevelThickness: b }),
      c,
      0,
      0,
      z - d / 2 + b,
    );
  }
}

function pedestal(p: Object3D) {
  const g = group(p);
  g.rotation.x = -pi / 2;
  plate(g, outline, 2.8, black, 0.29).position.z = 1.6;
  plate(g, outline, 0.46, rubber, 0.16).position.z = 3.17;
  pedestalLayers(g);
  for (const x of [-34, 34]) for (const y of [-34, 34]) screw(g, x, y, 54.6, 1.7, steel);
  label(g, "G U N F I G H T E R", 0, -38, 54.6, 3.6);
  box(p, 0, 34, 42.1, 20, 5, 0.28, white);
  label(p, "CAUTION", 0, 34, 42.32, 3.5, "#151515");
  label(p, "TIGHTEN GRIP", 0, 29, 42.2, 3.4);
  label(p, "BEFORE FLIGHT", 0, 25.5, 42.2, 3.4);
  label(g, "VKB", -66, 0, 3.45, 10).rotation.z = pi / 2;
  boot(g);
}

function face(p: Object3D) {
  const g = group(p, -10, 228, 3.5);
  g.rotation.x = -0.302;
  guarded(g, "AP OFF", -26, 14, -1.3, red).rotation.y = -0.1;
  guarded(g, "LVLNG", 26, 16, -1.2, white).rotation.y = 0.14;
  guarded(g, "GUN", 25, -8, -1.2, white).rotation.y = 0.16;
  stick(g, "Master mode", 0, 15, 0, 9.5, "cross");
  stick(g, "Gate control", -26, -14, 0, 10, "rings", analog).rotation.y = -0.12;
  stick(g, "MANVR", 4, -15, -1, 6.9, "ridge");
  tag(g, "MANVR", 4, -3, 0.7, 3);
  tag(g, "PC", 7, -29, 0.2, 3.2);
  box(g, -26, 2.8, 1, 11.5, 5.8, 4.8, satin, 1.65);
  disc(g, -28.7, 2.8, 3.46, 1.48, 0.36, rubber);
  led(g, -28.7, 2.8, 3.81, 2.07, 2.07, 0x11fb65);
  box(g, -23.9, 2.8, 3.48, 2.65, 1.65, 0.46, gray);
}
const backSeam = [
  [0, 84, 19],
  [0, 110, 24],
  [0, 130, 26],
  [0, 149, 25],
  [0, 163, 23],
  [0, 179, 18.8],
];

const collarSeam = [
  [-16, 181, -1],
  [-14, 181, 9],
  [-8, 181, 16],
  [0, 181, 18],
  [8, 181, 15],
  [14, 181, 7],
  [15, 181, -1],
  [9, 181, -18],
  [0, 181, -21],
  [-11, 181, -16],
];

function shellDetails(p: Object3D) {
  line(p, collarSeam, 0.25, dark, true);
  line(p, backSeam, 0.14, dark);
  const side = group(p, -47.4, 222, -25);
  side.rotation.y = -pi / 2;
  tag(side, "GATE", 0, 1.5, 0, 3.3);
  tag(side, "CONT", 0, -2, 0, 3.3);
  screw(side, 2, 14, -0.3, 1.42);
  for (const [y, z, x] of [
    [90, 0, -17],
    [128, 16, -15.7],
    [157, 12, -15.9],
    [174, 10, -15],
  ]) {
    const hole = group(p, x, y, z);
    hole.rotation.y = -pi / 2 + 0.24;
    disc(hole, 0, 0, 0, 2.25, 0.5, dark);
    ring(hole, 0, 0, 0.28, 2.21, 0.16, edge);
  }
  const text = group(p, -16.72, 184, -3);
  text.rotation.set(-0.19, -1.57, 0, "ZXY");
  tag(text, "AP DISENGAGE", 0, 0, 0.1, 2.18);
}

function thumb(p: Object3D) {
  const boss = group(p, -13, 148, 10);
  boss.rotation.y = -1.04;
  boss.rotateX(-0.71);
  turned(
    boss,
    0,
    0,
    0,
    [
      [1, -22],
      [11, -15],
      [13, -9],
      [13, 1],
      [12.6, 6],
      [12, 8.2],
      [11, 9.38],
      [10, 9.85],
      [0, 9.85],
    ],
    black,
  );
  stick(boss, "Reset", 0, 0, 9.44, 6.3, "ridge");
  const l = group(boss, 0, -12.3, 4.7);
  l.rotation.x = pi / 2;
  tag(l, "RESET", 0, 0, 0.44, 2.8);
  button(p, "Ring finger", -15.8, 132, -0.5, black, 3.5).rotation.y = -1.94;
}

function handRest(p: Object3D) {
  const g = group(p, 0, 123, 3);
  g.rotation.x = -pi / 2;
  plate(
    g,
    [
      [7, 4],
      [5, -21],
      [13, -33, 33, -31, 37, -19],
      [40, -10, 39, 9, 36, 17],
      [33, 26, 20, 23, 16, 21],
      [6, 13],
    ],
    4,
    edge,
    1.32,
  );
  box(p, 18, 118, 6, 10, 10, 28, black, 4);
  const patch = group(p, 16, 144, 6);
  patch.rotation.y = pi / 2;
  box(patch, 0, 0, 0, 18, 38, 3, gray, 1.5);
  for (let j = -8; j <= 8; j++)
    for (let i = -3; i <= 3; i++)
      disc(patch, i * 2.1 + (j % 2) * 0.94, j * 2.05, 1.85, 1.28, 1.12, gray, 0.15, 4);
}
const leverOutline = [
  [-4, 8],
  [2, 12],
  [4, 26, 4, 38, 17, 53],
  [19, 55, 17, 56],
  [13, 56, 5, 48, 2, 43],
  [-1, 38, -2, 33, -4, 25],
  [-6, 14],
];

const brakeCover = [
  [13, 88],
  [31, 90],
  [43, 92, 42, 110, 31, 111],
  [9, 111],
  [8, 109],
];

const brakeMount = [
  [11, 87],
  [31, 89],
  [42, 90, 42, 103, 36, 109],
  [32, 112, 10, 111, 3, 110],
  [0, 109],
  [4, 93],
];

function brake(g: Object3D) {
  plate(g, brakeMount, 26, black, 1.6);
  for (const side of [-1, 1]) {
    const cover = group(g, 0, 0, side * 14);
    plate(cover, brakeCover, 3, satin, 0.85);
    disc(cover, 33, 100, side * 1.5, 5, 2, black);
    disc(cover, 33, 100, side * 2.5, 3.14, 1.1, steel);
  }
  const legend = group(g, 22, 102, -15.65);
  legend.rotation.y = pi;
  label(legend, "BRAKE", 0, 0, 0, 2.6);
  label(legend, "VKBSIM", 2, -4, 0, 1.6);
  const lever = control(g, "Brake lever", 33, 100, 0, "Axis|Pull|Low|High");
  plate(lever, leverOutline, 11, chrome, 1.15);
}
const flipOutline = [
  [-3, 3],
  [3, 2],
  [0.5, -7, 0, -15, 3, -22],
  [3, -24, -1, -24, -2, -23],
  [-5, -19, -5, -11, -3, 3],
];

const triggerOutline = [
  [-3, 4],
  [5, 3],
  [3, -5, 1, -12, 4, -18],
  [3, -19, -5, -19, -7, -17],
  [-5, -6],
];

function triggers(p: Object3D) {
  const g = group(p);
  g.rotation.y = pi / 2;
  brake(g);
  const trigger = control(g, "Main trigger", 25, 194, 0, "Stage 1|Stage 2");
  plate(trigger, triggerOutline, 13, red, 1.24);
  const flip = control(g, "Flip trigger", 40, 194, 0, "Click|Stage 1|Stage 2|Safe|Armed|Axis");
  plate(flip, flipOutline, 12, chrome, 0.74);
  for (let i = 0; i < 12; i++)
    box(flip, 1.1 + 0.014 * (i * 1.6 - 10) ** 2, -3 - i * 1.6, 0, 1.2, 1.1, 11, rubber, 0.48).rotation.x =
      0.13;
}

export function gunfighter() {
  const p = new T.Group();
  pedestal(p);
  const grip = control(p, "Grip", 0, 82, 0, "X axis|Y axis|Twist");
  const housing = group(grip, 0, -82, 0);
  cast(housing, body, black, contour);
  face(housing);
  shellDetails(housing);
  thumb(housing);
  handRest(housing);
  triggers(housing);
  return p;
}
