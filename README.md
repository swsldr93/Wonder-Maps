# Wonder Maps for Google Maps

A Chrome extension that turns Google Maps into a shaded relief map. It draws its own terrain shading from real elevation data, in styles modelled on classic cartography, and can also colour-grade the map: custom colours for water, parks and land, hiding labels, split toning and print-style effects. Settings are saved and re-applied every time you open Google Maps.

<img src="docs/panel.png" width="300" alt="Wonder Maps control panel">

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Pin the extension, open [Google Maps](https://www.google.com/maps) and click the icon.
5. For the cleanest relief, turn Google's own Terrain layer off (Layers → Terrain).

## Styles

| Style | Look |
|---|---|
| **Swiss** | Eduard Imhof-style relief: soft light, blue-violet shadows, hazy lowlands |
| **Natural Earth** | Naturalistic greens and tans, after Tom Patterson's maps |
| **Explorer** | Classic airbrushed atlas relief: khaki plains, olive coast, sage ranges, deep olive shadows |
| **Survey** | Classic grey shaded relief |
| **Woodblock** | Japanese woodblock print: indigo shadows, celadon and ochre in flat steps |
| **Vintage Atlas** | Warm paper, brown shadows, grain |
| **Wall Map** | Retro physical wall map: rich greens to tan uplands, faded print |
| **Rainforest** | Deep emerald lowlands, moss ranges, misty valleys |
| **Highland** | Cool greens to grey-green tops, blue-grey haze |
| **Tropics** | Vivid greens, golden light, turquoise sea |
| **Red Centre** | Desert ochres: sand plains, red ranges, purple shadows |
| **Snowfield** | Winter alpine: white land, blue shadows |
| **Cyanotype** | Prussian-blue relief, like an old sun print |
| **Ink Wash** | Soft ink-brush greys on cream paper, misty valleys |
| **Topographic** | Printed topo sheet: pale land, brown contours always on |
| **Watercolour** | Viridian, ochre and burnt sienna washes with cobalt shadows |
| **Pen & Ink** | Iron-gall ink contours and shading on aged paper |
| **Risograph** | Two-ink print look: teal valleys to pink peaks, in steps |
| **Coloured Pencil** | Crayon colours on white paper, dark graphite shading |
| **Motor Atlas** | 1950s road atlas: flat pastel layer tints, mint to lilac |
| **Linocut** | Bold carved relief, black ink on kraft paper |
| **Fantasy Realm** | An engraved explorer's chart in the manner of 18th and 19th-century survey maps. Relief is drawn as hachures: fine strokes running down every real slope between unseen contour levels, heavy on steep ground and finer on slopes facing the light, as on the Swiss Dufour map. Cliffs are drawn as lines with ticks on the drop side; woodland as small trees on gentler ground. Roads, railways and borders are drawn from OpenStreetMap in period style: main roads double-ruled with a hand-coloured centre, lesser roads as single lines, railways as the chequered line, country borders as dash-dot lines over a tinted band (Google's own roads are hidden in these styles). Google's own text is replaced by period lettering in IM Fell English: towns with engraved circle symbols, peaks with small triangles, seas and rivers in spaced italics along their course, ranges and parks in small capitals. Copperplate water (fine ripple lines widening from the shore, ruled open sea), an uneven hand-coloured coastal wash, a portolan compass rose with its web of rhumb lines, a title cartouche naming the country in view with a scale in leagues, miles, furlongs or chains, a few 16th-century sea creatures (Olaus Magnus, *Carta Marina*, 1539), and pictorial mountains only at continental scale. |
| **Lamplight** | The same engraved chart in gold ink on dark umber paper, with sea-green water lettering, dim gold roads and a warm pool of lamplight. |
| **Munster** | A crowded old German survey sheet in black and white: dense, heavy hachures, every village and peak lettered in Fraktur blackletter (letter-spaced for emphasis, as German maps did, rather than capitals), German place names where OpenStreetMap has them, grey lakes, grey roads, and a German cartouche ("Karte der Umgebung von …") with a scale in Deutsche Meilen, Kilometer or Ruthen. |
| **Admiralty Chart** | A British sea chart: depth soundings in fathoms scattered across the water (from the AWS sea-floor data), dotted and dashed depth lines at 5, 10, 20, 50 and 100 fathoms, a pale shoal band, a chart rose graduated in degrees with its magnetic ring, plain buff land with light hachures, and a scale in nautical miles and cables. |
| **Edo** | A painted Edo-period map: rounded blue-green mountains, wave-pattern (seigaiha) seas, bold red roads, names on white paper slips in their local script (kanji in Japan), a tall title slip with a red seal, and a scale in ri. |
| **Frontier Survey** | An early explorer's survey: rivers traced heavily, names in copperplate script, dashed wagon roads, hachured ranges, a plain north arrow, and notes written across empty country ("Extensive Plains", "Broken Country", "Snowy Range"). |
| **Tanaka** | Illuminated contours after Kitiro Tanaka (1950): on grey paper, each contour is white where the slope faces the light and black where it faces away, thicker the more squarely it faces, so the land reads as lit terraces. Best on volcanoes and smooth uplands (Fuji, Aso, Izu). |
| **Dufour** | In the manner of the Dufour map of Switzerland: black copperplate hachures on white, fine on slopes facing the north-west light and heavy in shadow, roman lettering, no colour. |
| **Hollandia Nova** | A Dutch discovery chart of the 1640s: an engraved shoreline with ripple lines, coastal places named at right angles to the shore, the interior left blank, rhumb lines, a compass rose and the odd sea creature. |
| **Golden Age Atlas** | After Blaeu and Ortelius: rows of molehill mountains shaded on one side, stippled seas, galleons, the Maelstrom and sea creatures, each frontier washed in its own colour, a strapwork cartouche with a Latin title and a scale in German miles. |
| **Yu Ji Tu** | A rubbing of the 1136 Chinese stone map: white lines cut into black stone, the square grid (each square so many li), brush-lettered names, a red collector's seal. |
| **Shan Shui** | A Chinese scroll map in ink on silk: brush-painted peaks fading into mist, rivers in grey-blue, a vertical title and red seal, a silk mount. |
| **Portolan Chart** | A Catalan sailing chart: a web of red, green and black rhumb lines from a ring of wind roses, coast names at right angles in red and black, islands painted red, gold, green and blue, ships. |
| **General Staff** | A Soviet General Staff topographic sheet: brown contours, flat green woods, Cyrillic names, a kilometre grid, the real international sheet number for the place, and a "secret" heading. |
| **Mappa Mundi** | A medieval world map on vellum: a green sea, thick blue rivers, towns as little red-and-gold castles, curled mountain ranges, gothic lettering in red and black, a gilded red border. |
| **Imhof** | A Swiss school-atlas relief painting after Eduard Imhof: blue-violet shadows, sunlit yellow slopes, valleys fading into blue air. Keeps Google's labels. |
| **Nolli Plan** | After Nolli's plan of Rome (1748): building footprints from OpenStreetMap drawn dark and hatched, streets and squares left white. Best zoomed into a city. |
| **Sanborn** | A fire insurance map: every building outlined and tinted, with storeys written in. Tinted by OpenStreetMap height, not by material, and the key says so. |
| **Daedong** | After Kim Jeong-ho's woodblock map of Korea (1861): mountains as continuous ridgelines traced along the crests, double-line rivers. Google Maps doesn't allow the extension to draw inside South Korea itself. |
| **Inō Survey** | After Inō Tadataka's survey of Japan (1821): red survey lines along coasts and main roads with station marks, soft painted hills. |
| **Cassini** | A sheet of the Cassini map of France (1750s): fine hatched hills, little trees, churches with crosses, scale in lieues and toises. |
| **Silk Escape Map** | A WWII escape map printed on silk: layer colours by height, the weave showing through, Google's names kept. |
| **Al-Idrisi** | In the manner of al-Idrisi's map for King Roger (1154): a deep blue sea of white waves, banded mountains, green rivers, Arabic names where the map has them. North stays at the top. |
| **Moonlit** | Night map with glowing ridges |

Each style can be adjusted with a few simple controls: **Contours** (Off, Auto, Always), **Relief**, **Colour**, **Haze**, **Light** (Soft, Midday, Golden, Dusk), a **Sun from** dial for the light direction, and **Labels** (Crisp, Soft, Hidden). Everything else is in the **Advanced** drawer, including **Softness** (broader, airbrushed landforms) and **Depth** (height exaggeration); both ease off automatically as you zoom in.

## Controls

| Section | Controls |
|---|---|
| **Roads & labels** | *On top* (default): the relief sits underneath Google's map, and only Google's roads, text, icons and water are kept on top, in their own colours. *Blended*: the relief is multiplied over the whole map, as in earlier versions. |
| **Save area** | Pick a region (around this view, Sydney & Blue Mountains, a state, Australia, New Zealand) and full or half detail. Its elevation downloads to this computer in the background (it carries on after a restart), so the relief there never waits on the network. Shows progress and size; pause, resume or delete. Below it, a speed readout shows how long the last redraw waited for tiles and drew. |
| **Hiking trails** | *Show* (default) draws walking tracks, steps, bridleways and fire trails from OpenStreetMap from zoom 13, in the style's own ink: red dashes on most styles, a dotted route on Fantasy. Trail data comes from OpenFreeMap and is cached; a credit line appears on the map while trails are shown. |
| **Drawings** | *Fantasy* adds the Fantasy Realm drawings (mountains, coast ripples, sea creatures, compass) to any style. |
| **Paper grain** and **Paper wear** | Side by side in the main panel. Wear runs 0 to 11 on any style and simply ages the sheet: handmade-paper texture (fibres, laid and chain lines), blotchy mottling, yellowing, darker edges, foxing, tide-marked stains, fold and crumple creases, coffee rings and ink splatter, getting older with each step. Marks pan with the map; folds and edge darkening stay with the screen. |
| **Save picture** | Saves the current view as a PNG with Google's search box, panels and buttons hidden, so only the styled map and its drawings are in the picture. Named after the style and place. If you share it publicly, credit the map data to Google. |
| **My presets** | Save the current look under a name. Click to apply; click × twice to delete. |
| **Filters** (Advanced) | Original, Deep Relief, Topo Paper, Outback, Eucalypt, Bathymetry, Golden Hour, Teal & Orange, Hypsometric, Alpine, Night Ops, Blueprint, Ink Print, Mono Atlas |
| **Light** | Brightness, contrast, whites, midtones, blacks |
| **Colour** | Saturation, hue shift, sepia, greyscale, invert |
| **Recolour** | Pick new colours for water, parks & forest, and land & roads. The original shading is kept. |
| **Terrain layer** (Advanced) | Colour ramp, strength, blend, range, bands, how much to wash out Google's colours, *Keep lakes & rivers blue*, and the shadow, light, haze and paper colours. Colours the land by real elevation. Ramps: Atlas, Earth, Arctic, Spectral, Magma or your own two colours. Range fits to the current view or a fixed range in metres. Optional bands for a stepped, contour-like look. |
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

The relief and terrain colours use real elevation data from [Terrain Tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/), fetched by the extension's background worker. The renderer runs on the graphics card (`gpu.js`, WebGL2), with a JavaScript fallback (`terrain.js`). It smooths the elevation, shades it with several soft light directions, tints shadows and highlights, adds haze to low ground and colours by height. It also draws contour lines: in Auto they appear from about zoom 12 and get closer together as you zoom in (100 m down to 10 m, wider in steep country so no more than about 25 levels show), with every fifth line drawn thicker. The result is multiplied over a washed-out Google map, so roads and labels stay on top. The overlay is positioned using the `@lat,lng,zoomz` part of the Google Maps address, but while you drag, the extension tracks how far Google has moved the map and redraws ahead of the edge (at draft resolution, sharpened when the map stops), so the relief never shows blank edges. Elevation tiles are kept in the extension's own storage between sessions (up to ~2,500 tiles), downloaded from three addresses in parallel, nearest-first, and drawn straight away with coarser zoom levels filling any gaps. They stay on the GPU between redraws, and the renderer decodes elevation once per pixel and then shades it (two passes). A mouse-wheel zoom stretches the current relief around the pointer at once (each notch is one zoom level), then swaps in the sharp version when Google settles; trackpad and button zooms hide it briefly instead. **Relief quality: Sharp / Fast** (under While moving) trades resolution for smoother panning.

Speed:

- **Elevation comes from nearby servers.** Mapterhorn's terrain tiles are served by Cloudflare, which has servers in Sydney and most other cities, and each 512 px tile covers four of the 256 px tiles the renderer uses, so a view needs a quarter of the downloads. Amazon's tiles (one US data centre) are the fallback.
- **Saved areas are fully local.** Past the detail an area was saved at, the renderer blends the saved heights smoothly on the graphics card instead of downloading more. The data is 30 m almost everywhere, so finer zoom levels add no real detail.

- **Downloads are queued by priority.** Tiles on screen first, then tiles just ahead of a drag, then background prefetch. Prefetch never takes the last few download slots, so it can't delay what you're looking at.
- **New areas load coarse first.** A few low-detail tiles cover a whole new area in one round trip, so a soft relief appears straight away and the sharp tiles follow.
- **Look-ahead while dragging.** The extension watches which way and how fast you drag and fetches the area about half a second ahead.
- **Zooms are predicted.** A mouse-wheel notch, the +/− buttons and the +/− keys each zoom exactly one level, about the pointer or the centre. The extension works out the new view itself and draws it sharp without waiting for Google to update the address bar (about 0.4 s or more).
- **Trackpad zoom is learned.** After each pinch or two-finger scroll, the extension compares the scroll amount with the zoom change in the address. Once it sees Google zooming smoothly at a steady rate on your machine, it stretches the relief live during pinches.

**Roads and labels on top.** The relief layer goes underneath Google's map canvas, and a colour key turns Google's plain background colours see-through. What stays is anything no land colour matches: dark text and icons, roads (Google draws them blue-grey, the only light colour with more blue than green), water, orange and pink badges, and the white halos around labels. Each label also gets a soft one-pixel halo grown from the letters, so the mid-grey edge between letter and outline is never cut away. The key is tuned on Google's exact 2026 colours.

**Lakes and rivers** stay blue in every style. The colour wash greys out Google's greens and tans but leaves its blues alone, and the renderer spots lakes and reservoirs (they are stored dead flat in the elevation data across at least ~100 m, which real ground never is) and leaves them unpainted. The slider is under Advanced → Terrain layer; set it to 0 for the old look.

Recolour works by building masks from Google's fixed palette: water is distinctly blue, parks are distinctly green, land and roads are near-white.

## Limits

- *On top* depends on Google's colours. If Google changes its map palette, roads or labels could drop out; switch to *Blended* until it's retuned. Keep Google's own Terrain layer off: its shading would show as grey smudges. The strength slider and *Keep lakes & rivers blue* only apply to *Blended* (on top, water is always Google's blue). Moonlit uses *Blended* by design.
- If any part of the view has no relief yet, that gap shows as the style's paper colour, with roads and labels on it.

- Everything is applied to the whole map image, so labels and roads are affected too. Google merges shading, roads and labels into one image, so the shading can't be adjusted on its own.
- Satellite view is graded too (photos and Street View are not).
- Rivers too narrow for the elevation data (most creeks) keep Google's blue line but get the relief colour over it, so they read slightly darker than lakes.
- Relief is limited by the elevation data. Most of the world is roughly 30 m resolution, so at street level the shading becomes smooth and soft. It looks best from region level down to individual valleys; when zoomed in closer, the shading eases off and contours take over.
- Relief needs the flat map view: it switches off in 3D, tilted and satellite globe views (their addresses don't use the zoom format it reads). It appears about a second after the map stops.
- Hiding works best on labels at size 1. Larger sizes leave soft smudges. In terrain view Google draws roads as blue-grey lines that are close in tone to the land, so many survive the Roads filter; it also softens fine ridges at size 3.
- The styles use only GPU-friendly steps, so panning stays at full frame rate. Effects marked **heavier** in Advanced (recolour, hide, tone, relief light, sharpen, posterize) use SVG filters on Google's map; they cost frame rate, and are switched off automatically while the map moves in *Light only* mode.
- Works on google.com/maps and the .com.au, .co.nz and .co.uk versions. If you open Maps from a search results page, refresh once.

## Data

Elevation: [Mapterhorn](https://mapterhorn.com) (© Mapterhorn; sources listed at [mapterhorn.com/attribution](https://mapterhorn.com/attribution)), global 30 m Copernicus data plus finer regional data. Fallback: Terrain Tiles on AWS Open Data (Tilezen/Mapzen), compiled from SRTM, GMTED2010, NED, ETOPO1 and other public sources.

Lettering, cliffs and woodland in Fantasy Realm and Lamplight: [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

Typefaces: IM Fell English and IM Fell English SC by Igino Marini, revivals of the 17th-century Fell types (`fonts/OFL.txt`); UnifrakturMaguntia by j. 'mach' wust and Peter Wiegel, and UnifrakturCook (`fonts/OFL-Unifraktur*.txt`); Pinyon Script (`fonts/OFL-PinyonScript.txt`); Yuji Syuku (`fonts/OFL-YujiSyuku.txt`). All under the SIL Open Font License. Kanji in the Edo style use the fonts already on your computer.

Engraved styles keep Google's place icons, recoloured in the style's ink, so they stay clickable while Google's text is hidden.

Hiking trails: [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).

## Personal build: maps embedded in other sites (experimental)

`python3 tools/make_personal.py` writes a separate copy to `dist/personal` that also runs on the sites listed in that script (currently domain.com.au). A small script in the page (`embed-hook.js`) finds the page's Google map and adds a relief layer through Google's own overlay system, blended over the map (embedded maps bake their labels into the map images, so the "On top" mode isn't available there). Load it with Load unpacked. It is not part of the store version.

## Image credits

Sea creatures: woodcut details from Olaus Magnus, *Carta Marina* (1539), public domain; scan from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Carta_Marina.jpeg).

## Licence

MIT License. See [LICENSE](LICENSE).

---

Google Maps is a trademark of Google LLC. Use of this trademark is subject to Google Permissions. Wonder Maps is not made, endorsed or sponsored by Google.
