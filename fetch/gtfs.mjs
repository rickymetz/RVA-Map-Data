#!/usr/bin/env node
// GRTC's transit schedule (GTFS), downloaded, with its stops and route shapes inside the map's box written as GeoJSON:
//   node fetch/gtfs.mjs              (or GTFS_URL=<a GTFS zip> node fetch/gtfs.mjs)
// -> downloads/grtc-gtfs.zip, downloads/grtc_stops.geojson, downloads/grtc_routes.geojson
//
// The feed comes from the Mobility Database's copy of GRTC's own feed (mdb-902), refreshed as GRTC publishes. If that
// can't be reached, it falls back to the copy of each file the state keeps on data.virginia.gov: uploaded in December 2024,
// but the feed in it is summer 2023's, so routes may have changed since. GRTC's feed isn't committed to the repo: its license hasn't been confirmed, so each person fetches their own.
import { get, save, unzip, csv, inBox } from "./lib.mjs";

const URL = process.env.GTFS_URL || "https://files.mobilitydatabase.org/mdb-902/latest.zip";
let files;
try {
  const zip = await get(URL); save("grtc-gtfs.zip", zip);
  files = Object.fromEntries(Object.entries(unzip(zip)).map(([k, v]) => [k.split("/").pop(), v.toString("utf8")]));
} catch (e) {
  console.log(`  couldn't get ${URL} (${e.message}); using data.virginia.gov's copy (a 2023 feed)`);
  files = {};
  for (const name of ["stops", "routes", "trips", "shapes", "feed_info"]) {
    const id = `${name.replace("_", "-")}-grtc-gtfs`, j = await get(`https://data.virginia.gov/api/3/action/package_show?id=${id}`, { type: "json" });
    const r = j.result.resources.at(-1); files[`${name}.txt`] = await get(r.url, { type: "text" });
  }
}
const stops = csv(files["stops.txt"]), routes = new Map(csv(files["routes.txt"]).map((r) => [r.route_id, r])), trips = csv(files["trips.txt"]);
const feed = files["feed_info.txt"] ? csv(files["feed_info.txt"])[0] : {};
const out = stops.map((s) => ({ type: "Feature", geometry: { type: "Point", coordinates: [+s.stop_lon, +s.stop_lat] }, properties: { stop_id: s.stop_id, code: s.stop_code || undefined, name: s.stop_name, wheelchair: s.wheelchair_boarding || undefined, parent: s.parent_station || undefined } })).filter((f) => inBox(f.geometry.coordinates));
save("grtc_stops.geojson", JSON.stringify({ type: "FeatureCollection", name: "grtc_stops", feed_version: feed.feed_version, feed_start: feed.feed_start_date, feed_end: feed.feed_end_date, features: out }));
// a route's shapes: each distinct shape its trips run, kept where it crosses the box
const shapeRoute = new Map(); for (const t of trips) if (t.shape_id && !shapeRoute.has(t.shape_id)) shapeRoute.set(t.shape_id, t.route_id);
const pts = new Map(); for (const p of csv(files["shapes.txt"] || "")) { let l = pts.get(p.shape_id); if (!l) pts.set(p.shape_id, (l = [])); l.push([+p.shape_pt_sequence, +p.shape_pt_lon, +p.shape_pt_lat]); }
const lines = [];
for (const [id, l] of pts) {
  const c = l.sort((a, b) => a[0] - b[0]).map(([, x, y]) => [x, y]); if (!c.some(inBox)) continue;
  const r = routes.get(shapeRoute.get(id)) || {};
  lines.push({ type: "Feature", geometry: { type: "LineString", coordinates: c }, properties: { shape_id: id, route_id: r.route_id, route: r.route_short_name, name: r.route_long_name, color: r.route_color ? "#" + r.route_color : undefined } });
}
save("grtc_routes.geojson", JSON.stringify({ type: "FeatureCollection", name: "grtc_routes", features: lines }));
console.log(`${out.length} stops and ${lines.length} route shapes in the box; feed ${feed.feed_version || ""} ${feed.feed_start_date || ""}–${feed.feed_end_date || ""}`);
