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
    ".rs-tint{background:var(--rs-tint-color);mix-blend-mode:var(--rs-tint-blend);opacity:var(--rs-tint-op);}" +
    ".rs-height{mix-blend-mode:var(--rs-h-blend);opacity:0;transition:opacity .25s;image-rendering:auto;}" +
    ".rs-height.rs-show{opacity:var(--rs-h-op);}" +
    ".rs-vig{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,var(--rs-vig)) 100%);}";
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
  svg.appendChild(preFilter);
  svg.appendChild(postFilter);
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
  function buildPre(s) {
    clear(preFilter);
    var cur = "SourceGraphic", n = 0;
    function add(node) { preFilter.appendChild(node); n++; return node; }

    // Hide labels: remove thin, high-contrast dark marks (text, borders) with a
    // morphological closing, then clear the white halo Google draws around text.
    if (s.hideLabels > 0) {
      var rl = s.hideLabels, soft = String(rl * 0.8);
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
    if (s.hideRoads > 0) {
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

    if (s.sharpen > 0) {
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
      var base = cur;
      var Z = "0 0 0 0 0 ";
      var maskRows = {
        water: Z + Z + Z + "-4 0 4 0 -0.4",
        green: Z + Z + Z + "-4 8 -4 0 -0.3",
        land:  Z + Z + Z + "1.7 5.72 0.58 0 -6.6"
      };
      add(el("feColorMatrix", { in: base, type: "matrix", values: GREY_MATRIX, result: "rcLum" }));
      function mask(name) {
        add(el("feColorMatrix", { in: base, type: "matrix", values: maskRows[name], result: "m_" + name }));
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
    if (s.lightStrength > 0) {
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
  function buildPost(s) {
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

    if (s.grain > 0) {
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

  // ---- Apply settings ----
  var moving = false;

  function filterString(s) {
    if (!s.enabled || comparing) return "none";
    if (moving && s.moveMode === "off") return "none";
    var heavy = !(moving && s.moveMode === "light");
    var parts = [];
    if (heavy && buildPre(s)) parts.push("url(#rs-pre)");
    if (s.grayscale) parts.push("grayscale(" + s.grayscale + "%)");
    if (s.sepia) parts.push("sepia(" + s.sepia + "%)");
    if (s.invert) parts.push("invert(" + s.invert + "%)");
    if (s.hue) parts.push("hue-rotate(" + s.hue + "deg)");
    if (s.saturate !== 100) parts.push("saturate(" + s.saturate + "%)");
    if (s.contrast !== 100) parts.push("contrast(" + s.contrast + "%)");
    if (s.brightness !== 100) parts.push("brightness(" + s.brightness + "%)");
    if (heavy && buildPost(s)) parts.push("url(#rs-post)");
    return parts.length ? parts.join(" ") : "none";
  }

  function apply() {
    var s = state;
    var on = s.enabled && !comparing && !(moving && s.moveMode === "off");
    var root = document.documentElement.style;
    root.setProperty("--rs-filter", filterString(s));
    root.setProperty("--rs-tint-color", s.tintColor);
    root.setProperty("--rs-tint-blend", s.tintBlend);
    root.setProperty("--rs-tint-op", on ? String(s.tintStrength / 100) : "0");
    root.setProperty("--rs-vig", on ? String(s.vignette / 100) : "0");
    root.setProperty("--rs-h-blend", s.heightBlend);
    root.setProperty("--rs-h-op", String(s.heightStrength / 100));
    Height.update();
  }

  // ---- Find the map canvas(es) and attach overlay layers ----
  var resizeObs = new ResizeObserver(function (entries) {
    entries.forEach(function (e) { positionLayers(e.target); });
    Height.invalidate();
  });

  function positionLayers(canvas) {
    var layers = canvas.__rsLayers;
    if (!layers) return;
    layers.forEach(function (l) {
      l.style.left = canvas.offsetLeft + "px";
      l.style.top = canvas.offsetTop + "px";
      l.style.width = canvas.offsetWidth + "px";
      l.style.height = canvas.offsetHeight + "px";
    });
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
        c.insertAdjacentElement("afterend", vig);
        c.insertAdjacentElement("afterend", tint);
        c.insertAdjacentElement("afterend", hc);
        c.__rsLayers = [hc, tint, vig];
        Height.attach(c, hc);
        resizeObs.observe(c);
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
    var drawnKey = null, token = 0, lastHref = location.href, stillTimer = null;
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

    function getTile(z, x, y) {
      var key = z + "/" + x + "/" + y;
      if (cache.has(key)) return Promise.resolve(cache.get(key));
      if (inflight.has(key)) return inflight.get(key);
      var p = new Promise(function (resolve) {
        chrome.runtime.sendMessage({ type: "rs-tile", z: z, x: x, y: y }, function (r) {
          if (chrome.runtime.lastError || !r || !r.ok) { resolve(null); return; }
          createImageBitmap(b64ToBlob(r.data)).then(function (bmp) {
            var oc = new OffscreenCanvas(256, 256), g = oc.getContext("2d");
            g.drawImage(bmp, 0, 0);
            var d = g.getImageData(0, 0, 256, 256).data, e = new Float32Array(65536);
            for (var i = 0; i < 65536; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
            if (cache.size > 300) cache.delete(cache.keys().next().value);
            cache.set(key, e);
            resolve(e);
          }).catch(function () { resolve(null); });
        });
      });
      inflight.set(key, p);
      p.then(function () { inflight.delete(key); });
      return p;
    }

    function hide() { if (layer) layer.classList.remove("rs-show"); }

    function settingsKey(s) {
      return [s.heightRamp, s.heightLow, s.heightHigh, s.heightAuto, s.heightMin, s.heightMax, s.heightBands].join("|");
    }

    function draw() {
      var s = state;
      if (!layer || !mapCanvas) return;
      if (!s.enabled || comparing || s.heightStrength <= 0) { hide(); return; }
      if (moving) { hide(); return; }
      var v = parseView();
      if (!v) { hide(); drawnKey = null; status("Needs the flat map view (not 3D, tilted or satellite globe)"); return; }
      var W = mapCanvas.offsetWidth, H = mapCanvas.offsetHeight;
      if (!W || !H) return;
      var key = location.href + "|" + W + "x" + H + "|" + settingsKey(s);
      if (key === drawnKey) { layer.classList.add("rs-show"); return; }

      var my = ++token;
      var tz = Math.max(0, Math.min(15, Math.round(v.z) - 1));
      var k = Math.pow(2, tz - v.z);                 // map-zoom pixels -> tile-zoom pixels
      var S = 256 * Math.pow(2, v.z);
      var cx = (v.lng + 180) / 360 * S;
      var latR = v.lat * Math.PI / 180;
      var cy = (1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2 * S;
      var cw = Math.ceil(W * SCALE), ch = Math.ceil(H * SCALE);
      var x0 = (cx - W / 2) * k, y0 = (cy - H / 2) * k, step = k / SCALE;
      var n = Math.pow(2, tz);
      var tx0 = Math.floor(x0 / 256), tx1 = Math.floor((x0 + cw * step) / 256);
      var ty0 = Math.max(0, Math.floor(y0 / 256)), ty1 = Math.min(n - 1, Math.floor((y0 + ch * step) / 256));
      var jobs = [], ids = [];
      for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
        var wx = ((tx % n) + n) % n;
        ids.push([tx, ty]); jobs.push(getTile(tz, wx, ty));
      }
      if (jobs.length > 80) { hide(); status("View too large"); return; }

      Promise.all(jobs).then(function (tiles) {
        if (my !== token || moving) return;
        var grid = {};
        ids.forEach(function (id, i) { grid[id[0] + "," + id[1]] = tiles[i]; });
        var elev = new Float32Array(cw * ch);
        for (var j = 0; j < ch; j++) {
          var wy = y0 + (j + 0.5) * step, tyj = Math.floor(wy / 256), py = Math.floor(wy - tyj * 256);
          for (var i = 0; i < cw; i++) {
            var wxx = x0 + (i + 0.5) * step, txi = Math.floor(wxx / 256);
            var t = grid[txi + "," + tyj];
            elev[j * cw + i] = t ? t[py * 256 + Math.floor(wxx - txi * 256)] : NaN;
          }
        }
        var lo = s.heightMin, hi = s.heightMax;
        if (s.heightAuto) {
          var sample = [];
          for (var q = 0; q < elev.length; q += 7) if (elev[q] > 0) sample.push(elev[q]);
          if (sample.length) {
            sample.sort(function (a, b) { return a - b; });
            lo = sample[Math.floor(sample.length * 0.02)];
            hi = sample[Math.floor(sample.length * 0.98)];
          } else { lo = 0; hi = 1; }
        }
        if (hi - lo < 20) hi = lo + 20;
        var lut = buildLut(rsRampStops(s)), bands = s.heightBands >= 2 ? s.heightBands : 0;
        layer.width = cw; layer.height = ch;
        var g = layer.getContext("2d"), img = g.createImageData(cw, ch), d = img.data;
        for (var p2 = 0; p2 < elev.length; p2++) {
          var e = elev[p2];
          if (!(e > 0)) continue; // sea and missing data stay clear
          var t2 = (e - lo) / (hi - lo);
          t2 = t2 < 0 ? 0 : t2 > 1 ? 1 : t2;
          if (bands) t2 = Math.min(bands - 1, Math.floor(t2 * bands)) / (bands - 1);
          var li = Math.round(t2 * 255) * 3, o = p2 * 4;
          d[o] = lut[li]; d[o + 1] = lut[li + 1]; d[o + 2] = lut[li + 2]; d[o + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        drawnKey = key;
        layer.classList.add("rs-show");
        status("Colours span " + Math.round(lo) + "–" + Math.round(hi) + " m");
      });
    }

    // Google updates the address bar shortly after the map stops, so wait for it.
    function onStill() {
      clearTimeout(stillTimer);
      var hrefAtStop = location.href;
      stillTimer = setTimeout(function () { if (location.href === hrefAtStop) draw(); }, 900);
    }
    setInterval(function () {
      if (location.href !== lastHref) { lastHref = location.href; if (!moving) draw(); }
    }, 250);

    return {
      attach: function (c, l) { mapCanvas = c; layer = l; drawnKey = null; draw(); },
      update: function () { if (moving) hide(); else draw(); },
      invalidate: function () { drawnKey = null; if (!moving) onStill(); },
      onMoveStart: function () { clearTimeout(stillTimer); token++; hide(); drawnKey = null; },
      onStill: onStill
    };
  })();

  // ---- Detect panning and zooming ----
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
    function start() {
      clearTimeout(endTimer);
      if (moving) return;
      moving = true;
      Height.onMoveStart();
      apply();
    }
    function scheduleEnd(ms) {
      clearTimeout(endTimer);
      endTimer = setTimeout(function () {
        if (down) { scheduleEnd(ms); return; }
        moving = false;
        apply();
        Height.onStill();
      }, ms);
    }
    window.addEventListener("pointerdown", function (e) { if (onMap(e)) down = { x: e.clientX, y: e.clientY }; }, true);
    window.addEventListener("pointermove", function (e) {
      if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 4) start();
    }, true);
    window.addEventListener("pointerup", function () { down = null; if (moving) scheduleEnd(450); }, true);
    window.addEventListener("pointercancel", function () { down = null; if (moving) scheduleEnd(450); }, true);
    window.addEventListener("wheel", function (e) { if (onMap(e)) { start(); scheduleEnd(450); } }, { capture: true, passive: true });
    window.addEventListener("keydown", function (e) {
      var t = e.target;
      if (t && (t.isContentEditable || /INPUT|TEXTAREA/.test(t.tagName))) return;
      if (/^(Arrow\w+|\+|-|=)$/.test(e.key)) { start(); scheduleEnd(600); }
    }, true);
  })();

  // ---- Storage sync ----
  rsLoad(function (s) { state = s; apply(); scan(); });
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (changes.rs_settings) state = Object.assign({}, RS_DEFAULTS, changes.rs_settings.newValue);
    if (changes.rs_compare) comparing = !!changes.rs_compare.newValue;
    apply();
  });
})();
