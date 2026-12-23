// Shared settings and presets for Wonder Maps.
var RS_DEFAULTS = {
  enabled: true,
  styleId: "original",    // which style card is selected ("" = custom)
  // Light
  brightness: 100,   // %
  contrast: 100,     // %
  blacks: 0,         // -50..50  (- crush, + lift)
  whites: 0,         // -50..50  (- dim, + brighten)
  midtones: 0,       // -100..100 (gamma)
  // Colour
  saturate: 100,
  hue: 0,
  sepia: 0,
  grayscale: 0,
  invert: 0,
  // Recolour (selective colour replacement, keeps shading)
  waterColor: "#1d3557",  waterStrength: 0,
  greenColor: "#6a994e",  greenStrength: 0,
  landColor: "#f1e3c6",   landStrength: 0,
  // Colour by height (real elevation data, AWS Terrain Tiles)
  heightStrength: 0,
  heightRamp: "atlas",    // atlas | earth | arctic | spectral | magma | custom
  heightLow: "#1f4d3a",
  heightHigh: "#f5efe6",
  heightBlend: "multiply",
  heightAuto: true,       // stretch colours to this view's lowest and highest ground
  heightMin: 0,           // metres, when not auto
  heightMax: 1500,
  heightBands: 0,         // 0 = smooth, else number of bands
  // Relief (our own shading from elevation, drawn in the terrain layer)
  terrainRelief: 0,       // 0-100, 0 = flat colours only
  terrainColour: 100,     // 0-100, how much of the colour ramp vs neutral paper
  terrainHaze: 0,         // 0-100, lowland haze
  terrainLight: "soft",   // soft | midday | golden | dusk
  terrainSoftness: 100,   // %, generalisation of the landforms (higher = broader, airbrushed forms)
  terrainDepth: 100,      // %, height exaggeration
  sunAngle: 315,          // compass direction the light comes from
  shadowTint: "#5a6386",
  highlightTint: "#fff6e0",
  hazeColor: "#dde6e8",
  neutralColor: "#f3f1ec",
  flatten: 0,             // 0-100, wash out Google's own colours under the relief
  labelMode: "crisp",     // crisp | soft | hidden
  labelContrast: 100,     // %, how much darker labels are drawn under relief styles
  layering: "top",        // "top": relief under Google's map, its roads/labels/water on top; "blend": multiplied over it
  decor: "off",           // "fantasy": sketched mountains, coast ripples, sea creatures, compass
  lettering: "period",    // figurative maps: "period" lettering of their own, or "google" (Google's names, clickable)
  posterSize: "screen",   // Screen, A3 or A2: what the Poster button makes
  customTitle: "",       // your own title in the title box and on posters (blank: the place name)
  titleBox: "on",         // figurative maps: the title box (cartouche) and compass rose
  icons: "on",            // "on": Google's place icons stay visible (inked) on styles with their own lettering
  moveModeV2: true,       // set once effects-while-moving became the default
  trails: "on",           // "on": hiking trails from OpenStreetMap (OpenFreeMap tiles) from zoom 13
  paperWear: 0,           // 0-11: foxing, stains, coffee rings, splatters, folds, tears, burns
  decorInk: "#3a2a1c",
  decorPaper: "#e8d7b2",
  labelBlend: "normal",
  inkSepia: 0,            // ink styles: sepia-tone Google's roads and labels (not its water)
  waterTint: "",          // ink styles: wash Google's water in this colour    // "multiply": labels look printed into the paper
  keepWater: 0,           // %, keep Google's blue lakes and rivers when washing out its colours
  seaColor: "#abcde3",
  seaStrength: 0,         // 0-100, colour the sea inside the relief layer (cheap)
  contours: "off",        // off | auto (appear as you zoom in) | on
  contourStrength: 80,
  contourColor: "#8a6f52",
  // Hide map elements
  hideLabels: 0,          // 0 off, 1-3 size
  hideRoads: 0,           // 0 off, 1-4 width
  // While panning/zooming
  moveMode: "full",       // full | light | off
  renderQuality: "sharp", // sharp (screen resolution) | fast (lower resolution, smaller margin)
  // Split tone / gradient map
  shadowColor: "#1b2a49",
  highlightColor: "#ffcf8a",
  toneMode: "split",      // split | gradient
  toneStrength: 0,
  // Tint overlay
  tintColor: "#d2691e",
  tintBlend: "soft-light",
  tintStrength: 0,
  // Effects
  sharpen: 0,        // 0-100
  lightStrength: 0,  // relief lighting 0-100
  lightAngle: 315,   // degrees, compass direction of the light
  posterize: 0,      // 0 = off, else 2-12 colour steps
  grain: 0,          // 0-100
  vignette: 0        // %
};

var RS_PRESETS = [
  { id: "default", name: "Original", swatch: "linear-gradient(135deg,#a8d5a2,#f3efe0 55%,#9cc8e8)",
    values: {} },
  { id: "deep", name: "Deep Relief", swatch: "linear-gradient(135deg,#3d5a3a,#c9d6b8 50%,#253b2a)",
    values: { contrast: 125, blacks: -20, midtones: -10, saturate: 85, sharpen: 30, lightStrength: 45 } },
  { id: "topo", name: "Topo Paper", swatch: "linear-gradient(135deg,#e9d8b4,#c9a46a 60%,#7a5a33)",
    values: { sepia: 35, contrast: 115, saturate: 70, brightness: 104, tintColor: "#f4e4c1", tintBlend: "multiply", tintStrength: 25, grain: 25 } },
  { id: "outback", name: "Outback", swatch: "linear-gradient(135deg,#f0a35e,#b5462a 60%,#4a1e12)",
    values: { saturate: 120, contrast: 110, tintColor: "#d2691e", tintBlend: "soft-light", tintStrength: 45, vignette: 25 } },
  { id: "eucalypt", name: "Eucalypt", swatch: "linear-gradient(135deg,#c7d8c9,#7fa38a 55%,#3e5c4a)",
    values: { saturate: 80, contrast: 108, greenColor: "#4f7a5f", greenStrength: 80, waterColor: "#5c8a94", waterStrength: 60, landColor: "#e8e6d9", landStrength: 50 } },
  { id: "bathy", name: "Bathymetry", swatch: "linear-gradient(135deg,#0b2545,#13315c 50%,#eef4ed)",
    values: { waterColor: "#13315c", waterStrength: 100, landColor: "#efe9dc", landStrength: 70, greenColor: "#8da47e", greenStrength: 60, contrast: 112, lightStrength: 30 } },
  { id: "golden", name: "Golden Hour", swatch: "linear-gradient(135deg,#2b3a67,#c97b4a 55%,#ffcf8a)",
    values: { shadowColor: "#2b3a67", highlightColor: "#ffc078", toneMode: "split", toneStrength: 70, contrast: 112, blacks: -10, vignette: 30 } },
  { id: "tealorange", name: "Teal & Orange", swatch: "linear-gradient(135deg,#0f4c5c,#5f9ea0 45%,#f4a261)",
    values: { shadowColor: "#0f4c5c", highlightColor: "#f4a261", toneMode: "split", toneStrength: 75, contrast: 118, saturate: 110 } },
  { id: "hypso", name: "Hypsometric", swatch: "linear-gradient(135deg,#2e7d32,#f2d16b 45%,#b9783f 75%,#fff)",
    values: { heightStrength: 85, heightRamp: "atlas", lightStrength: 30, contrast: 108 } },
  { id: "alpine", name: "Alpine", swatch: "linear-gradient(135deg,#1b3a4b,#9ad1d4 55%,#ffffff)",
    values: { heightStrength: 80, heightRamp: "arctic", lightStrength: 40, saturate: 80, waterColor: "#16324f", waterStrength: 80 } },
  { id: "night", name: "Night Ops", swatch: "linear-gradient(135deg,#0d1b2a,#1b263b 50%,#3a86ff)",
    values: { invert: 100, hue: 180, contrast: 92, brightness: 90, saturate: 60, vignette: 20 } },
  { id: "blueprint", name: "Blueprint", swatch: "linear-gradient(135deg,#0b2a6b,#2f6bff 60%,#cfe0ff)",
    values: { shadowColor: "#06205c", highlightColor: "#dbe8ff", toneMode: "gradient", toneStrength: 100, invert: 100, grayscale: 100, contrast: 115 } },
  { id: "ink", name: "Ink Print", swatch: "linear-gradient(135deg,#1a1a1a,#7a6f5c 50%,#efe6d2)",
    values: { shadowColor: "#1d1a16", highlightColor: "#f1e7d0", toneMode: "gradient", toneStrength: 100, posterize: 5, grain: 35, contrast: 120 } },
  { id: "mono", name: "Mono Atlas", swatch: "linear-gradient(135deg,#111,#888 50%,#eee)",
    values: { grayscale: 100, contrast: 130, blacks: -15, sharpen: 20, lightStrength: 35 } }
];

function rsPresetSettings(preset, enabled) {
  var out = Object.assign({}, RS_DEFAULTS, preset.values);
  out.enabled = enabled;
  return out;
}

// Styles retired in 1.31: anyone on one moves to the style that replaced it, keeping their own switches.
var RS_RETIRED = { sanborn: "munster", cassini: "munster", ostown: "admiralty", swiss: "imhof", survey: "penink", pencil: "motoratlas", fantasy: "goldenage", ino: "edo",
  silkmap: "motoratlas", shikisai: "watercolour", riso: "watercolour", tanaka: "topographic", lamplight: "goldenage",
  hollandia: "admiralty", portolan: "admiralty", dufour: "munster", nolli: "munster", topographic: "penink", inkwash: "penink", shanshui: "penink", yujitu: "penink", mappamundi: "goldenage", idrisi: "goldenage" };
function rsMigrate(s) {
  var to = RS_RETIRED[s.styleId];
  if (!to) return s;
  var st = RS_STYLES.find(function (x) { return x.id === to; });
  var n = rsStyleSettings(st);
  ["moveMode", "moveModeV2", "paperWear", "trails", "icons", "enabled", "customTitle"].forEach(function (k) { if (k in s) n[k] = s[k]; });
  n.styleId = to;
  return n;
}
// ---- Paid tier (ExtensionPay) ----
// The figurative maps and clean saved pictures are a one-time US$9.99 unlock. Free users can preview
// every figurative map with an upgrade sticker, and save pictures with a small watermark.
var WM_PAY_ID = "wondermaps";   // this extension's id at extensionpay.com
var WM_PRICE = "US$9.99";
var WM_PERSONAL = false;         // the personal build is always unlocked
function rsIsFigurative(s) { return !!(s && s.decor === "fantasy"); }

function rsLoad(cb) {
  chrome.storage.local.get({ rs_settings: RS_DEFAULTS }, function (r) {
    var raw = r.rs_settings || {}, s = Object.assign({}, RS_DEFAULTS, raw), m = rsMigrate(s);
    if (!raw.moveModeV2) { if (m === s) m = Object.assign({}, s); m.moveMode = "full"; m.moveModeV2 = true; }   // effects now stay on while moving
    if (m !== s) chrome.storage.local.set({ rs_settings: m });
    cb(m);
  });
}

var RS_RAMPS = {
  wallmap:    { name: "Wall Map",    stops: ["#3f8a45", "#5fa04c", "#93bb5a", "#cdcf73", "#e3c47e", "#cc9e68", "#a77b58", "#f1ece2"] },
  rainforest: { name: "Rainforest",  stops: ["#0b6b4b", "#12805a", "#239a68", "#4fb27a", "#93cf9f", "#d9f0df", "#fbfdfb"] },
  highland:   { name: "Highland",    stops: ["#4a8a52", "#66a060", "#8db673", "#abc28b", "#bfc9a6", "#dadfd0"] },
  tropics:    { name: "Tropics",     stops: ["#3d9a4a", "#5fb04f", "#8fc45a", "#c3d46e", "#e1d08a", "#efe6c8"] },
  redcentre: { name: "Red Centre", stops: ["#e8b676", "#df9a5c", "#d17b48", "#c0663e", "#a8553a", "#93503f"] },
  snowfield: { name: "Snowfield", stops: ["#a9b7bd", "#c7d1d6", "#e0e7eb", "#f1f4f6", "#ffffff"] },
  cyanotype: { name: "Cyanotype", stops: ["#4d7eaa", "#6c97bf", "#97b8d5", "#c5d9ea"] },
  inkwash:   { name: "Ink Wash",  stops: ["#e8dcc6", "#efe5d2", "#f5eee0"] },
  topo:      { name: "Topo",      stops: ["#f3efe3", "#f6f3ea"] },
  watercolour: { name: "Watercolour", stops: ["#7fb8ad", "#9fcab8", "#c9d9b2", "#e3d7a6", "#dcbc8c", "#b9a184", "#efe8dc"] },
  penink:      { name: "Pen & Ink",   stops: ["#e3d1a8", "#e9d8b4", "#eee0c2"] },
  riso:        { name: "Risograph",   stops: ["#4b9aa6", "#79b4b0", "#b3cbb6", "#efd9c2", "#f3b8b4", "#ec8fa5"] },
  pencil:      { name: "Pencil",      stops: ["#86c06c", "#c3d96b", "#f1d45e", "#ee9e5b", "#d46f62", "#9c7bb5"] },
  motoratlas:  { name: "Motor Atlas", stops: ["#cfe8c6", "#e3efbf", "#f6ecb4", "#f6d9ad", "#efc0a8", "#dcb0bb", "#c9a9c9"] },
  linocut:     { name: "Linocut",     stops: ["#dcbd88", "#e4c896"] },
  parchment: { name: "Parchment", stops: ["#d6bf94", "#dcc69e", "#e2cea8", "#e7d6b2", "#eadbb9"] },
  chartland: { name: "Chart Buff", stops: ["#ece2c8", "#efe6cf", "#f2ead7", "#f4eddc"] },
  edo:       { name: "Washi", stops: ["#e6d7b0", "#e9dcb8", "#ecdfbf", "#eee3c6"] },
  tanaka:    { name: "Tanaka Grey", stops: ["#76797b", "#828587", "#8e9193", "#9a9d9f", "#a7aaac"] },
  imhof:     { name: "Imhof", stops: ["#8fa483", "#b3bf95", "#d6d2a6", "#e9e1bf", "#f3eedc", "#ffffff"] },
  silkmap:   { name: "Silk Layers", stops: ["#c5dbac", "#dfe3b2", "#ebd9a2", "#e2bc8e", "#d39c86", "#bb84a0", "#9d78b0"] },
  hanji:     { name: "Hanji", stops: ["#e6d7b1", "#e9dbb7", "#ecdfbd", "#eee3c3"] },
  cream:     { name: "Cream", stops: ["#f1ecdd", "#f3eee1", "#f5f1e5", "#f7f3e9"] },
  stone:     { name: "Rubbing Stone", stops: ["#151514", "#191918", "#1d1d1b", "#21211f", "#252523"] },
  silk:      { name: "Silk", stops: ["#e2dac4", "#e6dfcb", "#e9e3d1", "#ece7d7"] },
  vellum:    { name: "Vellum", stops: ["#e2cda0", "#e6d3a8", "#e9d8b0", "#ecddb8"] },
  sovpaper:  { name: "Survey White", stops: ["#f3f0e5", "#f4f1e7", "#f5f3ea", "#f7f5ed"] },
  goldage:   { name: "Atlas Paper", stops: ["#ece0c2", "#efe5ca", "#f2e9d2", "#f4ecd8"] },
  whitepaper: { name: "White Paper", stops: ["#ebe8e0", "#efece5", "#f3f1eb", "#f6f4ef"] },
  lamplight: { name: "Lamplight", stops: ["#18110a", "#1f160d", "#261b10", "#2d2014", "#352618"] },
  explorer:  { name: "Explorer",    stops: ["#b9c58f", "#cfd3a0", "#e4dcae", "#dccb9c", "#c7b58f", "#b3a990", "#d9d6cc", "#f7f6f1"] },
  swiss:    { name: "Swiss",    stops: ["#b4c79c", "#cbd4a8", "#e0dcb6", "#ebe3cb", "#f7f4ee"] },
  natural:  { name: "Natural",  stops: ["#86ad74", "#a6c183", "#cbcc96", "#c6a77d", "#a88b70", "#e9e1d3"] },
  survey:   { name: "Survey",   stops: ["#ecece4", "#f7f6f1"] },
  shikisai: { name: "Shikisai", stops: ["#a9c7ad", "#c9d8b4", "#e6dcae", "#e2c79a", "#c6ae8c", "#8a9cb4"] },
  vintage:  { name: "Vintage",  stops: ["#dcd8b2", "#e8dcb2", "#ddc49c", "#cba882", "#f1e6cd"] },
  moon:     { name: "Moonlit",  stops: ["#0a1626", "#12304a", "#1f5a6e", "#5fa3a6"] },
  atlas:    { name: "Atlas",    stops: ["#7fbf6a", "#c5dd8a", "#f3e3a1", "#dcb27f", "#b98d6e", "#ffffff"] },
  earth:    { name: "Earth",    stops: ["#8fae8a", "#c3cc97", "#e3d5ad", "#c9ad8c", "#f2ede6"] },
  arctic:   { name: "Arctic",   stops: ["#1b3a4b", "#3f7c8c", "#9ad1d4", "#e6f4f1", "#ffffff"] },
  spectral: { name: "Spectral", stops: ["#5e4fa2", "#3288bd", "#66c2a5", "#e6f598", "#fee08b", "#f46d43", "#9e0142"] },
  magma:    { name: "Magma",    stops: ["#1c1044", "#5d177f", "#b5367a", "#fb8761", "#fcfdbf"] },
  custom:   { name: "Custom",   stops: null }
};
function rsRampStops(s) {
  return s.heightRamp === "custom" ? [s.heightLow, s.heightHigh] : RS_RAMPS[s.heightRamp].stops;
}
function rsRampCss(stops) { return "linear-gradient(90deg," + stops.join(",") + ")"; }

// Saved presets (stored separately from the current settings)
function rsLoadCustom(cb) {
  chrome.storage.local.get({ rs_custom: [] }, function (r) { cb(r.rs_custom || []); });
}

// Styles: complete looks built on the relief renderer. Simple controls adjust them.
var RS_STYLE_BASE = { heightStrength: 100, heightAuto: true, heightBlend: "multiply", flatten: 85,
  terrainLight: "soft", sunAngle: 315, labelMode: "crisp", contours: "auto",
  labelContrast: 170, sharpen: 70, grain: 100, keepWater: 100, layering: "top" };
var RS_STYLES = [
  { id: "original", name: "Original", swatch: "linear-gradient(135deg,#c8ead1,#f6f6f4 55%,#9fd3ee)", values: null },
  { id: "natural", name: "Natural Earth", note: "Naturalistic greens and tans",
    swatch: "linear-gradient(135deg,#55657a,#a3bf8a 40%,#d9cfa3 75%,#fffaf0)",
    values: { contourColor: "#8b6f4e", heightRamp: "natural", terrainRelief: 60, terrainColour: 95, terrainHaze: 15,
      shadowTint: "#68768a", highlightTint: "#fffaf0", hazeColor: "#e2eae6", neutralColor: "#f2f0ea",
      seaColor: "#a2c6dc", seaStrength: 100 } },
  { id: "imhof", name: "Imhof", note: "A Swiss school-atlas relief painting (Eduard Imhof): blue-violet shadows, sunlit yellow slopes, valleys fading into blue air",
    swatch: "linear-gradient(135deg,#4c5584,#8fa483 35%,#d6d2a6 65%,#fff1c4)",
    values: { heightRamp: "imhof", terrainRelief: 90, terrainColour: 100, terrainHaze: 75, terrainSoftness: 260, terrainDepth: 120, terrainLight: "soft",
      contours: "off", shadowTint: "#4c5584", highlightTint: "#fff1c4", hazeColor: "#a9b8c9", neutralColor: "#eef0ea", seaColor: "#9fbfd6", seaStrength: 100 } },
  { id: "explorer", name: "Explorer", note: "Classic airbrushed atlas: sage lowlands, khaki uplands, pale peaks, soft strong relief, blue water",
    swatch: "linear-gradient(135deg,#9fb07c,#e4dcae 35%,#c7b58f 60%,#4a5048 80%,#f7f6f1)",
    values: { contourColor: "#7d7358", heightRamp: "explorer", terrainRelief: 82, terrainColour: 100, terrainHaze: 10,
      terrainLight: "soft", sunAngle: 315, flatten: 95, terrainSoftness: 230, terrainDepth: 170,
      shadowTint: "#3b4436", highlightTint: "#fffbea", hazeColor: "#e9eee8", neutralColor: "#efe9d6",
      seaColor: "#a9cbd9", seaStrength: 100, keepWater: 120, grain: 25 } },
  { id: "vintage", name: "Vintage Atlas", note: "Warm paper, brown hachure tones",
    swatch: "linear-gradient(135deg,#6a4b36,#c9c79a 40%,#d9b98a 70%,#f1e6cf)",
    values: { contourColor: "#8a5a3a", heightRamp: "vintage", terrainRelief: 60, terrainColour: 75, terrainHaze: 35, labelMode: "soft",
      shadowTint: "#8d6d55", highlightTint: "#fff4de", hazeColor: "#f2e9d4", neutralColor: "#f3e9d3",
      seaColor: "#b3d0cc", seaStrength: 100, vignette: 14 } },
  { id: "wallmap", name: "Wall Map", note: "Retro physical wall map: rich greens to tan uplands, faded print",
    swatch: "linear-gradient(135deg,#3f8a45,#93bb5a 30%,#e3c47e 60%,#a77b58 82%,#f1ece2)",
    values: { contourColor: "#6b5236", heightRamp: "wallmap", terrainRelief: 80, terrainColour: 95, terrainHaze: 8,
      terrainSoftness: 125, terrainDepth: 190,
      shadowTint: "#384a55", highlightTint: "#fff4d8", hazeColor: "#e6efe1", neutralColor: "#f0ede2",
      seaColor: "#79aedb", seaStrength: 100 } },
  { id: "rainforest", name: "Rainforest", note: "Deep emerald lowlands, moss ranges, misty valleys",
    swatch: "linear-gradient(135deg,#06382a,#0b6b4b 30%,#239a68 55%,#93cf9f 80%,#fbfdfb)",
    values: { contourColor: "#1f5a45", heightRamp: "rainforest", terrainRelief: 80, terrainColour: 100, terrainHaze: 40,
      terrainSoftness: 115, terrainDepth: 170,
      shadowTint: "#0f3a33", highlightTint: "#ffffff", hazeColor: "#eef7f2", neutralColor: "#f8fbf9",
      seaColor: "#6eaab9", seaStrength: 100 } },
  { id: "highland", name: "Highland", note: "Cool greens to grey-green tops, blue-grey haze",
    swatch: "linear-gradient(135deg,#3d5263,#5d8f5a 35%,#9db57f 60%,#c4c9b3 80%,#eef0ea)",
    values: { contourColor: "#56644f", heightRamp: "highland", terrainRelief: 80, terrainColour: 100, terrainHaze: 28,
      terrainSoftness: 110, terrainDepth: 150, sunAngle: 300,
      shadowTint: "#33465c", highlightTint: "#fbfbf0", hazeColor: "#dbe5e6", neutralColor: "#edf0e8",
      seaColor: "#6f96b3", seaStrength: 100 } },
  { id: "tropics", name: "Tropics", note: "Vivid greens, golden light, turquoise sea",
    swatch: "linear-gradient(135deg,#2bb3b8,#3d9a4a 35%,#8fc45a 60%,#e1d08a 82%,#fff1c4)",
    values: { contourColor: "#4d6b33", heightRamp: "tropics", terrainRelief: 75, terrainColour: 100, terrainHaze: 15,
      terrainSoftness: 110, terrainDepth: 160, terrainLight: "golden",
      shadowTint: "#2f4e5a", highlightTint: "#fff3c8", hazeColor: "#e9f2df", neutralColor: "#f2f0e2",
      seaColor: "#36b6bd", seaStrength: 100 } },
  { id: "redcentre", name: "Red Centre", note: "Desert ochres: sand plains, red ranges, purple shadows",
    swatch: "linear-gradient(135deg,#4a2c3a,#9a4a37 30%,#cd7343 55%,#e6b071 80%,#ffe2b0)",
    values: { contourColor: "#7a3a2c", heightRamp: "redcentre", terrainRelief: 80, terrainColour: 95, terrainHaze: 15,
      terrainSoftness: 115, terrainDepth: 160,
      shadowTint: "#4c2d3d", highlightTint: "#ffe4b5", hazeColor: "#f2d8bb", neutralColor: "#ecd3b3",
      seaColor: "#5d9fc4", seaStrength: 100 } },
  { id: "snowfield", name: "Snowfield", note: "Winter alpine: white land, blue shadows",
    swatch: "linear-gradient(135deg,#3e5a8a,#a9b7bd 40%,#e0e7eb 70%,#ffffff)",
    values: { contourColor: "#7d95b0", heightRamp: "snowfield", terrainRelief: 80, terrainColour: 85, terrainHaze: 30,
      terrainSoftness: 105, terrainDepth: 140,
      shadowTint: "#465d8c", highlightTint: "#ffffff", hazeColor: "#e8eff5", neutralColor: "#eef2f5",
      seaColor: "#4b7aa6", seaStrength: 100 } },
  { id: "cyanotype", name: "Cyanotype", note: "Prussian-blue relief, like an old sun print",
    swatch: "linear-gradient(135deg,#0b2a4f,#4d7eaa 45%,#97b8d5 75%,#e9f2fa)",
    values: { contourColor: "#163f6c", heightRamp: "cyanotype", terrainRelief: 80, terrainColour: 100, terrainHaze: 10,
      terrainSoftness: 110, terrainDepth: 150, flatten: 100,
      shadowTint: "#0e2d55", highlightTint: "#eef5fc", hazeColor: "#d3e3f0", neutralColor: "#d7e5f1",
      seaColor: "#1d4a78", seaStrength: 100 } },
  { id: "watercolour", name: "Watercolour", note: "Viridian, ochre and burnt sienna washes with cobalt shadows",
    swatch: "linear-gradient(135deg,#7fb8ad,#d9d8a6 35%,#d1906f 60%,#4a5f9a 80%,#efe8dc)",
    values: { heightRamp: "watercolour", terrainRelief: 65, terrainColour: 95, terrainHaze: 50, terrainSoftness: 260, terrainDepth: 150,
      contours: "off", shadowTint: "#4a5f9a", highlightTint: "#fffaf0", hazeColor: "#dcebee", neutralColor: "#f3eee5",
      seaColor: "#8fc3dd", seaStrength: 100 } },
  { id: "penink", name: "Topographic", note: "Iron-gall ink contours and shading on aged paper, like a hand-inked survey sheet",
    swatch: "repeating-radial-gradient(circle at 40% 60%,#e6d6b0 0 4px,#2e2118 4px 5px)",
    values: { heightRamp: "penink", terrainRelief: 70, terrainColour: 35, terrainHaze: 0, terrainSoftness: 90, terrainDepth: 140,
      terrainLight: "midday", contours: "on", contourStrength: 75, contourColor: "#2e2118",
      shadowTint: "#2e2118", highlightTint: "#f8efda", hazeColor: "#e9d9b6", neutralColor: "#e8d8b4",
      seaColor: "#ddcaa2", seaStrength: 70, vignette: 18 } },
  { id: "motoratlas", name: "Motor Atlas", note: "1950s road atlas: flat pastel layer tints, mint to lilac",
    swatch: "linear-gradient(135deg,#cfe8c6 0 25%,#f6ecb4 25% 50%,#efc0a8 50% 75%,#c9a9c9 75%)",
    values: { heightRamp: "motoratlas", heightBands: 8, terrainRelief: 30, terrainColour: 100, terrainHaze: 0, terrainSoftness: 130, terrainDepth: 120,
      contours: "off", shadowTint: "#6b6070", highlightTint: "#fffdf4", hazeColor: "#f7f3e6", neutralColor: "#f7f3e6",
      seaColor: "#a8d8ee", seaStrength: 100 } },
  { id: "linocut", name: "Linocut", note: "Bold carved relief, black ink on kraft paper",
    swatch: "linear-gradient(135deg,#141414,#141414 35%,#dcbd88 36%,#e4c896)",
    values: { heightRamp: "linocut", terrainRelief: 100, terrainColour: 25, terrainHaze: 0, terrainSoftness: 45, terrainDepth: 380,
      terrainLight: "midday", contours: "off", shadowTint: "#111111", highlightTint: "#f6e6c4", hazeColor: "#e2c693", neutralColor: "#e2c693",
      seaColor: "#cdb184", seaStrength: 70 } },
  { id: "admiralty", name: "Admiralty Chart", note: "A British sea chart with an Ordnance Survey inland: soundings, depth lines and a chart rose at sea; hachured hills, woods and rivers ashore; the Victorian town plan, buildings hatched in pink, when you zoom into a town",
    swatch: "repeating-linear-gradient(45deg,#b04a3a 0 1px,#efc2b6 1px 4px) 15% 25%/22% 30% no-repeat,radial-gradient(circle at 70% 30%,#1c2329 0 1px,transparent 2px),linear-gradient(135deg,#f6f3ea 55%,#cfe1e7 56%,#9cc3d3)",
    values: { decorCity: "os", decorStreets: "fell", heightRamp: "chartland", terrainRelief: 10, terrainColour: 40, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 60,
      contours: "off", shadowTint: "#6b6252", highlightTint: "#ffffff", hazeColor: "#f2ead7", neutralColor: "#f2ead7",
      seaColor: "#f7f5ee", seaStrength: 100, decor: "fantasy", decorKind: "admiralty", decorDense: 0.9, decorCoast: "#c9b98f", decorSea: "#9cc3d3",
      decorCreatures: "off", paperWear: 1, keepWater: 90, inkSepia: 60, waterTint: "#cfe1e7", labelContrast: 100, labelBlend: "multiply",
      decorInk: "#1c2329", decorPaper: "#f6f3ea", decorWaterInk: "#1f3747", decorRed: "#b04a3a", decorTint: "#efc2b6", decorBorder: "#7a2a1e", decorRoadFill: "#f6f3ea",
      decorPaperTex: 0.45, grain: 25, vignette: 10 } },
  { id: "edo", name: "Edo", note: "A painted Edo-period map: wave-pattern seas, red roads, names on paper slips",
    swatch: "radial-gradient(ellipse at 35% 60%,#3f6b52 0 18%,transparent 30%),repeating-radial-gradient(circle at 80% 100%,#2c4f73 0 1px,#c9dfe0 1px 5px)",
    values: { heightRamp: "edo", terrainRelief: 22, terrainColour: 50, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 40,
      contours: "off", shadowTint: "#6b5a3a", highlightTint: "#fffaf0", hazeColor: "#ecdfbf", neutralColor: "#ecdfbf",
      seaColor: "#c9dfe0", seaStrength: 100, decor: "fantasy", decorKind: "edo", decorSurvey: true, decorScript: "brush", decorLang: "local", decorBoxed: true,
      decorBoxFill: "#fbf6e8", decorMount: "#3f6b52", decorMountLight: "#a8c99c", decorCoast: "#b9a66e", decorSea: "#7fa9b4",
      decorWaterInk: "#2c4f73", decorRoadFill: "#c23b22", decorRed: "#b8321f", decorBorder: "#c23b22", decorInk: "#2a241c", decorPaper: "#efe5c8",
      decorCreatures: "off", paperWear: 2, keepWater: 70, inkSepia: 40, waterTint: "#a9c7cc", labelContrast: 100, labelBlend: "multiply",
      decorPaperTex: 0.6, grain: 30, vignette: 10 } },
  { id: "frontier", name: "Frontier Survey", note: "An early explorer's survey: rivers traced heavily, copperplate script, notes on the unexplored country",
    swatch: "linear-gradient(160deg,transparent 45%,#26394a 46% 48%,transparent 49%),linear-gradient(135deg,#e9d8b0,#d6bf94)",
    values: { decorCity: "nolli", heightRamp: "parchment", terrainRelief: 14, terrainColour: 60, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 80,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#f7ecd2", hazeColor: "#e9d9b5", neutralColor: "#e9d9b5",
      seaColor: "#dccaa2", seaStrength: 100, decor: "fantasy", decorKind: "frontier", decorScript: "script", decorDense: 0.9,
      decorCoast: "#b49a62", decorSea: "#7d9a95", decorCreatures: "off", paperWear: 4, keepWater: 75, inkSepia: 85, waterTint: "#7f9b98",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#2e2115", decorPaper: "#e9d8b0", decorWaterInk: "#26394a", decorRed: "#7d3a20",
      decorBorder: "#9a5a2e", decorRoadFill: "#9a5a2e", grain: 40, vignette: 22 } },
  { id: "munster", name: "Munster", note: "A hand-coloured 19th-century German atlas sheet: dense hachures, Fraktur names in German, red post roads, borders washed in colour. Zoom into a city for a Nolli-style plan of every building",
    swatch: "repeating-linear-gradient(60deg,#2a2118 0 1px,transparent 1px 3px) 0 0/55% 100% no-repeat,linear-gradient(90deg,transparent 0 62%,#c0587a 62% 70%,transparent 70%),linear-gradient(0deg,transparent 0 40%,#b8322a 40% 44%,transparent 44%),#f1e7cf",
    values: { heightRamp: "chartland", terrainRelief: 6, terrainColour: 25, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 60,
      contours: "off", shadowTint: "#6b5a44", highlightTint: "#fffaf0", hazeColor: "#f1e7cf", neutralColor: "#f1e7cf",
      seaColor: "#dfe6e0", seaStrength: 100, decor: "fantasy", decorKind: "dufour", decorScript: "fraktur", decorLang: "de", decorCity: "nolli", decorDense: 1.3, decorLit: 0.5, decorShade: 1.25,
      decorWoodWash: "#cdd7a8", decorCoast: "none", decorCreatures: "off", paperWear: 2, keepWater: 70, inkSepia: 30, waterTint: "#b9cfd6",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#2a2118", decorPaper: "#f1e7cf", decorWaterInk: "#2f5f8f", decorRed: "#b8322a",
      decorGreen: "#6f8a4a", decorRoadFill: "#c8463a", decorBorder: "#c0587a", decorPaperTex: 0.45, grain: 22, vignette: 10 } },
  { id: "goldenage", name: "Golden Age Atlas", note: "After Blaeu and Ortelius: stippled seas, the Maelstrom, hand-coloured frontiers",
    swatch: "radial-gradient(circle at 30% 65%,#2a2016 0 1px,transparent 2px),radial-gradient(circle at 60% 40%,#86ad72 0 8%,transparent 9%),linear-gradient(135deg,#f2e8cf,#e0d0a8)",
    values: { decorCity: "nolli", heightRamp: "goldage", terrainRelief: 25, terrainColour: 40, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 40,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#fffaf0", hazeColor: "#f0e6cc", neutralColor: "#f0e6cc",
      seaColor: "#f0e6cc", seaStrength: 100, decor: "fantasy", decorKind: "golden", decorCoast: "#7fa35a", decorSea: "#6f9fb0",
      paperWear: 0, keepWater: 50, inkSepia: 85, waterTint: "#8fb2b5", labelContrast: 100, labelBlend: "multiply",
      decorInk: "#2a2016", decorPaper: "#f2e8cf", decorWaterInk: "#2a3a40", decorRed: "#9b2f22", decorGreen: "#4f7a45",
      grain: 35, vignette: 16 } },
  { id: "genshtab", name: "General Staff", note: "A Soviet General Staff topographic sheet: brown contours, green woods, Cyrillic names, kilometre grid, sheet number",
    swatch: "repeating-linear-gradient(0deg,rgba(20,20,20,.45) 0 1px,transparent 1px 12px),radial-gradient(circle at 30% 60%,#9ccc8a 0 22%,transparent 23%),repeating-radial-gradient(circle at 70% 40%,#a8693e 0 1px,#f6f3ea 1px 5px)",
    values: { decorCity: "sanborn", heightRamp: "sovpaper", terrainRelief: 4, terrainColour: 40, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 30,
      contours: "on", contourStrength: 95, contourColor: "#a8693e", shadowTint: "#7a6a5a", highlightTint: "#ffffff",
      hazeColor: "#f6f3ea", neutralColor: "#f6f3ea", seaColor: "#bcdcec", seaStrength: 100, decor: "fantasy", decorKind: "genshtab",
      decorScript: "sov", decorLang: "cyr", decorCoast: "none", decorCreatures: "off", paperWear: 1, keepWater: 100, waterTint: "#a9d0e6",
      inkSepia: 0, labelContrast: 100, labelBlend: "multiply", decorInk: "#151515", decorPaper: "#f6f3ea", decorWaterInk: "#1d5f99",
      decorRed: "#c8102e", decorRoadFill: "#e57a32", decorBorder: "#7a4fa0", decorGreen: "#a6d394", decorPaperTex: 0.15, vignette: 5, grain: 12 } },
  { id: "daedong", name: "Daedong", note: "After Kim Jeong-ho's woodblock map of Korea (1861): mountains as one web of ridgelines, double-line rivers",
    swatch: "repeating-linear-gradient(60deg,transparent 0 6px,#1d1a16 6px 8px),repeating-linear-gradient(-60deg,transparent 0 9px,#1d1a16 9px 10px),#ecdfbd",
    values: { decorCity: "sanborn", heightRamp: "hanji", terrainRelief: 3, terrainColour: 20, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 20,
      contours: "off", shadowTint: "#6b5a3a", highlightTint: "#fffaf0", hazeColor: "#ecdfbd", neutralColor: "#ecdfbd", seaColor: "#e2dbc2", seaStrength: 100,
      decor: "fantasy", decorCreatures: "off", decorCoast: "none", labelContrast: 100, labelBlend: "multiply", decorKind: "daedong", decorScript: "brush", decorLang: "local", paperWear: 2, keepWater: 40, waterTint: "#d6d3bf", inkSepia: 40,
      decorInk: "#1d1a16", decorPaper: "#ecdfbd", decorWaterInk: "#1d1a16", decorRed: "#b8321f", decorRoadFill: "#b8321f", decorPaperTex: 0.6, grain: 35, vignette: 12 } },
  { id: "landeskarte", name: "Swiss National Map", note: "The Swiss Landeskarte: grey rock drawn on the cliffs, brown contours, blue water, red and yellow roads. Best in mountains",
    swatch: "repeating-linear-gradient(70deg,#55585c 0 1px,transparent 1px 4px) 0 0/40% 100% no-repeat,repeating-radial-gradient(circle at 70% 40%,#b07a4a 0 1px,#f7f5ef 1px 6px),linear-gradient(90deg,#f7f5ef,#c9dfb1)",
    values: { heightRamp: "whitepaper", terrainRelief: 28, terrainColour: 10, terrainHaze: 0, terrainSoftness: 200, terrainDepth: 110,
      contours: "on", contourStrength: 80, contourColor: "#b0784a", shadowTint: "#5d6a78", highlightTint: "#fffdf2",
      hazeColor: "#f7f5ef", neutralColor: "#f7f5ef", seaColor: "#c6e1f0", seaStrength: 100, decor: "fantasy", decorKind: "swiss",
      decorScript: "sans", decorCoast: "none", decorCreatures: "off", decorStreets: "plain", paperWear: 0, keepWater: 100, waterTint: "#a7d0ea",
      inkSepia: 0, labelContrast: 100, labelBlend: "multiply", decorInk: "#1c1c1c", decorPaper: "#f7f5ef", decorWaterInk: "#2a78b5",
      decorRed: "#d52b1e", decorBorder: "#9b3b7a", decorGreen: "#c9dfb1", decorPaperTex: 0, vignette: 0, grain: 6 } },
  { id: "directory", name: "Street Directory", note: "The glovebox street directory (Gregory's, UBD, the A\u2013Z): roads coloured by size, street names, a lettered grid. Zoom into a city",
    swatch: "linear-gradient(90deg,transparent 0 30%,#e35a33 30% 38%,transparent 38% 62%,#f6cf4d 62% 68%,transparent 68%),linear-gradient(0deg,transparent 0 45%,#f29a35 45% 52%,transparent 52%),#f7f4ea",
    values: { heightRamp: "sovpaper", terrainRelief: 0, terrainColour: 0, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 0,
      contours: "off", shadowTint: "#777777", highlightTint: "#ffffff", hazeColor: "#f7f4ea", neutralColor: "#f7f4ea", seaColor: "#b9dcef", seaStrength: 100,
      decor: "fantasy", decorKind: "directory", decorScript: "sans", decorCoast: "none", decorCreatures: "off", decorStreets: "bold",
      paperWear: 0, keepWater: 100, waterTint: "#9fd0ec", inkSepia: 0, labelContrast: 100, labelBlend: "multiply",
      decorInk: "#2b2b2b", decorPaper: "#f7f4ea", decorWaterInk: "#2a7ab0", decorRed: "#e35a33", decorBorder: "#7a4fa0", decorGreen: "#cfe6b8", decorPaperTex: 0, vignette: 0, grain: 5 } },
  { id: "usgs", name: "USGS Quadrangle", note: "A 1950s US Geological Survey quad sheet: brown contours, green woods, red highways, black roads and buildings",
    swatch: "repeating-radial-gradient(circle at 30% 60%,#a86a3c 0 1px,transparent 1px 6px),linear-gradient(90deg,transparent 0 55%,#d8432f 55% 60%,transparent 60%),linear-gradient(135deg,#cfe5c1 0 40%,#fbfaf4 40%)",
    values: { heightRamp: "sovpaper", terrainRelief: 0, terrainColour: 0, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 0,
      contours: "on", contourStrength: 95, contourColor: "#a86a3c", shadowTint: "#777777", highlightTint: "#ffffff",
      hazeColor: "#fbfaf4", neutralColor: "#fbfaf4", seaColor: "#bfe0f0", seaStrength: 100, decor: "fantasy", decorKind: "usgs",
      decorScript: "sans", decorCoast: "none", decorCreatures: "off", decorStreets: "plain", paperWear: 1, keepWater: 100, waterTint: "#a6d3ec",
      inkSepia: 0, labelContrast: 100, labelBlend: "multiply", decorInk: "#1a1a1a", decorPaper: "#fbfaf4", decorWaterInk: "#2a7ab0",
      decorRed: "#d8432f", decorBorder: "#1a1a1a", decorGreen: "#cfe5c1", decorPaperTex: 0.1, vignette: 3, grain: 8 } },
  { id: "moonlit", name: "Moonlit", note: "Night relief with glowing ridges",
    swatch: "linear-gradient(135deg,#050b14,#12304a 50%,#5fa3a6 85%,#bff0ea)",
    values: { contourColor: "#3e8a86", heightRamp: "moon", heightBlend: "screen", terrainRelief: 70, terrainColour: 100, terrainHaze: 25,
      shadowTint: "#000000", highlightTint: "#a8ece6", hazeColor: "#0b1a2a", neutralColor: "#0d1b2a",
      flatten: 60, mapInvert: 100, mapHue: 180, mapBrightness: 80, mapContrast: 95, layering: "blend" } }
];
function rsStyleSettings(style) {
  if (!style.values) return Object.assign({}, RS_DEFAULTS, { enabled: true });
  return Object.assign({}, RS_DEFAULTS, RS_STYLE_BASE, style.values, { enabled: true });
}

// ---- Posters: the map framed on cream paper, a red title and a line beneath, A-series proportions ----
// Used by the panel (screen-size posters), the page (print-size posters) and the 3D view.
// A map image exactly WM_POSTER_MAP(W) in size fills the frame with nothing cropped.
function wmPosterMap(W) {   // the map area for a poster W pixels wide (landscape, A-series)
  var w = Math.round(W / 1.11), m = Math.round(w * 0.055), H = Math.round((w + 2 * m) / Math.SQRT2), band = Math.round(H * 0.15);
  return { w: w, h: H - 2 * m - band };
}
function wmPosterFrame(im, title, sub) {
  function spaced(g, text, x, y, track) {
    var w = 0, ch = text.split(""); ch.forEach(function (c) { w += g.measureText(c).width + track; }); w -= track;
    var cx = x - w / 2; g.textAlign = "left";
    ch.forEach(function (c) { g.fillText(c, cx, y); cx += g.measureText(c).width + track; });
  }
  var w = im.width, m = Math.round(w * 0.055), W = w + 2 * m, H = Math.round(W / Math.SQRT2), band = Math.round(H * 0.15);
  var mh = Math.min(im.height, H - 2 * m - band), sy = Math.round((im.height - mh) / 2);
  if (mh < im.height * 0.75) { H = Math.round(im.height * 0.92 + 2 * m + band); mh = H - 2 * m - band; sy = Math.round((im.height - mh) / 2); }
  var c = document.createElement("canvas"); c.width = W; c.height = H;
  var g = c.getContext("2d");
  g.fillStyle = "#f3ead4"; g.fillRect(0, 0, W, H);
  var n = Math.min(400000, Math.round(W * H / 900)), dot = Math.max(1.5, W / 2000);   // a little paper tooth
  for (var i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(120,90,50,0.05)" : "rgba(255,255,255,0.18)"; g.fillRect(Math.random() * W, Math.random() * H, dot, dot); }
  g.drawImage(im, 0, sy, w, mh, m, m, w, mh);
  var u = W / 1000;
  g.strokeStyle = "#2e3a2c"; g.lineWidth = 2.2 * u; g.strokeRect(m - 4 * u, m - 4 * u, w + 8 * u, mh + 8 * u);
  g.strokeStyle = "#3f6b4c"; g.lineWidth = 0.8 * u; g.strokeRect(m - 9 * u, m - 9 * u, w + 18 * u, mh + 18 * u);
  var ty = m + mh + band * 0.52;
  g.fillStyle = "#b2281f"; g.textBaseline = "alphabetic";
  var size = 42 * u, T = (title || "Wonder Maps").toUpperCase();
  while (size > 14 * u) { g.font = size + 'px "WM Goudy", Georgia, serif'; var tw = 0; T.split("").forEach(function (ch) { tw += g.measureText(ch).width + size * 0.18; }); if (tw < w * 0.86) break; size -= 2 * u; }
  g.font = size + 'px "WM Goudy", Georgia, serif';
  spaced(g, T, W / 2, ty, size * 0.18);
  g.fillStyle = "#3f6b4c"; g.fillRect(W / 2 - 60 * u, ty + 13 * u, 120 * u, 1.4 * u);
  g.fillStyle = "#3a2f25"; g.font = "italic " + (15 * u) + 'px "WM Goudy", Georgia, serif'; g.textAlign = "center";
  g.fillText(sub || "", W / 2, ty + 36 * u);
  g.font = (7.5 * u) + 'px "WM Goudy", Georgia, serif'; g.fillStyle = "rgba(58,47,37,0.7)";
  g.textAlign = "left"; g.fillText("Map data \u00a9 Google, OpenStreetMap contributors \u00b7 Elevation: Mapterhorn, AWS Terrain Tiles", m, H - m * 0.45);
  g.textAlign = "right"; g.fillText("Made with Wonder Maps", m + w, H - m * 0.45);
  return c;
}
var WM_PRINT_URL = "https://wondermaps-prints.wondermaps-prints.workers.dev";   // the print service (print-service/), once deployed; empty hides "Order a print"
var WM_POSTER_SIZES = { screen: null, A3: 4961, A2: 7016 };   // poster widths in pixels: 300 dpi, landscape
function wmDeg(v, pos, neg) { return Math.abs(v).toFixed(3) + "\u00b0 " + (v >= 0 ? pos : neg); }
