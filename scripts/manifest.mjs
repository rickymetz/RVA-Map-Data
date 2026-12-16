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
  building_footprints: "Building footprints as the City draws them (VGIN's statewide layer, CC0), each with its height and lowest roof edge measured from the 2025 lidar.",
  addresses: "Address points (VGIN, CC0): every address, with its unit where it has one.",
  parcels: "Tax parcel outlines (VGIN, CC0; no owners), with the year built from the City's Year_of_Construction and the tree canopy from the Richmond Tree Plan (existing and possible canopy, and its change 2014-2025).",
  road_centerlines: "Road centerlines (VGIN's VBMP RCL, CC0): names, address ranges, posted speed, one-way, lanes, pavement width and VDOT's traffic counts (AADT) where it has them.",
  sidewalks: "Sidewalk centerlines with material (concrete, brick pavers, asphalt...) and width band (City of Richmond).",
  sidewalk_areas: "Sidewalk surfaces as polygons, with material, condition and install date (City of Richmond).",
  curb_ramps: "Curb ramps, with their detectable warning's type and color (City of Richmond).",
  signs: "Street signs from the City's 2021 inventory: MUTCD code, group (regulatory, parking, street name, warning...), post, condition, posted speed.",
  signalized_intersections: "Signalized intersections, each a multipoint of its signal poles, with mounting, status and install date (City of Richmond).",
  parking_rules: "On-street parking rules by block face: the restriction, its hours, residential permit district, pay-by-phone zone (City of Richmond).",
  parking_paystations: "Parking pay stations (City of Richmond).",
  parking_lots_city: "City-owned parking lots and decks, with spaces and rates (City of Richmond).",
  street_surfaces: "Paved and unpaved surfaces as polygons: roads, driveways, parking, sidewalks, medians, alleys (City of Richmond, 2023).",
  zoning: "Zoning districts (City of Richmond).",
  historic_districts_city: "City Old and Historic Districts (City of Richmond).",
  historic_sites_city: "City Old and Historic sites (City of Richmond).",
  national_register_districts: "National Register historic districts, as the City maps them.",
  flood_zones: "FEMA flood hazard areas, from the maps effective July 2025, as the City serves them.",
  census_tracts: "2020 census tracts (outlines as the City serves them). fetch/acs.mjs joins the American Community Survey onto them.",
  census_block_groups: "2020 census block groups.",
  census_blocks: "2020 census blocks with their redistricting counts: population by race and Hispanic origin, housing units, occupied and vacant.",
  bike_racks: "Public bike racks (City of Richmond).",
  bike_facilities: "Built bike lanes, buffered and protected lanes, and paths (City of Richmond).",
  trails: "Trails, existing and planned, from the City's trails plan.",
  parks: "Parks (City of Richmond).",
  trash_cans: "Public trash cans, and whether they're at a GRTC stop (City of Richmond).",
  civic_places: "Schools, libraries, police and fire stations, hospitals and community centers (City of Richmond).",
  contours: "Contour lines every meter, made here from the ground returns of the 2025 lidar (NAVD88 meters); every fifth is marked index.",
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
  roof_min_m: "the roof's lowest edge above the ground (10th percentile of its returns), meters", elevation_m: "the contour's height, NAVD88 meters", index: "every fifth meter",
  year_built: "year the main building was built (City of Richmond)", canopy_pct: "tree canopy over the parcel, percent", possible_canopy_pct: "more canopy the parcel has room for (grass and bare ground), percent",
  canopy_change_pct: "change in its canopy 2014-2025, percent of what it had", canopy_change_pts: "change in its canopy 2014-2025, percentage points", speed_mph: "posted speed", aadt: "VDOT's annual average daily traffic",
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
