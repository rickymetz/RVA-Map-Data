#!/usr/bin/env node
// Each street tree's height, measured from the City of Richmond's 2025 lidar, added to data/trees.geojson:
//   npm install && node scripts/tree-heights.mjs        (behind a proxy, Node's own fetch needs NODE_USE_ENV_PROXY=1)
//
// The lidar: Sanborn for the City of Richmond, flown 2025-02-14 (leaf-off), about 31 points a square meter, classified,
// on NOAA's public S3 under CC0, as COPC tiles read by HTTP range requests. LEVELS of each tile's octree are read (2 by
// default: its two coarsest, about 5 points a square meter; 3 reads about four times as much for denser crowns).
// For each tree: the points that aren't ground, building, water, wire, bridge or noise within its crown's reach of the
// trunk (2.5 m for a sapling, up to 5 m for an old tree, by its trunk), and the ground points within 8 m. Its height is
// the crown's 98th percentile less the ground's median. Leaf-off, a small tree's bare crown returns few points: a tree
// with fewer than 4, or under 1.5 m, gets no height. A street light or a pole right beside a small tree can stand in for
// it; the trunk's size is beside the height to judge by.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Copc } from "copc";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "data/trees.geojson");
const LEVELS = +(process.env.LEVELS || 2);
const BUCKET = "https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com", PREFIX = "laz/geoid18/14835/2025";

// longitude and latitude to UTM zone 18 north (NAD83 / GRS80), the lidar's frame: the usual series, good to centimeters
function utm(lon, lat) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2), lon0 = (-75 * Math.PI) / 180;
  const φ = (lat * Math.PI) / 180, λ = (lon * Math.PI) / 180, N = a / Math.sqrt(1 - e2 * Math.sin(φ) ** 2), T = Math.tan(φ) ** 2, C = ep2 * Math.cos(φ) ** 2, A = Math.cos(φ) * (λ - lon0);
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * φ - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * φ) + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * φ) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * φ));
  const x = k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5) / 120) + 500000;
  const y = k0 * (M + N * Math.tan(φ) * (A ** 2 / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6) / 720));
  return [x, y];
}

const fc = JSON.parse(fs.readFileSync(FILE, "utf8"));
const G = 10, grid = new Map();
const T = fc.features.map((f, i) => {
  const [x, y] = utm(...f.geometry.coordinates), dbh = f.properties.trunk_in || 6;
  const r = Math.max(2.5, Math.min(5, 1.5 + 0.08 * dbh));
  for (let gx = Math.floor((x - 8) / G); gx <= Math.floor((x + 8) / G); gx++) for (let gy = Math.floor((y - 8) / G); gy <= Math.floor((y + 8) / G); gy++) { const k = gx + "," + gy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  return { x, y, r, crown: [], ground: [] };
});
const X0 = Math.min(...T.map((t) => t.x)) - 10, X1 = Math.max(...T.map((t) => t.x)) + 10, Y0 = Math.min(...T.map((t) => t.y)) - 10, Y1 = Math.max(...T.map((t) => t.y)) + 10;

// the tiles over the trees, from their headers
let keys = [], tok = null;
do {
  const t = await (await fetch(`${BUCKET}/?list-type=2&prefix=${PREFIX}&max-keys=1000${tok ? "&continuation-token=" + encodeURIComponent(tok) : ""}`)).text();
  keys.push(...[...t.matchAll(/<Key>([^<]*\.copc\.laz)<\/Key>/g)].map((m) => m[1]));
  tok = t.match(/<NextContinuationToken>([^<]*)</)?.[1];
} while (tok);
const pool = async (list, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(list[k]); } })); };
const tiles = [];
await pool(keys, 24, async (k) => {
  const b = Buffer.from(await (await fetch(`${BUCKET}/${k}`, { headers: { range: "bytes=0-374" } })).arrayBuffer());
  const [maxX, minX, maxY, minY] = [179, 187, 195, 203].map((o) => b.readDoubleLE(o));
  if (maxX > X0 && minX < X1 && maxY > Y0 && minY < Y1) tiles.push(k);
});
console.log(`${keys.length} tiles in the flight, ${tiles.length} under the trees; reading ${LEVELS} levels of each`);

// not a crown: ground (2), building (6), low noise (7), water (9), wires and towers (13-16), bridge deck (17), high noise (18)
const NOT = new Set([2, 6, 7, 9, 13, 14, 15, 16, 17, 18]);
const classes = {};
let done = 0, kept = 0;
await pool(tiles, 6, async (k) => {
  const url = `${BUCKET}/${k}`;
  const get = async (b, e) => { for (let n = 0; ; n++) { try { const r = await fetch(url, { headers: { range: `bytes=${b}-${e - 1}` } }); if (!r.ok) throw new Error(r.status); return new Uint8Array(await r.arrayBuffer()); } catch (err) { if (n >= 4) throw err; await new Promise((r) => setTimeout(r, 2000 * (n + 1))); } } };
  const copc = await Copc.create(get);
  const { nodes } = await Copc.loadHierarchyPage(get, copc.info.rootHierarchyPage);
  for (const [key, node] of Object.entries(nodes)) {
    if (+key.split("-")[0] >= LEVELS || !node.pointCount) continue;
    const v = await Copc.loadPointDataView(get, copc, node);
    const gx = v.getter("X"), gy = v.getter("Y"), gz = v.getter("Z"), gc = v.getter("Classification");
    for (let i = 0; i < v.pointCount; i++) {
      const x = gx(i), y = gy(i), list = grid.get(Math.floor(x / G) + "," + Math.floor(y / G)); if (!list) continue;
      const c = gc(i); classes[c] = (classes[c] || 0) + 1;
      if (c !== 2 && NOT.has(c)) continue;
      for (const ti of list) {
        const t = T[ti], d = Math.hypot(x - t.x, y - t.y);
        if (c === 2) { if (d < 8 && t.ground.length < 300) { t.ground.push(gz(i)); kept++; } }
        else if (d < t.r) { t.crown.push(gz(i)); kept++; }
      }
    }
  }
  process.stdout.write(`\r  tiles read: ${++done}/${tiles.length}, ${kept} points kept`);
});
console.log(`\n  classes seen near the trees: ${JSON.stringify(classes)}`);

const q = (a, p) => { const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
let measured = 0;
fc.features.forEach((f, i) => {
  const t = T[i], p = f.properties;
  delete p.height_m; delete p.height_source; delete p.lidar_points; delete p.height_confidence;
  if (t.crown.length < 4 || t.ground.length < 3) return;
  const h = q(t.crown, 0.98) - q(t.ground, 0.5);
  if (h < 1.5 || h > 45) return;
  p.height_m = Math.round(h * 10) / 10; p.height_source = "lidar 2025 (leaf-off)"; p.lidar_points = t.crown.length;
  // (a young tree, trunk under 6 in, measured over 8 m: most likely a bigger neighbor's crown, a light or a roof edge over
  // it, as its own bare crown returns few points; kept, and marked)
  if ((p.trunk_in || 0) < 6 && h > 8) p.height_confidence = "low";
  measured++;
});
fs.writeFileSync(FILE, JSON.stringify(fc));
const hs = fc.features.map((f) => f.properties.height_m).filter((h) => h != null);
console.log(`${measured} of ${fc.features.length} trees measured; median ${q(hs, 0.5).toFixed(1)} m, 90th percentile ${q(hs, 0.9).toFixed(1)} m, tallest ${Math.max(...hs).toFixed(1)} m`);
