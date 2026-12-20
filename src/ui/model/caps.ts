import type { Object3D } from "three";
import {
  actuator,
  black,
  box,
  control,
  dark,
  disc,
  edge,
  gray,
  group,
  hat,
  pi,
  ring,
  rubber,
  satin,
  screw,
} from "./parts.js";
import { turned, plate, skin, line } from "./surfaces.js";

const guardCap = [
  [0, 5.6],
  [5.58, 5.6],
  [5.95, 5.95],
  [5.95, 7.2],
  [5.82, 7.58],
  [5.41, 7.85],
  [5, 7.87],
  [0, 7.64],
];

const guardSeat = [
  [10.8, -8],
  [11, 1.75],
  [10.7, 2.3],
  [10, 2.65],
  [6.3, 2.64],
  [6, 2.37],
  [6, 1],
  [0, 1],
];

// The shields wrap around the upper half and taper to the mounting face.
export function guarded(p: Object3D, name: string, x: number, y: number, z: number, c: number) {
  const g = control(p, name, x, y, z);
  const arc = [];
  for (let i = 0; i <= 64; i++) {
    const a = ((i / 64) * 1.27 - 0.135) * pi;
    const h = 4 + 5 * Math.sin((pi * i) / 64) ** 0.7;
    arc.push(
      [
        [11, -7],
        [11, h - 0.6],
        [10.8, h],
        [10.1, h],
        [9.82, h - 0.35],
        [9.66, 2.4],
      ].map(([r, d]) => [r * Math.cos(a), r * Math.sin(a), d]),
    );
  }
  const wall = skin(g, arc, satin);
  wall.material.side = 2;
  turned(g, 0, 0, 0, guardSeat, black);
  const b = actuator(g);
  disc(b, 0, 0, 4, 5, 6, rubber);
  turned(b, 0, 0, 0, guardCap, c);
  return g;
}
const crossCap = [
  [0.01, 3],
  [7, 3],
  [9.2, 3.6],
  [9.45, 4.1],
  [9.5, 6.4],
  [9.14, 6.82],
  [3.5, 6.85],
  [3, 6.57],
  [1.65, 6.57],
  [1.41, 7.25],
  [0.95, 7.7],
  [0, 7.81],
];

function cross(p: Object3D) {
  turned(p, 0, 0, 0, crossCap, satin);
  for (let i = 0; i < 4; i++) {
    const arm = group(p);
    arm.rotation.z = (i * pi) / 2;
    plate(
      arm,
      [
        [-1.2, 3.6],
        [1.2, 3.6],
        [3.4, 8.6],
        [0, 9.85, -3.4, 8.6],
      ],
      1,
      black,
      0.22,
    ).position.z = 6.89;
    for (let j = 0; j < 4; j++) {
      const r = 4.25 + j * 1.45;
      ring(arm, 0, 0, 7.26 + j * 0.08, r, 0.42, edge, 0.72).rotation.z = pi / 2 - 0.36;
    }
  }
}

function grid(p: Object3D) {
  for (let i = 0; i < 3; i++) box(p, 0, 0, 3.2 + i * 0.85, 13 - i * 1.6, 13 - i * 1.6, 3.9, gray, 1.91);
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) disc(p, i * 1.57, j * 1.57, 7.15, 1.07, 1, gray, 0.12, 4);
}

function ridge(p: Object3D) {
  turned(
    p,
    0,
    0,
    0,
    [
      [3, 2],
      [6, 2.8],
      [7.1, 3.6],
      [7.1, 5],
      [6.8, 5.5],
      [0, 5.6],
    ],
    black,
  );
  for (let i = -4; i <= 4; i++) {
    const h = i * 1.52,
      w = Math.sqrt(54 - h * h);
    const pts = Array.from({ length: 9 }, (_, j) => {
      const x = w * (j / 4 - 1);
      return [x, h + 0.012 * x * x, 5.48 + 0.057 * h * h + 0.021 * x * x];
    });
    line(p, pts, 0.71, satin);
  }
}

function concentric(p: Object3D, cone: boolean) {
  const section = cone
    ? [
        [4, 1],
        [9.6, 1.8],
        [10.6, 3.35],
        [10.48, 4.33],
        [9.6, 5.2],
      ]
    : [
        [3, 1],
        [9, 2],
        [10, 2.7],
        [10, 4],
        [9.8, 4.7],
      ];
  for (let i = 8; i > 0; i--) {
    const r = i * 1.1,
      h = cone ? 11.2 - 0.64 * r : 3.48 + 0.02 * r * r;
    section.push([r + 0.36, h - 0.2], [r + 0.2, h + 0.21], [r - 0.12, h + 0.28], [r - 0.44, h - 0.16]);
  }
  section.push([0.53, cone ? 11.25 : 3.93], [0, cone ? 11.32 : 4.05]);
  turned(p, 0, 0, 0, section, black, 88);
}

function mini(p: Object3D) {
  turned(
    p,
    0,
    0,
    0,
    [
      [2, 0],
      [4.5, 0],
      [4.5, 4.9],
      [6, 5.4],
      [6, 7],
      [5.3, 7.5],
      [0, 7.4],
    ],
    black,
  );
  ring(p, 0, 0, 7.42, 4, 0.46, edge);
  disc(p, 0, 0, 7.5, 1.65, 0.4, edge);
}

function bellows(g: Object3D, r: number) {
  turned(
    g,
    0,
    0,
    1,
    [
      [r, 0],
      [r, 1.12],
      [r - 0.86, 2.14],
      [r - 2, 2.49],
      [3, 3.8],
      [0, 3.8],
    ],
    rubber,
  );
}

function bezel(g: Object3D, r: number) {
  turned(
    g,
    0,
    0,
    0,
    [
      [r + 4.6, -7],
      [r + 4.6, 0],
      [r + 4.2, 0.8],
      [r + 3.8, 1],
      [r + 3.5, 1],
      [r + 3.5, 1.5],
      [r + 3.2, 2],
      [r + 0.8, 2],
      [r + 0.5, 1.57],
      [0, 1.5],
    ],
    satin,
  );
  ring(g, 0, 0, 1.9, r + 0.85, 0.45, dark);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * pi) / 2;
    if (r < 9 && i % 2) continue;
    screw(g, (r + 1.85) * Math.cos(a), (r + 1.85) * Math.sin(a), 2, 0.74);
  }
}

export function stick(
  p: Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  r: number,
  style: string,
  slots = hat,
) {
  const g = control(p, name, x, y, z, slots);
  bezel(g, r);
  bellows(g, r);
  const b = actuator(g, 3.22);
  disc(b, 0, 0, 0.6, r * 0.38, 3, black);
  const cap = group(b, 0, 0, 0.9);
  const nominal: Record<string, number> = { grid: 6.5, cross: 9.5, ridge: 7, mini: 6, cone: 10, rings: 10 };
  cap.scale.setScalar(r / nominal[style]);
  if (style === "cross") cross(cap);
  else if (style === "grid") grid(cap);
  else if (style === "ridge") ridge(cap);
  else if (style === "mini") mini(cap);
  else concentric(cap, style === "cone");
  return g;
}
