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
  icons: "on",            // "on": Google's place icons stay visible (inked) on styles with their own lettering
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
  moveMode: "light",      // full | light | off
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

function rsLoad(cb) {
  chrome.storage.local.get({ rs_settings: RS_DEFAULTS }, function (r) {
    cb(Object.assign({}, RS_DEFAULTS, r.rs_settings));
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
  stone:     { name: "Rubbing Stone", stops: ["#151514", "#191918", "#1d1d1b", "#21211f", "#252523"] },
  silk:      { name: "Silk", stops: ["#e2dac4", "#e6dfcb", "#e9e3d1", "#ece7d7"] },
  vellum:    { name: "Vellum", stops: ["#e2cda0", "#e6d3a8", "#e9d8b0", "#ecddb8"] },
  sovpaper:  { name: "Survey White", stops: ["#f3f0e5", "#f4f1e7", "#f5f3ea", "#f7f5ed"] },
  goldage:   { name: "Atlas Paper", stops: ["#ece0c2", "#efe5ca", "#f2e9d2", "#f4ecd8"] },
  whitepaper: { name: "White Paper", stops: ["#ebe8e0", "#efece5", "#f3f1eb", "#f6f4ef"] },
  lamplight: { name: "Lamplight", stops: ["#18110a", "#1f160d", "#261b10", "#2d2014", "#352618"] },
  explorer: { name: "Explorer", stops: ["#a5b37a", "#c3c48a", "#d8cf9d", "#d9cda2", "#c9c7a0", "#bbbb98", "#b4b591", "#dad6c1"] },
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
  { id: "swiss", name: "Swiss", note: "Imhof-style relief: soft light, blue-violet shadows",
    swatch: "linear-gradient(135deg,#5a6386,#b4c79c 40%,#ebe3cb 75%,#fff6e0)",
    values: { contourColor: "#9a7d5c", heightRamp: "swiss", terrainRelief: 70, terrainColour: 85, terrainHaze: 40,
      shadowTint: "#6e7597", highlightTint: "#fff7e3", hazeColor: "#dfe7e9", neutralColor: "#f4f2ec",
      seaColor: "#abcde3", seaStrength: 100 } },
  { id: "natural", name: "Natural Earth", note: "Naturalistic greens and tans",
    swatch: "linear-gradient(135deg,#55657a,#a3bf8a 40%,#d9cfa3 75%,#fffaf0)",
    values: { contourColor: "#8b6f4e", heightRamp: "natural", terrainRelief: 60, terrainColour: 95, terrainHaze: 15,
      shadowTint: "#68768a", highlightTint: "#fffaf0", hazeColor: "#e2eae6", neutralColor: "#f2f0ea",
      seaColor: "#a2c6dc", seaStrength: 100 } },
  { id: "explorer", name: "Explorer", note: "Classic airbrushed atlas: khaki plains, sage ranges, strong relief",
    swatch: "linear-gradient(135deg,#a9b47a,#e8d9a6 35%,#b9bca4 65%,#3d433f 85%,#eeebdf)",
    values: { contourColor: "#7d7358", heightRamp: "explorer", terrainRelief: 100, terrainColour: 100, terrainHaze: 0,
      terrainLight: "soft", sunAngle: 315, flatten: 95, terrainSoftness: 170, terrainDepth: 300,
      shadowTint: "#2f3a30", highlightTint: "#fffbe4", hazeColor: "#eef0ea", neutralColor: "#efe9d6",
      seaColor: "#f2f5f4", seaStrength: 0 } },
  { id: "survey", name: "Survey", note: "Classic grey shaded relief",
    swatch: "linear-gradient(135deg,#3c3f45,#9a9ca0 45%,#f6f5f0)",
    values: { contourColor: "#6f7277", heightRamp: "survey", terrainRelief: 80, terrainColour: 40, terrainHaze: 10, terrainLight: "midday",
      shadowTint: "#575a61", highlightTint: "#ffffff", hazeColor: "#eef0f0", neutralColor: "#f5f5f2",
      seaColor: "#b5d0e0", seaStrength: 100 } },
  { id: "shikisai", name: "Woodblock", note: "Japanese woodblock print: indigo shadows, celadon and ochre in flat steps",
    swatch: "linear-gradient(135deg,#24375f 0 25%,#a9c7ad 25% 50%,#e6dcae 50% 75%,#8a9cb4 75%)",
    values: { heightRamp: "shikisai", heightBands: 6, terrainRelief: 65, terrainColour: 90, terrainHaze: 15, terrainSoftness: 140, terrainDepth: 170,
      contours: "off", shadowTint: "#24375f", highlightTint: "#fff8ec", hazeColor: "#eef0ea", neutralColor: "#f3ecdc",
      seaColor: "#5f86b5", seaStrength: 100 } },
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
  { id: "inkwash", name: "Ink Wash", note: "Soft ink-brush greys on cream paper, misty valleys",
    swatch: "linear-gradient(135deg,#2b2b2b,#8a877f 40%,#e6e0d3 75%,#fffdf6)",
    values: { contourColor: "#5c5850", heightRamp: "inkwash", terrainRelief: 75, terrainColour: 40, terrainHaze: 85,
      terrainSoftness: 260, terrainDepth: 200, labelMode: "soft", flatten: 100,
      shadowTint: "#2a231c", highlightTint: "#fffaf0", hazeColor: "#f4ecdc", neutralColor: "#efe6d4",
      seaColor: "#e3ded3", seaStrength: 60 } },
  { id: "topographic", name: "Topographic", note: "Printed topo sheet: pale land, brown contours always on",
    swatch: "repeating-radial-gradient(circle at 60% 40%,#f4f1e8 0 5px,#b07a4a 5px 6px)",
    values: { contourColor: "#a2683a", contours: "on", contourStrength: 100, heightRamp: "topo", terrainRelief: 30,
      terrainColour: 30, terrainHaze: 0, terrainLight: "midday",
      shadowTint: "#6b6b6b", highlightTint: "#ffffff", hazeColor: "#f4f2ec", neutralColor: "#f5f2ea",
      seaColor: "#a6c9e6", seaStrength: 100 } },
  { id: "watercolour", name: "Watercolour", note: "Viridian, ochre and burnt sienna washes with cobalt shadows",
    swatch: "linear-gradient(135deg,#7fb8ad,#d9d8a6 35%,#d1906f 60%,#4a5f9a 80%,#efe8dc)",
    values: { heightRamp: "watercolour", terrainRelief: 65, terrainColour: 95, terrainHaze: 50, terrainSoftness: 260, terrainDepth: 150,
      contours: "off", shadowTint: "#4a5f9a", highlightTint: "#fffaf0", hazeColor: "#dcebee", neutralColor: "#f3eee5",
      seaColor: "#8fc3dd", seaStrength: 100 } },
  { id: "penink", name: "Pen & Ink", note: "Iron-gall ink contours and shading on aged paper",
    swatch: "repeating-radial-gradient(circle at 40% 60%,#e6d6b0 0 4px,#2e2118 4px 5px)",
    values: { heightRamp: "penink", terrainRelief: 70, terrainColour: 35, terrainHaze: 0, terrainSoftness: 90, terrainDepth: 140,
      terrainLight: "midday", contours: "on", contourStrength: 75, contourColor: "#2e2118",
      shadowTint: "#2e2118", highlightTint: "#f8efda", hazeColor: "#e9d9b6", neutralColor: "#e8d8b4",
      seaColor: "#ddcaa2", seaStrength: 70, vignette: 18 } },
  { id: "riso", name: "Risograph", note: "Two-ink print: teal valleys, fluoro pink peaks, stepped",
    swatch: "linear-gradient(135deg,#4fa3a5 0 30%,#b9cdb9 30% 50%,#f2c9b8 50% 70%,#ff6f9c 70%)",
    values: { heightRamp: "riso", heightBands: 7, terrainRelief: 50, terrainColour: 85, terrainHaze: 0, terrainSoftness: 150, terrainDepth: 150,
      contours: "off", shadowTint: "#1f5f73", highlightTint: "#fff6ec", hazeColor: "#f7f0e4", neutralColor: "#f7f0e4",
      seaColor: "#5aa7c4", seaStrength: 100 } },
  { id: "pencil", name: "Coloured Pencil", note: "Crayon colours on white paper, dark graphite shading",
    swatch: "linear-gradient(135deg,#86c06c,#f1d45e 35%,#ee9e5b 55%,#9c7bb5 75%,#3c3f44 90%)",
    values: { heightRamp: "pencil", terrainRelief: 90, terrainColour: 60, terrainHaze: 30, terrainSoftness: 100, terrainDepth: 200,
      contourColor: "#6c7078", shadowTint: "#3c3f44", highlightTint: "#ffffff", hazeColor: "#fbfbf8", neutralColor: "#fbfaf6",
      seaColor: "#9cc8ea", seaStrength: 100 } },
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
  { id: "fantasy", name: "Fantasy Realm", note: "Engraved explorer's chart: hachured relief, period lettering, copperplate seas",
    swatch: "radial-gradient(circle at 30% 70%,#2b1d12 0 2px,transparent 3px),linear-gradient(135deg,#d6bf94,#eadbb9 60%,#c9ad7c)",
    values: { heightRamp: "parchment", terrainRelief: 16, terrainColour: 60, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 80,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#f7ecd2", hazeColor: "#e9d9b5", neutralColor: "#e9d9b5",
      seaColor: "#dccaa2", seaStrength: 100, decor: "fantasy", paperWear: 4, keepWater: 55, inkSepia: 85, waterTint: "#6f9893", labelContrast: 150, labelBlend: "multiply",
      decorInk: "#2b1d12", decorPaper: "#e7d5ae", decorWaterInk: "#2c4650", decorRoadFill: "#b4623f", decorBorder: "#a8452c", vignette: 22, grain: 40 } },
  { id: "lamplight", name: "Lamplight", note: "The same engraved chart in gold ink on dark umber, read by lamplight",
    swatch: "radial-gradient(circle at 45% 40%,#5a3f1f,transparent 60%),linear-gradient(135deg,#120c06,#2a1d12 55%,#d9b470 140%)",
    values: { heightRamp: "lamplight", terrainRelief: 30, terrainColour: 70, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 80,
      contours: "off", shadowTint: "#000000", highlightTint: "#6a4e2c", hazeColor: "#22180e", neutralColor: "#22180e",
      seaColor: "#120d08", seaStrength: 100, decor: "fantasy", decorLamp: true, paperWear: 3, keepWater: 25, inkSepia: 100, waterTint: "#1d3133",
      labelContrast: 100, labelBlend: "normal", decorInk: "#d9b470", decorPaper: "#271b11", decorWaterInk: "#8fb3ad", decorCoast: "#a07a3a",
      decorSea: "#3e6a66", decorRed: "#d27850", decorGreen: "#86a57f", decorRoadFill: "#d9b470", decorBorder: "#d27850", decorPaperTex: 0.3, vignette: 30, grain: 30 } },
  { id: "munster", name: "Munster", note: "A crowded old German survey sheet: black hachures, Fraktur lettering, German names",
    swatch: "repeating-linear-gradient(100deg,#111 0 1px,transparent 1px 4px),linear-gradient(135deg,#f6f4ef,#e4e0d6)",
    values: { heightRamp: "whitepaper", terrainRelief: 8, terrainColour: 30, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 60,
      contours: "off", shadowTint: "#555555", highlightTint: "#ffffff", hazeColor: "#f1eee7", neutralColor: "#f1eee7",
      seaColor: "#f3f1ea", seaStrength: 100, decor: "fantasy", decorScript: "fraktur", decorLang: "de", decorDense: 1.9,
      decorCoast: "none", decorCreatures: "off", decorMono: true, paperWear: 2, keepWater: 80, inkSepia: 0, waterTint: "#b4b0a6",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#111111", decorPaper: "#f3f0e8", decorWaterInk: "#151515",
      decorRed: "#111111", decorGreen: "#6a6a6a", decorRoadFill: "#f3f0e8", decorBorder: "#7a7a7a", decorPaperTex: 0.35, vignette: 8, grain: 25 } },
  { id: "admiralty", name: "Admiralty Chart", note: "A British sea chart: depth soundings in fathoms, dotted depth lines, shoal tint, chart rose",
    swatch: "radial-gradient(circle at 70% 30%,#1c2329 0 1px,transparent 2px),linear-gradient(135deg,#f6f3ea 55%,#cfe1e7 56%,#9cc3d3)",
    values: { heightRamp: "chartland", terrainRelief: 10, terrainColour: 40, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 60,
      contours: "off", shadowTint: "#6b6252", highlightTint: "#ffffff", hazeColor: "#f2ead7", neutralColor: "#f2ead7",
      seaColor: "#f7f5ee", seaStrength: 100, decor: "fantasy", decorKind: "admiralty", decorDense: 0.85, decorCoast: "#c9b98f", decorSea: "#9cc3d3",
      decorCreatures: "off", paperWear: 1, keepWater: 90, inkSepia: 75, waterTint: "#cfe1e7", labelContrast: 100, labelBlend: "multiply",
      decorInk: "#1c2329", decorPaper: "#f6f3ea", decorWaterInk: "#1f3747", decorRed: "#7a2a1e", decorBorder: "#7a2a1e", decorRoadFill: "#f6f3ea",
      decorPaperTex: 0.45, grain: 25, vignette: 10 } },
  { id: "edo", name: "Edo", note: "A painted Edo-period map: green mountain clusters, wave-pattern seas, red roads, names on paper slips",
    swatch: "radial-gradient(ellipse at 35% 60%,#3f6b52 0 18%,transparent 30%),repeating-radial-gradient(circle at 80% 100%,#2c4f73 0 1px,#c9dfe0 1px 5px)",
    values: { heightRamp: "edo", terrainRelief: 6, terrainColour: 50, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 40,
      contours: "off", shadowTint: "#6b5a3a", highlightTint: "#fffaf0", hazeColor: "#ecdfbf", neutralColor: "#ecdfbf",
      seaColor: "#c9dfe0", seaStrength: 100, decor: "fantasy", decorKind: "edo", decorScript: "brush", decorLang: "local", decorBoxed: true,
      decorBoxFill: "#fbf6e8", decorMount: "#3f6b52", decorMountLight: "#a8c99c", decorCoast: "#b9a66e", decorSea: "#7fa9b4",
      decorWaterInk: "#2c4f73", decorRoadFill: "#c23b22", decorRed: "#b8321f", decorBorder: "#c23b22", decorInk: "#2a241c", decorPaper: "#efe5c8",
      decorCreatures: "off", paperWear: 2, keepWater: 70, inkSepia: 40, waterTint: "#a9c7cc", labelContrast: 100, labelBlend: "multiply",
      decorPaperTex: 0.6, grain: 30, vignette: 10 } },
  { id: "frontier", name: "Frontier Survey", note: "An early explorer's survey: rivers traced heavily, copperplate script, notes on the unexplored country",
    swatch: "linear-gradient(160deg,transparent 45%,#26394a 46% 48%,transparent 49%),linear-gradient(135deg,#e9d8b0,#d6bf94)",
    values: { heightRamp: "parchment", terrainRelief: 14, terrainColour: 60, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 80,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#f7ecd2", hazeColor: "#e9d9b5", neutralColor: "#e9d9b5",
      seaColor: "#dccaa2", seaStrength: 100, decor: "fantasy", decorKind: "frontier", decorScript: "script", decorDense: 0.9,
      decorCoast: "#b49a62", decorSea: "#7d9a95", decorCreatures: "off", paperWear: 4, keepWater: 75, inkSepia: 85, waterTint: "#7f9b98",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#2e2115", decorPaper: "#e9d8b0", decorWaterInk: "#26394a", decorRed: "#7d3a20",
      decorBorder: "#9a5a2e", decorRoadFill: "#9a5a2e", grain: 40, vignette: 22 } },
  { id: "tanaka", name: "Tanaka", note: "Illuminated contours (Kitiro Tanaka, 1950): white on sunlit slopes, black in shadow, on grey paper",
    swatch: "repeating-linear-gradient(135deg,#fff 0 1px,#8e9193 1px 6px,#111 6px 7px,#8e9193 7px 12px)",
    values: { heightRamp: "tanaka", heightBands: 14, terrainRelief: 7, terrainColour: 100, terrainHaze: 0, terrainSoftness: 600, terrainDepth: 40, terrainLight: "soft",
      sunAngle: 315, contours: "on", contourStrength: 118, contourTanaka: true, shadowTint: "#3a3a3a", highlightTint: "#c8c8c8",
      hazeColor: "#909395", neutralColor: "#909395", seaColor: "#7b848c", seaStrength: 100, keepWater: 100, waterTint: "#7d868d", labelContrast: 120, grain: 20 } },
  { id: "dufour", name: "Dufour", note: "In the manner of the Dufour map of Switzerland: black copperplate hachures lit from the north-west",
    swatch: "repeating-linear-gradient(60deg,#0d0d0d 0 1px,transparent 1px 3px),linear-gradient(135deg,#ffffff,#e8e6e0)",
    values: { heightRamp: "whitepaper", terrainRelief: 6, terrainColour: 30, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 60,
      contours: "off", shadowTint: "#555555", highlightTint: "#ffffff", hazeColor: "#f4f2ee", neutralColor: "#f4f2ee",
      seaColor: "#f6f5f1", seaStrength: 100, decor: "fantasy", decorKind: "dufour", decorDense: 1.2, decorLit: 0.55, decorShade: 1.2,
      decorMono: true, decorCoast: "none", decorCreatures: "off", paperWear: 1, keepWater: 80, inkSepia: 0, waterTint: "#c9c9c6",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#0d0d0d", decorPaper: "#f7f6f2", decorWaterInk: "#1a1a1a", decorRed: "#0d0d0d",
      decorGreen: "#666666", decorRoadFill: "#f7f6f2", decorBorder: "#777777", decorPaperTex: 0.25, grain: 20, vignette: 6 } },
  { id: "hollandia", name: "Hollandia Nova", note: "A Dutch discovery chart of 1644: coasts engraved and named, the interior left unknown",
    swatch: "radial-gradient(ellipse at 40% 55%,#e6d3a8 0 30%,#2a1d10 31% 32%,#e6d3a8 33%),linear-gradient(135deg,#e6d3a8,#c9ad7c)",
    values: { heightRamp: "parchment", terrainRelief: 0, terrainColour: 0, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 0,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#f7ecd2", hazeColor: "#e6d3a8", neutralColor: "#e6d3a8",
      seaColor: "#e6d3a8", seaStrength: 100, decor: "fantasy", decorKind: "hollandia", decorCoast: "#9b7b45", decorSea: "#7b8f84",
      paperWear: 2, keepWater: 0, inkSepia: 85, labelContrast: 100, labelBlend: "multiply", decorInk: "#2a1d10", decorPaper: "#e9d7ae",
      decorWaterInk: "#2a1d10", decorRed: "#8e2f1e", grain: 40, vignette: 25 } },
  { id: "goldenage", name: "Golden Age Atlas", note: "After Blaeu and Ortelius: molehill mountains, stippled seas, galleons, the Maelstrom, hand-coloured frontiers",
    swatch: "radial-gradient(circle at 30% 65%,#2a2016 0 1px,transparent 2px),radial-gradient(circle at 60% 40%,#86ad72 0 8%,transparent 9%),linear-gradient(135deg,#f2e8cf,#e0d0a8)",
    values: { heightRamp: "goldage", terrainRelief: 5, terrainColour: 40, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 40,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#fffaf0", hazeColor: "#f0e6cc", neutralColor: "#f0e6cc",
      seaColor: "#f0e6cc", seaStrength: 100, decor: "fantasy", decorKind: "golden", decorCoast: "#7fa35a", decorSea: "#6f9fb0",
      paperWear: 0, keepWater: 50, inkSepia: 85, waterTint: "#8fb2b5", labelContrast: 100, labelBlend: "multiply",
      decorInk: "#2a2016", decorPaper: "#f2e8cf", decorWaterInk: "#2a3a40", decorRed: "#9b2f22", decorGreen: "#4f7a45",
      grain: 35, vignette: 16 } },
  { id: "yujitu", name: "Yu Ji Tu", note: "A rubbing of the 1136 stone map of China: white lines cut in black stone, the famous square grid, brush lettering",
    swatch: "repeating-linear-gradient(0deg,rgba(233,229,218,.6) 0 1px,transparent 1px 9px),repeating-linear-gradient(90deg,rgba(233,229,218,.6) 0 1px,transparent 1px 9px),#1c1c1a",
    values: { heightRamp: "stone", terrainRelief: 10, terrainColour: 60, terrainHaze: 0, terrainSoftness: 300, terrainDepth: 40,
      contours: "off", shadowTint: "#000000", highlightTint: "#3a3a37", hazeColor: "#1c1c1a", neutralColor: "#1c1c1a",
      seaColor: "#191918", seaStrength: 100, decor: "fantasy", decorKind: "yuji", decorScript: "brush", decorLang: "local",
      decorCoast: "none", decorCreatures: "off", decorMono: true, paperWear: 1, keepWater: 0, inkSepia: 0, waterTint: "#1a1a19",
      labelContrast: 100, labelBlend: "normal", decorInk: "#e9e5da", decorPaper: "#1c1c1a", decorWaterInk: "#d8d4c8", decorRed: "#b8321f",
      decorBorder: "#e9e5da", decorPaperTex: 0.7, vignette: 20, grain: 40 } },
  { id: "shanshui", name: "Shan Shui", note: "A Chinese scroll map in ink on silk: brush-painted peaks fading into mist, a red seal",
    swatch: "radial-gradient(ellipse at 40% 75%,rgba(43,43,40,.75) 0 14%,transparent 30%),radial-gradient(ellipse at 65% 70%,rgba(43,43,40,.5) 0 10%,transparent 24%),linear-gradient(180deg,#ebe4d1,#ddd5bf)",
    values: { heightRamp: "silk", terrainRelief: 4, terrainColour: 30, terrainHaze: 0, terrainSoftness: 300, terrainDepth: 30,
      contours: "off", shadowTint: "#5a5a55", highlightTint: "#ffffff", hazeColor: "#e9e2cf", neutralColor: "#e9e2cf",
      seaColor: "#dcdcd0", seaStrength: 100, decor: "fantasy", decorKind: "shanshui", decorScript: "brush", decorLang: "local",
      decorCoast: "none", decorCreatures: "off", paperWear: 1, keepWater: 40, inkSepia: 30, waterTint: "#ccd2cb",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#2b2b28", decorPaper: "#ebe4d1", decorWaterInk: "#4c5a5a", decorRed: "#b3271c",
      decorBorder: "#2b2b28", decorPaperTex: 0.5, vignette: 10, grain: 30 } },
  { id: "portolan", name: "Portolan Chart", note: "A Catalan sailing chart: a web of red, green and black rhumb lines, coast names in red and black, painted islands",
    swatch: "repeating-conic-gradient(from 0deg at 50% 50%,rgba(163,38,27,.55) 0 1deg,transparent 1deg 22.5deg),repeating-conic-gradient(from 11deg at 50% 50%,rgba(61,107,58,.5) 0 1deg,transparent 1deg 22.5deg),#e6d3a8",
    values: { heightRamp: "vellum", terrainRelief: 0, terrainColour: 0, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 0,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#f7ecd2", hazeColor: "#e6d3a8", neutralColor: "#e6d3a8",
      seaColor: "#e6d3a8", seaStrength: 100, decor: "fantasy", decorKind: "portolan", decorCoast: "#b48a4a", decorSea: "#8aa092",
      decorShips: true, decorCreatures: "off", paperWear: 2, keepWater: 0, inkSepia: 85, labelContrast: 100, labelBlend: "multiply",
      decorInk: "#2a1d10", decorPaper: "#e9d7ae", decorWaterInk: "#2a1d10", decorRed: "#a3261b", decorGreen: "#3d6b3a", grain: 40, vignette: 22 } },
  { id: "genshtab", name: "General Staff", note: "A Soviet General Staff topographic sheet: brown contours, green woods, Cyrillic names, kilometre grid, sheet number",
    swatch: "repeating-linear-gradient(0deg,rgba(20,20,20,.45) 0 1px,transparent 1px 12px),radial-gradient(circle at 30% 60%,#9ccc8a 0 22%,transparent 23%),repeating-radial-gradient(circle at 70% 40%,#a8693e 0 1px,#f6f3ea 1px 5px)",
    values: { heightRamp: "sovpaper", terrainRelief: 4, terrainColour: 40, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 30,
      contours: "on", contourStrength: 95, contourColor: "#a8693e", shadowTint: "#7a6a5a", highlightTint: "#ffffff",
      hazeColor: "#f6f3ea", neutralColor: "#f6f3ea", seaColor: "#bcdcec", seaStrength: 100, decor: "fantasy", decorKind: "genshtab",
      decorScript: "sov", decorLang: "cyr", decorCoast: "none", decorCreatures: "off", paperWear: 1, keepWater: 100, waterTint: "#a9d0e6",
      inkSepia: 0, labelContrast: 100, labelBlend: "multiply", decorInk: "#151515", decorPaper: "#f6f3ea", decorWaterInk: "#1d5f99",
      decorRed: "#c8102e", decorRoadFill: "#e57a32", decorBorder: "#7a4fa0", decorGreen: "#a6d394", decorPaperTex: 0.15, vignette: 5, grain: 12 } },
  { id: "mappamundi", name: "Mappa Mundi", note: "A medieval world map on vellum: a green sea, blue rivers, castle towns, curled mountains, gothic lettering in red and black",
    swatch: "radial-gradient(circle at 50% 50%,#ecd9b0 0 38%,#4f7f5c 39% 60%,#b3261e 61% 66%,#ecd9b0 67%)",
    values: { heightRamp: "vellum", terrainRelief: 0, terrainColour: 0, terrainHaze: 0, terrainSoftness: 220, terrainDepth: 0,
      contours: "off", shadowTint: "#6b4f33", highlightTint: "#f7ecd2", hazeColor: "#e8d3a6", neutralColor: "#e8d3a6",
      seaColor: "#4f7f5c", seaStrength: 100, decor: "fantasy", decorKind: "mappa", decorScript: "fraktur",
      decorCoast: "none", decorMount: "#b07a3e", decorRiver: "#2f5e9e", paperWear: 3, keepWater: 0, inkSepia: 85, waterTint: "#4f7f5c",
      labelContrast: 100, labelBlend: "multiply", decorInk: "#2a1a10", decorPaper: "#ecd9b0", decorWaterInk: "#1f3a6b", decorRed: "#b3261e",
      grain: 40, vignette: 25 } },
  { id: "moonlit", name: "Moonlit", note: "Night relief with glowing ridges",
    swatch: "linear-gradient(135deg,#050b14,#12304a 50%,#5fa3a6 85%,#bff0ea)",
    values: { contourColor: "#3e8a86", heightRamp: "moon", heightBlend: "screen", terrainRelief: 70, terrainColour: 100, terrainHaze: 25,
      shadowTint: "#000000", highlightTint: "#a8ece6", hazeColor: "#0b1a2a", neutralColor: "#0d1b2a",
      flatten: 60, invert: 100, hue: 180, brightness: 80, contrast: 95, layering: "blend" } }
];
function rsStyleSettings(style) {
  if (!style.values) return Object.assign({}, RS_DEFAULTS, { enabled: true });
  return Object.assign({}, RS_DEFAULTS, RS_STYLE_BASE, style.values, { enabled: true });
}
