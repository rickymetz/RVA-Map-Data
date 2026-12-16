// What the fetch/ scripts share: where downloads go, the map's box, a download with retries, and reading a zip.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = path.join(ROOT, "downloads");
fs.mkdirSync(OUT, { recursive: true });
export const [W, S, E, N] = JSON.parse(fs.readFileSync(path.join(ROOT, "data/manifest.json"), "utf8")).bbox;
export const inBox = ([x, y]) => x >= W && x <= E && y >= S && y <= N;

export async function get(url, { tries = 4, type = "buffer" } = {}) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(600_000) });
      if (!r.ok) throw new Error(`${r.status} ${r.statusText} from ${url}`);
      return type === "json" ? r.json() : type === "text" ? r.text() : Buffer.from(await r.arrayBuffer());
    } catch (e) { if (k >= tries - 1) throw e; await new Promise((r) => setTimeout(r, 3000 * (k + 1))); }
  }
}
export const save = (name, data) => { const p = path.join(OUT, name); fs.writeFileSync(p, data); console.log(`  -> downloads/${name} (${(fs.statSync(p).size / 1e6).toFixed(1)} MB)`); return p; };

// a zip's files, by name: enough of the format for the zips these sources serve (stored or deflated, no zip64)
export function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not a zip");
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const files = {};
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), raw = buf.subarray(start, start + size);
    files[name] = method === 8 ? zlib.inflateRawSync(raw) : raw;
    p += 46 + nl + xl + cl;
  }
  return files;
}

// a CSV (GTFS's kind: quoted fields, commas, a header row) as objects
export function csv(text) {
  const rows = []; let row = [], f = "", q = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0]);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]])));
}
