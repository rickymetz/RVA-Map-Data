#!/usr/bin/env node
// From the City of Richmond's 2025 lidar, in one pass over the tiles:
//   - each building footprint's height (data/building_footprints.geojson, from scripts/layers.mjs), and
//   - contour lines every meter (data/contours.geojson), from a 2 m ground model made of the lidar's ground returns.
//   npm install && node scripts/lidar.mjs        (behind a proxy, Node's own fetch needs NODE_USE_ENV_PROXY=1)
//
// LEVELS of each tile's octree are read (2 by default, its two coarsest: about 5 points a square meter in all).
// Footprints: the returns classed as building (6) that fall inside the footprint; its height is their 95th percentile
// less the ground under it (the ground model's median along the footprint's outline), and roof_min_m is their 10th
// percentile less the same ground, for a sense of a pitched roof's eaves. A footprint with fewer than 4 building
// returns gets no height: a shed under a tree, a footprint since torn down.
// Ground: the mean of the ground returns (class 2) in each 2 m cell; cells with none (under buildings, under the river)
// are filled from coarser averages of their neighbors, then the whole is smoothed over about 6 m, so a meter's contour
// follows the land, not each return's noise. Heights are NAVD88 meters (GEOID18), as the lidar is.
import fs from "node:fs";
import path from "node:path";
import { DATA, W, S, E, N } from "./lib/arcgis.mjs";
import { utm, lonlat, tilesOver, readTile, pool } from "./lib/lidar.mjs";

const LEVELS = +(process.env.LEVELS || 2), CELL = 2, STEP = 1;

/* ---------------------------------------------------------------- the box, in UTM */
const corners = [[W, S], [W, N], [E, S], [E, N]].map(([lo, la]) => utm(lo, la));
const X0 = Math.floor(Math.min(...corners.map((c) => c[0]))), X1 = Math.ceil(Math.max(...corners.map((c) => c[0])));
const Y0 = Math.floor(Math.min(...corners.map((c) => c[1]))), Y1 = Math.ceil(Math.max(...corners.map((c) => c[1])));
const NX = Math.ceil((X1 - X0) / CELL), NY = Math.ceil((Y1 - Y0) / CELL);
const sum = new Float64Array(NX * NY), cnt = new Uint32Array(NX * NY);

/* ---------------------------------------------------------------- the footprints, indexed on a 10 m grid */
const FILE = path.join(DATA, "building_footprints.geojson");
const fc = JSON.parse(fs.readFileSync(FILE, "utf8"));
const G = 10, grid = new Map();
const B = fc.features.map((f, i) => {
  const rings = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map((poly) => poly.map((ring) => ring.map(([lo, la]) => utm(lo, la))));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const poly of rings) for (const [x, y] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gy = Math.floor(y0 / G); gy <= Math.floor(y1 / G); gy++) { const k = gx * 100000 + gy; let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(i); }
  return { rings, x0, y0, x1, y1, z: [] };
});
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inside = (x, y, b) => b.rings.some((poly) => inRing(x, y, poly[0]) && !poly.slice(1).some((h) => inRing(x, y, h)));

/* ---------------------------------------------------------------- one pass over the tiles */
const { all, tiles } = await tilesOver(X0, Y0, X1, Y1);
console.log(`${all} tiles in the flight, ${tiles.length} over the box; reading ${LEVELS} levels of each`);
let done = 0, ground = 0, roof = 0;
await pool(tiles, 6, async (k) => {
  await readTile(k, LEVELS, (x, y, z, c) => {
    if (c === 2) {
      const i = Math.floor((x - X0) / CELL), j = Math.floor((y - Y0) / CELL);
      if (i >= 0 && j >= 0 && i < NX && j < NY) { sum[j * NX + i] += z; cnt[j * NX + i]++; ground++; }
    } else if (c === 6) {
      const l = grid.get(Math.floor(x / G) * 100000 + Math.floor(y / G)); if (!l) return;
      for (const bi of l) { const b = B[bi]; if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && inside(x, y, b)) { b.z.push(z); roof++; break; } }
    }
  });
  process.stdout.write(`\r  tiles read: ${++done}/${tiles.length}, ${ground} ground and ${roof} roof returns kept`);
});
console.log();

/* ---------------------------------------------------------------- the ground model: fill, then smooth */
let dem = new Float32Array(NX * NY).fill(NaN);
for (let i = 0; i < dem.length; i++) if (cnt[i]) dem[i] = sum[i] / cnt[i];
const holes = dem.reduce((n, v) => n + (v !== v), 0);
// fill by a pyramid: each coarser level the mean of the valid cells under it; an empty cell takes its coarser level's value
function fill(a, nx, ny) {
  if (nx <= 1 && ny <= 1) return;
  const mx = Math.ceil(nx / 2), my = Math.ceil(ny / 2), c = new Float32Array(mx * my).fill(NaN);
  for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) {
    let s = 0, n = 0;
    for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) { const x = 2 * i + di, y = 2 * j + dj; if (x < nx && y < ny) { const v = a[y * nx + x]; if (v === v) { s += v; n++; } } }
    if (n) c[j * mx + i] = s / n;
  }
  fill(c, mx, my);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (a[j * nx + i] !== a[j * nx + i]) {
    // (bilinear from the coarser level, so a filled hole has no steps)
    const fx = Math.min(mx - 1, Math.max(0, (i - 0.5) / 2)), fy = Math.min(my - 1, Math.max(0, (j - 0.5) / 2));
    const i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(mx - 1, i0 + 1), j1 = Math.min(my - 1, j0 + 1), tx = fx - i0, ty = fy - j0;
    a[j * nx + i] = (c[j0 * mx + i0] * (1 - tx) + c[j0 * mx + i1] * tx) * (1 - ty) + (c[j1 * mx + i0] * (1 - tx) + c[j1 * mx + i1] * tx) * ty;
  }
}
fill(dem, NX, NY);
const blur = (a, r) => {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let s = 0, n = 0; for (let d = -r; d <= r; d++) { const x = i + d; if (x >= 0 && x < NX) { s += a[j * NX + x]; n++; } } t[j * NX + i] = s / n; }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let s = 0, n = 0; for (let d = -r; d <= r; d++) { const y = j + d; if (y >= 0 && y < NY) { s += t[y * NX + i]; n++; } } o[j * NX + i] = s / n; }
  return o;
};
dem = blur(blur(dem, 1), 1);
const at = (x, y) => { const i = Math.min(NX - 1, Math.max(0, Math.floor((x - X0) / CELL))), j = Math.min(NY - 1, Math.max(0, Math.floor((y - Y0) / CELL))); return dem[j * NX + i]; };
console.log(`  ground model ${NX} x ${NY} cells of ${CELL} m, ${((100 * holes) / dem.length).toFixed(1)}% filled in`);

/* ---------------------------------------------------------------- footprint heights */
const q = (a, p) => { const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
let measured = 0;
fc.features.forEach((f, i) => {
  const b = B[i], p = f.properties;
  delete p.height_m; delete p.roof_min_m; delete p.height_source; delete p.lidar_points;
  if (b.z.length < 4) return;
  const outline = b.rings[0][0], g = q(outline.map(([x, y]) => at(x, y)), 0.5);
  const h = q(b.z, 0.95) - g, lo = q(b.z, 0.1) - g;
  if (h < 1.5 || h > 200) return;
  p.height_m = Math.round(h * 10) / 10; p.roof_min_m = Math.round(Math.max(0, lo) * 10) / 10; p.height_source = "lidar 2025"; p.lidar_points = b.z.length;
  measured++;
});
fs.writeFileSync(FILE, JSON.stringify(fc));
const hs = fc.features.map((f) => f.properties.height_m).filter((h) => h != null);
console.log(`  ${measured} of ${fc.features.length} footprints measured; median ${q(hs, 0.5).toFixed(1)} m, 90th percentile ${q(hs, 0.9).toFixed(1)} m, tallest ${Math.max(...hs).toFixed(1)} m`);

/* ---------------------------------------------------------------- contours: marching squares, chained, simplified */
let lo = Infinity, hi = -Infinity; for (const v of dem) { if (v < lo) lo = v; if (v > hi) hi = v; }
const px = (i) => X0 + (i + 0.5) * CELL, py = (j) => Y0 + (j + 0.5) * CELL; // a cell's value sits at its middle
const r7 = (v) => Math.round(v * 1e7) / 1e7;
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [s, e] = st.pop(); const [ax, ay] = pts[s], [bx, by] = pts[e], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let k = s + 1; k < e; k++) { const d = Math.abs(dy * (pts[k][0] - ax) - dx * (pts[k][1] - ay)) / L; if (d > md) { md = d; mi = k; } }
    if (md > tol) { keep[mi] = 1; st.push([s, mi], [mi, e]); }
  }
  return pts.filter((_, k) => keep[k]);
}
const lines = [];
for (let level = Math.ceil(lo / STEP) * STEP; level <= hi; level += STEP) {
  // each crossing sits on a cell edge: horizontal edge (i,j)-(i+1,j) is 2*(j*NX+i), vertical (i,j)-(i,j+1) is 2*(j*NX+i)+1
  const pt = new Map(), nb = new Map();
  const cross = (e) => {
    if (pt.has(e)) return;
    const idx = Math.floor(e / 2), i = idx % NX, j = Math.floor(idx / NX), a = dem[idx];
    if (e % 2 === 0) { const b = dem[idx + 1], t = (level - a) / (b - a); pt.set(e, [px(i) + t * CELL, py(j)]); }
    else { const b = dem[idx + NX], t = (level - a) / (b - a); pt.set(e, [px(i), py(j) + t * CELL]); }
  };
  const link = (e1, e2) => { cross(e1); cross(e2); for (const [a, b] of [[e1, e2], [e2, e1]]) { let l = nb.get(a); if (!l) nb.set(a, (l = [])); l.push(b); } };
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const k = j * NX + i, v0 = dem[k], v1 = dem[k + 1], v2 = dem[k + NX + 1], v3 = dem[k + NX];
    const c = (v0 >= level) | ((v1 >= level) << 1) | ((v2 >= level) << 2) | ((v3 >= level) << 3);
    if (c === 0 || c === 15) continue;
    const bottom = 2 * k, right = 2 * (k + 1) + 1, top = 2 * (k + NX), left = 2 * k + 1;
    const mid = (v0 + v1 + v2 + v3) / 4 >= level;
    switch (c) {
      case 1: case 14: link(left, bottom); break;
      case 2: case 13: link(bottom, right); break;
      case 3: case 12: link(left, right); break;
      case 4: case 11: link(right, top); break;
      case 6: case 9: link(bottom, top); break;
      case 7: case 8: link(left, top); break;
      case 5: if (mid) { link(left, top); link(bottom, right); } else { link(left, bottom); link(right, top); } break;
      case 10: if (mid) { link(left, bottom); link(right, top); } else { link(left, top); link(bottom, right); } break;
    }
  }
  // chain: start from the open ends, then the closed loops
  const used = new Set();
  const walk = (start) => {
    const out = [start]; used.add(start);
    let prev = -1, cur = start;
    for (;;) { const next = (nb.get(cur) || []).find((n) => n !== prev && !used.has(n)); if (next === undefined) { const first = (nb.get(cur) || []).includes(start) && out.length > 2; if (first) out.push(start); break; } used.add(next); out.push(next); prev = cur; cur = next; }
    return out;
  };
  const chains = [];
  for (const [e, l] of nb) if (l.length === 1 && !used.has(e)) chains.push(walk(e));
  for (const e of nb.keys()) if (!used.has(e)) chains.push(walk(e));
  for (const ch of chains) {
    const pts = simplify(ch.map((e) => pt.get(e)), 0.5);
    let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    if (len < 20) continue;
    const elev = Math.round(level * 100) / 100;
    lines.push({ type: "Feature", geometry: { type: "LineString", coordinates: pts.map(([x, y]) => lonlat(x, y).map(r7)) }, properties: { elevation_m: elev, index: elev % 5 === 0 } });
  }
}
// (only what's inside the box: the ground model's corners reach past it, as UTM's grid is turned a little from the meridians)
const inBox = (c) => c[0] >= W && c[0] <= E && c[1] >= S && c[1] <= N;
const kept = [];
for (const f of lines) {
  let run = [];
  const flush = () => { if (run.length > 1) kept.push({ ...f, geometry: { type: "LineString", coordinates: run } }); run = []; };
  for (const c of f.geometry.coordinates) { if (inBox(c)) run.push(c); else flush(); }
  flush();
}
fs.writeFileSync(path.join(DATA, "contours.geojson"), JSON.stringify({ type: "FeatureCollection", name: "contours", features: kept }));
console.log(`  contours: ${kept.length} lines from ${Math.ceil(lo)} to ${Math.floor(hi)} m`);
