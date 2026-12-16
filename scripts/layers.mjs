#!/usr/bin/env node
// The state's and the City's other public layers inside the map's box, each written to data/<name>.geojson:
//   node scripts/layers.mjs            (all of them)
//   node scripts/layers.mjs signs parcels    (just these)
//
// Where the state's Virginia Geographic Information Network (VGIN) republishes a City layer under CC0, its copy is used:
// building footprints, address points, parcels and road centerlines. The rest are the City of Richmond's own ArcGIS
// layers. Left out of every layer: City staff's names, edit history, internal IDs; on parcels, owners and their mailing
// addresses (VGIN's parcels carry none); notes and comments fields written by staff, where they're free text.
// The footprints' heights are measured after, from the 2025 lidar, by scripts/lidar.mjs, which keeps them on a rerun.
import fs from "node:fs";
import path from "node:path";
import { layer, tidy, feature, write, str, num, clean, VGIN, DATA } from "./lib/arcgis.mjs";

const only = new Set(process.argv.slice(2));
const want = (n) => !only.size || only.has(n);
const keep = (name) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, `${name}.geojson`), "utf8")).features; } catch { return []; } };
const simple = async (name, service, opts = {}, extra = () => ({})) => {
  if (!want(name)) return;
  const fs_ = await layer(service, opts);
  write(name, fs_.map((f) => feature(f, clean({ ...tidy(f, opts), ...extra(f.properties) }))));
};

/* ---------------------------------------------------------------- VGIN (CC0) */
if (want("building_footprints")) {
  const was = new Map(keep("building_footprints").filter((f) => f.properties.height_m != null).map((f) => [f.properties.footprint_id, f.properties]));
  const fs_ = await layer("VA_Building_Footprints/FeatureServer/0", { base: VGIN });
  write("building_footprints", fs_.map((f) => {
    const p = f.properties, id = str(p.SOURCEFEATUREID) || String(p.OBJECTID), m = was.get(id) || {};
    return feature(f, clean({
      footprint_id: id, building_class: str(p.BUILDINGCLASS), feature_code: str(p.FEATURECODE), stories: num(p.NUMSTORIES), height_ft_vgin: num(p.BLDGHEIGHT),
      municipality: str(p.MUNICIPALITY), updated: p.LASTUPDATE || undefined,
      height_m: m.height_m, roof_min_m: m.roof_min_m, height_source: m.height_source, lidar_points: m.lidar_points,
    }));
  }));
}
await simple("addresses", "VA_Address_Points/FeatureServer/0", {
  base: VGIN,
  drop: ["SITEADDID", "ADDPTKEY", "FIPS", "ESN", "PSAP", "MSAG_COMMUNITY", "USNGCOORD", "LAT", "LONG", "STATE", "CAPTUREMETH"],
  rename: { FULLADDR: "address", ADDRNUM: "number", PREADDRNUM: "number_prefix", ADDRNUMSUF: "number_suffix", UNITTYPE: "unit_type", UNITID: "unit", FULLNAME: "street", STREET_PREMOD: "street_premod", STREET_PREFIX: "street_prefix", STREET_PRE_TYPE: "street_pre_type", STREET_NAME: "street_name", STREET_TYPE: "street_type", STREET_SUFFIX: "street_suffix", PLACENAME: "place", ADDRCLASS: "class", POINTTYPE: "point_type", LASTUPDATE: "updated", PO_NAME: "post_office", ZIP_5: "zip" },
});
if (want("parcels")) {
  // the parcel outlines (no owners), with the year built from the City's Year_of_Construction and the tree canopy from the
  // Richmond Tree Plan's parcels, joined on the parcel's ID
  const year = new Map(), canopy = new Map();
  for (const f of await layer("Year_of_Construction/FeatureServer/0")) { const p = f.properties; if (p.PIN && num(p.Year_Built)) year.set(String(p.PIN).trim(), +p.Year_Built); }
  for (const f of await layer("Dashboard_Data_No_raster/FeatureServer/6")) { const p = f.properties; if (p.ParcelID) canopy.set(String(p.ParcelID).trim(), p); }
  const fs_ = await layer("VA_Parcels/FeatureServer/0", { base: VGIN });
  let y = 0, c = 0;
  write("parcels", fs_.map((f) => {
    const p = f.properties, id = str(p.PARCELID), t = canopy.get(id) || {};
    // (the year built is keyed on the City's map ID, PTM_ID; the canopy on the parcel ID)
    const o = clean({
      parcel_id: id, map_id: str(p.PTM_ID), vgin_id: str(p.VGIN_QPID), locality: str(p.LOCALITY), updated: p.LASTUPDATE || undefined,
      year_built: year.get(str(p.PTM_ID)), canopy_pct: t.TC_E_P ?? undefined, possible_canopy_pct: t.TC_Pv_P ?? undefined, canopy_change_pct: t.Change_PercentChange ?? undefined, canopy_change_pts: t.Change_Percent_AbsDiff ?? undefined,
    });
    if (o.year_built) y++; if (o.canopy_pct != null) c++;
    return feature(f, o);
  }));
  console.log(`  parcels: ${y} with year built (of ${year.size}), ${c} with canopy (of ${canopy.size})`);
}
await simple("road_centerlines", "VBMP_RCL/FeatureServer/4", {
  base: VGIN,
  drop: ["RCL_ID", "MFIPS", "GEO_ET", "GEO_EFFDT", "GEO_SRC", "GEO_ED", "ADD_FORMAT", "ADD_SRC", "ADD_ED", "ST_SRC", "ST_ED", "SEG_EXISTS", "FIPS_L", "FIPS_R", "MSAG_ESNL", "MSAG_ESNR", "MSAG_COMML", "MSAG_COMMR", "STATE_L", "STATE_R"],
  rename: { LOCAL_ID: "local_id", VDOT_ID: "vdot_id", ADD_LF: "from_left", ADD_LT: "to_left", ADD_RF: "from_right", ADD_RT: "to_right", ST_FULL: "name", ST_PREMD: "premod", ST_PREDIR: "prefix_dir", ST_NAME: "street_name", ST_SUFFIX: "suffix", ST_SUFFDIR: "suffix_dir", ST_PSTMD: "postmod", MTFCC: "mtfcc", SEG_TYPE: "segment_type", SPEED_MPH: "speed_mph", DUAL_CW: "dual_carriageway", ONE_WAY: "one_way", REVERSIBLE: "reversible", ZIP_L: "zip_left", ZIP_R: "zip_right", PO_L: "post_office_left", PO_R: "post_office_right", VDOT_RNAM: "vdot_route_name", VDOT_RNUM: "vdot_route_number", VDOT_RTYP: "vdot_route_type", VDOT_RCAT: "vdot_route_category", VDOT_FC: "functional_class", VDOT_PTYP: "vdot_pavement_type", VDOT_SPD: "vdot_speed_mph", VDOT_RST: "vdot_restriction", VDOT_LC: "lanes", VDOT_PWM: "pavement_width_ft", VDOT_SWM: "shoulder_width_ft", VDOT_AADT: "aadt" },
});

/* ---------------------------------------------------------------- City: streets */
await simple("sidewalks", "Existing_Sidewalks/FeatureServer/22", { drop: ["Shape_Leng", "VIEWER", "SECTIONID"], rename: { TYPE: "material", WIDTH: "width_ft", RoadName: "street", AssetID: "asset_id" } });
await simple("sidewalk_areas", "Sidewalks_View/FeatureServer/0", { drop: ["LegacyAssetID", "CarriagewayID", "IntersectionID", "CouncilDistrict"], rename: { AssetID: "asset_id", Type: "material" } });
await simple("curb_ramps", "Existing_Curb_Ramps/FeatureServer/25", { drop: ["Carriagewa", "Intersecti", "LegacyAsse", "CouncilDis"], rename: { AssetID: "asset_id", WarningTyp: "warning_type", WarningCol: "warning_color" } });
await simple("signs", "Signs_2021_Temp/FeatureServer/0", { drop: ["IntVIEWER", "VIEWER", "SPEEDLIMIT"], rename: { MUTCD: "mutcd", POSTTYPE: "post_type", FLASHERS: "flashers", AssetID: "asset_id", Roadname: "street", SignGroup: "group" } }, (p) => ({ speed_limit: num(p.SPEEDLIMIT) }));
if (want("signalized_intersections")) {
  // (a multipoint per intersection, as the City keeps it: one point for each signal head's pole)
  const fs_ = await layer("Signalized_Intersections/FeatureServer/15");
  write("signalized_intersections", fs_.map((f) => feature(f, tidy(f, { drop: ["notes", "carriagewa", "intersecti", "legacyasse", "councildis", "complete", "inspection", "inspecti_1"], rename: { assetid: "asset_id", mounting_t: "mounting", condition_: "condition_date", install_da: "installed", warranty_d: "warranty_until", sr_us_down: "signal_heads_downstream", sr_us: "signal_heads", incandesce: "incandescent" } }))));
}
await simple("parking_rules", "On_street_Parking_Restrictions_Public_View/FeatureServer/0", { drop: ["SHAPE_Leng"], rename: { FULLNAME: "street", Final_Type: "type", Restriction_Type: "restriction", Restriction_Time: "hours", Res_Park_Dist: "residential_district", Pay_by_phone: "pay_by_phone", PaystationID: "paystation_id", PassportZone: "pay_zone" } });
await simple("parking_paystations", "Paystations_View/FeatureServer/0", { drop: ["LegacyAssetID", "CarriagewayID", "IntersectionID"], rename: { AssetID: "asset_id", PaystationID: "paystation_id" } });
await simple("parking_lots_city", "ParkingAreas/FeatureServer/0", { drop: ["LegacyAssetID", "CarriagewayID", "IntersectionID", "Previous_Owner", "ParkingAreas_Globalid", "Edit_Date", "Inspection_Date", "Date_Transferred", "Editor_1"], rename: { AssetID: "asset_id", Number_of_Spaces: "spaces", SpecEvent: "special_events", EarlyBird: "early_bird" } });
await simple("street_surfaces", "Transportation_Surface/FeatureServer/0", { drop: ["FIPS"], rename: { SubType: "kind" } });

/* ---------------------------------------------------------------- City: land */
await simple("zoning", "ZoningDistricts/FeatureServer/0", { drop: ["OrdinancePath"], rename: { Name: "zone" } });
await simple("historic_districts_city", "CityOldAndHistoricDistrict/FeatureServer/0", {});
await simple("historic_sites_city", "City_Old_and_Historic_Sites/FeatureServer/0", { rename: { SiteName: "name", SiteName2: "name_2", LastAffectingOrdinance: "ordinance", LastAffectingAdoptionDate: "adopted" } });
await simple("national_register_districts", "NationalHistoricDistricts/FeatureServer/0", { rename: { ID: "id", Name: "name" } });
await simple("flood_zones", "Special_and_Non_Special_Flood_Hazard_Areas/FeatureServer/2", { drop: ["VERSION_ID", "AR_REVERT", "AR_SUBTRV", "BFE_REVERT", "DEP_REVERT", "DUAL_ZONE"], rename: { DFIRM_ID: "dfirm_id", FLD_AR_ID: "area_id", STUDY_TYP: "study_type", FLD_ZONE: "zone", ZONE_SUBTY: "zone_subtype", SFHA_TF: "special_flood_hazard", STATIC_BFE: "base_flood_elevation", V_DATUM: "vertical_datum", DEPTH: "depth", LEN_UNIT: "length_unit", VELOCITY: "velocity", VEL_UNIT: "velocity_unit", SOURCE_CIT: "source" } });
await simple("census_tracts", "Census_Tract_2020/FeatureServer/0", { rename: { ID: "id", Name: "name", STFID: "geoid" } });
await simple("census_block_groups", "Census_Block_Group_2020/FeatureServer/0", { rename: { ID: "id", STFID: "geoid" } });
if (want("census_blocks")) {
  const fs_ = await layer("Blocks2020WithPLData/FeatureServer/0");
  const n = (v) => (v == null ? undefined : +v);
  write("census_blocks", fs_.map((f) => { const p = f.properties; return feature(f, clean({
    geoid: str(p.GEOID20), tract: str(p.TRACTCE20), block: str(p.BLOCKCE20), council_district: str(p.CouncilDistrict),
    population: n(p.P0010001), white: n(p.P0010003), black: n(p.P0010004), american_indian: n(p.P0010005), asian: n(p.P0010006), pacific_islander: n(p.P0010007), other_race: n(p.P0010008), two_or_more: n(p.P0010009),
    hispanic: n(p.P0040002), not_hispanic: n(p.P0040003), housing_units: n(p.H0010001), occupied: n(p.H0010002), vacant: n(p.H0010003), group_quarters: n(p.P0050002) ?? undefined,
  })); }));
}

/* ---------------------------------------------------------------- City: street furniture and civic places */
await simple("bike_racks", "BikeRack/FeatureServer/0", { rename: { ID: "id", RackType: "rack_type", InstallationYear: "installed_year" } });
await simple("bike_facilities", "UnifiedBicycleInfrastructure_Completed/FeatureServer/0", { rename: { SubType: "subtype", RouteName: "route", ConstructionStatus: "status" } });
await simple("trails", "Physical_Plan_Trails_PRIMARY/FeatureServer/0", { drop: ["TID", "OPC", "GW_Miles", "Gap", "QualGap", "Equity", "School", "Library", "Worship", "UHI", "Dense", "Node", "Support", "Feasibilit", "Prereq", "Designed", "Impact", "Score", "Coordinati", "Notes", "Council_District", "SHAPE__Length"] });
await simple("parks", "Park/FeatureServer/0", { rename: { ParkName: "name", ParkType: "type", ParkOwner: "owner", ParkMaintainer: "maintainer" } });
await simple("trash_cans", "Garbage_Receptacle/FeatureServer/0", { drop: ["Damage", "Describe_Damage", "Insert_Present"], rename: { AssetID: "asset_id", GRTC_Location: "at_bus_stop", GRTC_Location_Description: "bus_stop", Can_Type: "type", ParkLocation: "park" } });
if (want("civic_places")) {
  const out = [];
  for (const [kind, service, nameField] of [["school", "RPS_Schools/FeatureServer/0", "Name"], ["library", "PublicLibrary/FeatureServer/0", "Name"], ["police station", "PoliceStations/FeatureServer/0", "Name"], ["fire station", "FireStation/FeatureServer/0", "Name"], ["hospital", "Hospitals/FeatureServer/0", "Name"], ["community center", "CommunityCenter/FeatureServer/0", "CommunityCenterName"]]) {
    for (const f of await layer(service)) {
      const p = f.properties;
      out.push(feature(f, clean({ kind, name: str(p[nameField]), short_name: str(p.ShortName), type: str(p.Type), address: str(p.Address), number: str(p.StationNumber) || str(p.PrecinctNumber), owner: str(p.CenterOwner) })));
    }
  }
  write("civic_places", out);
}
