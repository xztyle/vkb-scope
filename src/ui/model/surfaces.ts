import type { Object3D } from "three";
import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mesh, pi } from "./parts.js";

// Build one continuous skin from a series of closed sections. The first and
// last vertex of each section share a normal, including across the part seam.
export function skin(p: Object3D, rows: number[][][], c: number, reverse = false) {
  const n = rows[0].length,
    indices = [];
  for (let i = n; i < n * rows.length; i++) {
    const j = i + 1 - (i % n === n - 1 ? n : 0);
    if (reverse) indices.push(i - n, j, i, i - n, j - n, j);
    else indices.push(i - n, i, j, j, j - n, i - n);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(p, geometry, c, 0, 0, 0);
}
// Radial section in (radius, depth) order from the back to the front.
export function turned(
  p: Object3D,
  x: number,
  y: number,
  z: number,
  rows: number[][],
  c: number,
  n = 64,
  flutes = 0,
) {
  const rings = rows.map(([r, d, amplitude = 0]) =>
    Array.from({ length: n }, (_, j) => {
      const a = (j * pi * 2) / n,
        radius = r + amplitude * Math.cos(flutes * a);
      return [radius * Math.cos(a), radius * Math.sin(a), d];
    }),
  );
  const item = skin(p, rings, c, true);
  item.position.set(x, y, z);
  return item;
}

export function interpolate(rows: number[][], steps: number) {
  const curves = rows[0].map((_, k) => new T.SplineCurve(rows.map((row, i) => new T.Vector2(i, row[k]))));
  const count = (rows.length - 1) * steps;
  return Array.from({ length: count + 1 }, (_, i) => curves.map((c) => c.getPoint(i / count).y));
}
const power = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k;
// y, left, right, forward, aft, roundness. Vary both radii and center
// continuously to maintain the changing section of the casting.
export function cast(
  p: Object3D,
  rows: number[][],
  c: number,
  warp = (_row: number[], point: number[]) => point,
) {
  const layers = interpolate(rows, 5).map((row) => {
    const [y, l, r, f, b, k] = row;
    return Array.from({ length: 112 }, (_, i) => {
      const a = (pi * 2 * i) / 112;
      return warp(row, [
        (l + r + (r - l) * power(Math.cos(a), k)) / 2,
        y,
        (f + b + (b - f) * power(Math.sin(a), k)) / 2,
      ]);
    });
  });
  return skin(p, layers, c);
}

export function line(p: Object3D, points: number[][], r: number, c: number, loop = false) {
  const path = new T.CatmullRomCurve3(
    points.map((a) => new T.Vector3(...a)),
    loop,
  );
  return mesh(p, new T.TubeGeometry(path, Math.max(12, points.length * 3), r, 7, loop), c, 0, 0, 0);
}

export function plate(p: Object3D, points: number[][], d: number, c: number, r = 0.5) {
  const path = new T.Shape();
  path.moveTo(points[0][0], points[0][1]);
  for (const args of points.slice(1)) {
    if (args.length === 2) path.lineTo(args[0], args[1]);
    else if (args.length === 4) path.quadraticCurveTo(args[0], args[1], args[2], args[3]);
    else path.bezierCurveTo(args[0], args[1], args[2], args[3], args[4], args[5]);
  }
  path.closePath();
  const g = new T.ExtrudeGeometry(path, {
    depth: d - 2 * r,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 5,
    curveSegments: 24,
  });
  g.translate(0, 0, r - d / 2);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const smooth = mergeVertices(g, 0.0001);
  smooth.computeVertexNormals();
  g.dispose();
  return mesh(p, smooth, c);
}
