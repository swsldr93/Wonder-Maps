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
  function filterString(s) {
    if (!s.enabled || comparing) return "none";
    var parts = [];
    if (buildPre(s)) parts.push("url(#rs-pre)");
    if (s.grayscale) parts.push("grayscale(" + s.grayscale + "%)");
    if (s.sepia) parts.push("sepia(" + s.sepia + "%)");
    if (s.invert) parts.push("invert(" + s.invert + "%)");
    if (s.hue) parts.push("hue-rotate(" + s.hue + "deg)");
    if (s.saturate !== 100) parts.push("saturate(" + s.saturate + "%)");
    if (s.contrast !== 100) parts.push("contrast(" + s.contrast + "%)");
    if (s.brightness !== 100) parts.push("brightness(" + s.brightness + "%)");
    if (buildPost(s)) parts.push("url(#rs-post)");
    return parts.length ? parts.join(" ") : "none";
  }

  function apply() {
    var s = state;
    var on = s.enabled && !comparing;
    var root = document.documentElement.style;
    root.setProperty("--rs-filter", filterString(s));
    root.setProperty("--rs-tint-color", s.tintColor);
    root.setProperty("--rs-tint-blend", s.tintBlend);
    root.setProperty("--rs-tint-op", on ? String(s.tintStrength / 100) : "0");
    root.setProperty("--rs-vig", on ? String(s.vignette / 100) : "0");
  }

  // ---- Find the map canvas(es) and attach overlay layers ----
  var resizeObs = new ResizeObserver(function (entries) {
    entries.forEach(function (e) { positionLayers(e.target); });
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
      if (!next || !next.classList.contains("rs-tint")) {
        var tint = document.createElement("div");
        tint.className = "rs-layer rs-tint";
        var vig = document.createElement("div");
        vig.className = "rs-layer rs-vig";
        c.insertAdjacentElement("afterend", vig);
        c.insertAdjacentElement("afterend", tint);
        c.__rsLayers = [tint, vig];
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

  // ---- Storage sync ----
  rsLoad(function (s) { state = s; apply(); scan(); });
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (changes.rs_settings) state = Object.assign({}, RS_DEFAULTS, changes.rs_settings.newValue);
    if (changes.rs_compare) comparing = !!changes.rs_compare.newValue;
    apply();
  });
})();
