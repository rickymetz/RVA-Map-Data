#!/usr/bin/env node
// The City of Richmond's own layers, fetched with their full records: street trees, vacant planting sites and
// streetlights, inside the map's bounding box, written to data/trees.geojson, data/planting_sites.geojson and
// data/streetlights.geojson.
//
//   node scripts/city.mjs             (downloads are kept in .cache/, so a rerun only rebuilds; delete it to refetch)
//
// Trees: the City's live inventory (Tree_Inventory_Public_View: species, trunk, condition, address...), with the extra
// fields its older full inventory (Trees_Citywide, last edited 2022) has for the same tree, joined on the tree's ID: grow
// space, maintenance, risk. A tree's measured height is added after by scripts/tree-heights.mjs, which keeps it on a rerun.
// Streetlights: every record of the City's streetlight layer, which merges its GPS survey, Dominion's and DPU's records
// and the LED program, so each light has the fields its source keeps.
// Left out of both: staff and inspectors' names, work orders and job numbers, free-text comments, GPS receiver details,
// and the electric circuits. The City's utility-pole survey is no longer published; data/utility_poles.geojson is the
// copy taken on 2026-12-10.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data"), CACHE = path.join(ROOT, ".cache");
fs.mkdirSync(CACHE, { recursive: true });
const manifest = JSON.parse(fs.readFileSync(path.join(DATA, "manifest.json"), "utf8"));
const [W, S, E, N] = manifest.bbox;
const BASE = "https://services1.arcgis.com/k3vhq11XkBNeeOfM/ArcGIS/rest/services";

// a layer's every record in the box, 2000 at a time, cached
async function layer(service, fields = "*") {
  const all = [];
  for (let off = 0; ; off += 2000) {
    const file = path.join(CACHE, `${service.replace(/\W+/g, "_")}_${off}.json`);
    let j;
    if (fs.existsSync(file)) j = JSON.parse(fs.readFileSync(file, "utf8"));
    else {
      const url = `${BASE}/${service}/query?where=1%3D1&geometry=${W},${S},${E},${N}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outSR=4326&outFields=${fields}&orderByFields=OBJECTID&resultOffset=${off}&resultRecordCount=2000&f=geojson`;
      for (let k = 0; ; k++) {
        try { const r = await fetch(url, { signal: AbortSignal.timeout(120_000) }); if (!r.ok) throw new Error(`${r.status}`); j = await r.json(); if (j.error) throw new Error(JSON.stringify(j.error)); break; }
        catch (e) { if (k >= 4) throw e; await new Promise((r) => setTimeout(r, 3000 * (k + 1))); }
      }
      fs.writeFileSync(file, JSON.stringify(j));
    }
    all.push(...(j.features || []));
    process.stdout.write(`\r  ${service}: ${all.length}`);
    if (!(j.features || []).length || !j.properties?.exceededTransferLimit) break;
  }
  console.log();
  return all;
}

const r7 = (v) => Math.round(v * 1e7) / 1e7;
const blank = (v) => v == null || (typeof v === "string" && /^\s*(|<null>|none|unknown|n\/a|unk)\s*$/i.test(v));
const str = (v) => (blank(v) ? undefined : String(v).trim());
const num = (v) => (v == null || v === "" || !Number.isFinite(+v) || +v === 0 ? undefined : +v);
const date = (v) => (v == null || !Number.isFinite(+v) || +v <= 0 ? undefined : new Date(+v).toISOString().slice(0, 10));
const yn = (v) => (/^y/i.test(v || "") ? true : /^n/i.test(v || "") ? false : undefined);
const clean = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; };
const point = (f) => ({ type: "Point", coordinates: f.geometry.coordinates.slice(0, 2).map(r7) });

/* ------------------------------------------------------------ trees */
const live = await layer("Tree_Inventory_Public_View/FeatureServer/0");
const old = await layer("Trees_Citywide/FeatureServer/0", "OBJECTID,AssetID,ID,Side,GROWSPACE,SPACESIZE,LOCTYPE,MT,MT2,HDSCAPEDAM,KLIR,OBSERVE,PROBFAIL,DEFECT,IMPACT,RATING,Inv_Date,INSPECT_DT");
const byId = new Map();
for (const f of old) { const p = f.properties, id = str(p.AssetID) || (p.ID ? String(p.ID) : undefined); if (id) byId.set(id, p); }
// (heights already measured, kept: scripts/tree-heights.mjs adds them)
const measured = new Map();
try { for (const f of JSON.parse(fs.readFileSync(path.join(DATA, "trees.geojson"), "utf8")).features) if (f.properties.tree_id && f.properties.height_m != null) measured.set(f.properties.tree_id, f.properties); } catch {}
const SITE = /vacant|stump|planting site|no tree/i;
const trees = [], sites = [];
for (const f of live) {
  if (!f.geometry) continue;
  const p = f.properties, id = str(p.TreeID), o = (id && byId.get(id)) || {}, m = measured.get(id) || {};
  const props = clean({
    tree_id: id, species: str(p.SPP), cultivar: str(p.CULTIVAR), trunk_in: num(p.DBH), trunks: num(p.TRUNKS), condition: str(p.COND),
    utilities_overhead: yn(p.UTILITIES), address: str(p.AddrLabl), neighborhood: str(p.AREA), planning_district: str(p.P_DIST), council_district: str(p.C_DIST),
    grow_space: str(o.GROWSPACE), grow_space_ft: num(o.SPACESIZE), location_type: str(o.LOCTYPE), side: str(o.Side),
    maintenance: [str(o.MT), str(o.MT2)].filter(Boolean).join("; ") || undefined, hardscape_damage: yn(o.HDSCAPEDAM), clearance_needed: str(o.KLIR),
    observed: str(o.OBSERVE), fail_probability: str(o.PROBFAIL), defect: str(o.DEFECT), impact: str(o.IMPACT), risk_rating: num(o.RATING),
    inventoried: date(o.Inv_Date), inspected: date(o.INSPECT_DT),
    height_m: m.height_m, height_source: m.height_source, lidar_points: m.lidar_points, height_confidence: m.height_confidence,
  });
  // (a vacant site or a stump, by its species or its condition's code: VSS, VSM, VSL a vacant site small, medium, large)
  (SITE.test(props.species || "") || /^(stump|vs[sml])$/i.test(props.condition || "") ? sites : trees).push({ type: "Feature", geometry: point(f), properties: props });
}

/* ------------------------------------------------------ streetlights */
const LAMP = { "high pressure sodium": "HPS", hps: "HPS", metalhalide: "Metal Halide", "metal halide": "Metal Halide", mh: "Metal Halide", led: "LED", "mercury vapor": "Mercury Vapor", incandescent: "Incandescent" };
const lights = (await layer("Streetlights/FeatureServer/21")).filter((f) => f.geometry).map((f) => {
  const p = f.properties, src = str(p.LightSource);
  const fixture = str(p.FixtureType) || (/^(Cobrahead|Shoebox)$/i.test(p.LuminaireManufacturer || "") ? str(p.LuminaireManufacturer) : undefined) || str(p.FIXTURE_ST);
  return { type: "Feature", geometry: point(f), properties: clean({
    asset_id: str(p.AssetID), lamp_number: str(p.LampNumber), type: str(p.LuminaireType) || str(p.Type), fixture, style: str(p.STYLE),
    lamp: src ? LAMP[src.toLowerCase()] || src : undefined, watts: num(p.Wattage) || num(p.LampWattage) || num(p.WATTS), lumens: num(p.LUMENS), color_temp: str(p.COLOR_TEMP),
    manufacturer: str(p.Manufacturer) || (/^(Cobrahead|Shoebox)$/i.test(p.LuminaireManufacturer || "") ? undefined : str(p.LuminaireManufacturer)), model: str(p.Model),
    system: str(p.System), owner: str(p.OWNER), installed_by: str(p.InstalledBy), serviced_by: str(p.ServicedBy),
    status: str(p.LuminaireStatus) || str(p.LifeCycleStatus), installed: date(p.InstallDate), shaded: yn(p.Shaded), spread: num(p.IlluminationSpread),
    pole_material: str(p.MATERIAL_C), bracket: str(p.BRACKET_CD), bracket_length: str(p.BRACKET_LN), base_color: str(p.BASE_COLOR), on_bridge: yn(p.BRIDGE_IND),
    voltage: num(p.ManufacturerVoltage), council_district: num(p.CouncilJoin) ? String(p.CouncilJoin) : undefined,
  }) };
});

const write = (name, features) => fs.writeFileSync(path.join(DATA, `${name}.geojson`), JSON.stringify({ type: "FeatureCollection", name, features }));
write("trees", trees); write("planting_sites", sites); write("streetlights", lights);
const fields = (fs_) => { const c = {}; for (const f of fs_) for (const k of Object.keys(f.properties)) c[k] = (c[k] || 0) + 1; return c; };
console.log(`trees ${trees.length} (${byId.size} older records, ${trees.filter((t) => t.properties.grow_space).length} joined), planting sites ${sites.length}, streetlights ${lights.length}`);
console.log("tree fields filled:", JSON.stringify(fields(trees)));
console.log("light fields filled:", JSON.stringify(fields(lights)));
