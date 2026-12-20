import type { Object3D } from "three";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { turned } from "./surfaces.js";
export const black = 0x19191b,
  satin = 0x222225,
  edge = 0x303033,
  rubber = 0x121214,
  gray = 0x636767,
  red = 0xe71026,
  white = 0xe9e7e1,
  steel = 0xc6c3b9,
  dark = 0x070709,
  chrome = 0xc0c1c5,
  gripRed = 0xc90625;
export const pi = Math.PI,
  hat = "Press|Up|Right|Down|Left",
  analog = hat + "|X axis|Y axis",
  dial = "Clockwise|Counterclockwise";

export function put<M extends Object3D>(parent: Object3D, item: M, x = 0, y = 0, z = 0) {
  parent.add(item);
  item.position.set(x, y, z);
  return item;
}
export const group = (p: Object3D, x = 0, y = 0, z = 0) => put(p, new T.Group(), x, y, z);

export function control(p: Object3D, name: string, x: number, y: number, z: number, slots = "Press") {
  const g = group(p, x, y, z);
  g.name = name;
  g.userData = { slots: slots.split("|") };
  return g;
}
// Moving parts pivot in the local frame. Bezels stay fixed to the shell.
export function actuator(p: Object3D, z = 0) {
  const a = group(p, 0, 0, z);
  a.name = "actuator";
  return a;
}
const finishes = new Map([
  [chrome, [0.19, 0.97]],
  [steel, [0.33, 0.82]],
  [satin, [0.35, 0.32]],
  [black, [0.39, 0.22]],
  [rubber, [0.62, 0.02]],
  [dark, [0.64, 0.24]],
  [gripRed, [0.67, 0]],
  [red, [0.34, 0.02]],
  [white, [0.42, 0]],
]);

function material(c: number) {
  const [roughness, metalness] = finishes.get(c) || [0.48, 0.08];
  const mat = new T.MeshStandardMaterial({ color: c, roughness, metalness });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 partPoint;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\npartPoint=position;");
    shader.fragmentShader =
      "varying vec3 partPoint;\n" +
      shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
 #include <normal_fragment_maps>
 // Fine mould texture. Reduce it when several grains fall within one pixel.
 vec3 seed=fract(floor(partPoint*7.0)*vec3(.1031,.1030,.0973));
 seed+=dot(seed,seed.yxz+33.33);
 vec3 grit=fract((seed.xxy+seed.yzz)*seed.zyx)-.5;
 float grain=(.022+.18*roughness)*min(1.,.19/max(.01,length(fwidth(partPoint))));
 normal=normalize(normal+grain*grit);
 roughnessFactor+=grain*grit.y;
 `,
      );
  };
  return mat;
}

export function mesh(p: Object3D, geometry: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) {
  const m = put(p, new T.Mesh(geometry, material(c)), x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function box(
  p: Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c = black,
  r = 1,
) {
  const seg = r > 1 ? 4 : 2;
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, seg, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
}

export function disc(
  p: Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  d: number,
  c = black,
  top = r,
  n = 48,
) {
  const m = mesh(p, new T.CylinderGeometry(top, r, d, n), c, x, y, z);
  m.rotation.x = pi / 2;
  return m;
}

export function ring(
  p: Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  c = black,
  arc = 2 * pi,
) {
  return mesh(p, new T.TorusGeometry(r, t, 10, 72, arc), c, x, y, z);
}

export function screw(p: Object3D, x: number, y: number, z: number, size = 1, metal = satin) {
  const g = group(p, x, y, z);
  g.scale.setScalar(size);
  disc(g, 0, 0, 0, 1.83, 0.22, dark);
  turned(
    g,
    0,
    0,
    0,
    [
      [1.62, 0],
      [1.61, 0.32],
      [1.47, 0.55],
      [1.28, 0.66],
      [0.97, 0.69],
      [0.8, 0.48],
      [0.76, 0.09],
    ],
    metal,
    32,
  );
  disc(g, 0, 0, 0.45, 0.86, 0.05, 0x020202, 0.86, 6);
  for (let i = 0; i < 2; i++)
    box(g, 0, 0, 0.665, 0.49, 2.21, 0.08, 0x040404, 0.03).rotation.z = (i * pi) / 2 + 0.35;
  return g;
}

export function led(p: Object3D, x: number, y: number, z: number, w: number, h: number, c: number) {
  const m = box(p, x, y, z, w, h, 0.72, c, 0.35);
  m.material.emissive.setHex(c).multiplyScalar(2);
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glow(),
      color: c,
      opacity: 0.36,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  put(p, sprite, x, y, z + 0.48);
  sprite.scale.set(w * 3.4, h * 4, 1);
}
let bloom: T.CanvasTexture | undefined;

function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot draw control labels");
  return ctx;
}

function glow() {
  if (bloom) return bloom;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = context(canvas),
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(1, "#fff0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  bloom = new T.CanvasTexture(canvas);
  return bloom;
}

export function print(
  p: Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((64 * w) / h);
  canvas.height = 64;
  const ctx = context(canvas);
  draw(ctx, canvas.width, 64);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    alphaTest: 0.15,
    toneMapped: false,
  });
  return put(p, new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z);
}

export function label(p: Object3D, text: string, x: number, y: number, z: number, h = 3, c = "#e4e3de") {
  return print(p, x, y, z, h * 0.55 * text.length, h, (ctx, w) => {
    ctx.font = "500 48px Arial,sans-serif";
    ctx.fillStyle = c;
    ctx.textAlign = "center";
    ctx.fillText(text, w / 2, 49, w);
  });
}

export function tag(p: Object3D, text: string, x: number, y: number, z: number, h = 3) {
  box(p, x, y, z, h * (text.length * 0.55 + 1), h * 1.24, 0.48, satin, 0.24);
  label(p, text, x, y, z + 0.27, h);
}

export function knob(p: Object3D, x: number, y: number, z: number, r: number, d: number, c: number, n = 28) {
  turned(
    p,
    x,
    y,
    z,
    [
      [0, 0],
      [r - 0.5, 0],
      [r, 0.5, 0.16],
      [r, d - 0.65, 0.38],
      [r - 0.3, d - 0.2, 0.22],
      [r - 0.7, d],
      [r - 1, d + 0.04],
      [0, d + 0.04],
    ],
    c,
    n * 6,
    n,
  );
  ring(p, x, y, z + d, r * 0.73, 0.2, c);
}

export function key(
  p: Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  c = gray,
  w = 16,
  h = 11,
  legend = name,
) {
  const g = control(p, name, x, y, z);
  box(g, 0, 0, 0, w + 2, h + 2, 2, dark, 1);
  const b = actuator(g);
  box(b, 0, 0, 2, w, h, 4, c, 1.1);
  box(b, 0, 0, 3.4, w - 1.7, h - 1.7, 0.87, black, 0.36);
  box(b, 0, 0, 3.85, w - 2, h - 2, 0.58, c, 0.29);
  if (legend) label(b, legend, 0, 0, 4.18, 4.4);
  return g;
}

function buttonSeat(g: Object3D, r: number) {
  turned(
    g,
    0,
    0,
    0,
    [
      [r + 3, -1],
      [r + 2.8, 0.7],
      [r + 2, 2.6],
      [r + 1.6, 2.9],
      [r + 0.5, 2.9],
      [r + 0.26, 2.6],
      [r + 0.2, 0.3],
      [0, 0.3],
    ],
    black,
  );
}

export function button(p: Object3D, name: string, x: number, y: number, z: number, c: number, r = 5) {
  const g = control(p, name, x, y, z);
  buttonSeat(g, r);
  const b = actuator(g);
  turned(
    b,
    0,
    0,
    0,
    [
      [r, 0],
      [r, 4.6],
      [r - 0.16, 5.03],
      [r - 0.59, 5.28],
      [r - 1, 5.3],
      [0, 5.19],
    ],
    c,
  );
  return g;
}
