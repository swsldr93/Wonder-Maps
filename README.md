# Relief Studio for Google Maps

A Chrome extension that colour-grades Google Maps: colour by real elevation, stronger relief shading, custom colours for water, parks and land, hiding labels, split toning and print-style effects. Settings are saved and re-applied every time you open Google Maps.

<img src="docs/panel.png" width="300" alt="Relief Studio control panel">

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Pin the extension, open [Google Maps](https://www.google.com/maps) and click the icon.

## Controls

| Section | Controls |
|---|---|
| **My presets** | Save the current look under a name. Click to apply; click × twice to delete. |
| **Presets** | Original, Deep Relief, Topo Paper, Outback, Eucalypt, Bathymetry, Golden Hour, Teal & Orange, Hypsometric, Alpine, Night Ops, Blueprint, Ink Print, Mono Atlas |
| **Light** | Brightness, contrast, whites, midtones, blacks |
| **Colour** | Saturation, hue shift, sepia, greyscale, invert |
| **Recolour** | Pick new colours for water, parks & forest, and land & roads. The original shading is kept. |
| **Colour by height** | Colours the land by real elevation. Ramps: Atlas, Earth, Arctic, Spectral, Magma or your own two colours. Range fits to the current view or a fixed range in metres. Optional bands for a stepped, contour-like look. |
| **Hide** | Removes labels & borders, and roads, by line thickness |
| **Tone** | Pick colours for darks and lights. *Split tone* tints the map while keeping its brightness; *Gradient map* replaces all colour with your two-colour ramp. |
| **Tint** | A colour layer with a blend mode (soft light, multiply, colour and so on) |
| **Effects** | Relief light (re-lights the terrain from any compass direction), relief sharpen, posterize, paper grain, vignette |
| **While moving** | All effects, Light only (drops the heavier effects while panning or zooming) or Off |

- **Hold to compare**: press and hold to see the original map.
- Click any value readout to reset that slider.
- **Alt+Shift+G** turns the effect on and off.

## How it works

Google Maps draws the map into a single `<canvas>`. The extension finds the largest canvas on the page and applies:

- CSS filter functions for the cheap adjustments (brightness, contrast, hue and so on)
- SVG filters for the heavier ones (levels, recolour masks, relief lighting, split tone, posterize, grain). These are only built while switched on.
- Overlay layers for colour by height, tint and vignette

Colour by height uses real elevation data from [Terrain Tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/), fetched by the extension's background worker. The overlay is positioned using the `@lat,lng,zoomz` part of the Google Maps address, so it is hidden while the map moves and redrawn once Google updates the address.

Recolour works by building masks from Google's fixed palette: water is distinctly blue, parks are distinctly green, land and roads are near-white.

## Limits

- Everything is applied to the whole map image, so labels and roads are affected too. Google merges shading, roads and labels into one image, so the shading can't be adjusted on its own.
- Street View and satellite view are graded too.
- Colour by height needs the flat map view: it switches off in 3D, tilted and satellite globe views (their addresses don't use the zoom format it reads). It appears about a second after the map stops.
- Hiding works best on labels at size 1. Larger sizes leave soft smudges. In terrain view Google draws roads as blue-grey lines that are close in tone to the land, so many survive the Roads filter; it also softens fine ridges at size 3.
- Effects marked **heavier** use more processing power and can make panning less smooth on slower machines.
- Works on google.com/maps and the .com.au, .co.nz and .co.uk versions. If you open Maps from a search results page, refresh once.

## Data

Elevation: Terrain Tiles on AWS Open Data (Tilezen/Mapzen), compiled from SRTM, GMTED2010, NED, ETOPO1 and other public sources.

## Licence

MIT License. See [LICENSE](LICENSE).
