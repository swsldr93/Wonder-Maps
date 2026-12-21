// Shared settings and presets for Relief Studio.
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
  rainforest: { name: "Rainforest",  stops: ["#1f6a43", "#2f7f4a", "#4f9652", "#79ad62", "#a8c47e", "#d3dcb2"] },
  highland:   { name: "Highland",    stops: ["#4a8a52", "#66a060", "#8db673", "#abc28b", "#bfc9a6", "#dadfd0"] },
  tropics:    { name: "Tropics",     stops: ["#3d9a4a", "#5fb04f", "#8fc45a", "#c3d46e", "#e1d08a", "#efe6c8"] },
  redcentre: { name: "Red Centre", stops: ["#e8b676", "#df9a5c", "#d17b48", "#c0663e", "#a8553a", "#93503f"] },
  snowfield: { name: "Snowfield", stops: ["#a9b7bd", "#c7d1d6", "#e0e7eb", "#f1f4f6", "#ffffff"] },
  cyanotype: { name: "Cyanotype", stops: ["#4d7eaa", "#6c97bf", "#97b8d5", "#c5d9ea"] },
  inkwash:   { name: "Ink Wash",  stops: ["#e6e0d3", "#efeadf", "#f5f1e8"] },
  topo:      { name: "Topo",      stops: ["#f3efe3", "#f6f3ea"] },
  watercolour: { name: "Watercolour", stops: ["#9cc3a9", "#b9d2a6", "#d8d6a2", "#e6cb98", "#dcb08f", "#c9a28a", "#b9a596", "#eee6dc"] },
  penink:      { name: "Pen & Ink",   stops: ["#efe4cc", "#f2e9d5", "#f6efdf"] },
  riso:        { name: "Risograph",   stops: ["#4b9aa6", "#79b4b0", "#b3cbb6", "#efd9c2", "#f3b8b4", "#ec8fa5"] },
  pencil:      { name: "Pencil",      stops: ["#b8cf9c", "#cfd9a4", "#e4dcaa", "#e2cba0", "#cdb59c", "#b9a99c", "#e9e4da"] },
  motoratlas:  { name: "Motor Atlas", stops: ["#a6cf8a", "#c8de95", "#eee6a0", "#f1cf88", "#e5aa70", "#c98a5e", "#a9735a", "#8a5c47"] },
  linocut:     { name: "Linocut",     stops: ["#efe3c8", "#f3e9d2"] },
  explorer: { name: "Explorer", stops: ["#a5b37a", "#c3c48a", "#d8cf9d", "#d9cda2", "#c9c7a0", "#bbbb98", "#b4b591", "#dad6c1"] },
  swiss:    { name: "Swiss",    stops: ["#b4c79c", "#cbd4a8", "#e0dcb6", "#ebe3cb", "#f7f4ee"] },
  natural:  { name: "Natural",  stops: ["#a3bf8a", "#c2c995", "#d9cfa3", "#cfb48f", "#ece5d8"] },
  survey:   { name: "Survey",   stops: ["#ecece4", "#f7f6f1"] },
  shikisai: { name: "Shikisai", stops: ["#86c98a", "#c4e39a", "#eeeaa8", "#f0d595", "#e3b085", "#cf9a7e", "#f3eee8"] },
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
    values: { contourColor: "#8b6f4e", heightRamp: "natural", terrainRelief: 55, terrainColour: 90, terrainHaze: 35,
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
  { id: "shikisai", name: "Shikisai", note: "Japanese survey colour relief",
    swatch: "linear-gradient(135deg,#69b46b,#f2e88a 40%,#d8844f 75%,#efe7de)",
    values: { contourColor: "#7d5a3c", heightRamp: "shikisai", terrainRelief: 60, terrainColour: 90, terrainHaze: 10,
      shadowTint: "#3b4568", highlightTint: "#fffbe8", hazeColor: "#e8eef0", neutralColor: "#f4f3ef",
      seaColor: "#7fb3dc", seaStrength: 100 } },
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
    swatch: "linear-gradient(135deg,#123d2a,#1f6a43 30%,#4f9652 55%,#a8c47e 80%,#e4ecd2)",
    values: { contourColor: "#2f5a3c", heightRamp: "rainforest", terrainRelief: 80, terrainColour: 100, terrainHaze: 40,
      terrainSoftness: 115, terrainDepth: 170,
      shadowTint: "#1c3a35", highlightTint: "#f6f7dc", hazeColor: "#dfeadf", neutralColor: "#e9efe3",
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
    values: { contourColor: "#5c5850", heightRamp: "inkwash", terrainRelief: 70, terrainColour: 40, terrainHaze: 60,
      terrainSoftness: 220, terrainDepth: 160, labelMode: "soft", flatten: 100,
      shadowTint: "#2e2d2b", highlightTint: "#fffdf6", hazeColor: "#f3efe6", neutralColor: "#f1ece1",
      seaColor: "#e3ded3", seaStrength: 60 } },
  { id: "topographic", name: "Topographic", note: "Printed topo sheet: pale land, brown contours always on",
    swatch: "repeating-radial-gradient(circle at 60% 40%,#f4f1e8 0 5px,#b07a4a 5px 6px)",
    values: { contourColor: "#a2683a", contours: "on", contourStrength: 100, heightRamp: "topo", terrainRelief: 30,
      terrainColour: 30, terrainHaze: 0, terrainLight: "midday",
      shadowTint: "#6b6b6b", highlightTint: "#ffffff", hazeColor: "#f4f2ec", neutralColor: "#f5f2ea",
      seaColor: "#a6c9e6", seaStrength: 100 } },
  { id: "watercolour", name: "Watercolour", note: "Soft washes of sage, ochre and rose bleeding into damp paper",
    swatch: "linear-gradient(135deg,#9fc2a8,#dcd9a8 35%,#d9b7a8 60%,#c6b3c4 80%,#efe7df)",
    values: { heightRamp: "watercolour", terrainRelief: 60, terrainColour: 90, terrainHaze: 40, terrainSoftness: 260, terrainDepth: 140,
      contours: "off", shadowTint: "#5d6a8c", highlightTint: "#fffaf0", hazeColor: "#eef2f2", neutralColor: "#f4efe6",
      seaColor: "#a9cfe0", seaStrength: 100 } },
  { id: "penink", name: "Pen & Ink", note: "Sepia pen contours over light ink shading",
    swatch: "repeating-radial-gradient(circle at 40% 60%,#f3ead6 0 4px,#5a3e28 4px 5px)",
    values: { heightRamp: "penink", terrainRelief: 55, terrainColour: 30, terrainHaze: 0, terrainSoftness: 90, terrainDepth: 120,
      terrainLight: "midday", contours: "on", contourStrength: 70, contourColor: "#5a3e28",
      shadowTint: "#4a3426", highlightTint: "#fffaf0", hazeColor: "#f3ead6", neutralColor: "#f3ead6",
      seaColor: "#e8dcc2", seaStrength: 60 } },
  { id: "riso", name: "Risograph", note: "Two-ink print: teal valleys, fluoro pink peaks, stepped",
    swatch: "linear-gradient(135deg,#4fa3a5 0 30%,#b9cdb9 30% 50%,#f2c9b8 50% 70%,#ff6f9c 70%)",
    values: { heightRamp: "riso", heightBands: 7, terrainRelief: 50, terrainColour: 85, terrainHaze: 0, terrainSoftness: 150, terrainDepth: 150,
      contours: "off", shadowTint: "#1f5f73", highlightTint: "#fff6ec", hazeColor: "#f7f0e4", neutralColor: "#f7f0e4",
      seaColor: "#5aa7c4", seaStrength: 100 } },
  { id: "pencil", name: "Coloured Pencil", note: "Graphite shading and soft pencil colour on rough paper",
    swatch: "linear-gradient(135deg,#b8cf9c,#e4dcaa 35%,#cdb59c 60%,#4b4f55 85%,#e9e4da)",
    values: { heightRamp: "pencil", terrainRelief: 75, terrainColour: 85, terrainHaze: 10, terrainSoftness: 120, terrainDepth: 170,
      contourColor: "#8a8f96", shadowTint: "#4b4f55", highlightTint: "#fffdf7", hazeColor: "#f3f0e8", neutralColor: "#f3f0e8",
      seaColor: "#b7d3e3", seaStrength: 100 } },
  { id: "motoratlas", name: "Motor Atlas", note: "Mid-century road atlas: stepped layer tints, green to brown",
    swatch: "linear-gradient(135deg,#a6cf8a 0 20%,#eee6a0 20% 40%,#f1cf88 40% 60%,#e5aa70 60% 80%,#a9735a 80%)",
    values: { heightRamp: "motoratlas", heightBands: 8, terrainRelief: 50, terrainColour: 100, terrainHaze: 0, terrainSoftness: 130, terrainDepth: 150,
      contours: "off", shadowTint: "#5a4a3c", highlightTint: "#fff8e6", hazeColor: "#f4efdf", neutralColor: "#f4efdf",
      seaColor: "#9fd0ec", seaStrength: 100 } },
  { id: "linocut", name: "Linocut", note: "Bold carved relief, black ink on warm paper",
    swatch: "linear-gradient(135deg,#141414,#141414 35%,#efe3c8 36%,#f3e9d2)",
    values: { heightRamp: "linocut", terrainRelief: 100, terrainColour: 20, terrainHaze: 0, terrainSoftness: 60, terrainDepth: 320,
      terrainLight: "midday", contours: "off", shadowTint: "#141414", highlightTint: "#fffaf0", hazeColor: "#f1e6cc", neutralColor: "#f1e6cc",
      seaColor: "#d9cba8", seaStrength: 60 } },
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
