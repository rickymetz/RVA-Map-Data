#!/usr/bin/env node
// Aerial photos of the map's box from the Virginia Base Mapping Program's 2025 flight, at RES meters a pixel (0.3 to 2):
//   node fetch/imagery.mjs           (RES=1 by default; RES=0.3 is the flight's full detail, about 100 tiles)
// -> downloads/imagery/vbmp2025_<row>_<col>.jpg, each with a .jgw world file and a .prj, so QGIS or GDAL opens them in
//    place (gdalbuildvrt imagery.vrt downloads/imagery/*.jpg makes them one layer).
// Not committed: VGIN asks for credit, and for permission before tracing features from its photos into a dataset like
// this one. Credit: Virginia Geographic Information Network (VGIN), VBMP 2025.
import fs from "node:fs";
import path from "node:path";
import { get, OUT, W, S, E, N } from "./lib.mjs";

const RES = Math.max(0.3, Math.min(2, +(process.env.RES || 1))), PX = 4000;
const SERVICE = "https://vginmaps.vdem.virginia.gov/arcgis/rest/services/VBMP_Imagery/VBMP2025_WGS/MapServer/export";
const dir = path.join(OUT, "imagery"); fs.mkdirSync(dir, { recursive: true });
const MX = 111320 * Math.cos((((S + N) / 2) * Math.PI) / 180), MY = 110950; // meters a degree, here
const dx = (PX * RES) / MX, dy = (PX * RES) / MY;
const prj = 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]';
let n = 0;
for (let r = 0, y1 = N; y1 > S; r++, y1 -= dy) for (let c = 0, x0 = W; x0 < E; c++, x0 += dx) {
  const x1 = Math.min(E, x0 + dx), y0 = Math.max(S, y1 - dy), w = Math.round(((x1 - x0) / dx) * PX), h = Math.round(((y1 - y0) / dy) * PX);
  const name = `vbmp2025_${r}_${c}`;
  if (!fs.existsSync(path.join(dir, name + ".jpg"))) {
    const img = await get(`${SERVICE}?bbox=${x0},${y0},${x1},${y1}&bboxSR=4326&imageSR=4326&size=${w},${h}&format=jpg&transparent=false&f=image`);
    fs.writeFileSync(path.join(dir, name + ".jpg"), img);
  }
  const sx = (x1 - x0) / w, sy = (y1 - y0) / h;
  fs.writeFileSync(path.join(dir, name + ".jgw"), [sx, 0, 0, -sy, x0 + sx / 2, y1 - sy / 2].join("\n") + "\n");
  fs.writeFileSync(path.join(dir, name + ".prj"), prj);
  process.stdout.write(`\r  tiles: ${++n}`);
}
console.log(`\n  -> downloads/imagery/: ${n} tiles at ${RES} m a pixel`);
