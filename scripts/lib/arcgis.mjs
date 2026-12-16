// Fetching an ArcGIS REST layer's every record inside the map's bounding box, as GeoJSON, with its coded values decoded.
// Each page of 2000 is kept in .cache/, so a rerun only rebuilds; delete a layer's files there to refetch it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DATA = path.join(ROOT, "data"), CACHE = path.join(ROOT, ".cache");
fs.mkdirSync(CACHE, { recursive: true });
export const manifest = JSON.parse(fs.readFileSync(path.join(DATA, "manifest.json"), "utf8"));
export const [W, S, E, N] = manifest.bbox;

export const CITY = "https://services1.arcgis.com/k3vhq11XkBNeeOfM/ArcGIS/rest/services";
export const VGIN = "https://vginmaps.vdem.virginia.gov/arcgis/rest/services/VA_Base_Layers";

async function getJSON(url) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (!r.ok) throw new Error(`${r.status}`);
      const j = await r.json();
      if (j.error) throw new Error(JSON.stringify(j.error));
      return j;
    } catch (e) { if (k >= 4) throw e; await new Promise((r) => setTimeout(r, 3000 * (k + 1))); }
  }
}
const cached = async (file, url) => {
  const p = path.join(CACHE, file);
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf8"));
  const j = await getJSON(url); fs.writeFileSync(p, JSON.stringify(j)); return j;
};

// a layer's description: its fields, coded-value domains and subtypes
export async function info(service, base = CITY) {
  return cached(`${(base === VGIN ? "vgin_" : "") + service.replace(/\W+/g, "_")}_info.json`, `${base}/${service}?f=json`);
}

// every record in the box, its coded values (domains and subtypes) turned into their names
export async function layer(service, { base = CITY, fields = "*", where = "1=1" } = {}) {
  const m = await info(service, base);
  const oid = m.objectIdField || (m.fields || []).find((f) => f.type === "esriFieldTypeOID")?.name || "OBJECTID";
  const page = Math.min(2000, m.maxRecordCount || 2000);
  const tag = (base === VGIN ? "vgin_" : "") + service.replace(/\W+/g, "_") + (where === "1=1" ? "" : "_" + where.replace(/\W+/g, "_"));
  const all = [];
  for (let off = 0; ; off += page) {
    const url = `${base}/${service}/query?where=${encodeURIComponent(where)}&geometry=${W},${S},${E},${N}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outSR=4326&outFields=${fields}&orderByFields=${oid}&resultOffset=${off}&resultRecordCount=${page}&geometryPrecision=7&f=geojson`;
    const j = await cached(`${tag}_${off}.json`, url);
    all.push(...(j.features || []));
    process.stdout.write(`\r  ${service}: ${all.length}`);
    if (!(j.features || []).length || !(j.properties?.exceededTransferLimit || j.exceededTransferLimit)) break;
  }
  console.log();
  // coded values
  const dom = {};
  for (const f of m.fields || []) if (f.domain?.type === "codedValue") dom[f.name] = new Map(f.domain.codedValues.map((c) => [c.code, c.name]));
  const days = new Set((m.fields || []).filter((f) => f.type === "esriFieldTypeDate").map((f) => f.name));
  const sub = m.typeIdField && m.types?.length ? new Map(m.types.map((t) => [t.id, t])) : null;
  for (const f of all) {
    const p = f.properties || (f.properties = {});
    const t = sub?.get(p[m.typeIdField]);
    for (const k of Object.keys(p)) {
      const d = t?.domains?.[k]?.codedValues ? new Map(t.domains[k].codedValues.map((c) => [c.code, c.name])) : dom[k];
      if (d && d.has(p[k])) p[k] = d.get(p[k]);
      else if (days.has(k)) p[k] = date(p[k]);
    }
    if (t) p[m.typeIdField] = t.name;
  }
  return all.filter((f) => f.geometry);
}

/* ---------------------------------------------------------------- tidying a record */
export const blank = (v) => v == null || (typeof v === "string" && /^\s*(|<null>|null|none|unknown|n\/a|unk|0000\/00\/00)\s*$/i.test(v));
export const str = (v) => (blank(v) ? undefined : String(v).trim());
export const num = (v) => (v == null || v === "" || !Number.isFinite(+v) || +v === 0 ? undefined : +v);
export const date = (v) => (v == null || !Number.isFinite(+v) || +v <= 0 ? undefined : new Date(+v).toISOString().slice(0, 10));
export const yn = (v) => (v === true || v === 1 || /^(y|t|1)/i.test(v ?? "") ? true : v === false || v === 0 || /^(n|f|0)/i.test(v ?? "") ? false : undefined);
export const clean = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === "") delete o[k]; return o; };
const r7 = (v) => Math.round(v * 1e7) / 1e7;
const round = (c) => (typeof c[0] === "number" ? [r7(c[0]), r7(c[1])] : c.map(round));
export const geom = (g) => ({ type: g.type, coordinates: round(g.coordinates) });

// the fields no one reading a map needs, and the ones naming City staff: left out of every layer
export const STAFF = /^(objectid(_\d+)?|fid|globalid|gis_id|ogc_fid|shape_?_?(area|length|leng)(_\d+)?|created_?by|created_?date|creat(or|ion_?date|ionda)|edit(_?by|_?date|or(_1)?|date)|last_?editor|inspection_?by|inspecti_1|inspection)$/i;
export const snake = (k) => k.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/\W+/g, "_").toLowerCase();

// a record's fields as given, less STAFF and blanks, named in snake case (its dates are already days, from layer())
export function tidy(f, { drop = [], rename = {} } = {}) {
  const p = f.properties, o = {};
  for (const [k, v] of Object.entries(p)) {
    if (STAFF.test(k) || drop.includes(k)) continue;
    const name = rename[k] || snake(k);
    o[name] = typeof v === "string" ? str(v) : v ?? undefined;
  }
  return clean(o);
}

export function write(name, features) {
  fs.writeFileSync(path.join(DATA, `${name}.geojson`), JSON.stringify({ type: "FeatureCollection", name, features }));
  console.log(`  -> data/${name}.geojson: ${features.length}`);
}
export const feature = (f, properties) => ({ type: "Feature", geometry: geom(f.geometry), properties });
