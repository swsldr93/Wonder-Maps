# Relief Studio for Google Maps

A Chrome extension that colour-grades Google Maps: stronger relief shading, custom colours for water, parks and land, split toning, and print-style effects. Settings are saved and re-applied every time you open Google Maps.

<img src="docs/panel.png" width="300" alt="Relief Studio control panel">

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Pin the extension, open [Google Maps](https://www.google.com/maps) and click the icon.

## Controls

| Section | Controls |
|---|---|
| **Presets** | Original, Deep Relief, Topo Paper, Outback, Eucalypt, Bathymetry, Golden Hour, Teal & Orange, Night Ops, Blueprint, Ink Print, Mono Atlas |
| **Light** | Brightness, contrast, whites, midtones, blacks |
| **Colour** | Saturation, hue shift, sepia, greyscale, invert |
| **Recolour** | Pick new colours for water, parks & forest, and land & roads. The original shading is kept. |
| **Tone** | Pick colours for darks and lights. *Split tone* tints the map while keeping its brightness; *Gradient map* replaces all colour with your two-colour ramp. |
| **Tint** | A colour layer with a blend mode (soft light, multiply, colour and so on) |
| **Effects** | Relief light (re-lights the terrain from any compass direction), relief sharpen, posterize, paper grain, vignette |

- **Hold to compare**: press and hold to see the original map.
- Click any value readout to reset that slider.
- **Alt+Shift+G** turns the effect on and off.

## How it works

Google Maps draws the map into a single `<canvas>`. The extension finds the largest canvas on the page and applies:

- CSS filter functions for the cheap adjustments (brightness, contrast, hue and so on)
- SVG filters for the heavier ones (levels, recolour masks, relief lighting, split tone, posterize, grain). These are only built while switched on.
- Two overlay layers for tint and vignette

Recolour works by building masks from Google's fixed palette: water is distinctly blue, parks are distinctly green, land and roads are near-white.

## Limits

- Everything is applied to the whole map image, so labels and roads are affected too. Google merges shading, roads and labels into one image, so the shading can't be adjusted on its own.
- Street View and satellite view are graded too.
- Effects marked **heavier** use more processing power and can make panning less smooth on slower machines.
- Works on google.com/maps and the .com.au, .co.nz and .co.uk versions. If you open Maps from a search results page, refresh once.

## Licence

MIT License. See [LICENSE](LICENSE).
