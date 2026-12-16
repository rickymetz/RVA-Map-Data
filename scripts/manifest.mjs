#!/usr/bin/env node
// data/manifest.json, brought up to date with the files: each layer's feature count and the fields it has (with how many
// features have each), keeping each layer's description and each field's. Run it after any script that changes a layer.
//   node scripts/manifest.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(DATA, "manifest.json"), m = JSON.parse(fs.readFileSync(file, "utf8"));

// what each layer and field is: kept from the manifest where it says, these where it doesn't
const ABOUT = {
  trees: "Street trees: the City of Richmond's live tree inventory, with the extra fields its older full inventory has for the same tree, and each tree's height measured from the City's 2025 lidar.",
  planting_sites: "Vacant planting sites and stumps in the City's tree inventory: where a street tree could go.",
  streetlights: "Streetlights: every record of the City's streetlight layer (its GPS survey, Dominion's and DPU's records, the LED program), each with the fields its source keeps.",
};
const FIELDS = {
  tree_id: "the City's tree ID", species: "botanical name", cultivar: "cultivar, where recorded", trunk_in: "trunk diameter at breast height, inches", trunks: "number of trunks",
  condition: "Excellent, Good, Fair, Poor, Dead, NewPlant", utilities_overhead: "wires overhead", address: "the address it's in front of", neighborhood: "the City's neighborhood",
  planning_district: "planning district", council_district: "council district", grow_space: "where it's planted (tree lawn, well, median...)", grow_space_ft: "the planting space's width, feet",
  location_type: "street, park or other public space", side: "front, side or rear of the address, or median", maintenance: "maintenance the inventory called for",
  hardscape_damage: "its roots have damaged the sidewalk or curb", clearance_needed: "what it needs pruning clear of", observed: "problems observed", fail_probability: "the risk assessment's probability of failure",
  defect: "the size of the part likely to fail", impact: "how often the area under it is used", risk_rating: "the risk assessment's rating", inventoried: "date inventoried", inspected: "date inspected",
  height_m: "height above the ground, meters, measured from the 2025 lidar (leaf-off)", height_source: "where the height comes from", lidar_points: "lidar returns in its crown that the height is from", height_confidence: "low: a young tree (trunk under 6 in) measured over 8 m, most likely a neighbor's crown or a structure over it",
  asset_id: "the City's asset ID", lamp_number: "the lamp's number", type: "Streetlight, Pedestrian, Alley, Floodlight...", fixture: "fixture (Cobrahead, Hanover, Granville, Shoebox...)", style: "style",
  lamp: "HPS, LED, Metal Halide...", watts: "lamp wattage", lumens: "light output, lumens", color_temp: "color temperature", manufacturer: "the fixture's maker", model: "the fixture's model",
  system: "the power system (DPU Electric, Dominion Metered...)", owner: "owner", installed_by: "who installed it", serviced_by: "who services it", status: "status (Existing, New, Active...)",
  installed: "date installed", shaded: "shielded", spread: "light distribution type", pole_material: "pole material", bracket: "bracket", bracket_length: "bracket length", base_color: "pole base color",
  on_bridge: "on a bridge", voltage: "voltage",
};
for (const f of fs.readdirSync(DATA).filter((f) => f.endsWith(".geojson")).sort()) {
  const name = f.replace(".geojson", ""), fc = JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
  const filled = {}; for (const ft of fc.features) for (const k of Object.keys(ft.properties || {})) filled[k] = (filled[k] || 0) + 1;
  const was = m.layers[name] || {}, fields = {};
  for (const k of Object.keys(filled)) fields[k] = { about: was.fields?.[k]?.about || (typeof was.fields?.[k] === "string" ? was.fields[k] : FIELDS[k] || ""), filled: filled[k] };
  m.layers[name] = { file: `data/${f}`, features: fc.features.length, about: ABOUT[name] || was.about || "", fields };
}
m.updated = new Date().toISOString().slice(0, 10);
fs.writeFileSync(file, JSON.stringify(m, null, 1));
for (const [k, v] of Object.entries(m.layers)) console.log(k.padEnd(18), v.features ?? "", Object.keys(v.fields || {}).length ? `${Object.keys(v.fields).length} fields` : "");
