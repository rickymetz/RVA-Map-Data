#!/usr/bin/env node
// The Census Bureau's American Community Survey (5-year) for each census tract in the box, joined onto
// data/census_tracts.geojson's outlines:
//   node fetch/acs.mjs               (YEAR=2024 by default; CENSUS_KEY=<key> if you have one, for more than a few runs a day)
// -> downloads/census_tracts_acs.geojson
// The variables are in VARS below; add any from api.census.gov/data/<year>/acs/acs5/variables.html. Public domain.
import fs from "node:fs";
import path from "node:path";
import { get, save, ROOT } from "./lib.mjs";

const YEAR = process.env.YEAR || "2024";
const VARS = {
  B01003_001E: "population", B01002_001E: "median_age", B19013_001E: "median_household_income", B25064_001E: "median_gross_rent",
  B25077_001E: "median_home_value", B25003_002E: "owner_occupied", B25003_003E: "renter_occupied", B08201_002E: "households_no_car",
  B08301_001E: "workers", B08301_010E: "commute_transit", B08301_018E: "commute_bike", B08301_019E: "commute_walk", B17001_002E: "below_poverty",
};
const key = process.env.CENSUS_KEY ? `&key=${process.env.CENSUS_KEY}` : "";
const rows = await get(`https://api.census.gov/data/${YEAR}/acs/acs5?get=NAME,${Object.keys(VARS).join(",")}&for=tract:*&in=state:51%20county:760${key}`, { type: "json" });
const [head, ...body] = rows, by = new Map();
for (const r of body) { const o = Object.fromEntries(head.map((h, i) => [h, r[i]])); by.set(`51760${o.tract}`, o); }
const tracts = JSON.parse(fs.readFileSync(path.join(ROOT, "data/census_tracts.geojson"), "utf8"));
let joined = 0;
for (const f of tracts.features) {
  const o = by.get(String(f.properties.geoid || "")); if (!o) continue; joined++;
  for (const [v, name] of Object.entries(VARS)) { const x = +o[v]; f.properties[name] = Number.isFinite(x) && x > -1e8 ? x : null; }
  f.properties.acs = `ACS ${YEAR} 5-year`;
}
save("census_tracts_acs.geojson", JSON.stringify(tracts));
console.log(`  ${joined} of ${tracts.features.length} tracts joined`);
