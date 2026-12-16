#!/usr/bin/env node
// The Chesapeake Conservancy's 1 m land cover and land use for the City of Richmond (2014 and 2021), as VGIN serves it:
//   node fetch/landcover.mjs         -> downloads/richmond-landcover-2014-2021.zip (about 65 MB of rasters)
// Twelve land cover classes (tree canopy, impervious roads and structures, turf, water...) at 1 m, which the City's own
// canopy figures are built from. Not committed: its license is unconfirmed. Credit: Chesapeake Conservancy, via VGIN.
import { get, save } from "./lib.mjs";
save("richmond-landcover-2014-2021.zip", await get("https://vginmaps.vdem.virginia.gov/Download/Land_Cover/2014_2021/Rich_51760.zip"));
