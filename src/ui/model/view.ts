import * as T from "three";
import { byId, el } from "../components/dom.js";
import { callout, positionCallouts } from "./callouts.js";
import type { actionBadge } from "./labels.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { studio } from "./studio.js";
import { gunfighter } from "./stick.js";
import { stecs } from "./throttle.js";
import { cue, motion } from "./motion.js";
const v = (...args: number[]) => new T.Vector3(...args);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(27, 1, 4, 2600);
const canvas = byId<HTMLCanvasElement>("flight-canvas");
const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const render = studio(scene, renderer, camera);
const orbit = new OrbitControls(camera, canvas);
orbit.minDistance = 65;
orbit.maxDistance = 1700;
const models = [gunfighter(), stecs()];
export const groups = models.map((model) => {
  const list: T.Object3D[] = [];
  model.traverse((o) => {
    if (o.userData.slots) list.push(o);
  });
  return list;
});
let device = 0,
  selected: T.Object3D,
  animation: ReturnType<typeof motion>,
  active = false;
let needsFraming = true,
  visible = false,
  frame = 0;
const halo = byId("flight-halo");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const rear = /^ENT|^RST|^MB|encoder|forward|Weapon/;
const side = /OTS|RADIO|BRK|OP EXEC|Thumb/;

function angle(name: string) {
  if (name === "Left throttle") return [-0.52, 0.56, 1];
  if (rear.test(name)) return name === "Side encoder" ? [-1, 0.2, -0.45] : [0.14, 0.32, -1];
  if (side.test(name) && name !== "Thumb axis") return [1, 0.13, 0.09];
  if (/trigger|Brake|Ring finger/.test(name) && !device) return [-1, 0.02, -0.42];
  if (/Reset/.test(name)) return [-1, 0.65, 0.65];
  if (name === "Thumb axis") return [1, 0.15, 0.6];
  if (/Mode|SYS|START/.test(name)) return [1, 1.5, 0.2];
  if (/ATEM|SAFE|ARMED|Multi/.test(name)) return [0.1, 1, 0.54];
  if (/^(B\d|A\d|C1|SW|EN\d|TGL|Gear)/.test(name)) return [0, 0.84, 1];
  return device ? [0.53, 0.38, 1] : [-0.22, 0.28, 1];
}

function project(obj: T.Object3D) {
  return midpoint(obj.children.find((c) => c.name === "actuator") ?? obj).project(camera);
}

// Fit the projected controls between the label columns on preset views.
// Leave the camera alone during manual rotation and zoom.
function frameModel() {
  needsFraming = false;
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  if (active || !badges[0]?.action) return;
  models[device].updateMatrixWorld(true);
  const width = canvas.clientWidth;
  const gutter = Math.min(200, width * 0.28) + (width < 500 ? 14 : 32);
  let extent = 0;
  for (const { obj } of badges) {
    const point = project(obj);
    if (Math.abs(point.y) <= 1 && Math.abs(point.x) <= 1) extent = Math.max(extent, Math.abs(point.x));
  }
  if (extent > 0 && width > 2 * gutter) camera.zoom = Math.min(1, (1 - 2 * gutter / width) / extent);
  camera.updateProjectionMatrix();
}

function look(at: T.Vector3, dir: number[], distance: number) {
  needsFraming = true;
  orbit.target.copy(at);
  camera.position
    .copy(at)
    .addScaledVector(v(...dir).normalize(), distance * Math.max(1, 0.88 / camera.aspect));
  orbit.update();
  camera.updateMatrixWorld();
  invalidate();
}

export function overview() {
  look(
    device ? v(0, 88, -57) : v(0, 122, 0),
    device ? [0.97, 0.83, 1] : [-0.71, 0.17, 1],
    device ? 990 : 739,
  );
}

export function face() {
  if (device) look(v(-11, 133, 0), [0.92, 0.69, 1.32], 453);
  else look(v(-9, 194, 0), [-0.38, 0.36, 1], 352);
}

export function rearView() {
  if (device) look(v(-17, 141, 0), [0.36, 0.52, -1], 389);
  else look(v(-6, 178, -17), [-1, 0.04, -0.28], 423);
}

export function atemView() {
  look(v(0, 39, 106), [0.08, 1, 0.59], 341);
}

export function thumbView() {
  look(v(37, 148, 0), [1, 0.16, 0.12], 289);
}

export function panel() {
  if (device) look(v(0, 104, -235), [0.06, 0.63, 1], 445);
  else look(v(0, 135, -23), [-1, 0.19, 0.04], 345);
}

export function show(index: number) {
  scene.remove(models[device]);
  device = index;
  scene.add(models[device]);
  face();
}

function midpoint(obj: T.Object3D) {
  return new T.Box3().setFromObject(obj).getCenter(v());
}

export function focus() {
  halo.hidden = false;
  const name = selected.name;
  models[device].updateMatrixWorld(true);
  const wide = /Grip|throttle|Brake/.test(name);
  look(midpoint(animation.part), angle(name), wide ? 493 : device ? 263 : 237);
}
const highlights = new Map<T.MeshStandardMaterial, T.Color>();

function light(obj: T.Object3D) {
  const assembly = /Grip|throttle/.test(obj.name);
  obj.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
    highlights.set(o.material, o.material.emissive.clone());
    o.material.emissive.setHex(assembly ? 0x00352d : 0x00846b);
  });
}

export function highlight(obj: T.Object3D, slot: string, play: boolean, zoom: boolean, mark = true) {
  animation?.restore();
  for (const [m, c] of highlights) m.emissive.copy(c);
  highlights.clear();
  selected = obj;
  animation = motion(obj, slot);
  if (active !== play) needsFraming = true;
  active = play;
  halo.hidden = !mark;
  if (play) light(animation.part);
  if (zoom) focus();
  halo.textContent = play ? cue(slot, obj.name) : "";
  invalidate();
}

function isVisible(point: T.Vector3, obj: T.Object3D) {
  if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return false;
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2(point.x, point.y), camera);
  let hit: T.Object3D | null = ray.intersectObject(models[device])[0]?.object ?? null;
  while (hit && hit !== obj) hit = hit.parent;
  return hit === obj;
}

function positionHalo(t: number) {
  if (halo.hidden) return;
  const pt = midpoint(animation.part).project(camera);
  halo.style.left = (pt.x + 1) * 50 + "%";
  halo.style.top = (1 - pt.y) * 50 + "%";
  halo.style.transform = "translate(-50%,-50%) scale(" + (1 + 0.12 * t) + ")";
  halo.style.visibility = isVisible(pt, selected) ? "visible" : "hidden";
}

function draw(time: number) {
  frame = 0;
  if (!visible || !canvas.clientWidth || !canvas.clientHeight) return;
  const playing = active && !reduced.matches;
  const t = playing ? (1 - Math.cos(time * 0.0046)) * 0.5 : 0;
  if (playing) {
    animation.move(t);
    invalidate();
  }
  if (needsFraming) frameModel();
  render();
  positionHalo(t);
  positionBadges();
}

function invalidate() {
  if (visible && !frame) frame = requestAnimationFrame(draw);
}

export function setVisible(next: boolean) {
  visible = next;
  if (next) invalidate();
}
reduced.addEventListener("change", () => {
  animation?.restore();
  invalidate();
});
orbit.addEventListener("change", invalidate);
canvas.addEventListener("webglcontextrestored", invalidate);
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (active) focus();
  else face();
}).observe(canvas);

export function picking(
  select: (obj: T.Object3D) => void,
  hover: (obj: T.Object3D | null, e: PointerEvent) => void,
) {
  const ray = new T.Raycaster();
  let start: number[] | null = null;
  function hit(e: PointerEvent) {
    ray.setFromCamera(
      new T.Vector2((2 * e.offsetX) / canvas.clientWidth - 1, 1 - (2 * e.offsetY) / canvas.clientHeight),
      camera,
    );
    let obj: T.Object3D | null = ray.intersectObject(models[device])[0]?.object ?? null;
    while (obj && !obj.userData.slots) obj = obj.parent;
    return obj;
  }
  canvas.onpointerdown = (e) => {
    start = [e.clientX, e.clientY];
  };
  canvas.onpointerup = (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) {
      const obj = hit(e);
      if (obj) select(obj);
    }
    start = null;
  };
  canvas.onpointermove = (e) => {
    if (!start) hover(hit(e), e);
  };
  canvas.onpointerleave = (e) => hover(null, e);
}
type Annotation = { obj: T.Object3D; label: string; badge?: ReturnType<typeof actionBadge> };
let badges: { obj: T.Object3D; node: HTMLElement; action: boolean }[] = [];

export function annotate(values: Annotation[], pick: (obj: T.Object3D, slot: string) => void) {
  const next = values.filter(({ label }) => label);
  if (next.length !== badges.length || next.some(({ obj, badge }, i) =>
    badges[i].obj !== obj || badges[i].action !== !!badge,
  )) needsFraming = true;
  for (const { node } of badges) node.remove();
  badges = [];
  for (const { obj, label, badge } of next) {
    const node = badge
      ? callout(badge, obj.name, () => pick(obj, badge.slot))
      : el("span", { className: "flight-pin" }, label);
    node.hidden = true;
    canvas.parentElement?.append(node);
    badges.push({ node, obj, action: !!badge });
  }
  invalidate();
}

function positionBadges() {
  const used: number[][] = [];
  const anchors = [];
  const width = canvas.clientWidth, height = canvas.clientHeight;
  for (const { node, obj, action } of badges) {
    if (active) {
      node.hidden = true;
      continue;
    }
    const point = project(obj);
    const x = ((point.x + 1) * width) / 2, y = ((1 - point.y) * height) / 2;
    node.hidden = used.some(([a, b]) => Math.abs(x - a) < 90 && Math.abs(y - b) < 28) || !isVisible(point, obj);
    if (node.hidden) continue;
    if (action) {
      node.style.visibility = "hidden";
      node.classList.toggle("selected", obj === selected && !halo.hidden);
      anchors.push({ x, y, node, selected: obj === selected });
      continue;
    }
    node.style.left = x + "px";
    node.style.top = y + "px";
    used.push([x, y]);
  }
  byId("flight-turn").hidden = active || !badges[0]?.action || anchors.length > 0;
  if (anchors.length && canvas.parentElement) positionCallouts(canvas.parentElement, anchors);
}
