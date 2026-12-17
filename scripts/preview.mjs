#!/usr/bin/env node
// preview.jpg, the picture at the top of the README, drawn from the layers in data/:
//   npx -y playwright@1 install chromium   (once, if you don't have it)
//   node scripts/preview.mjs
// The ground shaded from elevation.tif, the parks and the river, FEMA's flood zones, the paved surfaces, the brick
// sidewalks, the contours, the City's footprints colored by their lidar height, and the street trees sized by theirs.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { ROOT, DATA, W, S, E, N } from "./lib/arcgis.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = await import("playwright")); }

const WIDTH = 1600;
const MX = Math.cos((((S + N) / 2) * Math.PI) / 180) * 111320, MY = 110950;
const H = Math.round((WIDTH * ((N - S) * MY)) / ((E - W) * MX)); // true shape: about 1600 x 905
const px = (lon) => ((lon - W) / (E - W)) * WIDTH, py = (lat) => ((N - lat) / (N - S)) * H;
const load = (n) => JSON.parse(fs.readFileSync(path.join(DATA, `${n}.geojson`), "utf8")).features;

// each layer as flat pixel paths, small enough to hand to the page
const r1 = (v) => Math.round(v * 10) / 10;
const ring = (c) => c.flatMap(([x, y]) => [r1(px(x)), r1(py(y))]);
const polys = (fs_, pick = () => 0) => fs_.flatMap((f) => {
  const g = f.geometry, list = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  return list.map((p) => [pick(f.properties), p.map(ring)]);
});
const lines = (fs_, pick = () => 0) => fs_.flatMap((f) => {
  const g = f.geometry, list = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
  return list.map((l) => [pick(f.properties), ring(l)]);
});

// the ground: elevation.tif, one strip of Float32 rows from the north, its points spanning the box
const tif = fs.readFileSync(path.join(DATA, "elevation.tif"));
const ifd = tif.readUInt32LE(4), tag = {};
for (let i = 0; i < tif.readUInt16LE(ifd); i++) { const e = ifd + 2 + i * 12; tag[tif.readUInt16LE(e)] = tif.readUInt32LE(e + 8); }
const GW = tag[256], GH = tag[257];
const dem = new Float32Array(tif.buffer.slice(tif.byteOffset + tag[273], tif.byteOffset + tag[273] + GW * GH * 4));

const areas = load("areas");
const data = {
  W: WIDTH, H, GW, GH, dem: Buffer.from(dem.buffer).toString("base64"),
  parks: polys(areas.filter((f) => /park|pitch|cemetery/.test(f.properties.kind))),
  water: polys(areas.filter((f) => f.properties.kind === "water")),
  waterlines: lines(areas.filter((f) => f.properties.kind === "waterline"), (p) => p.width_m || 12),
  flood: polys(load("flood_zones").filter((f) => f.properties.zone === "AE")),
  surfaces: polys(load("street_surfaces"), (p) => ({ Sidewalk: 1, Median: 2, Ballast: 3 })[p.kind] || 0),
  contours: lines(load("contours"), (p) => (p.index ? 1 : 0)),
  pavers: lines(load("sidewalks").filter((f) => f.properties.material === "PAVER")),
  footprints: polys(load("building_footprints"), (p) => p.height_m ?? -1),
  trees: load("trees").filter((f) => f.properties.height_m).map((f) => [r1(px(f.geometry.coordinates[0])), r1(py(f.geometry.coordinates[1])), f.properties.height_m]),
  mpp: (E - W) * MX / WIDTH,
};

const page = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#efe9dd}canvas{display:block}</style><canvas id="c"></canvas>`;
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: WIDTH, height: H }, deviceScaleFactor: 2 });
await tab.setContent(page);
await tab.evaluate((d) => {
  const c = document.getElementById("c"), k = 2; c.width = d.W * k; c.height = d.H * k; c.style.width = d.W + "px"; c.style.height = d.H + "px";
  const g = c.getContext("2d"); g.scale(k, k);
  // the ground: hypsometric tint, lit from the northwest
  const raw = Uint8Array.from(atob(d.dem), (ch) => ch.charCodeAt(0)), z = new Float32Array(raw.buffer);
  let lo = Infinity, hi = -Infinity; for (const v of z) if (v > -50) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const img = new ImageData(d.GW, d.GH), cell = 5;
  const tint = [[0, [214, 222, 196]], [0.25, [232, 228, 200]], [0.55, [236, 222, 190]], [1, [226, 204, 172]]];
  for (let j = 0; j < d.GH; j++) for (let i = 0; i < d.GW; i++) {
    const at = (x, y) => z[Math.min(d.GH - 1, Math.max(0, y)) * d.GW + Math.min(d.GW - 1, Math.max(0, x))];
    const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * cell), dy = (at(i, j + 1) - at(i, j - 1)) / (2 * cell);
    const nx = -dx * 3, ny = dy * 3, len = Math.hypot(nx, ny, 1), shade = Math.max(0, (-nx * 0.5 + ny * 0.5 + 0.7) / len / 1.05);
    const t = (at(i, j) - lo) / (hi - lo); let col = tint[0][1];
    for (let s = 1; s < tint.length; s++) if (t <= tint[s][0]) { const [a, ca] = tint[s - 1], [b, cb] = tint[s], u = (t - a) / (b - a); col = ca.map((v, q) => v + (cb[q] - v) * u); break; }
    const o = (j * d.GW + i) * 4, m = 0.62 + 0.45 * shade;
    img.data[o] = col[0] * m; img.data[o + 1] = col[1] * m; img.data[o + 2] = col[2] * m; img.data[o + 3] = 255;
  }
  const off = new OffscreenCanvas(d.GW, d.GH); off.getContext("2d").putImageData(img, 0, 0);
  g.imageSmoothingQuality = "high"; g.drawImage(off, 0, 0, d.W, d.H);

  const poly = (list, style) => { for (const [v, rings] of list) { const f = style(v); if (!f) continue; g.beginPath(); for (const r of rings) { g.moveTo(r[0], r[1]); for (let q = 2; q < r.length; q += 2) g.lineTo(r[q], r[q + 1]); g.closePath(); } g.fillStyle = f; g.fill("evenodd"); } };
  const line = (list, style) => { for (const [v, l] of list) { const s = style(v); if (!s) continue; g.beginPath(); g.moveTo(l[0], l[1]); for (let q = 2; q < l.length; q += 2) g.lineTo(l[q], l[q + 1]); g.strokeStyle = s[0]; g.lineWidth = s[1]; g.stroke(); } };

  poly(d.parks, () => "rgba(150,186,120,0.55)");
  // flood zones: a blue wash with a fine hatch
  const hatch = new OffscreenCanvas(6, 6), hg = hatch.getContext("2d"); hg.strokeStyle = "rgba(40,110,190,0.45)"; hg.lineWidth = 1; hg.beginPath(); hg.moveTo(0, 6); hg.lineTo(6, 0); hg.stroke();
  const pat = g.createPattern(hatch, "repeat");
  poly(d.flood, () => "rgba(90,150,215,0.16)"); poly(d.flood, () => pat);
  line(d.waterlines, (w) => ["#7fa9cf", Math.max(1, w / d.mpp)]);
  poly(d.water, () => "#7fa9cf");
  poly(d.surfaces, (k) => ["rgba(250,248,242,0.9)", "rgba(255,255,255,0.95)", "rgba(170,190,150,0.8)", "rgba(150,140,130,0.7)"][k]);
  line(d.contours, (ix) => (ix ? ["rgba(120,80,40,0.55)", 0.8] : ["rgba(120,80,40,0.28)", 0.4]));
  line(d.pavers, () => ["#b5533c", 1.1]);
  // footprints by lidar height
  const ramp = [[0, [204, 198, 214]], [8, [150, 140, 175]], [20, [98, 82, 140]], [45, [58, 42, 100]], [130, [28, 16, 58]]];
  const hc = (h) => { if (h < 0) return "rgba(120,116,128,0.75)"; for (let s = 1; s < ramp.length; s++) if (h <= ramp[s][0]) { const [a, ca] = ramp[s - 1], [b, cb] = ramp[s], u = (h - a) / (b - a); return `rgb(${ca.map((v, q) => Math.round(v + (cb[q] - v) * u)).join(",")})`; } return "rgb(28,16,58)"; };
  poly(d.footprints, hc);
  // trees: a crown about a third as wide as the tree is tall
  for (const [x, y, h] of d.trees) { g.beginPath(); g.arc(x, y, Math.max(0.7, (h * 0.33) / d.mpp), 0, 7); g.fillStyle = "rgba(52,120,58,0.7)"; g.fill(); }

  // the legend, in a card at the lower right
  const L = { x: d.W - 318, y: d.H - 196, w: 300, h: 178 };
  g.fillStyle = "rgba(255,253,248,0.92)"; g.strokeStyle = "rgba(60,50,40,0.25)"; g.lineWidth = 1;
  g.beginPath(); g.roundRect(L.x, L.y, L.w, L.h, 8); g.fill(); g.stroke();
  g.fillStyle = "#2a2420"; g.font = "600 15px system-ui, sans-serif"; g.fillText("Central Richmond, Virginia", L.x + 14, L.y + 24);
  g.font = "12px system-ui, sans-serif"; g.fillStyle = "#5a5048"; g.fillText("RVA-Map-Data, 45 layers", L.x + 14, L.y + 41);
  let yy = L.y + 62;
  const row = (draw, text) => { draw(L.x + 14, yy - 8); g.fillStyle = "#2a2420"; g.font = "12px system-ui, sans-serif"; g.fillText(text, L.x + 44, yy + 2); yy += 19; };
  row((x, y) => { for (let s = 0; s < 5; s++) { g.fillStyle = hc([2, 8, 20, 45, 120][s]); g.fillRect(x + s * 5, y, 5, 12); } }, "buildings by lidar height, 2 to 130 m");
  row((x, y) => { for (const [dx, r] of [[4, 2], [12, 3.2], [21, 4.2]]) { g.beginPath(); g.arc(x + dx, y + 6, r, 0, 7); g.fillStyle = "rgba(52,120,58,0.75)"; g.fill(); } }, "street trees, sized by height");
  row((x, y) => { g.strokeStyle = "#b5533c"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 25, y + 6); g.stroke(); }, "brick sidewalks");
  row((x, y) => { g.strokeStyle = "rgba(120,80,40,0.7)"; g.lineWidth = 1; for (const o of [2, 6, 10]) { g.beginPath(); g.moveTo(x, y + o); g.bezierCurveTo(x + 8, y + o - 3, x + 16, y + o + 3, x + 25, y + o); g.stroke(); } }, "1 m contours from the 2025 lidar");
  row((x, y) => { g.fillStyle = "rgba(90,150,215,0.3)"; g.fillRect(x, y, 25, 12); g.fillStyle = pat; g.fillRect(x, y, 25, 12); }, "FEMA 100-year flood zone");
  row((x, y) => { g.fillStyle = "rgba(250,248,242,1)"; g.strokeStyle = "rgba(0,0,0,0.15)"; g.fillRect(x, y, 25, 12); g.strokeRect(x + 0.5, y + 0.5, 24, 11); }, "paved surfaces");
}, data);
await tab.screenshot({ path: path.join(ROOT, "preview.jpg"), type: "jpeg", quality: 72 });
await browser.close();
console.log(`preview.jpg: ${WIDTH} x ${H} at 2x, ${(fs.statSync(path.join(ROOT, "preview.jpg")).size / 1e6).toFixed(1)} MB`);
