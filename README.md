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
| `data/trees.geojson` | 27,062 | Street trees: species (241 of them, by botanical name), trunk diameter in inches, and where each is planted. | City of Richmond tree inventory |
| `data/streetlights.geojson` | 24,272 | Streetlights: fixture style (Cobrahead, Granville, Hanover, Sentry...), use, and lamp type (HPS, LED, metal halide). | City of Richmond |
| `data/utility_poles.geojson` | 11,395 | Utility poles, with height in feet where surveyed. | City of Richmond pole survey |
| `data/crosswalks.geojson` | 2,207 | Crosswalks and their markings. | City of Richmond; OpenStreetMap where the City has none |
| `data/traffic_signals.geojson` | 700 | Traffic signals. | OpenStreetMap |
| `data/stop_signs.geojson` | 485 | Stop signs. | OpenStreetMap |
| `data/bus_stops.geojson` | 267 | GRTC bus stops. | OpenStreetMap |
| `data/pulse_stations.geojson` | 18 | GRTC Pulse stations. | OpenStreetMap |
| `data/walls_and_fences.geojson` | 189 | Walls and fences. | OpenStreetMap |
| `data/neighborhoods.geojson` | 61 | Neighborhood boundaries. | City of Richmond |
| `data/elevation.tif` | 1538 x 888 | The ground's height in meters above sea level, every 5 m (about 0.0000566° of longitude by 0.0000451° of latitude), 32-bit floats, the heights at the grid's points. Resampled from USGS 3DEP 2 m lidar, and checked to within 0.2 m of the USGS's own spot heights. | USGS 3DEP |

A few things to know:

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
