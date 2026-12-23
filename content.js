// Wonder Maps content script: grades the Google Maps canvas.
// Light filters use CSS filter functions. Heavier effects (levels, recolour,
// relief lighting, split tone, posterize, grain) are SVG filters that are
// only built when switched on.
(function () {
  if (window.__reliefStudio) return;
  window.__reliefStudio = true;

  var state = Object.assign({}, RS_DEFAULTS);
  var comparing = false;
  var SVGNS = "http://www.w3.org/2000/svg";

  // ---- Page style ----
  var style = document.createElement("style");
  style.id = "rs-style";
  style.textContent =
    ".rs-target{filter:var(--rs-filter,none)!important;}" +
    // "On top" layering: while the relief is showing, Google's map gets the keyed filter
    // (background colours see-through), so its roads, text, icons and water sit over the relief.
    ":root.rs-keyed:has(.rs-height.rs-show) .rs-target{filter:var(--rs-filter-k,none)!important;mix-blend-mode:var(--rs-k-blend,normal);}" +
    ":root.rs-keyed .rs-height{transition:none;}" +
    ":root.rs-keyed:has(.rs-height.rs-show) .rs-paper{background:var(--rs-paper)!important;}" +
    ".rs-paper{filter:var(--rs-grade,none);}" +
    // upgrade sticker for figurative maps on the free tier
    ".rs-upsell{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);z-index:2;pointer-events:auto!important;display:none;cursor:pointer;" +
    "background:#f4e8c8;color:#241c14;border:2px solid #241c14;box-shadow:inset 0 0 0 3px #f4e8c8,inset 0 0 0 4px #2e5434,0 3px 10px rgba(0,0,0,.28);" +
    "padding:7px 16px 8px;text-align:center;font:13px/1.25 RSFell,Georgia,serif;white-space:nowrap;}" +
    ".rs-upsell b{display:block;color:#b2281f;font:17px/1.1 RSFellSC,Georgia,serif;letter-spacing:2px;}" +
    ".rs-upsell:hover{background:#fbf2d8;}html.rs-preview .rs-upsell{display:block;}" +
    ".rs-layer{position:absolute;pointer-events:none!important;z-index:0;}" +
    ".rs-tint{background:var(--rs-tint-color);mix-blend-mode:var(--rs-tint-blend);opacity:var(--rs-tint-op);display:var(--rs-tint-d,none);}" +
    ".rs-height{mix-blend-mode:var(--rs-h-blend);opacity:0;transition:opacity .12s;}" +
    ".rs-height.rs-show{opacity:var(--rs-h-op);}" +
    ".rs-grain{mix-blend-mode:overlay;opacity:var(--rs-grain);background-size:256px 256px;display:var(--rs-grain-d,none);}" +
    ".rs-frame{display:var(--rs-frame-d,none);}" +
    // "Save picture": hide all of Google's interface, leaving only the map and our layers
    "html.rs-noframe canvas.rs-frame,html.rs-noframe .rs-upsell{visibility:hidden!important;}" +
    "html.rs-namehover,html.rs-namehover *{cursor:pointer!important;}" +
    ".rs-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483645;display:none;background:#f3ead4;color:#3a2f25;border:2px solid #3f6b4c;padding:9px 16px;font:14px Georgia,serif;box-shadow:0 4px 16px rgba(0,0,0,.35);pointer-events:none;}" +
    ".rs-3d{position:fixed;inset:0;z-index:2147483646;background:radial-gradient(ellipse at 50% 35%,#f6efdd 0%,#e8dcc0 55%,#cdbf9f 100%);}" +
    ".rs-3d canvas{width:100%;height:100%;display:block;cursor:grab;touch-action:none;}" +
    ".rs-3d-bar{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:14px;align-items:center;background:#f3ead4;color:#3a2f25;border:2px solid #3f6b4c;padding:8px 14px;font:13px Georgia,serif;box-shadow:0 4px 18px rgba(0,0,0,.4);white-space:nowrap;}" +
    ".rs-3d-bar b{color:#b3261e;letter-spacing:.08em;font-weight:normal;}.rs-3d-bar span{opacity:.75;font-style:italic;}" +
    ".rs-3d-bar button{font:13px Georgia,serif;background:#fffaf0;border:1px solid #3a2f25;padding:4px 10px;cursor:pointer;}" +
    ".rs-3d-bar .rs-3d-x{background:#3f6b4c;color:#fff;border-color:#3f6b4c;}" +
    "html.rs-clean body *{visibility:hidden!important;}" +
    ".rs-credit{position:absolute;left:8px;bottom:6px;z-index:1;pointer-events:auto!important;display:none;font:10px/1.3 Arial,sans-serif;color:#3a3a3a;" +
    "background:rgba(255,255,255,.72);padding:1px 5px;border-radius:2px;}" +
    ".rs-credit a{color:inherit;text-decoration:none;}html.rs-trails-on .rs-credit{display:block;}" +
    "html.rs-clean .rs-credit,html.rs-clean .rs-credit *{visibility:visible!important;}" +
    "html.rs-clean .rs-cleanshow,html.rs-clean .rs-cleanshow *{visibility:visible!important;}" +
    ".rs-decor{mix-blend-mode:var(--rs-h-blend);opacity:0;}" +
    ".rs-decor.rs-show{opacity:var(--rs-h-op);}" +
    ".rs-vig{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,var(--rs-vig)) 100%);display:var(--rs-vig-d,none);}";
  (document.head || document.documentElement).appendChild(style);

  // ---- SVG filter host ----
  function el(tag, attrs, kids) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  var svg = el("svg", { width: "0", height: "0", "aria-hidden": "true" });
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  var preFilter = el("filter", { id: "rs-pre", "color-interpolation-filters": "sRGB" });
  var postFilter = el("filter", { id: "rs-post", "color-interpolation-filters": "sRGB" });
  // Selective colour wash: grey out Google's greens and tans, keep (and deepen) its blue water.
  var washMatrix = el("feColorMatrix", { type: "matrix", values: "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" });
  var washFilter = el("filter", { id: "rs-wash", "color-interpolation-filters": "sRGB" }, [washMatrix]);
  svg.appendChild(preFilter);
  svg.appendChild(postFilter);
  svg.appendChild(washFilter);
  // Picture adjustments (whites, blacks, midtones) for the finished map as a whole
  var gradeLin = el("feComponentTransfer", {}, [el("feFuncR", { type: "identity" }), el("feFuncG", { type: "identity" }), el("feFuncB", { type: "identity" })]);
  var gradeGam = el("feComponentTransfer", {}, [el("feFuncR", { type: "identity" }), el("feFuncG", { type: "identity" }), el("feFuncB", { type: "identity" })]);
  var gradeFilter = el("filter", { id: "rs-grade", "color-interpolation-filters": "sRGB" }, [gradeLin, gradeGam]);
  svg.appendChild(gradeFilter);
  function setFuncs(node, attrs) { Array.prototype.forEach.call(node.children, function (f) { for (var a in attrs) f.setAttribute(a, attrs[a]); }); }
  function gradeString(s) {
    if (!s.enabled || comparing || !isMapView()) return "none";
    var parts = [];
    if (s.blacks || s.whites || s.midtones) {
      var ib = 0, ob = 0, iw = 1, ow = 1;
      if (s.blacks < 0) ib = -s.blacks / 100; else ob = s.blacks / 100;
      if (s.whites > 0) iw = 1 - s.whites / 100; else ow = 1 + s.whites / 100;
      var slope = (ow - ob) / (iw - ib);
      setFuncs(gradeLin, { type: "linear", slope: f4(slope), intercept: f4(ob - ib * slope) });
      setFuncs(gradeGam, s.midtones ? { type: "gamma", amplitude: "1", offset: "0", exponent: f4(Math.pow(2, -s.midtones / 60)) } : { type: "identity" });
      parts.push("url(#rs-grade)");
    }
    if (s.brightness !== 100) parts.push("brightness(" + s.brightness + "%)");
    if (s.contrast !== 100) parts.push("contrast(" + s.contrast + "%)");
    if (s.saturate !== 100) parts.push("saturate(" + s.saturate + "%)");
    if (s.hue) parts.push("hue-rotate(" + s.hue + "deg)");
    if (s.sepia) parts.push("sepia(" + s.sepia + "%)");
    if (s.grayscale) parts.push("grayscale(" + s.grayscale + "%)");
    return parts.length ? parts.join(" ") : "none";
  }
  // Key filter: keep only what is clearly not background — dark text and icons, Google's white
  // roads (whiter than any land colour), yellow/orange main roads and badges, and blue water.
  // Masks are computed per colour channel, summed into alpha, and the original pixels kept there.
  var keyMasks = el("feColorMatrix", { type: "matrix", result: "m3", values: "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" });
  // icons (engraved styles): saturated colour discs, found by colour then kept only where solid
  var keyIcon = el("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "ic3", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" });
  var keyIcon2 = el("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "ic4", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" });
  var keyIconW = el("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "icw", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" });
  var keyGlacier = el("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "mg", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -50 50 0 0" });
  var keyWhite = el("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "mw", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" });
  // water on its own, so a style can fade Google's blue sea (to show its own) without losing roads
  var keyWater = el("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "mwW", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" });
  var keyWaterA = el("feFuncA", { type: "linear", slope: "1", intercept: "0" });
  var keyTone = el("feColorMatrix", { in: "fg", type: "matrix", result: "fgt", values: "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" });
  var keyWaterFlood = el("feFlood", { "flood-color": "#6f9a96", "flood-opacity": "1", result: "wflood" });
  // pick Google's water (in=wsrc) or the tint (in=wtint): a pass-through with the chosen input
  var keyWaterPick = el("feComponentTransfer", { in: "wsrc", result: "wpick" });
  var keyFilter = el("filter", { id: "rs-key", "color-interpolation-filters": "sRGB", x: "0", y: "0", width: "1", height: "1" }, [
    keyMasks,
    el("feColorMatrix", { in: "m3", type: "matrix", result: "ma0", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 0 0" }),
    // Google's glacier and ice-field fill is bluish white: drop it where it is wide (thin
    // bluish-white bits are road casings and must stay)
    keyGlacier,
    el("feMorphology", { in: "mg", operator: "erode", radius: "2.5", result: "mgE" }),
    el("feMorphology", { in: "mgE", operator: "dilate", radius: "4", result: "mgB" }),
    el("feComposite", { in: "ma0", in2: "mgB", operator: "out", result: "ma" }),
    keyWhite,
    // keep white only where it is thin (label halos, icon strokes): wide white areas such as
    // glaciers and ice fields are Google's fill, not labels, and must let the relief through
    el("feMorphology", { in: "mw", operator: "erode", radius: "2.5", result: "mwE" }),
    el("feMorphology", { in: "mwE", operator: "dilate", radius: "4", result: "mwB" }),
    el("feComposite", { in: "mw", in2: "mwB", operator: "out", result: "mwT0" }),
    // ...and only next to text, roads or badges (outlines and icon symbols always touch them)
    el("feMorphology", { in: "ma", operator: "dilate", radius: "3", result: "maN" }),
    el("feComposite", { in: "mwT0", in2: "maN", operator: "in", result: "mwT" }),
    // icons: colour discs (orange/red/pink, green, blue/purple summed), solid parts only, plus
    // the white symbol inside each
    keyIcon,
    el("feColorMatrix", { in: "ic3", type: "matrix", result: "ica0", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 0 0" }),
    keyIcon2,
    el("feComposite", { in: "ica0", in2: "ic4", operator: "over", result: "ica" }),
    el("feMorphology", { in: "ica", operator: "erode", radius: "1", result: "icE" }),
    el("feMorphology", { in: "icE", operator: "dilate", radius: "1.6", result: "icB" }),
    el("feMorphology", { in: "icB", operator: "dilate", radius: "3.5", result: "icB2" }),
    keyIconW,
    el("feComposite", { in: "icw", in2: "icB2", operator: "in", result: "icS" }),
    el("feComposite", { in: "icB", in2: "icS", operator: "over", result: "icons" }),
    el("feComposite", { in: "ma", in2: "icons", operator: "over", result: "maI" }),
    el("feComposite", { in: "maI", in2: "mwT", operator: "over", result: "m0" }),
    // halo: grow the text mask by a pixel and keep Google's own pixels there, partly. This
    // bridges the mid-grey edge between each letter and its white outline, which no colour
    // rule can separate from land.
    el("feColorMatrix", { in: "m3", type: "matrix", result: "mt", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" }),
    el("feMorphology", { in: "mt", operator: "dilate", radius: "1", result: "mtd" }),
    el("feComponentTransfer", { in: "mtd", result: "mh" }, [el("feFuncA", { type: "linear", slope: "0.85", intercept: "0" })]),
    el("feComposite", { in: "m0", in2: "mh", operator: "over", result: "m1" }),
    keyWater,
    el("feComposite", { in: "m1", in2: "mwW", operator: "out", result: "m2" }),       // everything except water...
    el("feComponentTransfer", { in: "mwW", result: "mwa" }, [keyWaterA]),           // ...then water at its own strength
    // everything but water: Google's own pixels, optionally toned (ink styles)
    el("feComposite", { in: "SourceGraphic", in2: "m2", operator: "in", result: "fg" }),
    keyTone,
    // water: Google's own colour, or a flat tint (ink styles), at its own strength
    el("feComposite", { in: "SourceGraphic", in2: "mwa", operator: "in", result: "wsrc" }),
    keyWaterFlood,
    el("feComposite", { in: "wflood", in2: "mwa", operator: "in", result: "wtint" }),
    keyWaterPick,
    el("feMerge", {}, [el("feMergeNode", { in: "wpick" }), el("feMergeNode", { in: "fgt" })])
  ]);
  svg.appendChild(keyFilter);
  // Tuned on Google's exact colours (2026 style): land 246,245,245 / 245,240,229 / greens like
  // 195,241,213; roads blue-grey (207,217,227), water 144,218,238; label halos 253,253,253.
  function setKey(s) {
    var gT = 3.33, gC = 50, gY = 6, gH = 25, L = [0.2126, 0.7152, 0.0722];
    // water: blue well above red (lakes, sea, rivers), faded by "Keep lakes & rivers blue"
    keyWater.setAttribute("values", ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0", [-10, 0, 10, 0, -10 * 0.25 + 0.4].map(f4).join(" ")].join(" "));
    keyWaterA.setAttribute("slope", f4(Math.max(0, Math.min(1, (s.keepWater == null ? 100 : s.keepWater) / 100))));
    // ink styles: sepia-tone everything but the water, and wash the water in one flat tint
    var t = Math.max(0, Math.min(1, (s.inkSepia || 0) / 100));
    var S = [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]], tm = [];
    for (var ri = 0; ri < 3; ri++) { for (var ci = 0; ci < 3; ci++) tm.push(f4((ri === ci ? 1 - t : 0) + t * S[ri][ci])); tm.push("0", "0"); }
    tm.push("0", "0", "0", "1", "0");
    if (s.decorLamp || s.decorMono) { // Lamplight: dim gold roads; Munster: dark grey roads
      var gold = s.decorMono ? [0.5, 0.5, 0.5] : [0.62, 0.48, 0.27]; tm = [];
      for (var gi = 0; gi < 3; gi++) tm.push(f4(0.2126 * gold[gi]), f4(0.7152 * gold[gi]), f4(0.0722 * gold[gi]), "0", "0");
      tm.push("0", "0", "0", "1", "0");
    }
    keyTone.setAttribute("values", tm.join(" "));
    keyWaterFlood.setAttribute("flood-color", s.waterTint || "#6f9a96");
    keyWaterPick.setAttribute("in", s.waterTint ? "wtint" : "wsrc");
    // R: text and dark icons (darker than any land)   G: roads and water (the only colours with
    // blue above green)   B: orange/pink badges and labels (red far above blue)
    var own = s.decor === "fantasy" && s.decorLabels !== "google" && s.lettering !== "google"; // figurative maps letter their own names
    keyMasks.setAttribute("values", (own ? [0, 0, 0, 0, 0] : [-gT * L[0], -gT * L[1], -gT * L[2], 0, gT * 0.85]).concat(own ? [0, 0, 0, 0, 0] : [0, -gC, gC, 0, -gC * 0.008]).concat(own ? [0, 0, 0, 0, 0] : [gY, 0, -gY, 0, -gY * 0.2]).concat([
      0, 0, 0, 0, 1]).map(f4).join(" "));
    var icons = own && s.icons !== "off";
    // R: magenta, pink, purple, red   G: orange   B: blue      (ic4 alpha: green)
    keyIcon.setAttribute("values", icons ? [3, -6, 1, 0, -0.5, 4, -2, -4, 0, -1.4, -4, -3, 4, 0, -0.2, 0, 0, 0, 1, 0].map(f4).join(" ") : "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0");
    keyIcon2.setAttribute("values", ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0", (icons ? [-5, 5, -2, 0, -1.2] : [0, 0, 0, 0, 0]).map(f4).join(" ")].join(" "));
    keyIconW.setAttribute("values", ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0", (icons ? [gH, 0, gH, 0, -gH * 1.945] : [0, 0, 0, 0, 0]).map(f4).join(" ")].join(" "));
    keyGlacier.setAttribute("values", ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0", [20, -gC, gC, 0, -gC * 0.008 - 20 * 0.9].map(f4).join(" ")].join(" "));
    // alpha: white label halos and icon symbols (red and blue both near full: no land is that white)
    // (styles with their own lettering keep none: Google's white outlines would be left as boxes)
    keyWhite.setAttribute("values", ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0", (own ? [0, 0, 0, 0, 0] : [gH, 0, gH, 0, -gH * 1.945]).map(f4).join(" ")].join(" "));
  }
  (document.body || document.documentElement).appendChild(svg);

  function clear(f) { while (f.firstChild) f.removeChild(f.firstChild); }
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function f4(x) { return (Math.round(x * 10000) / 10000).toString(); }
  var LUM = "0.2126 0.7152 0.0722 0 0 ";
  var GREY_MATRIX = LUM + LUM + LUM + "0 0 0 1 0";

  // Builds the "pre" chain: sharpen, levels, recolour, relief light.
  // Returns true if any primitive was added.
  function buildPre(s, lite) {
    clear(preFilter);
    var cur = "SourceGraphic", n = 0;
    function add(node) { preFilter.appendChild(node); n++; return node; }

    // Hide labels: remove thin, high-contrast dark marks (text, borders) with a
    // morphological closing, then clear the white halo Google draws around text.
    var hideL = lite ? 0 : Math.max(s.hideLabels, s.labelMode === "hidden" ? 1 : 0);
    if (hideL > 0) {
      var rl = hideL, soft = String(rl * 0.8);
      add(el("feMorphology", { in: cur, operator: "dilate", radius: String(rl), result: "hlD" }));
      add(el("feMorphology", { in: "hlD", operator: "erode", radius: String(rl), result: "hlC0" }));
      add(el("feGaussianBlur", { in: "hlC0", stdDeviation: soft, result: "hlC" }));
      add(el("feBlend", { in: "hlC0", in2: cur, mode: "difference", result: "hlDiff" }));
      add(el("feColorMatrix", { in: "hlDiff", type: "matrix", result: "hlM0",
        values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3 3 3 0 -2.7" }));
      add(el("feGaussianBlur", { in: "hlM0", stdDeviation: "0.8", result: "hlMask" }));
      add(el("feComposite", { in: "hlC", in2: "hlMask", operator: "in", result: "hlRep" }));
      add(el("feComposite", { in: "hlRep", in2: cur, operator: "over", result: "hl1" }));
      // halo clean-up, only around the text that was found
      var rh = String(rl + 2);
      add(el("feMorphology", { in: "hlM0", operator: "dilate", radius: String(rl + 3), result: "hlNear" }));
      add(el("feMorphology", { in: "hl1", operator: "erode", radius: rh, result: "hlE" }));
      add(el("feMorphology", { in: "hlE", operator: "dilate", radius: rh, result: "hlO0" }));
      add(el("feGaussianBlur", { in: "hlO0", stdDeviation: String(rl + 1), result: "hlO" }));
      add(el("feGaussianBlur", { in: "hlNear", stdDeviation: "1.5", result: "hlNearS" }));
      add(el("feComposite", { in: "hlO", in2: "hlNearS", operator: "in", result: "hlHalo" }));
      add(el("feComposite", { in: "hlHalo", in2: "hl1", operator: "over", result: "hl" }));
      cur = "hl";
    }
    // Hide roads: remove thin lines lighter or darker than their surroundings
    // (morphological opening, then closing).
    if (s.hideRoads > 0 && !lite) {
      var rr = String(s.hideRoads);
      add(el("feMorphology", { in: cur, operator: "erode", radius: rr, result: "hrE" }));
      add(el("feMorphology", { in: "hrE", operator: "dilate", radius: rr, result: "hrO" }));
      add(el("feMorphology", { in: "hrO", operator: "dilate", radius: rr, result: "hrOD" }));
      add(el("feMorphology", { in: "hrOD", operator: "erode", radius: rr, result: "hrS0" }));
      add(el("feGaussianBlur", { in: "hrS0", stdDeviation: String(s.hideRoads * 0.8), result: "hrS" }));
      add(el("feBlend", { in: cur, in2: "hrS0", mode: "difference", result: "hrDiff" }));
      add(el("feColorMatrix", { in: "hrDiff", type: "matrix", result: "hrM0",
        values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 7 7 7 0 -1.3" }));
      add(el("feGaussianBlur", { in: "hrM0", stdDeviation: "0.8", result: "hrMask" }));
      add(el("feComposite", { in: "hrS", in2: "hrMask", operator: "in", result: "hrRep" }));
      add(el("feComposite", { in: "hrRep", in2: cur, operator: "over", result: "hr" }));
      cur = "hr";
    }

    if (s.sharpen > 0 && !lite) {
      var k = (s.sharpen / 100) * 1.2;
      add(el("feConvolveMatrix", { in: cur, order: "3", preserveAlpha: "true", result: "sharp",
        kernelMatrix: "0 " + -k + " 0 " + -k + " " + (1 + 4 * k) + " " + -k + " 0 " + -k + " 0" }));
      cur = "sharp";
    }

    if (false) {   // levels now apply to the whole finished map (gradeString)
      var ib = 0, ob = 0, iw = 1, ow = 1;
      if (s.blacks < 0) ib = -s.blacks / 100; else ob = s.blacks / 100;
      if (s.whites > 0) iw = 1 - s.whites / 100; else ow = 1 + s.whites / 100;
      var slope = (ow - ob) / (iw - ib), icpt = ob - ib * slope;
      var lin = { type: "linear", slope: f4(slope), intercept: f4(icpt) };
      add(el("feComponentTransfer", { in: cur, result: "lvl" },
        [el("feFuncR", lin), el("feFuncG", lin), el("feFuncB", lin)]));
      cur = "lvl";
      if (s.midtones) {
        var g = { type: "gamma", amplitude: "1", offset: "0", exponent: f4(Math.pow(2, -s.midtones / 60)) };
        add(el("feComponentTransfer", { in: cur, result: "mid" },
          [el("feFuncR", g), el("feFuncG", g), el("feFuncB", g)]));
        cur = "mid";
      }
    }

    // Selective recolour. Masks come from Google's fixed palette:
    // water is clearly blue, parks/forest clearly green, land/roads near-white.
    var targets = [];
    if (s.waterStrength > 0) targets.push("water");
    if (s.greenStrength > 0) targets.push("green");
    if (s.landStrength > 0) targets.push("land");
    if (targets.length) {
      var base = cur, maskSrc = cur;
      var Z = "0 0 0 0 0 ";
      var maskRows = {
        water: Z + Z + Z + "-4 0 4 0 -0.4",
        green: Z + Z + Z + "-4 8 -4 0 -0.3",
        land:  Z + Z + Z + "1.7 5.72 0.58 0 -6.6"
      };
      add(el("feColorMatrix", { in: base, type: "matrix", values: GREY_MATRIX, result: "rcLum" }));
      function mask(name) {
        add(el("feColorMatrix", { in: maskSrc, type: "matrix", values: maskRows[name], result: "m_" + name }));
        return "m_" + name;
      }
      var mw = mask("water"), mg = mask("green");
      if (targets.indexOf("land") >= 0) {
        mask("land");
        add(el("feComposite", { in: "m_land", in2: mw, operator: "out", result: "m_land2" }));
        add(el("feComposite", { in: "m_land2", in2: mg, operator: "out", result: "m_land" }));
      }
      var colors = { water: s.waterColor, green: s.greenColor, land: s.landColor };
      var strengths = { water: s.waterStrength, green: s.greenStrength, land: s.landStrength };
      targets.forEach(function (t) {
        add(el("feFlood", { "flood-color": colors[t], result: "fl_" + t }));
        // multiply by map luminance (brightened) so the original shading survives
        add(el("feComponentTransfer", { in: "rcLum", result: "lumN_" + t },
          [el("feFuncR", { type: "linear", slope: "1.08" }), el("feFuncG", { type: "linear", slope: "1.08" }),
           el("feFuncB", { type: "linear", slope: "1.08" })]));
        add(el("feBlend", { in: "fl_" + t, in2: "lumN_" + t, mode: "multiply", result: "rc_" + t }));
        add(el("feComponentTransfer", { in: "m_" + t, result: "ms_" + t },
          [el("feFuncA", { type: "linear", slope: f4(strengths[t] / 100) })]));
        add(el("feComposite", { in: "rc_" + t, in2: "ms_" + t, operator: "in", result: "rcm_" + t }));
        add(el("feComposite", { in: "rcm_" + t, in2: cur, operator: "over", result: "rco_" + t }));
        cur = "rco_" + t;
      });
    }

    // Relief lighting: treat brightness as height and re-light it.
    if (s.lightStrength > 0 && !lite) {
      var a = s.lightStrength / 100;
      add(el("feColorMatrix", { in: cur, type: "luminanceToAlpha", result: "hgt0" }));
      add(el("feGaussianBlur", { in: "hgt0", stdDeviation: "1.2", result: "hgt" }));
      // SVG azimuth is measured clockwise from the +x axis; convert from compass bearing.
      var az = (s.lightAngle - 90 + 360) % 360;
      add(el("feDiffuseLighting", { in: "hgt", surfaceScale: "6", diffuseConstant: "1", "lighting-color": "#ffffff", result: "lit" },
        [el("feDistantLight", { azimuth: String(az), elevation: "45" })]));
      add(el("feComposite", { in: "lit", in2: cur, operator: "arithmetic",
        k1: "0", k2: f4(a * 1.2), k3: "1", k4: f4(-a * 1.2 * 0.7071), result: "relit" }));
      cur = "relit";
    }

    if (n) add(el("feComposite", { in: cur, in2: "SourceGraphic", operator: "in" }));
    return n > 0;
  }

  // Builds the "post" chain: posterize, split tone / gradient map, grain.
  function buildPost(s, lite) {
    clear(postFilter);
    var cur = "SourceGraphic", n = 0;
    function add(node) { postFilter.appendChild(node); n++; return node; }

    if (s.posterize >= 2) {
      var steps = Math.round(s.posterize), vals = [];
      for (var i = 0; i < steps; i++) vals.push(f4(i / (steps - 1)));
      var d = { type: "discrete", tableValues: vals.join(" ") };
      add(el("feComponentTransfer", { in: cur, result: "post" },
        [el("feFuncR", d), el("feFuncG", d), el("feFuncB", d)]));
      cur = "post";
    }

    if (s.toneStrength > 0) {
      var sc = rgb(s.shadowColor), hc = rgb(s.highlightColor), t = s.toneStrength / 100;
      add(el("feColorMatrix", { in: cur, type: "matrix", values: GREY_MATRIX, result: "tLum" }));
      add(el("feComponentTransfer", { in: "tLum", result: "gmap" }, [
        el("feFuncR", { type: "table", tableValues: f4(sc[0]) + " " + f4(hc[0]) }),
        el("feFuncG", { type: "table", tableValues: f4(sc[1]) + " " + f4(hc[1]) }),
        el("feFuncB", { type: "table", tableValues: f4(sc[2]) + " " + f4(hc[2]) })]));
      var toned = "gmap";
      if (s.toneMode === "split") {
        // Half: hue/saturation from the gradient with the map's own brightness.
        // Half: multiply by a softened gradient, so whites take the highlight colour too.
        add(el("feBlend", { in: "gmap", in2: cur, mode: "color", result: "splitC" }));
        add(el("feComponentTransfer", { in: "tLum", result: "gsoft" }, [
          el("feFuncR", { type: "table", tableValues: f4((sc[0] + 1) / 2) + " " + f4(hc[0]) }),
          el("feFuncG", { type: "table", tableValues: f4((sc[1] + 1) / 2) + " " + f4(hc[1]) }),
          el("feFuncB", { type: "table", tableValues: f4((sc[2] + 1) / 2) + " " + f4(hc[2]) })]));
        add(el("feBlend", { in: "gsoft", in2: cur, mode: "multiply", result: "splitM" }));
        add(el("feComposite", { in: "splitC", in2: "splitM", operator: "arithmetic",
          k1: "0", k2: "0.5", k3: "0.5", k4: "0", result: "split" }));
        toned = "split";
      }
      add(el("feComposite", { in: toned, in2: cur, operator: "arithmetic",
        k1: "0", k2: f4(t), k3: f4(1 - t), k4: "0", result: "toned" }));
      cur = "toned";
    }

    if (false) { // grain is now a static texture layer (see .rs-grain)
      var amt = (s.grain / 100) * 0.35;
      add(el("feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: "2", seed: "7", stitchTiles: "stitch", result: "noise0" }));
      add(el("feColorMatrix", { in: "noise0", type: "matrix", values: GREY_MATRIX, result: "noise" }));
      add(el("feComposite", { in: "noise", in2: cur, operator: "arithmetic",
        k1: "0", k2: f4(amt), k3: "1", k4: f4(-amt * 0.5), result: "grainy" }));
      cur = "grainy";
    }

    if (n) add(el("feComposite", { in: cur, in2: "SourceGraphic", operator: "in" }));
    return n > 0;
  }

  // Effects only belong on the plain map. Photos, Street View, 3D and satellite views
  // have a different address format (e.g. "@lat,lng,3a,75y,90t" or "...,24000m") and the
  // same big canvas, so everything is switched off there.
  // On sites other than Google Maps (experimental personal build), the page's own embedded
  // Google map is found by a hook in the page (embed-hook.js) and drawn by renderEmbed below.
  var EMBED = !/(^|\.)google\.[a-z.]+$/.test(location.hostname);

  function isMapView() {
    if (!/@-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,\d+(?:\.\d+)?z/.test(location.href)) return false;
    // the address can lag a moment behind; Google also labels the main area "Photo" / "Street View"
    var app = document.querySelector('[role="application"]');
    var label = app ? app.getAttribute("aria-label") || "" : "";
    return !/photo|street view|panorama|video/i.test(label);
  }

  // ---- Apply settings ----
  var moving = false;

  function keyed(s) { return s.layering === "top" && s.heightStrength > 0 && s.enabled && !comparing; }

  // Filter for Google's map while the relief sits underneath it: no colour wash (the background
  // goes see-through), just the key plus the user's own adjustments.
  function keyedFilterString(s) {
    if (!keyed(s) || !isMapView()) return "none";
    var lite = moving && s.moveMode === "light";
    var parts = ["url(#rs-key)"];
    var lb = (s.labelContrast == null ? 100 : s.labelContrast) / 100;
    if (lb !== 1) parts.push("contrast(" + Math.round(100 + 12 * (lb - 1)) + "%)");
    if (!lite && buildPre(s, false)) parts.push("url(#rs-pre)");
    if (s.labelMode === "soft") parts.push("opacity(80%)");
    if (!lite && buildPost(s, false)) parts.push("url(#rs-post)");
    return parts.join(" ");
  }

  function filterString(s) {
    if (!s.enabled || comparing || !isMapView()) return "none";
    if (moving && s.moveMode === "off") return "none";
    // "Light only" while moving: keep the cheap steps (colour wash, recolour, tone),
    // drop the expensive ones (hiding, sharpening, relief light, grain).
    var lite = moving && s.moveMode === "light";
    var parts = [];
    // Wash out Google's colours with built-in filters (GPU-fast), not SVG.
    if (s.flatten > 0 && s.heightStrength > 0) {
      var fl = s.flatten / 100;
      // Contrast goes UP, not down: labels get darker and the land under the relief whiter.
      var lb = (s.labelContrast == null ? 100 : s.labelContrast) / 100;
      var kw = (s.keepWater == null ? 100 : s.keepWater) / 100;
      if (kw > 0) {
        // out = (1-f)·c + f·(luma + k·blueness·w): neutral for land, blue for water
        var l = [0.2126, 0.7152, 0.0722], u = [-0.5, -0.5, 1], w = [-0.55, -0.05, 0.8], k = 1.9 * kw, f = 0.85 * fl + 0.15 * (fl > 0.9 ? 1 : 0) * 0;
        f = Math.min(1, 0.9 * fl + 0.1);
        var m = [];
        for (var i = 0; i < 3; i++) {
          for (var j = 0; j < 3; j++) m.push(((i === j ? 1 - f : 0) + f * (l[j] + k * w[i] * u[j])).toFixed(4));
          m.push("0", "0");
        }
        m.push("0", "0", "0", "1", "0");
        washMatrix.setAttribute("values", m.join(" "));
        parts.push("url(#rs-wash) brightness(" + Math.round(100 + 6 * fl) + "%) contrast(" + Math.round(100 + 35 * fl * lb) + "%)");
      } else {
        parts.push("saturate(" + Math.round(100 - 85 * fl) + "%) brightness(" + Math.round(100 + 6 * fl) + "%) contrast(" + Math.round(100 + 35 * fl * lb) + "%)");
      }
    }
    // SVG filters are slow on Google's large canvas: only when an Advanced effect needs them,
    // and never while the map is moving in "Light only" mode.
    if (!lite && buildPre(s, false)) parts.push("url(#rs-pre)");
    if (s.labelMode === "soft") parts.push("contrast(72%) brightness(107%)");
    if (!lite && buildPost(s, false)) parts.push("url(#rs-post)");
    // a night map: Google's own layer only, inverted and turned back to its own hues (the relief is untouched)
    if (s.mapInvert) parts.push("invert(" + s.mapInvert + "%)");
    if (s.mapHue) parts.push("hue-rotate(" + s.mapHue + "deg)");
    if (s.mapBrightness && s.mapBrightness !== 100) parts.push("brightness(" + s.mapBrightness + "%)");
    if (s.mapContrast && s.mapContrast !== 100) parts.push("contrast(" + s.mapContrast + "%)");
    return parts.length ? parts.join(" ") : "none";
  }

  function apply() {
    var s = state;
    var on = s.enabled && !comparing && isMapView() && !(moving && s.moveMode === "off");
    var root = document.documentElement.style;
    root.setProperty("--rs-filter", filterString(s));
    root.setProperty("--rs-grade", gradeString(s));
    document.documentElement.classList.toggle("rs-preview", !!(s.enabled && !comparing && isMapView() && rsIsFigurative(s) && !paidTier));
    var k = keyed(s) && !(moving && s.moveMode === "off");
    document.documentElement.classList.toggle("rs-keyed", k);
    if (k) { setKey(s); root.setProperty("--rs-filter-k", keyedFilterString(s)); root.setProperty("--rs-paper", s.neutralColor || "#efe9da"); }
    // "ink" labels: printed into the paper (multiplied) rather than sitting on it
    root.setProperty("--rs-k-blend", k && s.labelBlend === "multiply" ? "multiply" : "normal");
    root.setProperty("--rs-tint-color", s.tintColor);
    root.setProperty("--rs-tint-blend", s.tintBlend);
    root.setProperty("--rs-tint-op", on ? String(s.tintStrength / 100) : "0");
    root.setProperty("--rs-vig", on ? String(s.vignette / 100) : "0");
    root.setProperty("--rs-grain", on ? String(s.grain / 100 * 0.5) : "0");
    // unused overlays are removed entirely: blend modes cost a full re-blend of the map every frame
    root.setProperty("--rs-tint-d", on && s.tintStrength > 0 ? "block" : "none");
    root.setProperty("--rs-grain-d", on && s.grain > 0 ? "block" : "none");
    root.setProperty("--rs-vig-d", on && s.vignette > 0 ? "block" : "none");
    root.setProperty("--rs-h-blend", k ? "normal" : s.heightBlend);
    // (sized from the map container: a hidden layer measures zero)
    document.querySelectorAll("canvas.rs-target").forEach(function (c) { if (c.__rsLayers) positionLayers(c); });
    root.setProperty("--rs-h-op", k ? "1" : String(s.heightStrength / 100));
    placeHeightLayers(k);
    Height.update();
  }

  // ---- Find the map canvas(es) and attach overlay layers ----
  var resizeObs = new ResizeObserver(function (entries) {
    entries.forEach(function (e) { positionLayers(e.target.__rsCanvas || e.target); });
    Height.invalidate();
  });

  // Google's map canvas is an oversized buffer moved around with a CSS transform,
  // so layers are positioned against the visible map container, not the canvas.
  function mapBox(canvas) {
    // nearest ancestor with a real size (Google wraps the canvas in a zero-size div)
    var box = canvas.parentElement;
    while (box && (box.clientWidth === 0 || box.clientHeight === 0)) box = box.parentElement;
    if (!box) return { w: canvas.offsetWidth, h: canvas.offsetHeight, dx: 0, dy: 0 };
    var br = box.getBoundingClientRect(), pr = canvas.parentElement.getBoundingClientRect();
    return { w: box.clientWidth, h: box.clientHeight, dx: br.left - pr.left, dy: br.top - pr.top };
  }

  function positionLayers(canvas) {
    var layers = canvas.__rsLayers;
    if (!layers) return;
    var b = mapBox(canvas);
    var z = getComputedStyle(canvas).zIndex;
    layers.forEach(function (l) {
      if (l.classList.contains("rs-height")) { l.style.zIndex = z === "auto" ? "" : z; return; } // placed by its renderer
      l.style.left = "0px"; l.style.top = "0px";
      l.style.width = b.w + "px"; l.style.height = b.h + "px";
      l.style.zIndex = "1"; // above the map wrapper inside the container
      if (l.classList.contains("rs-frame")) drawFrame(l, b.w, b.h);
    });
  }

  // Folds, torn edges and the compass rose: fixed to the screen, like the edges of the sheet.
  function drawFrame(cv, w, h) {
    var s = state, on = s.enabled && !comparing && isMapView() && s.heightStrength > 0 && RSDecor.wanted(s);
    var key = [w, h, on, s.titleBox, s.customTitle, s.decor, s.decorKind, s.paperWear, s.decorInk, s.decorPaper, s.neutralColor, s.decorLamp, window.devicePixelRatio,
      s.decor === "fantasy" && typeof RSEngrave !== "undefined" ? RSEngrave.last.key + "|" + fontsReady : ""].join("|");
    cv.__w = w; cv.__h = h;
    if (cv.__key === key) return;
    cv.__key = key;
    var any = on && RSDecor.frame(cv, w, h, s, Math.min(2, window.devicePixelRatio || 1));
    document.documentElement.style.setProperty("--rs-frame-d", any ? "block" : "none");
  }

  var grainUrl = null;
  function grainTexture() {
    if (grainUrl) return grainUrl;
    var cv = document.createElement("canvas"); cv.width = cv.height = 256;
    var g = cv.getContext("2d"), img = g.createImageData(256, 256);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 70;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainUrl = cv.toDataURL();
    return grainUrl;
  }

  // "On top": the relief goes just before Google's canvas (same z-index, so underneath it).
  function placeHeightLayers(under) {
    document.querySelectorAll("canvas.rs-target").forEach(function (c) {
      var hc = c.__rsLayers && c.__rsLayers[0];
      if (!hc) return;
      if (under && c.previousElementSibling !== hc && c.previousElementSibling !== hc.__decor) c.insertAdjacentElement("beforebegin", hc);
      if (!under && c.nextElementSibling !== hc) c.insertAdjacentElement("afterend", hc);
      if (hc.__decor && hc.nextElementSibling !== hc.__decor) hc.insertAdjacentElement("afterend", hc.__decor);
    });
  }

  function isMapCanvas(c) {
    if (c.classList.contains("rs-layer")) return false; // our own height layer
    var r = c.getBoundingClientRect();
    return r.width > window.innerWidth * 0.4 && r.height > window.innerHeight * 0.4;
  }

  function scan() {
    if (EMBED) return; // other sites: only maps that the page hook hands us (embed.js)
    var canvases = document.querySelectorAll("canvas");
    for (var i = 0; i < canvases.length; i++) {
      var c = canvases[i];
      if (c.closest(".rs-3d") || !isMapCanvas(c)) continue;   // our own 3D view is not a map to restyle
      if (!c.classList.contains("rs-target")) c.classList.add("rs-target");
      if (!c.__rsLayers || !c.__rsLayers[0].isConnected) {
        var hc = document.createElement("canvas");
        hc.className = "rs-layer rs-height";
        var tint = document.createElement("div");
        tint.className = "rs-layer rs-tint";
        var vig = document.createElement("div");
        vig.className = "rs-layer rs-vig";
        var frameCv = document.createElement("canvas");
        frameCv.className = "rs-layer rs-frame";
        var grain = document.createElement("div");
        grain.className = "rs-layer rs-grain";
        grain.style.backgroundImage = "url(" + grainTexture() + ")";
        c.insertAdjacentElement("afterend", hc);
        // tint, grain and vignette stay fixed to the screen: put them in the container
        // that doesn't move when Google pans (the first ancestor with a real size)
        var box = c.parentElement;
        while (box && (box.clientWidth === 0 || box.clientHeight === 0)) box = box.parentElement;
        (box || c.parentElement).appendChild(tint);
        (box || c.parentElement).appendChild(grain);
        (box || c.parentElement).appendChild(vig);
        (box || c.parentElement).appendChild(frameCv);
        var credit = document.createElement("div");
        credit.className = "rs-credit";
        credit.innerHTML = 'Trails: <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
          '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Data from ' +
          '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
        (box || c.parentElement).appendChild(credit);
        var up = document.createElement("div");
        up.className = "rs-upsell"; up.setAttribute("role", "button"); up.title = "Unlock every figurative map";
        up.innerHTML = "<b>PREVIEW</b>Unlock all the figurative maps \u00b7 " + WM_PRICE + ", once";
        chrome.storage.local.get("rs_price", function (r) { if (r && r.rs_price) up.innerHTML = "<b>PREVIEW</b>Unlock all the figurative maps \u00b7 " + r.rs_price + ", once"; });
        up.addEventListener("click", function (e) { e.stopPropagation(); chrome.runtime.sendMessage({ type: "rs-upgrade" }); }, true);
        (box || c.parentElement).appendChild(up);
        (box || c.parentElement).classList.add("rs-paper"); // backdrop for any gap in the relief
        c.__rsLayers = [hc, tint, grain, vig, frameCv];
        if (keyed(state)) c.insertAdjacentElement("beforebegin", hc);
        Height.attach(c, hc);
        resizeObs.observe(c);
        if (c.parentElement) { c.parentElement.__rsCanvas = c; resizeObs.observe(c.parentElement); }
        positionLayers(c);
      }
    }
  }

  var scanQueued = false;
  new MutationObserver(function () {
    if (scanQueued) return;
    scanQueued = true;
    setTimeout(function () { scanQueued = false; scan(); }, 300);
  }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("resize", scan);
  setInterval(scan, 3000);

  // ---- Colour by height ----
  // Real elevation from AWS Terrain Tiles, lined up with the Google map using the
  // "@lat,lng,zoomz" part of the address bar. Hidden while the map moves.
  var RS3DSrc = null;
  var Height = (function () {
    var mapCanvas = null, layer = null;
    var cache = new Map(), inflight = new Map();
    var token = 0;
    var SCALE = 0.5; // overlay resolution relative to CSS pixels

    function status(text) { chrome.storage.local.set({ rs_height_status: text }); }

    function parseView() {
      var m = location.href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+(?:\.\d+)?)z/);
      if (!m) return null;
      return { lat: +m[1], lng: +m[2], z: +m[3] };
    }

    function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function buildLut(stops) {
      var cols = stops.map(hexRgb), lut = new Uint8ClampedArray(256 * 3);
      for (var i = 0; i < 256; i++) {
        var t = i / 255 * (cols.length - 1), a = Math.min(Math.floor(t), cols.length - 2), f = t - a;
        for (var c = 0; c < 3; c++) lut[i * 3 + c] = cols[a][c] + (cols[a + 1][c] - cols[a][c]) * f;
      }
      return lut;
    }

    function b64ToBlob(b64, type) {
      var bin = atob(b64), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return new Blob([u], { type: type });
    }
    var BMP_OPTS = { premultiplyAlpha: "none", colorSpaceConversion: "none" };

    // ---- Where elevation comes from ----
    // Mapterhorn 512 px tiles (Cloudflare, close by) are cut into the 256 px tiles used here:
    // tile z/x/y is one quarter of Mapterhorn tile (z-1)/(x>>1)/(y>>1). Amazon's tiles are the
    // fallback. Beyond the finest data available (and inside saved areas beyond the detail
    // saved), a tile is made locally by smoothly enlarging part of a coarser one, which looks
    // the same as Amazon's high-zoom tiles: those are enlarged from the same 30 m data.
    var stats = { net: 0, local: 0, made: 0, ms: 0, src: "" };
    function ask(src, z, x, y, prio, localOnly, k) {
      return new Promise(function (resolve) {
        chrome.runtime.sendMessage({ type: "rs-tile", src: src, z: z, x: x, y: y, prio: prio, localOnly: !!localOnly }, function (r) {
          if (chrome.runtime.lastError || !r || !r.ok) {
            if (r && /no data/.test(r.error || "") && src === "mt") noData.add(z + "/" + x + "/" + y);
            resolve(null); return;
          }
          if (r.local) stats.local++; else { stats.net++; stats.ms += r.ms || 0; }
          createImageBitmap(b64ToBlob(r.data, src === "mt" ? "image/webp" : "image/png"), BMP_OPTS)
            .then(resolve, function () { resolve(null); });
        });
      });
    }
    var parents = new Map(); // decoded Mapterhorn tiles, shared by their four quarters
    var noData = new Set();  // Mapterhorn tiles with no data at that zoom (outside its fine-data regions)
    function mtParent(z, x, y, prio, localOnly) {
      var k = z + "/" + x + "/" + y + (localOnly ? "L" : "");
      if (!parents.has(k)) {
        var p = ask("mt", z, x, y, prio, localOnly, k);
        parents.set(k, p);
        p.then(function (bmp) { if (!bmp) parents.delete(k); });
        if (parents.size > 48) { var old = parents.keys().next().value; parents.get(old).then(function (b) { if (b && b.close) b.close(); }); parents.delete(old); }
      }
      return parents.get(k);
    }
    function quarter(z, x, y, prio, localOnly) {
      return mtParent(z - 1, x >> 1, y >> 1, prio, localOnly).then(function (pb) {
        if (!pb) return null;
        return createImageBitmap(pb, (x & 1) * 256, (y & 1) * 256, 256, 256, BMP_OPTS).catch(function () { return null; });
      });
    }
    // Enlarge part of an ancestor tile smoothly, working in heights (not colours).
    function enlarge(anc, dz, x, y) {
      var f = tileFloats(anc), n = 1 << dz, span = 256 / n, ox = (x & (n - 1)) * span, oy = (y & (n - 1)) * span;
      var img = new ImageData(256, 256), d = img.data;
      for (var j = 0; j < 256; j++) {
        var sy = oy + (j + 0.5) / n - 0.5, y0 = Math.max(0, Math.min(255, Math.floor(sy))), y1 = Math.min(255, y0 + 1), fy = Math.max(0, Math.min(1, sy - y0));
        for (var i = 0; i < 256; i++) {
          var sx = ox + (i + 0.5) / n - 0.5, x0 = Math.max(0, Math.min(255, Math.floor(sx))), x1 = Math.min(255, x0 + 1), fx = Math.max(0, Math.min(1, sx - x0));
          var e = (f[y0 * 256 + x0] * (1 - fx) + f[y0 * 256 + x1] * fx) * (1 - fy) + (f[y1 * 256 + x0] * (1 - fx) + f[y1 * 256 + x1] * fx) * fy;
          var v = Math.max(0, Math.min(65535.996, e + 32768)), r = Math.floor(v / 256), g = Math.floor(v - r * 256), q = (j * 256 + i) * 4;
          d[q] = r; d[q + 1] = g; d[q + 2] = Math.floor((v - r * 256 - g) * 256); d[q + 3] = 255;
        }
      }
      stats.made++;
      return createImageBitmap(img, BMP_OPTS);
    }

    // Saved areas (from the panel): { bbox:[w,s,e,n], maxz, status }
    var areas = [];
    try { chrome.storage.local.get("rs_areas", function (r) { areas = (r && r.rs_areas) || []; }); } catch (e) {}
    function savedMax(z, x, y) {
      var n = Math.pow(2, z), lng = (x + 0.5) / n * 360 - 180, m = Math.PI - 2 * Math.PI * (y + 0.5) / n;
      var lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(m) - Math.exp(-m))), best = -1;
      areas.forEach(function (a) {
        if (a.status === "done" && lng >= a.bbox[0] && lng <= a.bbox[2] && lat >= a.bbox[1] && lat <= a.bbox[3]) best = Math.max(best, a.maxz);
      });
      return best;
    }

    // Tiles drawn from a coarser one (the GPU blends its heights smoothly): inside a saved area
    // past its saved detail, and past Mapterhorn's finest data elsewhere. Returns that zoom, or -1.
    function standInZ(z, x, y) {
      var sm = savedMax(z, x, y);
      if (sm > 0 && z > sm) return z - sm <= 3 ? sm : -1;
      if (z >= 14 && noData.has((z - 1) + "/" + (x >> 1) + "/" + (y >> 1)) && z - 13 <= 3) return 13;
      return -1;
    }

    function loadBitmap(z, x, y, prio) {
      if (z === 0) return ask("aws", 0, 0, 0, prio);
      var sm = savedMax(z, x, y);
      if (standInZ(z, x, y) >= 0) return Promise.resolve(null); // drawn from a coarser tile on the GPU
      if (sm > 0 && z > sm) {
        // inside a saved area, past its saved detail: finer data only if already stored, else enlarge
        return quarter(z, x, y, prio, true).then(function (b) {
          if (b) return b;
          var dz = Math.min(z - sm, 4);
          return getTile(z - dz, x >> dz, y >> dz, prio).then(function (anc) { return anc ? enlarge(anc, dz, x, y) : null; });
        });
      }
      return quarter(z, x, y, prio).then(function (b) {
        if (b) return b;
        if (standInZ(z, x, y) >= 0) { var az = standInZ(z, x, y); getTile(az, x >> (z - az), y >> (z - az), prio); return null; }
        // no Mapterhorn tile: Amazon's up to its zoom 15, else enlarge the level above
        if (z <= 15) return ask("aws", z, x, y, prio).then(function (b2) {
          if (b2 || z < 2) return b2;
          return getTile(z - 1, x >> 1, y >> 1, prio).then(function (anc) { return anc ? enlarge(anc, 1, x, y) : null; });
        });
        return getTile(z - 1, x >> 1, y >> 1, prio).then(function (anc) { return anc ? enlarge(anc, 1, x, y) : null; });
      });
    }

    // Each cached tile: { bmp: ImageBitmap (raw Terrarium RGB), small: 64x64 decoded sample, f: full floats (CPU only) }
    // prio: 2 = on screen now, 1 = just ahead of a drag, 0 = background prefetch
    function getTile(z, x, y, prio) {
      var key = z + "/" + x + "/" + y;
      prio = prio == null ? 2 : prio;
      if (cache.has(key)) return Promise.resolve(cache.get(key));
      if (inflight.has(key)) {
        var ip = inflight.get(key);
        if (prio > ip.__prio) {
          ip.__prio = prio;
          if (z > 0) chrome.runtime.sendMessage({ type: "rs-tile", src: "mt", z: z - 1, x: x >> 1, y: y >> 1, prio: prio }, function () { void chrome.runtime.lastError; });
        }
        return ip;
      }
      var p = loadBitmap(z, x, y, prio).then(function (bmp) {
        if (!bmp) return null;
        var oc = new OffscreenCanvas(64, 64), g = oc.getContext("2d");
        g.imageSmoothingEnabled = false;
        g.drawImage(bmp, 0, 0, 256, 256, 0, 0, 64, 64);
        var d = g.getImageData(0, 0, 64, 64).data, sm = new Float32Array(4096);
        for (var i = 0; i < 4096; i++) sm[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
        var entry = { bmp: bmp, small: sm, f: null, key: key };
        if (cache.size > 400) { var old = cache.keys().next().value; var oe = cache.get(old); if (oe && oe.bmp.close) oe.bmp.close(); cache.delete(old); }
        cache.set(key, entry);
        return entry;
      }).catch(function () { return null; });
      p.__prio = prio;
      inflight.set(key, p);
      p.then(function () { inflight.delete(key); });
      return p;
    }
    // A quarter (eighth...) of a coarser tile, as a tile entry: small samples and, if the CPU
    // renderer asks, full heights blended up from the coarser tile.
    function subEntry(anc, dz, sx, sy) {
      var k = "_" + dz + "_" + sx + "_" + sy;
      if (anc[k]) return anc[k];
      var n = 1 << dz, sm = new Float32Array(4096), span = 64 / n;
      for (var j = 0; j < 64; j++) for (var i = 0; i < 64; i++)
        sm[j * 64 + i] = anc.small[Math.min(63, Math.floor(sy * span + j / n)) * 64 + Math.min(63, Math.floor(sx * span + i / n))];
      var e = { small: sm, f: null, anc: anc, dz: dz, sx: sx, sy: sy };
      anc[k] = e;
      return e;
    }
    function tileFloats(entry) {
      if (entry.f) return entry.f;
      if (entry.anc) {
        var af = tileFloats(entry.anc), n = 1 << entry.dz, span = 256 / n, ox = entry.sx * span, oy = entry.sy * span, out = new Float32Array(65536);
        for (var j = 0; j < 256; j++) {
          var yy = oy + (j + 0.5) / n - 0.5, y0 = Math.max(0, Math.min(255, Math.floor(yy))), y1 = Math.min(255, y0 + 1), fy = Math.max(0, Math.min(1, yy - Math.floor(yy)));
          for (var i = 0; i < 256; i++) {
            var xx = ox + (i + 0.5) / n - 0.5, x0 = Math.max(0, Math.min(255, Math.floor(xx))), x1 = Math.min(255, x0 + 1), fx = Math.max(0, Math.min(1, xx - Math.floor(xx)));
            out[j * 256 + i] = (af[y0 * 256 + x0] * (1 - fx) + af[y0 * 256 + x1] * fx) * (1 - fy) + (af[y1 * 256 + x0] * (1 - fx) + af[y1 * 256 + x1] * fx) * fy;
          }
        }
        entry.f = out; return out;
      }
      var oc = new OffscreenCanvas(256, 256), g = oc.getContext("2d");
      g.drawImage(entry.bmp, 0, 0);
      var d = g.getImageData(0, 0, 256, 256).data, e = new Float32Array(65536);
      for (var i = 0; i < 65536; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      entry.f = e; return e;
    }

    // ---- Embedded maps on other sites: draw the relief for one view into a given canvas ----
    // v = {lat, lng, z} at the canvas centre; W, H = the canvas's CSS size.
    // ---- Posters at print size ----
    // The map drawn again, much larger than the screen: the same relief, drawings and lettering,
    // only sharper. Google's own picture can't be enlarged, so a poster carries the style's own
    // layers; lakes come from the map data. size: { w, h } in pixels for the map area.
    function reliefOpts(s, v, plan, lo, hi) {
      var cs = contourSpec(s, v.z, lo, hi);
      function zoomEase(x, z) { if (x <= 1) return x; var f = Math.max(0, Math.min(1, (14 - z) / 5)); return 1 + (x - 1) * f; }
      return {
        stops: rsRampStops(s), lo: lo, hi: hi,
        relief: s.terrainRelief / 100, reliefFade: v.z <= 14 ? 1 : Math.max(0.4, 1 - (v.z - 14) * 0.2), colour: s.terrainColour / 100, haze: s.terrainHaze / 100,
        light: s.terrainLight, sun: s.sunAngle, shadow: s.shadowTint, highlight: s.highlightTint,
        hazeColor: s.hazeColor, neutral: s.neutralColor, bands: s.heightBands,
        smoothTexels: Math.max(0.6, Math.min(8, RSTerrain.smoothRadius(plan.pxSize) * plan.step * zoomEase(s.terrainSoftness / 100, v.z))),
        depth: zoomEase(s.terrainDepth / 100, v.z),
        contourInterval: cs && cs.interval, contourIndex: cs && cs.index,
        contourStrength: cs ? cs.strength : 0, contourColor: cs && cs.color, tanaka: !!s.contourTanaka,
        seaColor: s.seaColor, seaStrength: s.seaStrength / 100, waterFlat: 0
      };
    }
    function renderPoster(size, progress) {
      var s = Object.assign({}, state), v = base && currentView();
      if (!v || !mapCanvas) return Promise.reject(new Error("Open the map first"));
      var box = mapBox(mapCanvas), aspect = size.w / size.h;
      var cw = Math.min(box.w, box.h * aspect), ch = cw / aspect, k = size.w / cw;
      var tileScale = k;
      var plan = RSTerrain.plan(v, cw, ch, k, tileScale);
      while (plan.tiles.length > 700 && tileScale > 1) { tileScale /= 2; plan = RSTerrain.plan(v, cw, ch, k, tileScale); }
      progress("Loading heights (" + plan.tiles.length + " tiles)\u2026");
      return Promise.all(plan.tiles.map(function (t) { return getTile(t.z, t.wx, t.y, 1); })).then(function () {
        var entries = {};
        plan.tiles.forEach(function (t) { var e = resolveEntry(plan, {}, t.x, t.y) || null, ex = cache.get(t.z + "/" + t.wx + "/" + t.y); if (ex) entries[t.x + "," + t.y] = ex; else if (e) entries[t.x + "," + t.y] = e; });
        var lo = s.heightMin, hi = s.heightMax;
        if (s.heightAuto) {
          if (drawn && drawn.range) { lo = drawn.range[0]; hi = drawn.range[1]; }
          else { var r = viewRange(plan, entries, 0); lo = r[0]; hi = r[1]; }
        }
        if (hi - lo < 20) hi = lo + 20;
        progress("Shading the relief\u2026");
        return new Promise(function (res) { setTimeout(res, 30); }).then(function () {
          var data = {};
          Object.keys(entries).forEach(function (key) { data[key] = tileFloats(entries[key]); });
          var g = RSTerrain.grid(plan, data);
          if (s.terrainRelief > 0) g = RSTerrain.smooth(g, plan.gw, plan.gh, Math.max(1, Math.round(RSTerrain.smoothRadius(plan.pxSize) * s.terrainSoftness / 100)), 2);
          var opts = reliefOpts(s, v, plan, lo, hi);
          opts.relief *= opts.reliefFade;
          var px = RSTerrain.render(g, plan.gw, plan.gh, plan.pxSize, opts), w = plan.gw - 2, h = plan.gh - 2;
          var relief = document.createElement("canvas"); relief.width = w; relief.height = h;
          relief.getContext("2d").putImageData(new ImageData(px, w, h), 0, 0);
          px = g = data = null;
          // the drawings, from the worker, redrawn until every bit of map data has arrived
          var waterCol = (s.keepWater || 0) > 0 ? (s.waterTint || s.seaColor || "#a9cbd9") : null;
          var tries = 0;
          function engrave() {
            return new Promise(function (res, rej) {
              if (!(typeof Engr !== "undefined" && Engr && Engr.ok())) return res({ bmp: null, water: null });
              progress(tries ? "Fetching map details\u2026" : "Drawing\u2026");
              Engr.poster(plan, entries, resolveEntry, k, w, h, v, lo, hi, s, waterCol, function (bmp, last, m) {
                if (!bmp) return rej(new Error(m && m.error || "drawing failed"));
                if (m.pending > 0 && ++tries < 12) {
                  bmp.close && bmp.close(); m.water && m.water.close && m.water.close();
                  setTimeout(function () { engrave().then(res, rej); }, 1500);
                } else res({ bmp: bmp, water: m.water, last: last });
              });
            });
          }
          return engrave().then(function (d) {
            progress("Putting it together\u2026");
            var out = document.createElement("canvas"); out.width = w; out.height = h;
            var o = out.getContext("2d");
            o.fillStyle = s.neutralColor || "#f2ead7"; o.fillRect(0, 0, w, h);
            if (d.water) { o.globalAlpha = Math.min(1, (s.keepWater || 60) / 100); o.drawImage(d.water, 0, 0); o.globalAlpha = 1; }
            o.globalCompositeOperation = s.heightBlend || "multiply"; o.globalAlpha = Math.min(1, s.heightStrength / 100);
            o.drawImage(relief, 0, 0);
            o.globalAlpha = 1;
            if (d.bmp) o.drawImage(d.bmp, 0, 0);
            o.globalCompositeOperation = "source-over";
            if (s.tintStrength > 0 && s.tintColor) {
              o.globalCompositeOperation = s.tintBlend || "multiply"; o.globalAlpha = s.tintStrength / 100;
              o.fillStyle = s.tintColor; o.fillRect(0, 0, w, h); o.globalAlpha = 1; o.globalCompositeOperation = "source-over";
            }
            if (s.vignette > 0) {
              var vg = o.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) / 2);
              vg.addColorStop(0, "rgba(60,40,20,0)"); vg.addColorStop(1, "rgba(60,40,20," + Math.min(0.5, s.vignette / 100) + ")");
              o.fillStyle = vg; o.fillRect(0, 0, w, h);
            }
            var gr = gradeString(s);
            if (gr && gr !== "none") {
              var f2 = document.createElement("canvas"); f2.width = w; f2.height = h;
              var fg = f2.getContext("2d"); fg.filter = gr; fg.drawImage(out, 0, 0); out = f2;
            }
            if (d.bmp && d.bmp.close) d.bmp.close();
            if (d.water && d.water.close) d.water.close();
            return { canvas: out, title: d.last && d.last.title ? d.last.title.name : "", view: v };
          });
        });
      });
    }

    function renderEmbed(cv, v, W, H) {
      var s = state;
      cv.__tok = (cv.__tok || 0) + 1;
      var tok = cv.__tok;
      if (!s.enabled || comparing || s.heightStrength <= 0) { cv.style.visibility = "hidden"; return; }
      var dpr = window.devicePixelRatio || 1, scale = Math.min(Math.round(dpr) || 1, 2);
      if (W * H * scale * scale > 5e6) scale = Math.sqrt(5e6 / (W * H));
      var plan = RSTerrain.plan(v, W, H, scale, 1);
      if (plan.tiles.length > 160) return;
      Promise.all(plan.tiles.map(function (t) { return getTile(t.z, t.wx, t.y, 2); })).then(function () {
        if (tok !== cv.__tok) return;
        var entries = {}, list = [];
        plan.tiles.forEach(function (t) {
          var k = t.z + "/" + t.wx + "/" + t.y, e = cache.get(k);
          if (e) { entries[t.x + "," + t.y] = e; list.push({ x: t.x, y: t.y, key: k, bmp: e.bmp }); return; }
          for (var dz = 1; dz <= 3 && t.z - dz >= 0; dz++) {
            var pk = (t.z - dz) + "/" + (t.wx >> dz) + "/" + (t.y >> dz), pe = cache.get(pk);
            if (pe) { list.push({ x: t.x, y: t.y, key: pk, bmp: pe.bmp, dz: dz, sx: t.wx & ((1 << dz) - 1), sy: t.y & ((1 << dz) - 1) }); return; }
          }
        });
        if (!list.length) return;
        var lo = s.heightMin, hi = s.heightMax;
        if (s.heightAuto) { var r = viewRange(plan, entries, 0); lo = r[0]; hi = r[1]; }
        if (hi - lo < 20) hi = lo + 20;
        var cs = contourSpec(s, v.z, lo, hi), shaded = s.terrainRelief > 0;
        var opts = {
          stops: rsRampStops(s), lo: lo, hi: hi,
          relief: s.terrainRelief / 100, reliefFade: v.z <= 14 ? 1 : Math.max(0.4, 1 - (v.z - 14) * 0.2),
          colour: s.terrainColour / 100, haze: s.terrainHaze / 100,
          light: s.terrainLight, sun: s.sunAngle, shadow: s.shadowTint, highlight: s.highlightTint,
          hazeColor: s.hazeColor, neutral: s.neutralColor, bands: s.heightBands,
          smoothTexels: Math.max(0.6, Math.min(8, RSTerrain.smoothRadius(plan.pxSize) * plan.step * (s.terrainSoftness / 100))),
          depth: s.terrainDepth / 100,
          contourInterval: cs && cs.interval, contourIndex: cs && cs.index,
          contourStrength: cs ? cs.strength : 0, contourColor: cs && cs.color, tanaka: !!s.contourTanaka,
          seaColor: s.seaColor, seaStrength: s.seaStrength / 100, waterFlat: 0
        };
        if (cv.__gpu === undefined) cv.__gpu = RSGpu.create(cv);
        var ok = cv.__gpu && cv.__gpu.render(plan, list, opts);
        if (!ok) {
          var data = {};
          Object.keys(entries).forEach(function (k) { data[k] = tileFloats(entries[k]); });
          var g = RSTerrain.grid(plan, data);
          if (shaded) g = RSTerrain.smooth(g, plan.gw, plan.gh, Math.max(1, Math.round(RSTerrain.smoothRadius(plan.pxSize) * s.terrainSoftness / 100)), 2);
          var px = RSTerrain.render(g, plan.gw, plan.gh, plan.pxSize, opts);
          cv.width = plan.gw - 2; cv.height = plan.gh - 2;
          cv.getContext("2d").putImageData(new ImageData(px, plan.gw - 2, plan.gh - 2), 0, 0);
        }
        cv.style.opacity = Math.min(1, s.heightStrength / 100);
        cv.style.mixBlendMode = s.heightBlend || "multiply";
        cv.style.visibility = "visible";
      });
    }

    // Lowest/highest ground in the visible part (not the margin), from the small samples.
    function viewRange(plan, entries, margin) {
      var vals = [], w = plan.gw - 2, h = plan.gh - 2;
      for (var y = margin; y < h - margin; y += 6) for (var x = margin; x < w - margin; x += 6) {
        var tx = plan.x0 + (x + 1.5) * plan.step, ty = plan.y0 + (y + 1.5) * plan.step;
        var ix = Math.floor(tx / 256), iy = Math.floor(ty / 256), en = entries[ix + "," + iy];
        if (!en) continue;
        var lx = Math.min(63, Math.floor((tx - ix * 256) / 4)), ly = Math.min(63, Math.floor((ty - iy * 256) / 4));
        var e = en.small[ly * 64 + lx]; if (e > 0) vals.push(e);
      }
      if (!vals.length) return [0, 1];
      vals.sort(function (a, b) { return a - b; });
      return [vals[Math.floor(vals.length * 0.02)], vals[Math.floor(vals.length * 0.98)]];
    }

    // Contour spacing by zoom (metres) and how strongly to draw them.
    function contourSpec(s, z, lo, hi) {
      if (s.contours === "off" || s.terrainRelief <= 0 && s.contours !== "on") return null;
      var table = [[17, 5], [16, 10], [15, 10], [14, 20], [13, 20], [12, 50], [11, 100], [10, 200], [0, 500]];
      var interval = 500;
      for (var i = 0; i < table.length; i++) if (z >= table[i][0]) { interval = table[i][1]; break; }
      var str;
      if (s.contours === "on") str = 0.85;
      else { if (z < 11.5) return null; str = Math.min(0.85, 0.3 + (z - 11.5) * 0.22); }
      // steep views: widen the spacing so there are at most ~25 levels on screen
      if (hi > lo) {
        var nice = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];
        var most = s.contourTanaka ? 18 : 25;
        for (var k = 0; k < nice.length; k++) if (nice[k] >= interval && (hi - lo) / nice[k] <= most) { interval = nice[k]; break; }
      }
      return { interval: interval, index: 5, strength: str * (s.contourStrength / 100), color: s.contourColor };
    }

    function hide() { document.documentElement.classList.remove("rs-trails-on"); if (layer) layer.classList.remove("rs-show"); if (typeof endZoomStretch === "function") endZoomStretch(); }

    function settingsKey(s) {
      return [s.heightRamp, s.heightLow, s.heightHigh, s.heightAuto, s.heightMin, s.heightMax, s.heightBands,
        s.terrainRelief, s.terrainColour, s.terrainHaze, s.terrainLight, s.sunAngle, s.shadowTint,
        s.highlightTint, s.hazeColor, s.neutralColor, s.contours, s.contourStrength, s.contourColor,
        s.seaColor, s.seaStrength, s.terrainSoftness, s.terrainDepth, s.renderQuality, s.layering, s.keepWater,
        s.decor, s.paperWear, s.decorInk, s.decorPaper, s.trails, s.styleId, s.lettering, s.layering].join("|");
    }

    var gpu = undefined, MARGIN = 256;
    // The drawings canvas mirrors the relief layer's position, size, motion and visibility.
    function decorCanvas(want) {
      if (!layer) return null;
      var dc = layer.__decor;
      if (!want) { if (dc) { dc.__off = true; dc.style.display = "none"; } return null; }
      if (!dc) {
        dc = layer.__decor = document.createElement("canvas");
        dc.className = "rs-layer rs-decor";
        layer.insertAdjacentElement("afterend", dc);
        var sync = function () { placeDecor(dc); };
        new MutationObserver(sync).observe(layer, { attributes: true, attributeFilter: ["style", "class"] });
        dc.__sync = sync;
      }
      if (dc.previousElementSibling !== layer) layer.insertAdjacentElement("afterend", dc);
      dc.__off = false; dc.__sync();
      return dc;
    }
    // The engraved drawing arrives from the worker a moment after the relief. Until then the old
    // drawing stays exactly where it was drawn (and stretched with the relief while zooming),
    // rather than jumping to the relief's new position or going blank.
    function placeDecor(dc) {
      if (!dc || dc.__off || !layer) return;
      var p = dc.__place, lp = layer.__place;
      dc.style.cssText = layer.style.cssText;
      if (p && lp && (p.left !== lp.left || p.top !== lp.top || p.w !== lp.w || p.h !== lp.h || p.own[0] !== lp.own[0] || p.own[1] !== lp.own[1])) {
        var dl = p.left - lp.left, dt = p.top - lp.top;
        dc.style.left = p.left + "px"; dc.style.top = p.top + "px"; dc.style.width = p.w + "px"; dc.style.height = p.h + "px";
        var to = layer.style.transformOrigin;
        if (to) { var oo = to.split(" ").map(parseFloat); dc.style.transformOrigin = (oo[0] - dl) + "px " + (oo[1] - dt) + "px"; }
        var ex = lp.own[0] - p.own[0], ey = lp.own[1] - p.own[1];
        if (ex || ey) dc.style.transform = "translate(" + ex + "px," + ey + "px) " + (layer.style.transform || "");
      }
      dc.classList.toggle("rs-show", layer.classList.contains("rs-show"));
    }
    // a quick cross-fade from the old drawing to the new
    function fadeFrom(dc) {
      var gh = dc.__ghost;
      if (!gh) { gh = dc.__ghost = document.createElement("canvas"); gh.className = dc.className + " rs-ghost"; }
      if (gh.previousElementSibling !== dc) dc.insertAdjacentElement("afterend", gh);
      gh.width = dc.width; gh.height = dc.height;
      gh.getContext("2d").drawImage(dc, 0, 0);
      gh.style.cssText = dc.style.cssText; gh.className = dc.className + " rs-ghost";
      gh.style.transition = "none"; gh.style.opacity = "1"; gh.style.display = "";
      void gh.offsetWidth;
      gh.style.transition = "opacity 180ms ease-out"; gh.style.opacity = "0";
      clearTimeout(gh.__t); gh.__t = setTimeout(function () { gh.style.display = "none"; }, 220);
    }
    function showDecor(dc, bmp, place, last) {
      if (!dc || dc.__off) return;
      if (dc.__has && (!dc.__place || dc.__place.z !== place.z || dc.__place.left !== place.left || dc.__place.top !== place.top)) fadeFrom(dc);
      if (dc.width !== bmp.width || dc.height !== bmp.height) { dc.width = bmp.width; dc.height = bmp.height; }
      var g = dc.getContext("2d");
      g.clearRect(0, 0, dc.width, dc.height); g.drawImage(bmp, 0, 0);
      if (bmp.close) bmp.close();
      dc.__place = place; dc.__has = true; dc.__hits = last && last.hits || null;
      placeDecor(dc);
      if (last && typeof RSEngrave !== "undefined") {
        for (var k in last) if (k !== "__mode") RSEngrave.last[k] = last[k];
        if (last.__mode) for (var mk in last.__mode) RSEngrave.mode[mk] = last.__mode[mk];
      }
      if (state.decor === "fantasy") document.querySelectorAll("canvas.rs-frame").forEach(function (fc) { if (fc.__w) drawFrame(fc, fc.__w, fc.__h); });
    }
    function margin() { return state.terrainRelief > 0 ? MARGIN : 0; }

    // ---- Where is the map right now? ----
    // Google updates the address bar only after the map settles, but while you pan it moves
    // a wrapper element by CSS transform. base = last address-bar view + the wrapper offset
    // at that moment, so current view = base shifted by how far the wrapper has moved since.
    var base = null;
    function wrapXY() {
      var w = mapCanvas && mapCanvas.parentElement;
      if (!w) return [0, 0];
      var t = getComputedStyle(w).transform;
      if (!t || t === "none") return [0, 0];
      var m = new DOMMatrixReadOnly(t);
      return [m.e, m.f];
    }
    function toWorld(v) {
      var S = 256 * Math.pow(2, v.z), r = v.lat * Math.PI / 180;
      return [(v.lng + 180) / 360 * S, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * S];
    }
    function fromWorld(x, y, z) {
      var S = 256 * Math.pow(2, z), n = Math.PI - 2 * Math.PI * y / S;
      return { lat: 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lng: x / S * 360 - 180, z: z };
    }
    // If Google pans without moving the wrapper (its GPU/vector mode), we follow the pointer
    // ourselves: own = pointer movement the wrapper didn't account for.
    var own = [0, 0], ownLive = [0, 0], dragWrap0 = null, mode = "unknown";
    function ownTotal() { return [own[0] + ownLive[0], own[1] + ownLive[1]]; }
    function applyOwn() {
      if (!layer || !drawn || zs) return; // a zoom stretch owns the transform until the sharp redraw
      var o = ownTotal(), dx = o[0] - drawn.own[0], dy = o[1] - drawn.own[1];
      var r = window.devicePixelRatio || 1;
      dx = Math.round(dx * r) / r; dy = Math.round(dy * r) / r;
      layer.style.transform = Math.abs(dx) + Math.abs(dy) > 0.5 ? "translate(" + dx + "px," + dy + "px)" : "";
    }
    function rebase() {
      var v = parseView();
      base = v ? { view: v, world: toWorld(v), wrap: wrapXY() } : null;
      if (drawn) { drawn.own = [drawn.own[0] - own[0] - ownLive[0], drawn.own[1] - own[1] - ownLive[1]]; }
      own = [0, 0]; ownLive = [0, 0];
      applyOwn();
    }
    function currentView() {
      if (!base) return null;
      var w = wrapXY(), o = ownTotal();
      var x = base.world[0] - (w[0] - base.wrap[0]) - o[0], y = base.world[1] - (w[1] - base.wrap[1]) - o[1];
      return { lat: fromWorld(x, y, base.view.z).lat, lng: fromWorld(x, y, base.view.z).lng, z: base.view.z, wx: x, wy: y };
    }

    var drawn = null; // { wx, wy, z, key } of what the layer currently shows

    function draw() {
      var s = state;
      if (!layer || !mapCanvas) return;
      if (!s.enabled || comparing || s.heightStrength <= 0 || !isMapView()) { hide(); return; }
      if (!base) rebase();
      var v = currentView();
      if (!v) { hide(); drawn = null; status("Needs the flat map view (not 3D, tilted or satellite globe)"); return; }
      var box = mapBox(mapCanvas), W = box.w, H = box.h;
      if (!W || !H) return;
      var key = W + "x" + H + "|" + v.z + "|" + settingsKey(s);
      var quickNow = moving && dragging;
      if (drawn && drawn.key === key) {
        var dxv = Math.abs(drawn.wx - v.wx), dyv = Math.abs(drawn.wy - v.wy);
        // still covered: no redraw while moving; once stopped, only to sharpen a draft or re-centre
        if (quickNow ? dxv < (layer.__margin || 0) * 0.6 && dyv < (layer.__margin || 0) * 0.6
                     : !drawn.quick && dxv < Math.max(1, (layer.__margin || 0) * 0.3) && dyv < Math.max(1, (layer.__margin || 0) * 0.3)) {
          layer.classList.add("rs-show"); return;
        }
      }
      var my = ++token, t0 = performance.now(), firstShown = 0;
      var shaded = s.terrainRelief > 0, M = margin();
      if (gpu === undefined) gpu = RSGpu.create(layer); // null if WebGL2 is unavailable
      var useGpu = !!gpu;
      var dpr = window.devicePixelRatio || 1;
      var quick = moving && dragging; // mid-drag redraws: lower resolution, sharpened when the map stops
      var fast = s.renderQuality === "fast";
      var scale;
      if (useGpu) {
        // Sharp: the screen's real resolution (whole multiples only: stretching blurs).
        // If that's too many pixels, shrink the off-screen margin before touching resolution.
        scale = fast ? 1 : Math.min(Math.round(dpr) || 1, 2);
        if (fast) M = Math.min(M, 160);
        var BUDGET = 6.5e6, tryM = [M, 192, 128, 96, 64].filter(function (m) { return m <= M; });
        for (var mi = 0; mi < tryM.length; mi++) { M = tryM[mi]; if ((W + 2 * M) * (H + 2 * M) * scale * scale <= BUDGET) break; }
        var px2 = (W + 2 * M) * (H + 2 * M);
        if (px2 * scale * scale > BUDGET) scale = Math.sqrt(BUDGET / px2);
      } else {
        scale = !shaded ? 0.5 : Math.min(1, Math.sqrt(1.6e6 / ((W + 2 * M) * (H + 2 * M))));
      }
      if (quick) scale = Math.min(scale, 0.5);
      // Zoomed out, the elevation data has more detail than one tile pixel per screen point: use it.
      var tileScale = !quick && !fast && v.z <= 11.5 && scale >= 1.5 ? 2 : 1;
      var plan = RSTerrain.plan(v, W + 2 * M, H + 2 * M, scale, tileScale);
      if (plan.tiles.length > 160 && tileScale > 1) plan = RSTerrain.plan(v, W + 2 * M, H + 2 * M, scale, 1);
      if (plan.tiles.length > 200) { hide(); status("View too large"); return; }
      // where the layer must sit (in wrapper coordinates) for this view, fixed now —
      // snapped to whole screen pixels so the browser doesn't resample (blur) it
      var posX = Math.round((box.dx - M) * dpr) / dpr, posY = Math.round((box.dy - M) * dpr) / dpr, ownAtPlan = ownTotal();

      // Tiles: draw straight away from what's already loaded (borrowing a coarser zoom level for
      // any gaps), fetch the rest from the centre outwards, then draw again, sharp.
      var ccx = plan.x0 + plan.gw * plan.step / 2, ccy = plan.y0 + plan.gh * plan.step / 2;
      var ordered = plan.tiles.slice().sort(function (p1, p2) {
        return Math.hypot(p1.x * 256 + 128 - ccx, p1.y * 256 + 128 - ccy) - Math.hypot(p2.x * 256 + 128 - ccx, p2.y * 256 + 128 - ccy);
      });
      var missing = [], seenA = {};
      ordered.forEach(function (t) {
        if (cache.has(t.z + "/" + t.wx + "/" + t.y)) return;
        var az = standInZ(t.z, t.wx, t.y);
        if (az < 0) { missing.push(t); return; }
        var d = t.z - az, ak = az + "/" + (t.wx >> d) + "/" + (t.y >> d);
        if (!cache.has(ak) && !seenA[ak]) { seenA[ak] = 1; missing.push({ z: az, wx: t.wx >> d, y: t.y >> d, x: t.x, standIn: true }); }
      });

      function compose(final) {
        var entries = {}, list = [], covered = 0;
        plan.tiles.forEach(function (t) {
          var k = t.z + "/" + t.wx + "/" + t.y, e = cache.get(k);
          if (e) { entries[t.x + "," + t.y] = e; list.push({ x: t.x, y: t.y, key: k, bmp: e.bmp }); covered++; return; }
          for (var dz = 1; dz <= 3 && t.z - dz >= 0; dz++) {
            var pk = (t.z - dz) + "/" + (t.wx >> dz) + "/" + (t.y >> dz), pe = cache.get(pk);
            if (pe) {
              list.push({ x: t.x, y: t.y, key: pk, bmp: pe.bmp, dz: dz, sx: t.wx & ((1 << dz) - 1), sy: t.y & ((1 << dz) - 1) });
              if (standInZ(t.z, t.wx, t.y) >= 0) entries[t.x + "," + t.y] = subEntry(pe, dz, t.wx & ((1 << dz) - 1), t.y & ((1 << dz) - 1));
              covered++; return;
            }
          }
        });
        return { entries: entries, list: list, coverage: covered / plan.tiles.length, exact: Object.keys(entries).length / plan.tiles.length };
      }

      function paint(final) {
        if (my !== token) return false;
        var c = compose(final);
        if (!final && (c.coverage < 0.7 || !useGpu)) return false; // not enough to show yet
        var t1 = performance.now();
        var lo = s.heightMin, hi = s.heightMax;
        if (s.heightAuto) {
          // keep the colour range steady while panning or while tiles are still arriving
          if (drawn && drawn.range && (moving || !final || c.exact < 0.5) && Math.abs(drawn.z - v.z) <= 1) { lo = drawn.range[0]; hi = drawn.range[1]; }
          else { var r = viewRange(plan, c.entries, Math.round(M * scale)); lo = r[0]; hi = r[1]; }
        }
        if (hi - lo < 20) hi = lo + 20;
        var fade = v.z <= 14 ? 1 : Math.max(0.4, 1 - (v.z - 14) * 0.2);
        function zoomEase(x, z) { if (x <= 1) return x; var f = Math.max(0, Math.min(1, (14 - z) / 5)); return 1 + (x - 1) * f; }
        var cs = contourSpec(s, v.z, lo, hi);
        var opts = {
          stops: rsRampStops(s), lo: lo, hi: hi,
          relief: s.terrainRelief / 100, reliefFade: fade, colour: s.terrainColour / 100, haze: s.terrainHaze / 100,
          light: s.terrainLight, sun: s.sunAngle, shadow: s.shadowTint, highlight: s.highlightTint,
          hazeColor: s.hazeColor, neutral: s.neutralColor, bands: s.heightBands,
          // extra softness/depth suit small-scale (zoomed-out) maps; ease them off by street level
          smoothTexels: Math.max(0.6, Math.min(8, RSTerrain.smoothRadius(plan.pxSize) * plan.step * zoomEase(s.terrainSoftness / 100, v.z))),
          depth: zoomEase(s.terrainDepth / 100, v.z),
          contourInterval: cs && cs.interval, contourIndex: cs && cs.index,
          contourStrength: cs ? cs.strength : 0, contourColor: cs && cs.color, tanaka: !!s.contourTanaka,
          seaColor: s.seaColor, seaStrength: s.seaStrength / 100,
          // in "On top" mode Google's own water already sits on top
          waterFlat: (s.keepWater || 0) > 0 && s.heightBlend === "multiply" && s.layering !== "top" ? 0.95 : 0
        };
        var ok = useGpu && gpu.render(plan, c.list, opts);
        if (!ok && useGpu) { hide(); status("View too large to draw"); return false; }
        if (!ok) {
          var data = {};
          Object.keys(c.entries).forEach(function (k) { data[k] = tileFloats(c.entries[k]); });
          var g = RSTerrain.grid(plan, data);
          if (shaded) g = RSTerrain.smooth(g, plan.gw, plan.gh, Math.max(1, Math.round(RSTerrain.smoothRadius(plan.pxSize) * s.terrainSoftness / 100)), 2);
          var px = RSTerrain.render(g, plan.gw, plan.gh, plan.pxSize, Object.assign({}, opts, { relief: opts.relief * fade }));
          var w = plan.gw - 2, h = plan.gh - 2;
          if (!layer.__ctx2d) layer.__ctx2d = layer.getContext("2d");
          layer.width = w; layer.height = h;
          layer.__ctx2d.putImageData(new ImageData(px, w, h), 0, 0);
        }
        // keep a height sampler for the 3D view: the same tiles, lined up with this layer
        try { RS3DSrc = { info: decorInfo(plan, c.entries, scale, layer.width, layer.height, v, lo, hi), layer: layer, view: v }; } catch (e) { }
        // hand-drawn decorations and paper wear: their own transparent canvas just above the relief
        // (still under Google's labels), kept exactly in step with it
        var dc = decorCanvas(RSDecor.wanted(s));
        var place = { left: posX, top: posY, w: W + 2 * M, h: H + 2 * M, own: ownAtPlan, z: v.z };
        if (dc && plan.tiles.length) {
          if (typeof Engr !== "undefined" && Engr && Engr.ok()) {
            // drawn in the background worker; shown when it's ready (the newest view wins)
            Engr.draw(plan, c.entries, resolveEntry, scale, layer.width, layer.height, v, lo, hi, s, function (bmp, last) { showDecor(dc, bmp, place, last); });
          } else {
            if (dc.width !== layer.width || dc.height !== layer.height) { dc.width = layer.width; dc.height = layer.height; }
            var dctx = dc.getContext("2d");
            dctx.clearRect(0, 0, dc.width, dc.height);
            try { RSDecor.draw(dctx, decorInfo(plan, c.entries, scale, dc.width, dc.height, v, lo, hi), s); } catch (e) { console.warn("Wonder Maps drawings:", e); }
            dc.__place = place; dc.__has = true; dc.__hits = RSEngrave.last.hits || null;
            if (s.decor === "fantasy") document.querySelectorAll("canvas.rs-frame").forEach(function (fc) { if (fc.__w) drawFrame(fc, fc.__w, fc.__h); });
          }
        }
        document.documentElement.classList.toggle("rs-trails-on", !!dc && s.trails === "on" && v.z >= 12.5);
        // place the image where this view was, inside the moving wrapper
        layer.__margin = M; layer.__place = place;
        layer.style.left = posX + "px"; layer.style.top = posY + "px";
        layer.style.width = (W + 2 * M) + "px"; layer.style.height = (H + 2 * M) + "px";
        drawn = { wx: v.wx, wy: v.wy, z: v.z, key: key, range: [lo, hi], quick: quick || !final, own: ownAtPlan };
        endZoomStretch();
        applyOwn();
        if (base && !zooming) layer.classList.add("rs-show");
        var t2 = performance.now();
        if (!firstShown) firstShown = Math.round(t2 - t0);
        if (final) {
          chrome.storage.local.set({ rs_perf: { tiles: Math.round(t1 - t0), draw: Math.round(t2 - t1), first: firstShown, gpu: !!ok && useGpu, n: plan.tiles.length, fetched: missing.length, at: Date.now(),
            net: stats.net, local: stats.local, made: stats.made, netMs: stats.net ? Math.round(stats.ms / stats.net) : 0 } });
          stats = { net: 0, local: 0, made: 0, ms: 0 };
          prefetch(v, W + 2 * M, H + 2 * M);
          if (RSDecor.wanted(s) && typeof Engr !== "undefined" && Engr) Engr.prefetch(v, W + 2 * M, H + 2 * M, s);
          var tip = shaded && /!1e4/.test(location.href) ? " · Tip: turn Google's Terrain layer off for cleaner relief" : "";
          status(Math.round(lo) + "–" + Math.round(hi) + " m" + (cs ? " · contours " + cs.interval + " m" : "") +
            (mode !== "unknown" ? " · pan mode: " + mode : "") + tip);
        }
        return true;
      }

      if (!missing.length) { paint(true); return; }
      // A new area: first fetch the few coarse tiles (2 levels out) that cover it. They arrive in
      // one round trip and give a soft relief at once; the sharp tiles follow.
      if (!paint(false)) {
        var coarse = coarseFor(missing);
        if (coarse.length) Promise.all(coarse.map(function (k) { return getTile(k[0], k[1], k[2], 2); })).then(function () { paint(false); });
      }
      Promise.all(missing.map(function (t) { return getTile(t.z, t.wx, t.y, 2); })).then(function () { paint(true); });
    }

    function resolveEntry(plan, entries, ix, iy) {
      var en = entries[ix + "," + iy];
      if (en) return en;
      var t0 = plan.tiles[0], nT = Math.pow(2, t0.z), wx = ((ix % nT) + nT) % nT;
      for (var dz = 1; dz <= 4 && t0.z - dz >= 0; dz++) {
        var pe = cache.get((t0.z - dz) + "/" + (wx >> dz) + "/" + (iy >> dz));
        if (pe) return subEntry(pe, dz, wx & ((1 << dz) - 1), iy & ((1 << dz) - 1));
      }
      return null;
    }
    function decorInfo(plan, entries, scale, W, H, v, lo, hi) {
      var t0 = plan.tiles[0], offx = (t0.wx - t0.x) * 256, step = plan.step, nT = Math.pow(2, t0.z), fb = {};
      // a tile that failed or hasn't arrived: borrow a coarser one already loaded, so the
      // drawings never mistake the gap for land
      function entryAt(ix, iy) {
        var en = entries[ix + "," + iy];
        if (en) return en;
        var key = ix + "," + iy;
        if (key in fb) return fb[key];
        var wx = ((ix % nT) + nT) % nT, got = null;
        for (var dz = 1; dz <= 4 && t0.z - dz >= 0 && !got; dz++) {
          var pe = cache.get((t0.z - dz) + "/" + (wx >> dz) + "/" + (iy >> dz));
          if (pe) got = subEntry(pe, dz, wx & ((1 << dz) - 1), iy & ((1 << dz) - 1));
        }
        fb[key] = got;
        return got;
      }
      function elevPx(px, py) {
        var tx = plan.x0 + (px + 1.5) * step, ty = plan.y0 + (py + 1.5) * step;
        var ix = Math.floor(tx / 256), iy = Math.floor(ty / 256), en = entryAt(ix, iy);
        if (!en) return NaN;
        var fx = (tx - ix * 256) / 4 - 0.5, fy = (ty - iy * 256) / 4 - 0.5;
        var x0 = Math.max(0, Math.min(63, Math.floor(fx))), y0 = Math.max(0, Math.min(63, Math.floor(fy)));
        var x1 = Math.min(63, x0 + 1), y1 = Math.min(63, y0 + 1), ax = Math.max(0, Math.min(1, fx - x0)), ay = Math.max(0, Math.min(1, fy - y0));
        var sm = en.small;
        return (sm[y0 * 64 + x0] * (1 - ax) + sm[y0 * 64 + x1] * ax) * (1 - ay) + (sm[y1 * 64 + x0] * (1 - ax) + sm[y1 * 64 + x1] * ax) * ay;
      }
      // full-resolution heights (for the engraved hachures)
      var lix = NaN, liy = NaN, lf = null;
      function elevHi(px, py) {
        var tx = plan.x0 + (px + 1.5) * step, ty = plan.y0 + (py + 1.5) * step;
        var ix = Math.floor(tx / 256), iy = Math.floor(ty / 256), f;
        if (ix === lix && iy === liy) f = lf;
        else { var en = entryAt(ix, iy); f = en ? (en.f || tileFloats(en)) : null; lix = ix; liy = iy; lf = f; }
        if (!f) return NaN;
        var fx = tx - ix * 256 - 0.5, fy = ty - iy * 256 - 0.5;
        var x0 = Math.max(0, Math.min(255, Math.floor(fx))), y0 = Math.max(0, Math.min(255, Math.floor(fy)));
        var x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1), ax = Math.max(0, Math.min(1, fx - x0)), ay = Math.max(0, Math.min(1, fy - y0));
        return (f[y0 * 256 + x0] * (1 - ax) + f[y0 * 256 + x1] * ax) * (1 - ay) + (f[y1 * 256 + x0] * (1 - ax) + f[y1 * 256 + x1] * ax) * ay;
      }
      return {
        W: W, H: H, scale: scale, tz: t0.z, vz: v.z, lo: lo, hi: hi, elevHi: elevHi,
        tilePxPerCss: step * scale,
        mPerTilePx: 40075016.686 * Math.cos(v.lat * Math.PI / 180) / (256 * Math.pow(2, t0.z)),
        elevPx: elevPx,
        toWorld: function (px, py) { return [plan.x0 + (px + 1.5) * step + offx, plan.y0 + (py + 1.5) * step]; },
        fromWorld: function (wx, wy) { return [(wx - offx - plan.x0) / step - 1.5, (wy - plan.y0) / step - 1.5]; }
      };
    }

    function coarseFor(tiles) {
      var seen = {}, out = [];
      tiles.forEach(function (t) {
        var dz = Math.min(2, t.z), k = (t.z - dz) + "/" + (t.wx >> dz) + "/" + (t.y >> dz);
        if (!seen[k] && !cache.has(k)) { seen[k] = 1; out.push([t.z - dz, t.wx >> dz, t.y >> dz]); }
      });
      return out;
    }

    // While dragging: fetch the area the map is heading into, about half a second ahead.
    var ahead = { t: 0, wx: 0, wy: 0 };
    function lookAhead(v) {
      var now = performance.now();
      if (now - ahead.t < 120) return;
      var bx = mapBox(mapCanvas), W = bx.w, H = bx.h; // layout read: only every 120 ms
      var dt = Math.max(16, now - ahead.t), vx = (v.wx - ahead.wx) / dt, vy = (v.wy - ahead.wy) / dt;
      var fresh = now - ahead.t > 400;
      ahead = { t: now, wx: v.wx, wy: v.wy };
      if (fresh) return;
      var lx = Math.max(-W, Math.min(W, vx * 500)), ly = Math.max(-H, Math.min(H, vy * 500));
      if (Math.abs(lx) + Math.abs(ly) < 40) return;
      var c = fromWorld(v.wx + lx, v.wy + ly, v.z);
      var pl = RSTerrain.plan({ lat: c.lat, lng: c.lng, z: v.z }, W, H, 1, 1);
      if (pl.tiles.length > 120) return;
      var miss = pl.tiles.filter(function (t) { return !cache.has(t.z + "/" + t.wx + "/" + t.y); });
      coarseFor(miss).forEach(function (k) { getTile(k[0], k[1], k[2], 2); });
      miss.forEach(function (t) { getTile(t.z, t.wx, t.y, 1); });
    }

    // Warm the cache: a wider ring at this zoom, plus one zoom level in and out.
    function prefetch(v, W, H) {
      setTimeout(function () {
        [[0, 1.8], [-1, 1], [1, 1]].forEach(function (d) {
          var pl = RSTerrain.plan({ lat: v.lat, lng: v.lng, z: v.z + d[0] }, W * d[1], H * d[1], 1, 1);
          if (pl.tiles.length <= 120) pl.tiles.forEach(function (t) { getTile(t.z, t.wx, t.y, 0); });
        });
      }, 250);
    }

    // ---- Watch the map every frame while it moves, slowly otherwise ----
    var zooming = false, lastWrap = [0, 0], lastHref2 = location.href;
    function tick() {
      if (mapCanvas && state.heightStrength > 0 && state.enabled) {
        var w = wrapXY(), href = location.href;
        var wrapMoved = Math.abs(w[0] - lastWrap[0]) > 0.5 || Math.abs(w[1] - lastWrap[1]) > 0.5;
        if (href !== lastHref2) {
          lastHref2 = href;
          // address updated: the map has settled. Re-anchor; redraw only if it really differs.
          var pv = parseView(); if (pv) chrome.storage.local.set({ rs_view: pv });
          var before = currentView();
          var wasPredicted = base && base.predicted;
          rebase();
          learnZoom(); if (wasPredicted) chrome.storage.local.set({ rs_pred: before && currentView() ? Math.round(Math.hypot(before.wx - currentView().wx, before.wy - currentView().wy) * 10) / 10 : -1 });
          var now = currentView();
          if (zooming || !before || !now || before.z !== now.z || Math.abs(before.wx - now.wx) > 1.5 || Math.abs(before.wy - now.wy) > 1.5) {
            zooming = false; if (!zs) drawn = null; else drawn.key = null; token++;
          }
          if (!moving) draw();
        } else if (wrapMoved && !dragging && !zooming && performance.now() - lastZoomAt > 900 && Math.abs(w[0]) < 0.5 && Math.abs(w[1]) < 0.5 && (lastWrap[0] || lastWrap[1])) {
          // wrapper snapped back to zero without a drag: Google zoomed or jumped. Wait for the address.
          zooming = true; hide(); base = null;
        }
        lastWrap = w;
        // panning: redraw ahead of the edge
        if (!zooming && base && drawn && layer) {
          var v = currentView(), M = layer.__margin || 0;
          if (v && dragging) lookAhead(v);
          if (v && v.z === drawn.z && (Math.abs(v.wx - drawn.wx) > M * 0.6 || Math.abs(v.wy - drawn.wy) > M * 0.6)) draw();
        }
      }
      if (moving || dragging) requestAnimationFrame(tick); else setTimeout(tick, 120);
    }
    tick();

    function onStill() {
      if (zooming) return; // wait for Google's address update
      draw(); // final exact redraw for where the map stopped (no-op if already there)
    }

    // ---- Scroll-wheel zoom: stretch the current relief around the pointer straight away ----
    // Each mouse-wheel notch is exactly one zoom level in Google Maps, centred on the pointer.
    var zs = null; // { dz, s, start, origin:[x,y], wrap0:[x,y], d:[x,y] }
    function zoomStretchStep() {
      if (!zs || !layer) return;
      var k = Math.min(1, (performance.now() - zs.start) / (zs.dur || 260)), e = 1 - Math.pow(1 - k, 3);
      var sc = zs.s0 + (Math.pow(2, zs.dz) - zs.s0) * e;
      var w = wrapXY(), tx = sc * zs.d[0] - (w[0] - zs.wrap0[0]), ty = sc * zs.d[1] - (w[1] - zs.wrap0[1]);
      layer.style.transformOrigin = zs.origin[0] + "px " + zs.origin[1] + "px";
      layer.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + sc + ")";
      zs.cur = sc;
      if (k < 1 || zooming) requestAnimationFrame(zoomStretchStep);
    }
    // Where Google will be after whole-level zooms (wheel notches, +/- buttons and keys):
    // the point under the pointer stays put and the scale doubles or halves. Drawing there
    // straight away saves waiting ~0.4 s for Google to update the address bar.
    var pred = null, predTimer = null, lastZoomAt = 0;
    function predictStep(dir, cx, cy) {
      if (!pred) {
        var v = base && currentView();
        if (!v) return;
        pred = { w: [v.wx, v.wy], z: v.z };
      }
      var bx = mapBox(mapCanvas), r = mapCanvas.parentElement.getBoundingClientRect();
      // pointer relative to the centre of the visible map
      var ox = cx - (r.left + bx.dx + bx.w / 2), oy = cy - (r.top + bx.dy + bx.h / 2), f = Math.pow(2, dir);
      pred.w = [(pred.w[0] + ox) * f - ox, (pred.w[1] + oy) * f - oy];
      pred.z += dir;
      clearTimeout(predTimer);
      predTimer = setTimeout(drawPredicted, 300);
    }
    // ---- Trackpad zoom ----
    // Google's zoom per trackpad scroll unit isn't documented and differs between its drawing
    // modes. Learn it on this machine: after each gesture, compare the scroll total with the
    // zoom change in the address. Once Google is seen zooming smoothly (fractional levels) at a
    // steady rate, the relief is stretched live during pinches; until then it hides as before.
    var tp = null, cal = { plain: [], ctrl: [] };
    try { chrome.storage.local.get("rs_zoomcal", function (r) { if (r && r.rs_zoomcal) cal = r.rs_zoomcal; }); } catch (e) {}
    // Until a rate is learned, start from what Chrome reports: a pinch arrives as ctrl+wheel with
    // deltaY = -100·ln(scale), and Google follows the fingers, so levels = -deltaY / (100·ln 2).
    // Two-finger scrolling has no such rule; this is a typical Google Maps rate, corrected after one gesture.
    var RATE0 = { ctrl: 1 / (100 * Math.LN2), plain: 0.0035 };
    function calRate(kind) {
      var a = cal[kind] || [];
      if (!a.length) return RATE0[kind];
      var recent = a.slice(-4);
      if (!recent.some(function (x) { return Math.abs(x.dz - Math.round(x.dz)) > 0.05; })) return a.length >= 2 ? 0 : RATE0[kind]; // whole levels only
      var ks = recent.map(function (x) { return x.k; }).sort(function (p, q) { return p - q; });
      var mid = ks[ks.length >> 1];
      return mid > 0 ? mid : RATE0[kind];
    }
    function learnZoom() {
      clearTimeout(predTimer); pred = null;
      if (!tp || !base) return;
      var g = tp; tp = null;
      var dz = base.view.z - g.z0;
      if (Math.abs(g.sum) < 15 || Math.abs(dz) < 0.02 || Math.abs(dz) > 4) return;
      var kind = g.ctrl ? "ctrl" : "plain";
      cal[kind] = (cal[kind] || []).concat([{ k: dz / -g.sum, dz: Math.round(dz * 1000) / 1000 }]).slice(-8);
      chrome.storage.local.set({ rs_zoomcal: cal });
    }
    function onTrackpad(dy, ctrl, cx, cy) {
      var now = performance.now();
      if (!tp || now - tp.t > 600) {
        var z0 = base ? base.view.z : drawn ? drawn.z : null;
        tp = z0 == null ? null : { sum: 0, ctrl: ctrl, z0: z0, t: now };
        if (!tp) return false;
      }
      tp.sum += dy; tp.t = now;
      var k = calRate(ctrl ? "ctrl" : "plain");
      if (!k || !layer || !drawn || (!layer.classList.contains("rs-show") && !zs)) return false;
      var dz = -dy * k;
      var o = ownTotal(), d = [o[0] - drawn.own[0], o[1] - drawn.own[1]];
      if (!zs) {
        var r = layer.getBoundingClientRect();
        zs = { dz: 0, s0: 1, d: d, wrap0: wrapXY(), origin: [cx - (r.left - d[0]), cy - (r.top - d[1])] };
      } else zs.s0 = zs.cur || Math.pow(2, zs.dz);
      zs.dz = Math.max(-4, Math.min(4, zs.dz + dz)); zs.start = now; zs.dur = 70;
      zooming = true; token++; base = null; own = [0, 0]; ownLive = [0, 0]; lastZoomAt = now;
      requestAnimationFrame(zoomStretchStep);
      return true;
    }

    function drawPredicted() {
      if (!pred || !layer) return;
      var g = fromWorld(pred.w[0], pred.w[1], pred.z);
      base = { view: { lat: g.lat, lng: g.lng, z: pred.z }, world: [pred.w[0], pred.w[1]], wrap: wrapXY(), predicted: true };
      pred = null; own = [0, 0]; ownLive = [0, 0];
      zooming = false; lastZoomAt = performance.now();
      if (drawn) drawn.key = null;
      token++;
      draw(); // replaces the stretched image once the sharp one is ready
    }

    function endZoomStretch() {
      if (!zs) return;
      zs = null;
      layer.style.transformOrigin = "";
      layer.style.transform = "";
    }

    return {
      onTrackpad: onTrackpad,
      setAreas: function (a) { areas = a || []; drawn = null; if (!moving) draw(); },
      refresh: function () { drawn = null; if (!moving) draw(); },
      onWheelNotch: function (dir, cx, cy) {
        // only if there's a relief on screen to stretch
        if (!layer || !drawn || !layer.classList.contains("rs-show") && !zs) return false;
        var o = ownTotal(), d = [o[0] - drawn.own[0], o[1] - drawn.own[1]];
        if (!zs) {
          var r = layer.getBoundingClientRect(), cur = 1;
          zs = { dz: 0, s0: 1, d: d, wrap0: wrapXY(), origin: [cx - (r.left - d[0]), cy - (r.top - d[1])] };
        } else { zs.s0 = zs.cur || Math.pow(2, zs.dz); }
        zs.dz += dir; zs.start = performance.now(); zs.dur = 260;
        predictStep(dir, cx, cy);
        zooming = true; token++; base = null; own = [0, 0]; ownLive = [0, 0]; lastZoomAt = performance.now();
        requestAnimationFrame(zoomStretchStep);
        return true;
      },
      attach: function (c, l) { mapCanvas = c; layer = l; drawn = null; gpu = undefined; base = null; draw(); },
      renderEmbed: renderEmbed,
      renderPoster: renderPoster,
      update: function () { if (!moving) draw(); },
      invalidate: function () { draw(); },
      onDragStart: function () { dragWrap0 = wrapXY(); ownLive = [0, 0]; requestAnimationFrame(tick); },
      onDrag: function (dx, dy) {
        if (!dragWrap0) return;
        var w = wrapXY(), wx = w[0] - dragWrap0[0], wy = w[1] - dragWrap0[1];
        var ox = dx - wx, oy = dy - wy;
        // wrapper follows the pointer: Google's fallback mode, nothing to add
        if (Math.abs(ox) + Math.abs(oy) < 3) { ownLive = [0, 0]; if (Math.abs(wx) + Math.abs(wy) > 10) mode = "wrapper"; }
        else { ownLive = [ox, oy]; if (Math.abs(dx) + Math.abs(dy) > 10) mode = "pointer"; }
        applyOwn();
      },
      onRelease: function (speed) {
        own = [own[0] + ownLive[0], own[1] + ownLive[1]]; ownLive = [0, 0]; dragWrap0 = null;
        chrome.storage.local.set({ rs_mode: mode });
        // in pointer mode Google keeps gliding after a fling and we can't see it: hide until it settles
        if (mode === "pointer" && speed > 0.25) { zooming = true; hide(); }
      },
      // zoom (wheel/keys): Google redraws at a new scale, so hide until the address catches up
      getMode: function () { return mode; },
      onMoveStart: function () { if (zs) return; zooming = true; token++; hide(); base = null; own = [0, 0]; ownLive = [0, 0]; },
      onStill: onStill
    };
  })();

  // ---- Detect panning and zooming ----
  var dragging = false;
  (function () {
    var down = null, endTimer = null;
    function onMap(e) {
      var t = e.target;
      if (!(t instanceof Element)) return false;
      if (t.closest('[role="main"],[role="dialog"],[role="navigation"],input,textarea,button,[role="button"],[role="menu"]')) return false;
      var cs = document.querySelectorAll("canvas.rs-target");
      for (var i = 0; i < cs.length; i++) {
        var r = cs[i].getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return true;
      }
      return false;
    }
    function start(kind) {
      clearTimeout(endTimer);
      if (kind === "drag") { if (!dragging) { dragging = true; Height.onDragStart(); } }
      else Height.onMoveStart();
      if (moving) return;
      moving = true;
      apply();
    }
    function scheduleEnd(ms) {
      clearTimeout(endTimer);
      endTimer = setTimeout(function () {
        if (down) { scheduleEnd(ms); return; }
        moving = false; dragging = false;
        apply();
        Height.onStill();
      }, ms);
    }
    window.addEventListener("pointerdown", function (e) {
      if (onMap(e)) { down = { x: e.clientX, y: e.clientY }; hist = []; }
    }, true);
    var hist = [];
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!moving && Math.abs(dx) + Math.abs(dy) > 4) start("drag");
      if (dragging) {
        Height.onDrag(dx, dy);
        hist.push([performance.now(), e.clientX, e.clientY]); if (hist.length > 6) hist.shift();
      }
    }, true);
    function release() {
      if (!down) return;
      down = null;
      if (dragging) {
        var sp = 0;
        if (hist.length > 1) {
          var a = hist[0], b = hist[hist.length - 1];
          if (performance.now() - b[0] < 80) sp = Math.hypot(b[1] - a[1], b[2] - a[2]) / Math.max(1, b[0] - a[0]);
        }
        Height.onRelease(sp);
      }
      hist = [];
      if (moving) scheduleEnd(300);
    }
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    window.addEventListener("wheel", function (e) {
      if (!onMap(e)) return;
      var notch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50; // a mouse wheel, not a trackpad
      if (notch && !e.ctrlKey && Height.onWheelNotch(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY)) {
        clearTimeout(endTimer);
        if (!moving) { moving = true; apply(); }
        scheduleEnd(350);
        return;
      }
      if (!notch && Height.onTrackpad(e.deltaY, e.ctrlKey, e.clientX, e.clientY)) {
        clearTimeout(endTimer);
        if (!moving) { moving = true; apply(); }
        scheduleEnd(350);
        return;
      }
      start("zoom"); scheduleEnd(350);
    }, { capture: true, passive: true });
    function centreZoom(dir) {
      var c = document.querySelector("canvas.rs-target");
      if (!c) return false;
      var box = c.parentElement; while (box && (box.clientWidth === 0 || box.clientHeight === 0)) box = box.parentElement;
      var r = (box || c).getBoundingClientRect();
      if (!Height.onWheelNotch(dir, r.left + r.width / 2, r.top + r.height / 2)) return false;
      clearTimeout(endTimer);
      if (!moving) { moving = true; apply(); }
      scheduleEnd(600);
      return true;
    }
    window.addEventListener("click", function (e) {
      var b = e.target instanceof Element && e.target.closest("button");
      if (!b) return;
      var lab = (b.getAttribute("aria-label") || "") + " " + (b.id || "");
      if (/zoom[ -]?in|widget-zoom-in/i.test(lab)) centreZoom(1);
      else if (/zoom[ -]?out|widget-zoom-out/i.test(lab)) centreZoom(-1);
    }, true);
    window.addEventListener("dblclick", function (e) {
      if (!onMap(e)) return;
      if (Height.onWheelNotch(e.shiftKey ? -1 : 1, e.clientX, e.clientY)) { clearTimeout(endTimer); if (!moving) { moving = true; apply(); } scheduleEnd(600); return; }
      start("zoom"); scheduleEnd(350);
    }, true);
    window.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && (t.isContentEditable || /INPUT|TEXTAREA/.test(t.tagName))) return;
      if (/^(\+|-|=)$/.test(e.key)) { if (!centreZoom(e.key === "-" ? -1 : 1)) { start("zoom"); scheduleEnd(600); } }
      else if (/^Arrow\w+$/.test(e.key)) { start(Height.getMode() === "pointer" ? "zoom" : "drag"); scheduleEnd(500); }
    }, true);
  })();

  var lastView = isMapView();
  setInterval(function () {
    var mv = isMapView();
    if (mv !== lastView) { lastView = mv; apply(); }
  }, 150);

  // the place this view shows: the engraved title if there is one, else what Google calls it
  function placeName() {
    try { if (state.decor === "fantasy" && typeof RSEngrave !== "undefined" && RSEngrave.last.title) return RSEngrave.last.title.name; } catch (e) { }
    var t = (document.title || "").replace(/\s*[-\u2013]\s*Google Maps\s*$/, "");
    return t && t !== "Google Maps" ? t : "";
  }

  // ---- 3D view: the popup sends a clean capture of the map; we lift it onto the heights ----
  chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
    if (!msg || msg.type !== "rs-3d") return;
    var st = RS_STYLES.find(function (x) { return x.id === state.styleId; });
    var v3 = RS3DSrc && RS3DSrc.view, sty3 = st ? st.name : "Wonder Maps";
    var t3 = (state.customTitle || "").trim() || placeName() || sty3, s3 = (v3 ? wmDeg(v3.lat, "N", "S") + "  \u00b7  " + wmDeg(v3.lng, "E", "W") + "  \u00b7  " : "") + sty3 + " in 3D";
    var ok = typeof RS3D !== "undefined" && RS3DSrc && RS3D.open(msg.img, RS3DSrc, state.decorPaper || state.neutralColor, st && st.name, t3, s3);
    reply({ ok: !!ok });
  });

  // ---- Clean view for "Save picture" ----
  chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
    if (!msg || msg.type !== "rs-clean") return;
    var root = document.documentElement;
    if (msg.on) {
      document.querySelectorAll("canvas.rs-target").forEach(function (c) { if (c.parentElement) c.parentElement.classList.add("rs-cleanshow"); });
      document.querySelectorAll(".rs-layer").forEach(function (l) { l.classList.add("rs-cleanshow"); });
      root.classList.add("rs-clean");
      root.classList.toggle("rs-noframe", !!msg.noFrame);   // the 3D view drapes the map alone, without the sheet's border
    } else {
      root.classList.remove("rs-clean", "rs-noframe");
      document.querySelectorAll(".rs-cleanshow").forEach(function (e) { e.classList.remove("rs-cleanshow"); });
    }
    // answer after the page has repainted
    requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(function () { reply({ ok: true, view: Height && location.href, place: placeName() }); }, 30); }); });
    return true;
  });

  // ---- Paid tier: cached by the background from ExtensionPay ----
  var paidTier = WM_PERSONAL;
  try {
    chrome.storage.local.get("rs_paid", function (r) { paidTier = WM_PERSONAL || !!(r && r.rs_paid); apply(); });
    chrome.storage.onChanged.addListener(function (ch, area) { if (area === "local" && ch.rs_paid) { paidTier = WM_PERSONAL || !!ch.rs_paid.newValue; apply(); } });
  } catch (e) {}

  // ---- Period typefaces for the Fantasy lettering ----
  var fontsReady = false;
  (function loadFonts() {
    var list = [["RSFell", "fonts/fell.woff2", "normal"], ["RSFell", "fonts/fell-italic.woff2", "italic"], ["RSFellSC", "fonts/fell-sc.woff2", "normal"]];
    Promise.all(list.map(function (f) {
      return fetch(chrome.runtime.getURL(f[1])).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var ff = new FontFace(f[0], buf, { style: f[2] }); document.fonts.add(ff); return ff.load();
      });
    })).then(function () {
      fontsReady = true;
      if (typeof RSEngrave !== "undefined") RSEngrave.setFontsReady();
      if (state && state.decor === "fantasy") Height.refresh();
    }, function (e) { console.warn("Wonder Maps fonts:", e); });
    // Copperplate script (Frontier Survey) and brush (Edo Japan), SIL Open Font License
    [["RSScript", "fonts/script.woff2", "script"], ["RSBrush", "fonts/brush.woff2", "brush"]].forEach(function (f) {
      fetch(chrome.runtime.getURL(f[1])).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var ff = new FontFace(f[0], buf); document.fonts.add(ff); return ff.load();
      }).then(function () {
        if (typeof RSEngrave !== "undefined") RSEngrave.setScriptReady(f[2]);
        if (state && state.decorScript === f[2]) Height.refresh();
      }, function (e) { console.warn("Wonder Maps fonts:", e); });
    });
    // Fraktur for the Munster style (UnifrakturMaguntia and UnifrakturCook, SIL Open Font License)
    Promise.all([["RSFraktur", "fonts/fraktur.woff2"], ["RSFrakturCook", "fonts/fraktur-cook.woff2"]].map(function (f) {
      return fetch(chrome.runtime.getURL(f[1])).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var ff = new FontFace(f[0], buf); document.fonts.add(ff); return ff.load();
      });
    })).then(function () {
      if (typeof RSEngrave !== "undefined") RSEngrave.setFrakturReady();
      if (state && state.decorScript === "fraktur") Height.refresh();
    }, function (e) { console.warn("Wonder Maps fonts:", e); });
  })();

  // ---- Print-size posters (and prints): made here in the page, so the panel can close meanwhile ----
  var PosterJob = (function () {
    var busy = false, toast = null, goudy = null;
    function say(text, done) {
      if (!toast) { toast = document.createElement("div"); toast.className = "rs-toast"; document.documentElement.appendChild(toast); }
      toast.textContent = text; toast.style.display = "block";
      clearTimeout(toast.__t); if (done) toast.__t = setTimeout(function () { toast.style.display = "none"; }, 4000);
      try { chrome.storage.local.set({ rs_poster: { text: text, done: !!done, at: Date.now() } }); } catch (e) { }
    }
    function fonts() {
      if (goudy) return goudy;
      goudy = Promise.all([["fonts/goudy.woff2", "normal"], ["fonts/goudy-italic.woff2", "italic"]].map(function (f) {
        return fetch(chrome.runtime.getURL(f[0])).then(function (r) { return r.arrayBuffer(); }).then(function (b) {
          var ff = new FontFace("WM Goudy", b, { style: f[1] }); document.fonts.add(ff); return ff.load();
        });
      })).catch(function () { });
      return goudy;
    }
    function blob(cv, type, q) { return new Promise(function (res) { cv.toBlob(res, type, q); }); }
    function make(size, order) {
      if (busy) { say("A poster is already being made\u2026"); return; }
      var W = WM_POSTER_SIZES[size]; if (!W) return;
      busy = true;
      var area = wmPosterMap(W);
      say("Making your " + size + " poster\u2026");
      fonts().then(function () {
        return Height.renderPoster(area, function (t) { say(size + " poster: " + t); });
      }).then(function (r) {
        var s = state, st = RS_STYLES.find(function (x) { return x.id === s.styleId; }), sty = st ? st.name : "Wonder Maps";
        var title = (s.customTitle || "").trim() || r.title || placeName() || sty, v = r.view;
        var sub = wmDeg(v.lat, "N", "S") + "  \u00b7  " + wmDeg(v.lng, "E", "W") + "  \u00b7  " + sty;
        var cv = wmPosterFrame(r.canvas, title, sub), name = ("Wonder Maps poster " + size + " - " + title).replace(/[^A-Za-z0-9 ._-]/g, "");
        if (!order) {
          say(size + " poster: saving\u2026");
          return blob(cv, "image/png").then(function (b) {
            var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name + ".png";
            document.documentElement.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
            say("Saved your " + size + " poster (" + cv.width + " \u00d7 " + cv.height + ")", true);
          });
        }
        say("Sending your " + size + " print to the printer's checkout\u2026");
        return blob(cv, "image/jpeg", 0.93).then(function (b) {
          return fetch(WM_PRINT_URL + "/upload?size=" + size + "&title=" + encodeURIComponent(title), { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: b });
        }).then(function (r) { if (!r.ok) throw new Error("upload " + r.status); return r.json(); }).then(function (j) {
          chrome.runtime.sendMessage({ type: "rs-open", url: WM_PRINT_URL + "/order/" + j.id + "?size=" + size });
          say("Opened the checkout for your " + size + " print", true);
        });
      }).catch(function (e) {
        console.warn("Wonder Maps poster:", e);
        say("Couldn't make the poster: " + (e && e.message || e), true);
      }).then(function () { busy = false; });
    }
    chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
      if (!msg || msg.type !== "rs-poster") return;
      if (!(paidTier)) { reply({ ok: false, why: "pro" }); return; }
      if (msg.order && !WM_PRINT_URL) { reply({ ok: false, why: "noprint" }); return; }
      make(msg.size, !!msg.order); reply({ ok: true });
    });
    return { make: make, frame: function (cv, title, sub) { return fonts().then(function () { return wmPosterFrame(cv, title, sub); }); } };
  })();
  window.RSPoster = PosterJob;   // for the 3D view (view3d.js)

  // ---- Clickable period names ----
  // Our own lettering sits where the period style puts it, not where Google's (hidden) names
  // are. Clicking one of ours asks Google Maps for that place, which opens its usual card.
  var Names = (function () {
    var down = null, hovering = false, rafPending = false, lastMove = null;
    function own() { return state.enabled && state.decor === "fantasy" && state.decorLabels !== "google" && state.lettering !== "google" && state.layering !== "blend"; }
    function at(x, y) {
      if (!own()) return null;
      var dcs = document.querySelectorAll("canvas.rs-decor:not(.rs-ghost)");
      for (var i = 0; i < dcs.length; i++) {
        var dc = dcs[i], hits = dc.__hits;
        if (!hits || !hits.length || dc.style.display === "none" || !dc.classList.contains("rs-show")) continue;
        var r = dc.getBoundingClientRect();
        if (x < r.left || y < r.top || x > r.right || y > r.bottom || !r.width) continue;
        var px = (x - r.left) * dc.width / r.width, py = (y - r.top) * dc.height / r.height, pad = 3 * (dc.width / r.width);
        for (var j = hits.length - 1; j >= 0; j--) {
          var h = hits[j];
          if (px >= h[0] - pad && px <= h[2] + pad && py >= h[1] - pad && py <= h[3] + pad) return h;
        }
      }
      return null;
    }
    // over the map itself only: not over Google's panels, buttons or our own sticker
    function onMap(e) {
      var t = e.target;
      return t && t.tagName === "CANVAS" && !(t.closest && t.closest(".rs-3d"));
    }
    function search(name) {
      var box = document.querySelector("input#searchboxinput, input[name='q']");
      if (box) {
        var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        box.focus(); set.call(box, name);
        box.dispatchEvent(new Event("input", { bubbles: true }));
        var btn = document.querySelector("#searchbox-searchbutton, button[aria-label='Search'], button[jsaction*='search']");
        if (btn) { btn.click(); return; }
        box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
        return;
      }
      var m = location.pathname.match(/@-?[\d.]+,-?[\d.]+,[\d.]+z/);
      location.href = location.origin + "/maps/search/" + encodeURIComponent(name) + "/" + (m ? m[0] : "");
    }
    document.addEventListener("pointerdown", function (e) { down = [e.clientX, e.clientY]; }, true);
    document.addEventListener("click", function (e) {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || !onMap(e)) return;
      var h = at(e.clientX, e.clientY);
      if (!h) return;
      e.preventDefault(); e.stopImmediatePropagation();
      search(h[4]);
    }, true);
    document.addEventListener("mousemove", function (e) {
      lastMove = e;
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () {
        rafPending = false;
        var ev = lastMove, h = ev && ev.buttons === 0 && onMap(ev) ? at(ev.clientX, ev.clientY) : null;
        if (!!h !== hovering) { hovering = !!h; document.documentElement.classList.toggle("rs-namehover", hovering); }
      });
    }, true);
    return { at: at, search: search };
  })();

  // ---- The engraved drawings, drawn in a background worker ----
  // Hachures, buildings and lettering take a while to draw; in a worker the map keeps moving
  // smoothly meanwhile. The worker is built from the same drawing code the page uses.
  var Engr = (function () {
    var w = null, ready = false, broken = false, sent = new Set(), CAP = 600, nid = 0, cbs = new Map(), pcbs = new Map();
    function sendMsg(m, transfer) { try { w.postMessage(m, transfer || []); } catch (e) { console.warn("Wonder Maps worker:", e); broken = true; } }
    Promise.all(["engrave.js", "decor.js", "engrave-worker.js"].map(function (f) {
      return fetch(chrome.runtime.getURL(f)).then(function (r) { if (!r.ok) throw new Error(f); return r.text(); });
    })).then(function (src) {
      w = new Worker(URL.createObjectURL(new Blob(["var window = self;\n" + src.join("\n;\n")], { type: "text/javascript" })));
      w.onerror = function (e) { console.warn("Wonder Maps worker:", e.message); broken = true; };
      w.onmessage = onMsg;
    }).catch(function (e) { console.warn("Wonder Maps worker unavailable, drawing on the page:", e); broken = true; });
    function onMsg(e) {
      var m = e.data;
      if (m.type === "ready") {
        ready = true;
        // the period typefaces, and the sea creatures
        var fl = [["RSFell", "fonts/fell.woff2", "normal", "fell"], ["RSFell", "fonts/fell-italic.woff2", "italic", "fell"], ["RSFellSC", "fonts/fell-sc.woff2", "normal", "fell"],
          ["RSScript", "fonts/script.woff2", "", "script"], ["RSBrush", "fonts/brush.woff2", "", "brush"], ["RSFraktur", "fonts/fraktur.woff2", "", "fraktur"], ["RSFrakturCook", "fonts/fraktur-cook.woff2", "", "fraktur"]];
        Promise.all(fl.map(function (f) { return fetch(chrome.runtime.getURL(f[1])).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return [f[0], b, f[2], f[3]]; }); }))
          .then(function (list) { sendMsg({ type: "fonts", list: list }, list.map(function (x) { return x[1]; })); }, function () { });
        var sendSprites = function () {
          var sp = RSDecor.sprites();
          if (!sp.length) return setTimeout(sendSprites, 500);
          Promise.all(sp.map(function (x) { return createImageBitmap(x.img).then(function (b) { return { name: x.name, img: b }; }); }))
            .then(function (l) { sendMsg({ type: "sprites", list: l }, l.map(function (x) { return x.img; })); }, function () { });
        };
        sendSprites();
        Height.refresh();
      } else if (m.type === "fetch") {
        queue.push(m); pump();
      } else if (m.type === "refresh") {
        if (RSDecor.wanted(state)) Height.refresh();
      } else if (m.type === "done") {
        if (pcbs.has(m.id)) { var pc = pcbs.get(m.id); pcbs.delete(m.id); pc(m.bmp, m.last, m); return; }
        var cb = cbs.get(m.id);
        cbs.forEach(function (_, id) { if (id <= m.id) cbs.delete(id); });   // older views will never come back
        if (cb) cb(m.bmp, m.last, m); else if (m.bmp.close) m.bmp.close();
        console.debug("Wonder Maps: engraved in the background in " + m.ms + " ms (hachures " + (m.last && m.last.msHach || 0) + " ms; " + (m.last && m.last.msPh) + " | " + (m.last && m.last.msDecor) + " | " + (m.last && m.last.msPre) + ")");
      } else if (m.type === "error") {
        console.warn("Wonder Maps drawings:", m.error);
        if (pcbs.has(m.id)) { var pe = pcbs.get(m.id); pcbs.delete(m.id); pe(null, null, m); }
      }
    }
    // Map data requests go to the background a few at a time, the view on screen first and
    // fetching ahead only when nothing else waits, so the next view never queues behind it.
    var queue = [], inflight = 0;
    function pump() {
      while (inflight < 4 && queue.length) {
        var bi = 0;
        for (var i = 1; i < queue.length; i++) if (queue[i].prio > queue[bi].prio) bi = i;
        if (queue[bi].prio === 0 && inflight > 0) return;
        var m = queue.splice(bi, 1)[0];
        inflight++;
        (function (m) {
          chrome.runtime.sendMessage({ type: m.kind === "depth" ? "rs-depth" : "rs-vt", z: m.z, x: m.x, y: m.y }, function (r) {
            var err = chrome.runtime.lastError;
            inflight--;
            sendMsg({ type: "fetched", id: m.id, ok: !err && r && r.ok, data: r && r.data, error: err ? String(err.message) : r && r.error });
            pump();
          });
        })(m);
      }
    }
    function remember(key) {
      sent.add(key);
      if (sent.size > CAP) sent.delete(sent.values().next().value);   // the worker forgets in the same order
    }
    return {
      ok: function () { return ready && !broken; },
      draw: function (plan, entries, resolve, scale, W, H, v, lo, hi, s, cb) {
        var t0 = plan.tiles[0], tiles = [], bitmaps = {}, need = function (en) {
          if (!sent.has(en.key) && en.bmp) { bitmaps[en.key] = en.bmp; remember(en.key); }
        };
        plan.tiles.forEach(function (t) {
          var en = resolve(plan, entries, t.x, t.y);
          if (!en) return;
          if (en.anc) { if (!en.anc.key) return; need(en.anc); tiles.push({ lx: t.x, ly: t.y, anc: en.anc.key, dz: en.dz, sx: en.sx, sy: en.sy }); }
          else if (en.key) { need(en); tiles.push({ lx: t.x, ly: t.y, key: en.key }); }
        });
        var id = ++nid;
        cbs.set(id, cb);
        sendMsg({ type: "draw", id: id, W: W, H: H, scale: scale, vz: v.z, lat: v.lat, lo: lo, hi: hi, s: s, tiles: tiles, bitmaps: bitmaps,
          plan: { x0: plan.x0, y0: plan.y0, step: plan.step, z: t0.z, offx: (t0.wx - t0.x) * 256 } });
      },
      // a poster's drawings, at print size; cb(bmp, last, msg) where msg.water and msg.pending
      poster: function (plan, entries, resolve, scale, W, H, v, lo, hi, s, waterCol, cb) {
        var t0 = plan.tiles[0], tiles = [], bitmaps = {}, need = function (en) {
          if (!sent.has(en.key) && en.bmp) { bitmaps[en.key] = en.bmp; remember(en.key); }
        };
        plan.tiles.forEach(function (t) {
          var en = resolve(plan, entries, t.x, t.y);
          if (!en) return;
          if (en.anc) { if (!en.anc.key) return; need(en.anc); tiles.push({ lx: t.x, ly: t.y, anc: en.anc.key, dz: en.dz, sx: en.sx, sy: en.sy }); }
          else if (en.key) { need(en); tiles.push({ lx: t.x, ly: t.y, key: en.key }); }
        });
        var id = ++nid;
        pcbs.set(id, cb);
        sendMsg({ type: "poster", id: id, W: W, H: H, scale: scale, vz: v.z, lat: v.lat, lo: lo, hi: hi, s: s, tiles: tiles, bitmaps: bitmaps,
          decor: RSDecor.wanted(s), waterCol: waterCol, poster: true,
          plan: { x0: plan.x0, y0: plan.y0, step: plan.step, z: t0.z, offx: (t0.wx - t0.x) * 256 } });
      },
      // map data for around the view and one zoom level in, so the next move finds it ready
      prefetch: function (v, W, H, s) {
        if (!this.ok()) return;
        var out = [], seen = {};
        function add(zt, hw, hh, cap) {
          if (zt < 0 || zt > 14) return;
          var ts = 256 * Math.pow(2, v.z - zt), n = Math.pow(2, zt), list = [];
          for (var ty = Math.floor((v.wy - hh) / ts); ty <= Math.floor((v.wy + hh) / ts); ty++)
            for (var tx = Math.floor((v.wx - hw) / ts); tx <= Math.floor((v.wx + hw) / ts); tx++) {
              if (ty < 0 || ty >= n) continue;
              var k = zt + "/" + (((tx % n) + n) % n) + "/" + ty;
              if (!seen[k]) { seen[k] = 1; list.push([zt, ((tx % n) + n) % n, ty, Math.hypot(tx * ts + ts / 2 - v.wx, ty * ts + ts / 2 - v.wy)]); }
            }
          list.sort(function (a, b) { return a[3] - b[3]; });
          out = out.concat(list.slice(0, cap));
        }
        var zl = Math.max(0, Math.min(14, Math.floor(v.z) - 1));
        add(zl, W * 0.8, H * 0.8, 24);           // around the view
        add(zl + 1, W * 0.35, H * 0.35, 12);     // one level in, near the middle
        if (s.decorCity || ["sanborn", "nolli", "swiss", "usgs", "ostown"].indexOf(s.decorKind) >= 0) { if (v.z >= 12) add(14, W * 0.45, H * 0.45, 16); }
        sendMsg({ type: "prefetch", vt: out });
      }
    };
  })();

  // ---- Storage sync ----
  // sea-creature woodcuts for the fantasy drawings (packaged with the extension)
  RSDecor.loadSprites(function (p) { return chrome.runtime.getURL(p); }, function () { if (RSDecor.wanted(state)) Height.refresh(); });
  RSDecor.trailSource(function (z, x, y) {
    return new Promise(function (res, rej) {
      chrome.runtime.sendMessage({ type: "rs-vt", z: z, x: x, y: y }, function (r) {
        if (chrome.runtime.lastError || !r || !r.ok) rej(r && r.error); else res(r.data);
      });
    });
  }, function () { if (state.trails === "on" || state.decor === "fantasy") Height.refresh(); });
  RSDecor.depthSource(function (z, x, y) {
    return new Promise(function (res, rej) {
      chrome.runtime.sendMessage({ type: "rs-depth", z: z, x: x, y: y }, function (r) {
        if (chrome.runtime.lastError || !r || !r.ok) rej(r && r.error); else res(r.data);
      });
    });
  });
  var embedReq = new Map(); // canvas id -> last request, redrawn when settings change
  function embedDraw(id) {
    var q = embedReq.get(id), cv = document.querySelector('canvas.rs-embed[data-rs-id="' + id + '"]');
    if (!q || !cv) return;
    Height.renderEmbed(cv, { lat: q.lat, lng: q.lng, z: q.z }, q.w, q.h);
  }
  if (EMBED) window.addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== window || !d || d.__rs !== "embed") return;
    embedReq.set(d.id, d);
    if (state) embedDraw(d.id);
  });
  rsLoad(function (s) { state = s; apply(); scan(); embedReq.forEach(function (q, id) { embedDraw(id); }); });
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (changes.rs_settings) state = Object.assign({}, RS_DEFAULTS, changes.rs_settings.newValue);
    if (changes.rs_compare) comparing = !!changes.rs_compare.newValue;
    if (changes.rs_areas) {
      // only when an area finishes or is removed (not on every progress update)
      var o = (changes.rs_areas.oldValue || []).filter(function (a) { return a.status === "done"; }).length;
      var n = (changes.rs_areas.newValue || []).filter(function (a) { return a.status === "done"; }).length;
      if (o !== n || (changes.rs_areas.oldValue || []).length !== (changes.rs_areas.newValue || []).length) Height.setAreas(changes.rs_areas.newValue);
    }
    // status and progress writes don't change how the map looks
    if (!changes.rs_settings && !changes.rs_compare) return;
    apply();
    embedReq.forEach(function (q, id) { embedDraw(id); });
  });
})();
