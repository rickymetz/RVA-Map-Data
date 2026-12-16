#!/usr/bin/env node
// The James River at Richmond: the USGS gauge 02037500's water level and flow, every 15 minutes, for the last DAYS days:
//   node fetch/gauge.mjs             (DAYS=30 by default)
// -> downloads/james_river_gauge.json   {site, name, lon, lat, series: {gage_height_ft: [[time, value]...], discharge_cfs: [...]}}
// The USGS's data is public domain.
import { get, save } from "./lib.mjs";

const DAYS = +(process.env.DAYS || 30), SITE = "02037500";
const j = await get(`https://waterservices.usgs.gov/nwis/iv/?sites=${SITE}&parameterCodes=00060,00065&period=P${DAYS}D&format=json`, { type: "json" });
const ts = j.value.timeSeries, info = ts[0]?.sourceInfo || {};
const names = { "00060": "discharge_cfs", "00065": "gage_height_ft" }, series = {};
for (const t of ts) series[names[t.variable.variableCode[0].value]] = t.values[0].value.map((v) => [v.dateTime, +v.value]);
save("james_river_gauge.json", JSON.stringify({ site: SITE, name: info.siteName, lon: info.geoLocation?.geogLocation?.longitude, lat: info.geoLocation?.geogLocation?.latitude, series }));
for (const [k, v] of Object.entries(series)) console.log(`  ${k}: ${v.length} readings, latest ${v.at(-1)?.join(" ")}`);
