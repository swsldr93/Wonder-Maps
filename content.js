// Relief Studio content script: grades the Google Maps canvas.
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
    ".rs-layer{position:absolute;pointer-events:none!important;z-index:0;}" +
    ".rs-tint{background:var(--rs-tint-color);mix-blend-mode:var(--rs-tint-blend);opacity:var(--rs-tint-op);display:var(--rs-tint-d,none);}" +
    ".rs-height{mix-blend-mode:var(--rs-h-blend);opacity:0;transition:opacity .12s;}" +
    ".rs-height.rs-show{opacity:var(--rs-h-op);}" +
    ".rs-grain{mix-blend-mode:overlay;opacity:var(--rs-grain);background-size:256px 256px;display:var(--rs-grain-d,none);}" +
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

    if (s.blacks || s.whites || s.midtones) {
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
  function isMapView() {
    if (!/@-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,\d+(?:\.\d+)?z/.test(location.href)) return false;
    // the address can lag a moment behind; Google also labels the main area "Photo" / "Street View"
    var app = document.querySelector('[role="application"]');
    var label = app ? app.getAttribute("aria-label") || "" : "";
    return !/photo|street view|panorama|video/i.test(label);
  }

  // ---- Apply settings ----
  var moving = false;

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
    if (s.grayscale) parts.push("grayscale(" + s.grayscale + "%)");
    if (s.sepia) parts.push("sepia(" + s.sepia + "%)");
    if (s.invert) parts.push("invert(" + s.invert + "%)");
    if (s.hue) parts.push("hue-rotate(" + s.hue + "deg)");
    if (s.saturate !== 100) parts.push("saturate(" + s.saturate + "%)");
    if (s.contrast !== 100) parts.push("contrast(" + s.contrast + "%)");
    if (s.brightness !== 100) parts.push("brightness(" + s.brightness + "%)");
    if (s.labelMode === "soft") parts.push("contrast(72%) brightness(107%)");
    if (!lite && buildPost(s, false)) parts.push("url(#rs-post)");
    return parts.length ? parts.join(" ") : "none";
  }

  function apply() {
    var s = state;
    var on = s.enabled && !comparing && isMapView() && !(moving && s.moveMode === "off");
    var root = document.documentElement.style;
    root.setProperty("--rs-filter", filterString(s));
    root.setProperty("--rs-tint-color", s.tintColor);
    root.setProperty("--rs-tint-blend", s.tintBlend);
    root.setProperty("--rs-tint-op", on ? String(s.tintStrength / 100) : "0");
    root.setProperty("--rs-vig", on ? String(s.vignette / 100) : "0");
    root.setProperty("--rs-grain", on ? String(s.grain / 100 * 0.5) : "0");
    // unused overlays are removed entirely: blend modes cost a full re-blend of the map every frame
    root.setProperty("--rs-tint-d", on && s.tintStrength > 0 ? "block" : "none");
    root.setProperty("--rs-grain-d", on && s.grain > 0 ? "block" : "none");
    root.setProperty("--rs-vig-d", on && s.vignette > 0 ? "block" : "none");
    root.setProperty("--rs-h-blend", s.heightBlend);
    root.setProperty("--rs-h-op", String(s.heightStrength / 100));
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
    });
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

  function isMapCanvas(c) {
    if (c.classList.contains("rs-layer")) return false; // our own height layer
    var r = c.getBoundingClientRect();
    return r.width > window.innerWidth * 0.4 && r.height > window.innerHeight * 0.4;
  }

  function scan() {
    var canvases = document.querySelectorAll("canvas");
    for (var i = 0; i < canvases.length; i++) {
      var c = canvases[i];
      if (!isMapCanvas(c)) continue;
      if (!c.classList.contains("rs-target")) c.classList.add("rs-target");
      var next = c.nextElementSibling;
      if (!next || !next.classList.contains("rs-height")) {
        var hc = document.createElement("canvas");
        hc.className = "rs-layer rs-height";
        var tint = document.createElement("div");
        tint.className = "rs-layer rs-tint";
        var vig = document.createElement("div");
        vig.className = "rs-layer rs-vig";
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
        c.__rsLayers = [hc, tint, grain, vig];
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

    function b64ToBlob(b64) {
      var bin = atob(b64), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return new Blob([u], { type: "image/png" });
    }

    // Each cached tile: { bmp: ImageBitmap (raw Terrarium RGB), small: 64x64 decoded sample, f: full floats (CPU only) }
    function getTile(z, x, y) {
      var key = z + "/" + x + "/" + y;
      if (cache.has(key)) return Promise.resolve(cache.get(key));
      if (inflight.has(key)) return inflight.get(key);
      var p = new Promise(function (resolve) {
        chrome.runtime.sendMessage({ type: "rs-tile", z: z, x: x, y: y }, function (r) {
          if (chrome.runtime.lastError || !r || !r.ok) { resolve(null); return; }
          createImageBitmap(b64ToBlob(r.data), { premultiplyAlpha: "none", colorSpaceConversion: "none" }).then(function (bmp) {
            var oc = new OffscreenCanvas(64, 64), g = oc.getContext("2d");
            g.imageSmoothingEnabled = false;
            g.drawImage(bmp, 0, 0, 256, 256, 0, 0, 64, 64);
            var d = g.getImageData(0, 0, 64, 64).data, sm = new Float32Array(4096);
            for (var i = 0; i < 4096; i++) sm[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
            var entry = { bmp: bmp, small: sm, f: null };
            if (cache.size > 400) { var old = cache.keys().next().value; var oe = cache.get(old); if (oe && oe.bmp.close) oe.bmp.close(); cache.delete(old); }
            cache.set(key, entry);
            resolve(entry);
          }).catch(function () { resolve(null); });
        });
      });
      inflight.set(key, p);
      p.then(function () { inflight.delete(key); });
      return p;
    }
    function tileFloats(entry) {
      if (entry.f) return entry.f;
      var oc = new OffscreenCanvas(256, 256), g = oc.getContext("2d");
      g.drawImage(entry.bmp, 0, 0);
      var d = g.getImageData(0, 0, 256, 256).data, e = new Float32Array(65536);
      for (var i = 0; i < 65536; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      entry.f = e; return e;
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
        for (var k = 0; k < nice.length; k++) if (nice[k] >= interval && (hi - lo) / nice[k] <= 25) { interval = nice[k]; break; }
      }
      return { interval: interval, index: 5, strength: str * (s.contourStrength / 100), color: s.contourColor };
    }

    function hide() { if (layer) layer.classList.remove("rs-show"); if (typeof endZoomStretch === "function") endZoomStretch(); }

    function settingsKey(s) {
      return [s.heightRamp, s.heightLow, s.heightHigh, s.heightAuto, s.heightMin, s.heightMax, s.heightBands,
        s.terrainRelief, s.terrainColour, s.terrainHaze, s.terrainLight, s.sunAngle, s.shadowTint,
        s.highlightTint, s.hazeColor, s.neutralColor, s.contours, s.contourStrength, s.contourColor,
        s.seaColor, s.seaStrength, s.terrainSoftness, s.terrainDepth, s.renderQuality].join("|");
    }

    var gpu = undefined, MARGIN = 256;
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
                     : !drawn.quick && dxv < 1 && dyv < 1) {
          layer.classList.add("rs-show"); return;
        }
      }
      var my = ++token, t0 = performance.now();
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
      var missing = ordered.filter(function (t) { return !cache.has(t.z + "/" + t.wx + "/" + t.y); });

      function compose(final) {
        var entries = {}, list = [], covered = 0;
        plan.tiles.forEach(function (t) {
          var k = t.z + "/" + t.wx + "/" + t.y, e = cache.get(k);
          if (e) { entries[t.x + "," + t.y] = e; list.push({ x: t.x, y: t.y, key: k, bmp: e.bmp }); covered++; return; }
          for (var dz = 1; dz <= 2 && t.z - dz >= 0; dz++) {
            var pk = (t.z - dz) + "/" + (t.wx >> dz) + "/" + (t.y >> dz), pe = cache.get(pk);
            if (pe) {
              list.push({ x: t.x, y: t.y, key: pk, bmp: pe.bmp, dz: dz, sx: t.wx & ((1 << dz) - 1), sy: t.y & ((1 << dz) - 1) });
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
          contourStrength: cs ? cs.strength : 0, contourColor: cs && cs.color,
          seaColor: s.seaColor, seaStrength: s.seaStrength / 100,
          waterFlat: (s.keepWater || 0) > 0 && s.heightBlend === "multiply" ? 0.95 : 0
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
        // place the image where this view was, inside the moving wrapper
        layer.__margin = M;
        layer.style.left = posX + "px"; layer.style.top = posY + "px";
        layer.style.width = (W + 2 * M) + "px"; layer.style.height = (H + 2 * M) + "px";
        drawn = { wx: v.wx, wy: v.wy, z: v.z, key: key, range: [lo, hi], quick: quick || !final, own: ownAtPlan };
        endZoomStretch();
        applyOwn();
        if (base && !zooming) layer.classList.add("rs-show");
        var t2 = performance.now();
        if (final) {
          chrome.storage.local.set({ rs_perf: { tiles: Math.round(t1 - t0), draw: Math.round(t2 - t1), gpu: !!ok && useGpu, n: plan.tiles.length, fetched: missing.length } });
          prefetch(v, W + 2 * M, H + 2 * M);
          var tip = shaded && /!1e4/.test(location.href) ? " · Tip: turn Google's Terrain layer off for cleaner relief" : "";
          status(Math.round(lo) + "–" + Math.round(hi) + " m" + (cs ? " · contours " + cs.interval + " m" : "") +
            (mode !== "unknown" ? " · pan mode: " + mode : "") + tip);
        }
        return true;
      }

      if (!missing.length) { paint(true); return; }
      paint(false); // provisional: whatever's loaded, coarser levels filling gaps
      Promise.all(missing.map(function (t) { return getTile(t.z, t.wx, t.y); })).then(function () { paint(true); });
    }

    // Warm the cache: a wider ring at this zoom, plus one zoom level in and out.
    function prefetch(v, W, H) {
      setTimeout(function () {
        [[0, 1.8], [-1, 1], [1, 1]].forEach(function (d) {
          var pl = RSTerrain.plan({ lat: v.lat, lng: v.lng, z: v.z + d[0] }, W * d[1], H * d[1], 1, 1);
          if (pl.tiles.length <= 120) pl.tiles.forEach(function (t) { getTile(t.z, t.wx, t.y); });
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
          var before = currentView();
          rebase();
          var now = currentView();
          if (zooming || !before || !now || before.z !== now.z || Math.abs(before.wx - now.wx) > 1.5 || Math.abs(before.wy - now.wy) > 1.5) {
            zooming = false; if (!zs) drawn = null; else drawn.key = null; token++;
          }
          if (!moving) draw();
        } else if (wrapMoved && !dragging && !zooming && Math.abs(w[0]) < 0.5 && Math.abs(w[1]) < 0.5 && (lastWrap[0] || lastWrap[1])) {
          // wrapper snapped back to zero without a drag: Google zoomed or jumped. Wait for the address.
          zooming = true; hide(); base = null;
        }
        lastWrap = w;
        // panning: redraw ahead of the edge
        if (!zooming && base && drawn && layer) {
          var v = currentView(), M = layer.__margin || 0;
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
      var k = Math.min(1, (performance.now() - zs.start) / 260), e = 1 - Math.pow(1 - k, 3);
      var sc = zs.s0 + (Math.pow(2, zs.dz) - zs.s0) * e;
      var w = wrapXY(), tx = sc * zs.d[0] - (w[0] - zs.wrap0[0]), ty = sc * zs.d[1] - (w[1] - zs.wrap0[1]);
      layer.style.transformOrigin = zs.origin[0] + "px " + zs.origin[1] + "px";
      layer.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + sc + ")";
      zs.cur = sc;
      if (k < 1 || zooming) requestAnimationFrame(zoomStretchStep);
    }
    function endZoomStretch() {
      if (!zs) return;
      zs = null;
      layer.style.transformOrigin = "";
      layer.style.transform = "";
    }

    return {
      onWheelNotch: function (dir, cx, cy) {
        // only if there's a relief on screen to stretch
        if (!layer || !drawn || !layer.classList.contains("rs-show") && !zs) return false;
        var o = ownTotal(), d = [o[0] - drawn.own[0], o[1] - drawn.own[1]];
        if (!zs) {
          var r = layer.getBoundingClientRect(), cur = 1;
          zs = { dz: 0, s0: 1, d: d, wrap0: wrapXY(), origin: [cx - (r.left - d[0]), cy - (r.top - d[1])] };
        } else { zs.s0 = zs.cur || Math.pow(2, zs.dz); }
        zs.dz += dir; zs.start = performance.now();
        zooming = true; token++; base = null; own = [0, 0]; ownLive = [0, 0];
        requestAnimationFrame(zoomStretchStep);
        return true;
      },
      attach: function (c, l) { mapCanvas = c; layer = l; drawn = null; gpu = undefined; base = null; draw(); },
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
      start("zoom"); scheduleEnd(350);
    }, { capture: true, passive: true });
    window.addEventListener("dblclick", function (e) { if (onMap(e)) { start("zoom"); scheduleEnd(350); } }, true);
    window.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && (t.isContentEditable || /INPUT|TEXTAREA/.test(t.tagName))) return;
      if (/^(\+|-|=)$/.test(e.key)) { start("zoom"); scheduleEnd(600); }
      else if (/^Arrow\w+$/.test(e.key)) { start(Height.getMode() === "pointer" ? "zoom" : "drag"); scheduleEnd(500); }
    }, true);
  })();

  var lastView = isMapView();
  setInterval(function () {
    var mv = isMapView();
    if (mv !== lastView) { lastView = mv; apply(); }
  }, 150);

  // ---- Storage sync ----
  rsLoad(function (s) { state = s; apply(); scan(); });
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (changes.rs_settings) state = Object.assign({}, RS_DEFAULTS, changes.rs_settings.newValue);
    if (changes.rs_compare) comparing = !!changes.rs_compare.newValue;
    apply();
  });
})();
