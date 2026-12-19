// Shared settings and presets for Relief Studio.
var RS_DEFAULTS = {
  enabled: true,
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
  // Hide map elements
  hideLabels: 0,          // 0 off, 1-3 size
  hideRoads: 0,           // 0 off, 1-4 width
  // While panning/zooming
  moveMode: "light",      // full | light | off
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
