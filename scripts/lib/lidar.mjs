// The City of Richmond's 2025 lidar, as COPC tiles on NOAA's public S3 (CC0), read by HTTP range requests; and the
// projection it's in, UTM zone 18 north (NAD83), both ways.
import { Copc } from "copc";

export const BUCKET = "https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com", PREFIX = "laz/geoid18/14835/2025";

const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2), lon0 = (-75 * Math.PI) / 180;
// longitude and latitude to UTM 18N: the usual series, good to centimeters
export function utm(lon, lat) {
  const φ = (lat * Math.PI) / 180, λ = (lon * Math.PI) / 180, N = a / Math.sqrt(1 - e2 * Math.sin(φ) ** 2), T = Math.tan(φ) ** 2, C = ep2 * Math.cos(φ) ** 2, A = Math.cos(φ) * (λ - lon0);
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * φ - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * φ) + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * φ) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * φ));
  const x = k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5) / 120) + 500000;
  const y = k0 * (M + N * Math.tan(φ) * (A ** 2 / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6) / 720));
  return [x, y];
}
// and back
export function lonlat(x, y) {
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)), M = y / k0, μ = M / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const φ1 = μ + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * μ) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * μ) + ((151 * e1 ** 3) / 96) * Math.sin(6 * μ) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * μ);
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(φ1) ** 2), T1 = Math.tan(φ1) ** 2, C1 = ep2 * Math.cos(φ1) ** 2, R1 = (a * (1 - e2)) / (1 - e2 * Math.sin(φ1) ** 2) ** 1.5, D = (x - 500000) / (N1 * k0);
  const φ = φ1 - ((N1 * Math.tan(φ1)) / R1) * (D ** 2 / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4) / 24 + ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6) / 720);
  const λ = lon0 + (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5) / 120) / Math.cos(φ1);
  return [(λ * 180) / Math.PI, (φ * 180) / Math.PI];
}

export const pool = async (list, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } })); };

// the flight's tiles that overlap a UTM box, from their headers
export async function tilesOver(X0, Y0, X1, Y1) {
  let keys = [], tok = null;
  do {
    const t = await (await fetch(`${BUCKET}/?list-type=2&prefix=${PREFIX}&max-keys=1000${tok ? "&continuation-token=" + encodeURIComponent(tok) : ""}`)).text();
    keys.push(...[...t.matchAll(/<Key>([^<]*\.copc\.laz)<\/Key>/g)].map((m) => m[1]));
    tok = t.match(/<NextContinuationToken>([^<]*)</)?.[1];
  } while (tok);
  const tiles = [];
  await pool(keys, 24, async (k) => {
    const b = Buffer.from(await (await fetch(`${BUCKET}/${k}`, { headers: { range: "bytes=0-374" } })).arrayBuffer());
    const [maxX, minX, maxY, minY] = [179, 187, 195, 203].map((o) => b.readDoubleLE(o));
    if (maxX > X0 && minX < X1 && maxY > Y0 && minY < Y1) tiles.push(k);
  });
  return { all: keys.length, tiles };
}

// every point in the first `levels` levels of a tile's octree, handed to visit(x, y, z, classification)
export async function readTile(key, levels, visit) {
  const url = `${BUCKET}/${key}`;
  const get = async (b, e) => { for (let n = 0; ; n++) { try { const r = await fetch(url, { headers: { range: `bytes=${b}-${e - 1}` } }); if (!r.ok) throw new Error(r.status); return new Uint8Array(await r.arrayBuffer()); } catch (err) { if (n >= 4) throw err; await new Promise((r) => setTimeout(r, 2000 * (n + 1))); } } };
  const copc = await Copc.create(get);
  const { nodes } = await Copc.loadHierarchyPage(get, copc.info.rootHierarchyPage);
  for (const [k, node] of Object.entries(nodes)) {
    if (+k.split("-")[0] >= levels || !node.pointCount) continue;
    const v = await Copc.loadPointDataView(get, copc, node);
    const gx = v.getter("X"), gy = v.getter("Y"), gz = v.getter("Z"), gc = v.getter("Classification");
    for (let i = 0; i < v.pointCount; i++) visit(gx(i), gy(i), gz(i), gc(i));
  }
}
