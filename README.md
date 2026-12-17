# Richmond, Virginia: a map of the city's core

The streets, buildings, trees, streetlights, sidewalks, signs, parcels and ground of central Richmond, from Carytown and the Museum District east
through the Fan, VCU, downtown and Shockoe to Church Hill, and south over the James to Manchester. About 7.7 by 4.4 km.
It was put together for CaRVA, a game of tag in cars through these streets, and it's shared here in standard formats so
anyone can use it.

![The layers drawn together: the ground shaded by its height, the river and parks, FEMA's flood zones, the paved surfaces and brick sidewalks, 1 m contours, the City's footprints colored by their lidar height, and the street trees sized by theirs](preview.jpg)

The picture is drawn from the layers by `node scripts/preview.mjs`.

Everything is in WGS 84 longitude and latitude (EPSG:4326). The vector layers are GeoJSON, the ground is a GeoTIFF, and
`data/manifest.json` lists every layer with its count and fields. They open in QGIS, Mapbox, Leaflet, deck.gl,
geopandas, or a text editor.

Bounding box: west -77.4930, south 37.5200, east -77.4060, north 37.5600.

## The layers

| File | Features | What it is | Source |
| --- | ---: | --- | --- |
| `data/buildings.geojson` | 25,344 | Building footprints, each with its height in meters. 23,249 heights are measured from the City's 2025 lidar; the rest come from OpenStreetMap's height or levels, or an estimate by building type. 24,486 carry the land use of the City parcel they stand on. | OpenStreetMap, City of Richmond lidar and parcels |
| `data/streets.geojson` | 9,518 | Streets, alleys, paths and highways, with name, class, one-way direction, bridges, layer, surface (gravel, sett, brick), painted bike lanes, lanes and bus lanes. Widths are estimated from class and lanes, not measured. | OpenStreetMap |
| `data/areas.geojson` | 1,235 | Water, parks, cemeteries, parking lots and other land areas, with holes (Belle Isle is dry). | OpenStreetMap |
| `data/rail.geojson` | 136 | Railway lines, bridges and trestles marked. | OpenStreetMap |
| `data/places.geojson` | 731 | Businesses mapped as points: bars, restaurants, cafes, venues, corner stores, shops. | OpenStreetMap |
| `data/trees.geojson` | 27,796 | Street trees, each with its **height in meters, measured from the 2025 lidar** (25,731 of them; 4,960 young trees' heights marked low-confidence), its species and cultivar, trunk diameter and count, condition, overhead wires, address, neighborhood and districts; and for most, where it's planted and the space's width, the maintenance it needs, sidewalk damage, clearance, and the City's risk assessment (probability of failure, defect, impact, rating) with inventory and inspection dates. | City of Richmond tree inventory and lidar |
| `data/planting_sites.geojson` | 12,761 | Vacant planting sites (small, medium, large, plantable) and stumps: where a street tree could go. | City of Richmond tree inventory |
| `data/streetlights.geojson` | 27,464 | Every streetlight record: type, fixture (Cobrahead, Hanover, Granville, Shoebox...), lamp (HPS, LED, metal halide), wattage, power system and owner; and where its source keeps them, lamp number, install date, status, manufacturer and model, shielding, light spread. The City's layer merges several surveys, so a light can appear twice a meter or two apart. | City of Richmond |
| `data/utility_poles.geojson` | 11,395 | Wood utility poles, with height in feet where surveyed. The City has since stopped publishing its pole survey; this is the copy taken on 2026-12-10. | City of Richmond pole survey |
| `data/crosswalks.geojson` | 2,207 | Crosswalks and their markings. | City of Richmond; OpenStreetMap where the City has none |
| `data/traffic_signals.geojson` | 700 | Traffic signals. | OpenStreetMap |
| `data/stop_signs.geojson` | 485 | Stop signs. | OpenStreetMap |
| `data/bus_stops.geojson` | 267 | GRTC bus stops. | OpenStreetMap |
| `data/pulse_stations.geojson` | 18 | GRTC Pulse stations. | OpenStreetMap |
| `data/walls_and_fences.geojson` | 189 | Walls and fences. | OpenStreetMap |
| `data/neighborhoods.geojson` | 61 | Neighborhood boundaries. | City of Richmond |
| `data/building_footprints.geojson` | 41,403 | Building footprints as the City draws them, sheds and garages included, each with its **height** (34,347 measured from the 2025 lidar: the 95th percentile of its roof returns above the ground) and `roof_min_m`, its roof's lowest edge, so a pitched roof shows. The City's own, where `buildings.geojson` is OpenStreetMap's. | VGIN (CC0), City of Richmond lidar |
| `data/addresses.geojson` | 29,037 | Address points, with unit and ZIP. | VGIN (CC0) |
| `data/parcels.geojson` | 24,701 | Tax parcel outlines, with no owners, and the **year built** (20,656) and **tree canopy** (existing, possible, and its change 2014-2025) for each. | VGIN (CC0), City of Richmond |
| `data/road_centerlines.geojson` | 7,546 | Road centerlines with names, address ranges, **posted speed**, one-way, lanes, pavement width, functional class and VDOT's daily traffic counts (AADT) where it has them. | VGIN's VBMP RCL (CC0) |
| `data/sidewalks.geojson` | 5,991 | Sidewalk centerlines with **material** (concrete, brick pavers, asphalt) and width band. | City of Richmond |
| `data/sidewalk_areas.geojson` | 4,956 | Sidewalk surfaces as polygons, with material, condition and install date. | City of Richmond |
| `data/curb_ramps.geojson` | 5,829 | Curb ramps, with their detectable warning's type and color. | City of Richmond |
| `data/signs.geojson` | 29,150 | Street signs from the City's 2021 inventory: MUTCD code, group (regulatory, parking, street name, warning, school), post, condition, posted speed. | City of Richmond |
| `data/signalized_intersections.geojson` | 301 | Signalized intersections, each a multipoint of its signal poles, with mounting (mast arm, span wire), status and install date. | City of Richmond |
| `data/parking_rules.geojson` | 3,074 | On-street parking rules by block face: restriction, hours, residential permit district, pay-by-phone zone. | City of Richmond |
| `data/parking_paystations.geojson` | 249 | Parking pay stations. | City of Richmond |
| `data/parking_lots_city.geojson` | 20 | City-owned lots and decks, with spaces and rates. | City of Richmond |
| `data/street_surfaces.geojson` | 42,235 | Every paved surface as a polygon: sidewalks, driveways, parking, alleys, medians, bridges, rail ballast (2023). | City of Richmond |
| `data/zoning.geojson` | 336 | Zoning districts, with conditional zoning and its ordinance. | City of Richmond |
| `data/historic_districts_city.geojson` | 41 | City Old and Historic Districts. | City of Richmond |
| `data/historic_sites_city.geojson` | 26 | City Old and Historic sites. | City of Richmond |
| `data/national_register_districts.geojson` | 96 | National Register historic districts. | City of Richmond |
| `data/flood_zones.geojson` | 187 | FEMA flood hazard areas, from the maps effective July 2025. | FEMA, via the City |
| `data/census_tracts.geojson`, `census_block_groups`, `census_blocks` | 43, 91, 1,822 | 2020 census areas; the blocks carry the redistricting counts (population by race and Hispanic origin, housing units, occupied and vacant). `fetch/acs.mjs` adds the American Community Survey to the tracts. | US Census Bureau, via the City |
| `data/bike_facilities.geojson`, `bike_racks` | 84, 99 | Built bike lanes and paths, and public bike racks. | City of Richmond |
| `data/trails.geojson` | 102 | Trails, existing and planned, from the City's trails plan. | City of Richmond |
| `data/parks.geojson` | 83 | Parks, with owner and maintainer. | City of Richmond |
| `data/trash_cans.geojson` | 746 | Public trash cans, and whether they're at a bus stop. | City of Richmond |
| `data/civic_places.geojson` | 46 | Schools, libraries, police and fire stations, hospitals, community centers. | City of Richmond |
| `data/contours.geojson` | 409 | **Contour lines every meter**, made here from the 2025 lidar's ground returns (NAVD88 meters, every fifth marked `index`). | City of Richmond lidar |
| `data/elevation.tif` | 1538 x 888 | The ground's height in meters above sea level, every 5 m (about 0.0000566° of longitude by 0.0000451° of latitude), 32-bit floats, the heights at the grid's points. Resampled from USGS 3DEP 2 m lidar, and checked to within 0.2 m of the USGS's own spot heights. | USGS 3DEP |

A few things to know:

- Tree heights are from lidar flown in February, with the leaves off. A big tree's bare crown still returns plenty of
  points; a young or small one's may not, so it has no height. The height is the crown's 98th-percentile return less the
  ground's median, within 2.5 to 5 m of the trunk (more for a bigger trunk). A street light or pole right beside a small
  tree can stand in for it: `lidar_points` and the trunk's size are there to judge by. A tree with a trunk under 6 inches
  measured over 8 m is marked `height_confidence: low`, as it's most likely a neighbor's crown overhead. For the rest,
  heights track trunk size the way they should: a median 7.6 m under a 4-inch trunk to 21.9 m over 32 inches, the old
  willow oaks at 21 m and white oaks at 24.

- The land-use codes come from the City's parcels database, matched to the parcel under each footprint's middle: single
  family or duplex, multi-family, commercial or mixed use, office or government, industrial, institutional.
- A building's height is its roof's height above the ground, not above sea level. Add the ground from `elevation.tif`
  for the roof's elevation.
- Building kinds are OpenStreetMap's, simplified (house, apartments, commercial, church, deck for a parking deck, and so
  on). A footprint tagged only "building" and on a single-family parcel is marked `home` in the game but left as tagged
  here.
- Two sets of buildings: `buildings.geojson` is OpenStreetMap's, with its names, kinds and land use; `building_footprints.geojson`
  is the City's, with every outbuilding. Both have lidar heights. The City's heights come from the returns the lidar's
  vendor classed as building; a footprint with fewer than 4 of them (a shed under a tree, a building since torn down)
  has none.
- The contours are smoothed over about 6 m so they follow the land, not each return's noise. Under buildings and the
  river, where the lidar sees no ground, they're filled in from the ground around: good for the lay of the land, not for
  a survey.
- Where the state's VGIN republishes a City layer under CC0, its copy is used, so the cleanest license wins.
- Left out on purpose: owners' names and mailing addresses (on every City parcel layer), staff names and edit history,
  contact details, and anything the City marks internal.
- Coordinates are rounded to seven decimal places, about a centimeter. The data underneath is good to about a meter.
- This is a snapshot: OpenStreetMap baked on 2026-12-10, the lidar flown in February 2025, the City's and VGIN's layers
  as of December 2026. The City's sign inventory is from 2021 and its surfaces from 2023.

## How it's built

The City's layers and the tree heights are built by the scripts here, so anyone can refresh them:

```sh
npm install                      # the lidar reader (copc)
node scripts/city.mjs            # the City's trees, planting sites and streetlights, full records (downloads cached in .cache/)
node scripts/layers.mjs          # VGIN's and the City's other layers (or name some: node scripts/layers.mjs signs parcels)
node scripts/tree-heights.mjs    # each tree's height from the 2025 lidar (reads a few GB by range requests; behind a proxy, NODE_USE_ENV_PROXY=1)
node scripts/lidar.mjs           # each footprint's height, and the contours, from the same lidar
node scripts/manifest.mjs        # data/manifest.json brought up to date
```

The OpenStreetMap layers, the building heights and the ground were exported from CaRVA's map bake; their scripts will
move here too. Until then, a mistake in a street or a building is best fixed in OpenStreetMap itself, where it helps
everyone, and it'll come through on the next export.

## More you can fetch yourself

Some sources are useful beside this map but can't be committed here, because their license is unconfirmed, they ask
for permission first, or they change daily. The scripts in `fetch/` download them for you into `downloads/` (which git
ignores), clipped to the same box where that makes sense:

```sh
node fetch/gtfs.mjs         # GRTC's bus schedule (GTFS), with its stops and route shapes as GeoJSON
node fetch/landcover.mjs    # the Chesapeake Conservancy's 1 m land cover for the City, 2014 and 2021 (65 MB)
node fetch/imagery.mjs      # the 2025 aerial photos (VBMP), as JPEG tiles with world files; RES=0.3 for full detail
node fetch/gauge.mjs        # the James River gauge at Richmond: water level and flow, every 15 minutes
node fetch/acs.mjs          # the American Community Survey (income, rent, commuting, cars) on the census tracts
```

Each script says at its top where its data comes from and on what terms. The aerial photos are to look at: VGIN asks for
permission before features are traced from them into a dataset like this one.

## Historic maps

`history/` is where the old Richmond goes: Beers's 1876 atlas, Baist's of 1889, the Sanborn fire insurance atlases and the
1937 HOLC map, all public domain and scanned, none of them yet placed on today's map. `history/maps.json` lists them and
where they are; `history/README.md` explains how to add a sheet's control points, its outline, or the buildings redrawn
from it. That's the part of this repo no publisher has made yet.

## License and credit

Because it's built on OpenStreetMap, this collection as a whole is under the **Open Database License (ODbL 1.0)**: you
can use, share and adapt it, as long as you credit it and share anything you build from the data itself under the same
license. See [LICENSE.md](LICENSE.md).

Credit it as:

> Map data © OpenStreetMap contributors (ODbL). Footprints, addresses, parcels and road centerlines: VGIN. Trees,
> streetlights, sidewalks, signs, parking, zoning and lidar: City of Richmond. Flood zones: FEMA. Census: US Census
> Bureau. Elevation: USGS 3DEP.

Where each part comes from, and its own terms:

- **OpenStreetMap** (streets, buildings, areas, rail, places, signals, stops, walls): © OpenStreetMap contributors,
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright)
- **City of Richmond, Virginia** (trees, streetlights, crosswalks, utility poles, neighborhoods, parcel land use,
  sidewalks, curb ramps, signs, signals, parking, street surfaces, zoning, historic districts, parks, trails, bike
  facilities, trash cans, civic places, year built, parcel canopy): the
  City's open data, which its policy offers with "no fee, legal encumbrance or registration requirement"
  ([rva.gov open data](https://www.rva.gov/information-technology/open-data-portal)). It comes with no warranty from the
  City; check its portal for anything that matters.
- **Virginia Geographic Information Network (VGIN)** (building footprints, address points, parcels, road centerlines):
  the Virginia Base Layers, published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
  [vgin.vdem.virginia.gov](https://vgin.vdem.virginia.gov/)
- **FEMA** (flood zones) and the **US Census Bureau** (census areas and counts): federal works, public domain, as the
  City republishes them.
- **City of Richmond 2025 lidar** (building and footprint heights, contours): flown by Sanborn Map Company for the City, published on NOAA's
  Digital Coast under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- **USGS 3D Elevation Program** (the ground): public domain.

None of it comes from Google Maps, Street View or any other source whose terms don't allow sharing.

No warranty: it's a map made for a game, accurate enough to drive around in, not to survey or navigate by.
