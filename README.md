# Richmond, Virginia: a map of the city's core

The streets, buildings, trees, streetlights and ground of central Richmond, from Carytown and the Museum District east
through the Fan, VCU, downtown and Shockoe to Church Hill, and south over the James to Manchester. About 7.7 by 4.4 km.
It was put together for CaRVA, a game of tag in cars through these streets, and it's shared here in standard formats so
anyone can use it.

![The layers drawn together: the ground's height, the river, the buildings, the streets and the street trees](preview.jpg)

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
- Coordinates are rounded to seven decimal places, about a centimeter. The data underneath is good to about a meter.
- This is a snapshot: OpenStreetMap baked on 2026-12-10, the lidar flown in February 2025, the City's layers as of
  December 2026.

## How it's built

The City's layers and the tree heights are built by the scripts here, so anyone can refresh them:

```sh
npm install                      # the lidar reader (copc)
node scripts/city.mjs            # the City's trees, planting sites and streetlights, full records (downloads cached in .cache/)
node scripts/tree-heights.mjs    # each tree's height from the 2025 lidar (reads a few GB by range requests; behind a proxy, NODE_USE_ENV_PROXY=1)
node scripts/manifest.mjs        # data/manifest.json brought up to date
```

The OpenStreetMap layers, the building heights and the ground were exported from CaRVA's map bake; their scripts will
move here too. Until then, a mistake in a street or a building is best fixed in OpenStreetMap itself, where it helps
everyone, and it'll come through on the next export.

## License and credit

Because it's built on OpenStreetMap, this collection as a whole is under the **Open Database License (ODbL 1.0)**: you
can use, share and adapt it, as long as you credit it and share anything you build from the data itself under the same
license. See [LICENSE.md](LICENSE.md).

Credit it as:

> Map data © OpenStreetMap contributors (ODbL). Trees, streetlights, crosswalks, utility poles, neighborhoods, parcels
> and lidar: City of Richmond. Elevation: USGS 3DEP.

Where each part comes from, and its own terms:

- **OpenStreetMap** (streets, buildings, areas, rail, places, signals, stops, walls): © OpenStreetMap contributors,
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright)
- **City of Richmond, Virginia** (trees, streetlights, crosswalks, utility poles, neighborhoods, parcel land use): the
  City's open data, which its policy offers with "no fee, legal encumbrance or registration requirement"
  ([rva.gov open data](https://www.rva.gov/information-technology/open-data-portal)). It comes with no warranty from the
  City; check its portal for anything that matters.
- **City of Richmond 2025 lidar** (building heights): flown by Sanborn Map Company for the City, published on NOAA's
  Digital Coast under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- **USGS 3D Elevation Program** (the ground): public domain.

None of it comes from Google Maps, Street View or any other source whose terms don't allow sharing.

No warranty: it's a map made for a game, accurate enough to drive around in, not to survey or navigate by.
