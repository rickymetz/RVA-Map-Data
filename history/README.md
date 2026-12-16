# Historic maps: placing them, and redrawing them

Richmond was mapped in fine detail long before anyone had GPS: Beers's atlas in 1876, Baist's in 1889, the Sanborn fire
insurance atlases from 1886 to 1952, building by building. All of them are public domain, and the libraries that hold them
have scanned them. None of them, as far as we've found, has been georeferenced: placed on the ground so it lines up with
today's map. That's what this folder is for, and anyone can add to it.

`maps.json` lists the maps, who holds them and their rights. The scans stay with the libraries (they're hundreds of
megabytes an atlas); what goes here is the work done on them, which is new and goes under this repo's license (ODbL):

- **`sheets/<map id>.geojson`**: each sheet's outline on the ground, one polygon a sheet, with `sheet` (its number or
  plate), `image` (the URL of the scan you placed) and `points` (the control points' file). A sheet index: which sheet
  shows which block.
- **`control_points/<map id>/<sheet>.points`**: the control points that place a sheet, in QGIS's georeferencer format
  (`mapX,mapY,sourceX,sourceY,enable,dX,dY,residual`, a header line first), with map coordinates in WGS 84 longitude and
  latitude (EPSG:4326) and source coordinates in the scan's pixels. Pick points that haven't moved: corners of old
  buildings still standing, church fronts, street intersections that kept their shape. Six or more, spread to the
  sheet's corners. Note the scan's size in pixels in a comment line, as a scan at another size won't line up.
- **`vectors/<map id>/<layer>.geojson`**: features redrawn from a placed sheet: the buildings of 1889 with what the
  atlas says they were made of (brick, frame, stone) and used for, the streets that are gone, the canal basin, the
  railroad yards, the 1937 HOLC grades. Give each feature the sheet it was drawn from.

To place a sheet in QGIS: open the scan in Raster, Georeferencer, add points against this repo's
`data/building_footprints.geojson` or `data/road_centerlines.geojson` (or an aerial from `fetch/imagery.mjs`, just to
look at), use a polynomial 1 or thin plate spline transform, then Export Points. Keep the residuals small: a few
meters is good for an atlas this old.

Two rules, the same as the rest of the repo: redraw only from the public-domain scans themselves, never from another
project's tracings or georeferenced copies unless their license is open and fits ODbL (Mapping Inequality's doesn't);
and credit the library that holds the scan in your sheet's `image` field.
