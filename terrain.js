// Relief Studio terrain renderer.
// Turns an elevation grid into a coloured, shaded relief image:
// smoothing, multi-directional shading with warm light and cool shadows,
// colour by height, and haze (aerial perspective) in the lowlands.
// Pure functions: used by the content script and by the offline tests.
var RSTerrain = (function () {
  function hexRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  function rampLut(stops) {
    var cols = stops.map(hexRgb), lut = new Float32Array(256 * 3);
    for (var i = 0; i < 256; i++) {
      var t = i / 255 * (cols.length - 1), a = Math.min(Math.floor(t), cols.length - 2), f = t - a;
      for (var c = 0; c < 3; c++) lut[i * 3 + c] = cols[a][c] + (cols[a + 1][c] - cols[a][c]) * f;
    }
    return lut;
  }

  // Web Mercator helpers (256 px tiles).
  function worldPx(lat, lng, z) {
    var S = 256 * Math.pow(2, z), r = lat * Math.PI / 180;
    return [(lng + 180) / 360 * S, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * S];
  }
  function metresPerPx(lat, z) { return 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, z); }

  // Which tiles a view needs. view = {lat, lng, z}; W,H in CSS px; scale = grid px per CSS px.
  // tileScale: elevation detail per CSS px (1 is plenty: the data is ~30 m); scale: output px per CSS px.
  function plan(view, W, H, scale, tileScale) {
    var tz = Math.max(0, Math.min(15, Math.round(view.z + Math.log2(tileScale || scale))));
    var k = Math.pow(2, tz - view.z);
    var c = worldPx(view.lat, view.lng, view.z);
    var gw = Math.ceil(W * scale) + 2, gh = Math.ceil(H * scale) + 2; // 1 px border for slopes
    var step = k / scale;
    var x0 = (c[0] - W / 2) * k - step, y0 = (c[1] - H / 2) * k - step;
    var n = Math.pow(2, tz), tiles = [];
    var tx0 = Math.floor(x0 / 256), tx1 = Math.floor((x0 + gw * step) / 256);
    var ty0 = Math.max(0, Math.floor(y0 / 256)), ty1 = Math.min(n - 1, Math.floor((y0 + gh * step) / 256));
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++)
      tiles.push({ x: tx, y: ty, wx: ((tx % n) + n) % n, z: tz });
    return { tz: tz, x0: x0, y0: y0, step: step, gw: gw, gh: gh, tiles: tiles,
      pxSize: metresPerPx(view.lat, view.z) / scale };
  }

  // Bilinear sample of the tiles into a grid. tileData: map "x,y" -> Float32Array(65536)
  function grid(p, tileData) {
    var g = new Float32Array(p.gw * p.gh);
    function at(tx, ty, px, py) {
      var t = tileData[tx + "," + ty];
      return t ? t[py * 256 + px] : NaN;
    }
    function sample(wx, wy) {
      wx -= 0.5; wy -= 0.5;
      var ix = Math.floor(wx), iy = Math.floor(wy), fx = wx - ix, fy = wy - iy;
      var v = [0, 0, 0, 0], k = 0;
      for (var dy = 0; dy < 2; dy++) for (var dx = 0; dx < 2; dx++) {
        var X = ix + dx, Y = iy + dy, tx = Math.floor(X / 256), ty = Math.floor(Y / 256);
        v[k++] = at(tx, ty, X - tx * 256, Y - ty * 256);
      }
      var a = v[0] + (v[1] - v[0]) * fx, b = v[2] + (v[3] - v[2]) * fx;
      return a + (b - a) * fy;
    }
    for (var j = 0; j < p.gh; j++) {
      var wy = p.y0 + (j + 0.5) * p.step;
      for (var i = 0; i < p.gw; i++) g[j * p.gw + i] = sample(p.x0 + (i + 0.5) * p.step, wy);
    }
    return g;
  }

  // Separable box blur, repeated: approximates a Gaussian. Ignores NaN.
  function smooth(src, w, h, r, passes) {
    if (r < 1) return src;
    var a = Float32Array.from(src), b = new Float32Array(a.length);
    for (var p = 0; p < passes; p++) {
      for (var y = 0; y < h; y++) {
        var row = y * w;
        for (var x = 0; x < w; x++) {
          var s = 0, n = 0;
          for (var d = -r; d <= r; d++) {
            var xx = x + d; if (xx < 0) xx = 0; else if (xx >= w) xx = w - 1;
            var v = a[row + xx]; if (v === v) { s += v; n++; }
          }
          b[row + x] = n ? s / n : NaN;
        }
      }
      for (var x2 = 0; x2 < w; x2++) {
        for (var y2 = 0; y2 < h; y2++) {
          var s2 = 0, n2 = 0;
          for (var d2 = -r; d2 <= r; d2++) {
            var yy = y2 + d2; if (yy < 0) yy = 0; else if (yy >= h) yy = h - 1;
            var v2 = b[yy * w + x2]; if (v2 === v2) { s2 += v2; n2++; }
          }
          a[y2 * w + x2] = n2 ? s2 / n2 : NaN;
        }
      }
    }
    return a;
  }

  // Low and high ground for "fit to view" (2nd and 98th percentile of land).
  function range(g, gw, gh) {
    var s = [];
    for (var j = 1; j < gh - 1; j += 3) for (var i = 1; i < gw - 1; i += 3) {
      var e = g[j * gw + i]; if (e > 0) s.push(e);
    }
    if (!s.length) return [0, 1];
    s.sort(function (a, b) { return a - b; });
    var lo = s[Math.floor(s.length * 0.02)], hi = s[Math.floor(s.length * 0.98)];
    if (hi - lo < 20) hi = lo + 20;
    return [lo, hi];
  }

  var LIGHTS = {
    soft:   { alt: 45, multi: true },
    midday: { alt: 60, multi: false },
    golden: { alt: 30, multi: true, shadow: "#5a5698", highlight: "#ffc879", warm: 0.4 },
    dusk:   { alt: 18, multi: true, shadow: "#2f3372", highlight: "#ff9a72", warm: 0.6 }
  };

  // o: { stops, lo, hi, relief 0-1, colour 0-1, haze 0-1, light, sun (deg, light comes FROM),
  //      shadow, highlight, hazeColor, neutral, bands }
  function render(g, gw, gh, pxSize, o) {
    var w = gw - 2, h = gh - 2, out = new Uint8ClampedArray(w * h * 4);
    var L = LIGHTS[o.light] || LIGHTS.soft;
    var lut = rampLut(o.stops);
    var shadow = hexRgb(L.shadow || o.shadow), hiTint = hexRgb(L.highlight || o.highlight);
    var hazeC = hexRgb(o.hazeColor), neutral = hexRgb(o.neutral);
    var warm = L.warm || 0, warmC = hexRgb(L.highlight || o.highlight);
    var alt = L.alt * Math.PI / 180, flat = Math.sin(alt);
    var dirs = L.multi ? [[-60, 0.15], [-25, 0.3], [0, 0.35], [35, 0.2]] : [[0, 1]];
    var lights = dirs.map(function (d) {
      var az = (o.sun + d[0]) * Math.PI / 180;
      return [Math.sin(az) * Math.cos(alt), -Math.cos(az) * Math.cos(alt), Math.sin(alt), d[1]];
    });
    // Exaggerate more when zoomed out: slopes look flatter as pixels get bigger.
    var ex = (0.6 + 2.2 * o.relief) * Math.pow(Math.max(pxSize, 4) / 30, 0.3) * (o.depth || 1);
    var gain = o.relief > 0 ? 1.2 + 2 * o.relief : 0, slopeK = 0.6 * o.relief;
    var lo = o.lo, span = o.hi - o.lo, bands = o.bands >= 2 ? o.bands : 0;
    var inv2px = 1 / (2 * pxSize);
    var sea = hexRgb(o.seaColor || "#ffffff"), seaA = o.seaStrength || 0;

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var gi = (y + 1) * gw + (x + 1), e = g[gi], oi = (y * w + x) * 4;
        if (!(e > 0)) {
          if (seaA > 0 && e > -12000) { out[oi] = sea[0] * 255; out[oi + 1] = sea[1] * 255; out[oi + 2] = sea[2] * 255; out[oi + 3] = seaA * 255; }
          continue;
        }
        var dzdx = (g[gi + 1] - g[gi - 1]) * inv2px, dzdy = (g[gi + gw] - g[gi - gw]) * inv2px;
        if (dzdx !== dzdx) dzdx = 0; if (dzdy !== dzdy) dzdy = 0;
        var nx = -dzdx * ex, ny = -dzdy * ex, nl = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        nx *= nl; ny *= nl; var nz = nl;
        var S = 0;
        for (var l = 0; l < lights.length; l++) {
          var Lv = lights[l], d = nx * Lv[0] + ny * Lv[1] + nz * Lv[2];
          S += (d > 0 ? d : 0) * Lv[3];
        }
        var raw = (S - flat) * gain - (1 - nz) * slopeK;
        var k = raw / (1 + Math.abs(raw)); // soft limit: no blown-out shadows or highlights

        var t = (e - lo) / span; t = t < 0 ? 0 : t > 1 ? 1 : t;
        if (bands) t = Math.min(bands - 1, Math.floor(t * bands)) / (bands - 1);
        var hz = o.haze * Math.pow(1 - t, 1.6);
        k *= 1 - 0.65 * hz;

        var li = Math.round(t * 255) * 3, cr = o.colour;
        var r = neutral[0] + (lut[li] - neutral[0]) * cr;
        var gg = neutral[1] + (lut[li + 1] - neutral[1]) * cr;
        var b = neutral[2] + (lut[li + 2] - neutral[2]) * cr;
        if (warm) { r += (warmC[0] - r) * warm * 0.35; gg += (warmC[1] - gg) * warm * 0.35; b += (warmC[2] - b) * warm * 0.35; }

        if (k < 0) {
          var f = -k * 0.85;
          r *= 1 + (shadow[0] - 1) * f; gg *= 1 + (shadow[1] - 1) * f; b *= 1 + (shadow[2] - 1) * f;
        } else {
          var f2 = k * 0.7;
          r += (hiTint[0] - r) * f2; gg += (hiTint[1] - gg) * f2; b += (hiTint[2] - b) * f2;
        }
        var hm = hz * 0.55;
        r += (hazeC[0] - r) * hm; gg += (hazeC[1] - gg) * hm; b += (hazeC[2] - b) * hm;

        var ca = e >= 20 ? 1 : e / 20; // blend into the sea at the coast
        if (seaA > 0 && ca < 1) { r = sea[0] + (r - sea[0]) * ca; gg = sea[1] + (gg - sea[1]) * ca; b = sea[2] + (b - sea[2]) * ca; ca = seaA + (1 - seaA) * ca; }
        out[oi] = r * 255; out[oi + 1] = gg * 255; out[oi + 2] = b * 255; out[oi + 3] = ca * 255;
      }
    }
    return out;
  }

  // How much to smooth: generalise below the source data's ~30 m detail, a touch above it.
  function smoothRadius(pxSize) { return Math.max(1, Math.min(8, Math.round(24 / pxSize))); }

  return { plan: plan, grid: grid, smooth: smooth, range: range, render: render,
    smoothRadius: smoothRadius, rampLut: rampLut, LIGHTS: LIGHTS };
})();
if (typeof module !== "undefined") module.exports = RSTerrain;
