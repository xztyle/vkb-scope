import { el } from "../components/dom.js";
import { cue } from "./motion.js";
import { stackLabels, type actionBadge, type Anchor } from "./labels.js";

type Badge = NonNullable<ReturnType<typeof actionBadge>>;
type Point = Anchor & { node: HTMLElement; width: number };

export function callout(badge: Badge, control: string, pick: () => void) {
  const title = control + "\n" + badge.details;
  const button = el("button", { className: "flight-callout", title });
  button.type = "button";
  button.setAttribute("aria-label", title);
  if (badge.direction) {
    const slot = badge.direction;
    const short = /^(Up|Down|Left|Right|Clockwise|Counterclockwise)$/.test(slot) ? cue(slot, control) : slot;
    button.append(el("small", {}, short));
  }
  button.append(el("span", {}, badge.label));
  if (badge.extra) button.append(el("b", {}, "+" + badge.extra));
  button.onclick = pick;
  return button;
}

function place({ x, y, node, width }: Point, end: number, center: number, left: boolean) {
  const dx = x - end;
  const dy = y - center;
  const style = node.style;
  style.left = (left ? end - width : end) + "px";
  style.top = center + "px";
  style.setProperty("--edge", left ? "100%" : "0%");
  style.setProperty("--dx", dx + "px");
  style.setProperty("--dy", dy + "px");
  style.setProperty("--length", Math.hypot(dx, dy) + "px");
  style.setProperty("--angle", Math.atan2(dy, dx) + "rad");
  node.style.visibility = "visible";
}

function column(points: Point[], left: boolean, width: number, top: number, bottom: number) {
  if (!points.length) return;
  const innermost = Math.min(...points.map(({ x }) => left ? x : width - x));
  const minSpace = Math.max(...points.map((point) => point.width)) + (width < 500 ? 6 : 14);
  const edge = Math.max(minSpace, Math.min(width * 0.29, innermost - 48));
  for (const [point, center] of stackLabels(points, top, bottom)) {
    place(point, left ? edge : width - edge, center, left);
  }
}

// Split isolated rows of nearby controls across both sides, even on an off-center panel.
function columns(points: Point[], width: number) {
  const left: Point[] = [], right: Point[] = [];
  const bands: Point[][] = [];
  for (const point of points.sort((a, b) => a.y - b.y)) {
    const band = bands.at(-1);
    if (band && point.y - band[band.length - 1].y < 55) band.push(point);
    else bands.push([point]);
  }
  for (const band of bands) {
    band.sort((a, b) => a.x - b.x);
    // Send controls near the middle to the less crowded side.
    const half = band.length / 2;
    const countLeft = (fraction: number) => band.filter((p) => p.x < width * fraction).length;
    const center = countLeft(0.5);
    let split = center;
    if (!center) split = Math.floor(half);
    else if (center === band.length) split = Math.ceil(half);
    else if (center > half) split = Math.max(countLeft(0.44), Math.ceil(half));
    else if (center < half) split = Math.min(countLeft(0.56), Math.floor(half));
    left.push(...band.slice(0, split));
    right.push(...band.slice(split));
  }
  return { left, right };
}

export function positionCallouts(stage: HTMLElement, anchors: (Omit<Anchor, "height"> & { node: HTMLElement })[]) {
  const width = stage.clientWidth;
  const cameras = stage.querySelector<HTMLElement>(".flight-cameras");
  const caption = stage.querySelector<HTMLElement>(".flight-caption");
  if (!cameras || !caption) return;
  const top = cameras.offsetTop + cameras.offsetHeight + 10;
  const bottom = caption.offsetTop + 6;
  const points = anchors.map((p) => ({ ...p, height: p.node.offsetHeight, width: p.node.offsetWidth }));
  const { left, right } = columns(points, width);
  column(left, true, width, top, bottom);
  column(right, false, width, top, bottom);
}
