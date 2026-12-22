// Wonder Maps — hand-drawn decorations and paper wear.
// Map decorations are drawn once per redraw (never per frame) on a canvas that pans with the
// map. Placement is seeded from world position: the same spot always gets the same mountain,
// creature or stain, so nothing reshuffles while you move around.
// The fantasy look borrows the visual language of old Scandinavian sea charts (Olaus Magnus's
// Carta Marina, the Skalholt map): hatched seas, rhumb lines from wind roses, hand-coloured
// coasts, shaded hummock mountains, a ruled border, ink sunk into mottled vellum.
var RSDecor = (function () {
  // a canvas: on the page, or an OffscreenCanvas when drawing in the background worker
  function newCanvas() { return typeof document !== "undefined" && document.createElement ? document.createElement("canvas") : new OffscreenCanvas(1, 1); }
  "use strict";

  // ---- small seeded random ----
  function hash(a, b, c) {
    var h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rng(seed) {
    var s = Math.floor(seed * 4294967296) >>> 0 || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }
  function hexRgb(h) { var n = parseInt((h || "#000000").slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgba(h, a) { var c = hexRgb(h); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  // ---- wobbly ink lines ----
  function wob(r, a) { return (r() - 0.5) * 2 * a; }
  function inkLine(g, r, pts, w, j) {
    g.beginPath();
    g.moveTo(pts[0][0] + wob(r, j), pts[0][1] + wob(r, j));
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i - 1], q = pts[i];
      var mx = (p[0] + q[0]) / 2 + wob(r, j), my = (p[1] + q[1]) / 2 + wob(r, j);
      g.quadraticCurveTo(mx, my, q[0] + wob(r, j * 0.6), q[1] + wob(r, j * 0.6));
    }
    g.lineWidth = w; g.stroke();
  }

  // ================= Paper: mottled vellum and fibres (pans with the map) =================
  var fibreTile = null;
  function fibres() {
    if (fibreTile) return fibreTile;
    var c = newCanvas(); c.width = c.height = 256;
    var g = c.getContext("2d"), r = rng(0.137);
    for (var i = 0; i < 900; i++) {
      var x = r() * 256, y = r() * 256, a = r() * 6.283, l = 3 + r() * 14, dark = r() < 0.55;
      g.strokeStyle = dark ? "rgba(90,60,25," + (0.05 + r() * 0.08) + ")" : "rgba(255,250,235," + (0.06 + r() * 0.1) + ")";
      g.lineWidth = 0.4 + r() * 0.7;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (i = 0; i < 400; i++) { g.fillStyle = "rgba(100,70,35," + (0.04 + r() * 0.08) + ")"; g.fillRect(r() * 256, r() * 256, 0.8 + r(), 0.8 + r()); }
    // laid paper: fine close lines left by the mould's wires, and wider-spaced chain lines
    for (var y = 0; y < 256; y += 4) { g.fillStyle = "rgba(255,250,236,0.13)"; g.fillRect(0, y, 256, 1.3); g.fillStyle = "rgba(90,60,25,0.07)"; g.fillRect(0, y + 2, 256, 1); }
    for (var x = 0; x < 256; x += 128) { g.fillStyle = "rgba(90,60,25,0.1)"; g.fillRect(x + 60, 0, 1.6, 256); g.fillStyle = "rgba(255,250,236,0.14)"; g.fillRect(x + 62, 0, 2.4, 256); }
    fibreTile = c;
    return c;
  }
  // Low-frequency blotches from a world-fixed lattice, smoothed by the browser's scaling.
  function mottle(g, info, cellCss, amount, seed, col) {
    var cell = cellCss * info.tilePxPerCss;
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var i0 = Math.floor(a0[0] / cell) - 1, j0 = Math.floor(a0[1] / cell) - 1, i1 = Math.ceil(a1[0] / cell) + 1, j1 = Math.ceil(a1[1] / cell) + 1;
    var nw = i1 - i0 + 1, nh = j1 - j0 + 1;
    if (nw * nh > 40000) return;
    var c = newCanvas(); c.width = nw; c.height = nh;
    var cg = c.getContext("2d"), img = cg.createImageData(nw, nh), d = img.data, rgb = hexRgb(col);
    for (var j = 0; j < nh; j++) for (var i = 0; i < nw; i++) {
      var v = hash(i0 + i, j0 + j, seed), q = (j * nw + i) * 4;
      v = Math.max(0, v - 0.35) / 0.65; // mostly clean paper, some darker patches
      d[q] = rgb[0]; d[q + 1] = rgb[1]; d[q + 2] = rgb[2]; d[q + 3] = Math.round(255 * Math.min(1, v * v * amount));
    }
    cg.putImageData(img, 0, 0);
    var p0 = info.fromWorld(i0 * cell, j0 * cell), p1 = info.fromWorld((i0 + 1) * cell, (j0 + 1) * cell), sx = p1[0] - p0[0], sy = p1[1] - p0[1];
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    // lattice points sit at pixel centres: shift by half a cell
    g.drawImage(c, p0[0] - sx / 2, p0[1] - sy / 2, nw * sx, nh * sy);
    g.restore();
  }
  function paper(g, info, s, strength) {
    if (strength <= 0) return;
    var mono = !!s.decorMono;
    mottle(g, info, 520, 0.22 * strength, 10, mono ? "#6f6c66" : "#8a5f2a");
    mottle(g, info, 260, 0.30 * strength, 11, mono ? "#5e5b55" : "#6e4a22");
    mottle(g, info, 70, 0.16 * strength, 12, mono ? "#67645e" : "#7a5328");
    mottle(g, info, 22, 0.08 * strength, 13, mono ? "#585550" : "#6a4520");
    // fibres: a repeating texture anchored to the world so it slides with the map
    var t = fibres(), a0 = info.toWorld(0, 0), k = info.scale;
    var pat = g.createPattern(t, "repeat"), ox = -((a0[0] / info.tilePxPerCss) % 256) * k, oy = -((a0[1] / info.tilePxPerCss) % 256) * k;
    if (pat.setTransform) pat.setTransform(new DOMMatrix([k, 0, 0, k, ox, oy]));
    g.save(); g.globalAlpha = Math.min(1, 0.55 + 0.4 * strength); g.fillStyle = pat; g.fillRect(0, 0, info.W, info.H); g.restore();
  }

  // ================= Coast: distance grids both ways =================
  function coastGrid(info) {
    var cs = Math.max(2, Math.round(3.5 * info.scale)), gw = Math.ceil(info.W / cs) + 1, gh = Math.ceil(info.H / cs) + 1;
    var sea = new Uint8Array(gw * gh), E = new Float32Array(gw * gh), anySea = false, anyLand = false, i, j, q;
    var src = info.elevHi || info.elevPx;   // full-resolution heights: a clean, unstepped coastline
    for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) E[j * gw + i] = src(i * cs, j * cs);
    // water here means the sea (height 0 or below); unknown heights (NaN) count as land
    for (q = 0; q < sea.length; q++) { var w8 = E[q] <= 0.5; sea[q] = w8 ? 1 : 0; if (w8) anySea = true; else anyLand = true; }
    function dist(fromSea) {
      var D = new Float32Array(gw * gh), INF = 1e9, i, j, q, v;
      for (q = 0; q < D.length; q++) D[q] = (sea[q] === 1) === fromSea ? INF : 0;
      for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) {
        q = j * gw + i; v = D[q]; if (!v) continue;
        if (i > 0) v = Math.min(v, D[q - 1] + 1);
        if (j > 0) { v = Math.min(v, D[q - gw] + 1); if (i > 0) v = Math.min(v, D[q - gw - 1] + 1.414); if (i < gw - 1) v = Math.min(v, D[q - gw + 1] + 1.414); }
        D[q] = v;
      }
      for (j = gh - 1; j >= 0; j--) for (i = gw - 1; i >= 0; i--) {
        q = j * gw + i; v = D[q]; if (!v) continue;
        if (i < gw - 1) v = Math.min(v, D[q + 1] + 1);
        if (j < gh - 1) { v = Math.min(v, D[q + gw] + 1); if (i < gw - 1) v = Math.min(v, D[q + gw + 1] + 1.414); if (i > 0) v = Math.min(v, D[q + gw - 1] + 1.414); }
        D[q] = v;
      }
      return D;
    }
    return { cs: cs, gw: gw, gh: gh, sea: sea, anySea: anySea, anyLand: anyLand, E: E,
      Dsea: anySea && anyLand ? dist(true) : null,   // for sea cells: distance to land
      Dland: anySea && anyLand ? dist(false) : null  // for land cells: distance to sea
    };
  }
  function seaDist(cg, px, py) {
    if (!cg.anySea) return -1;
    var i = Math.round(px / cg.cs), j = Math.round(py / cg.cs);
    if (i < 0 || j < 0 || i >= cg.gw || j >= cg.gh) return -1;
    var q = j * cg.gw + i;
    if (!cg.sea[q]) return -1;
    return cg.Dsea ? cg.Dsea[q] : 1e9;
  }

  // Hand-colouring along the coast: a soft band of colour on the land side, a paler one at sea.
  function coastWash(g, info, cg, landCol, seaCol) {
    if (!cg.Dland) return;
    var c = newCanvas(); c.width = cg.gw; c.height = cg.gh;
    var x = c.getContext("2d"), img = x.createImageData(cg.gw, cg.gh), d = img.data, L = hexRgb(landCol), S = hexRgb(seaCol);
    // brush unevenness: world-anchored noise (~90 screen px), so the wash pans with the map
    var nc = 90 * info.tilePxPerCss;
    function noise(px, py) {
      var w = info.toWorld(px, py), fx = w[0] / nc, fy = w[1] / nc, i = Math.floor(fx), j = Math.floor(fy), ax = fx - i, ay = fy - j;
      ax = ax * ax * (3 - 2 * ax); ay = ay * ay * (3 - 2 * ay);
      return (hash(i, j, 71) * (1 - ax) + hash(i + 1, j, 71) * ax) * (1 - ay) + (hash(i, j + 1, 71) * (1 - ax) + hash(i + 1, j + 1, 71) * ax) * ay;
    }
    for (var jj = 0; jj < cg.gh; jj++) for (var ii = 0; ii < cg.gw; ii++) {
      var q = jj * cg.gw + ii, o = q * 4, nz = noise(ii * cg.cs, jj * cg.cs);
      if (cg.sea[q]) {
        var ds = cg.Dsea[q], lim = 5 + nz * 4;
        if (ds < lim) { d[o] = S[0]; d[o + 1] = S[1]; d[o + 2] = S[2]; d[o + 3] = Math.round(255 * 0.24 * Math.pow(1 - ds / lim, 1.3) * (0.6 + 0.8 * nz)); }
      } else {
        var dl = cg.Dland[q], lim2 = 4 + nz * 5;
        if (dl < lim2) {
          // watercolour pools darker at the edge where the wash dried
          var pool = 1 + 0.9 * Math.exp(-Math.pow((dl - lim2 * 0.82) / (lim2 * 0.12), 2));
          d[o] = L[0]; d[o + 1] = L[1]; d[o + 2] = L[2]; d[o + 3] = Math.min(255, Math.round(255 * 0.36 * Math.pow(1 - dl / lim2, 0.8) * (0.55 + 0.9 * nz) * pool));
        }
      }
    }
    x.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(c, -cg.cs / 2, -cg.cs / 2, cg.gw * cg.cs, cg.gh * cg.cs);
    g.restore();
  }

  // Ink ripple lines following the coast, out to sea.
  function waterLines(g, cg, k, ink) {
    if (!cg.Dsea) return;
    var D = cg.Dsea, gw = cg.gw, gh = cg.gh, cs = cg.cs;
    var levels = [1.3, 2.6, 4.0, 5.6], alphas = [0.75, 0.5, 0.34, 0.2];
    g.strokeStyle = ink; g.lineCap = "round";
    levels.forEach(function (lv, li) {
      g.globalAlpha = alphas[li]; g.lineWidth = (li === 0 ? 1.2 : 0.8) * k;
      g.beginPath();
      for (var j2 = 0; j2 < gh - 1; j2++) for (var i2 = 0; i2 < gw - 1; i2++) {
        var a = D[j2 * gw + i2], b = D[j2 * gw + i2 + 1], c = D[(j2 + 1) * gw + i2 + 1], d = D[(j2 + 1) * gw + i2];
        var idx = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        var x0 = i2 * cs, y0 = j2 * cs;
        var T = [x0 + cs * (lv - a) / ((b - a) || 1e-6), y0], R = [x0 + cs, y0 + cs * (lv - b) / ((c - b) || 1e-6)];
        var B = [x0 + cs * (lv - d) / ((c - d) || 1e-6), y0 + cs], L = [x0, y0 + cs * (lv - a) / ((d - a) || 1e-6)];
        var segs = { 1: [L, B], 2: [B, R], 3: [L, R], 4: [T, R], 5: [L, T, B, R], 6: [T, B], 7: [L, T], 8: [L, T], 9: [T, B], 10: [L, B, T, R], 11: [T, R], 12: [L, R], 13: [B, R], 14: [L, B] }[idx];
        for (var s2 = 0; s2 < segs.length; s2 += 2) { g.moveTo(segs[s2][0], segs[s2][1]); g.lineTo(segs[s2 + 1][0], segs[s2 + 1][1]); }
      }
      g.stroke();
    });
    g.globalAlpha = 1;
  }

  // Open sea covered in little hand-drawn wave strokes, on a world-fixed grid.
  function seaHatch(g, info, cg, k, ink) {
    if (!cg.anySea) return;
    var cw = 30 * info.tilePxPerCss, ch = 15 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0 = Math.floor(a0[0] / cw) - 1, x1 = Math.ceil(a1[0] / cw) + 1, y0 = Math.floor(a0[1] / ch) - 1, y1 = Math.ceil(a1[1] / ch) + 1;
    if ((x1 - x0) * (y1 - y0) > 12000) return;
    g.save(); g.strokeStyle = ink; g.lineCap = "round"; g.lineWidth = 0.75 * k; g.globalAlpha = 0.42;
    g.beginPath();
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var h = hash(x, y, 501);
      if (h > 0.62) continue;
      var off = (y & 1) ? 0.5 : 0;
      var p = info.fromWorld((x + off + hash(x, y, 502) * 0.3) * cw, (y + hash(x, y, 503) * 0.4) * ch);
      var ds = seaDist(cg, p[0], p[1]);
      if (ds < 0 || ds < 6.5) continue; // leave the coastal ripples clear
      var w = (7 + h * 7) * k, amp = 1.6 * k;
      g.moveTo(p[0] - w, p[1]);
      g.quadraticCurveTo(p[0] - w / 2, p[1] - amp * 2, p[0], p[1]);
      g.quadraticCurveTo(p[0] + w / 2, p[1] + amp * 2, p[0] + w, p[1]);
    }
    g.stroke(); g.restore();
  }

  // ================= Mountains =================
  // In the manner of classic hand-drawn fantasy maps: peaks seen side-on, a clean lit face on
  // the left, the right face shaded with close hatching running down the slope, a crisp outline
  // with a notch or two on the ridge, peaks overlapping back to front along the real ridgelines.
  // A crag: main summit plus 0-2 lesser summits, with small rocky notches along the ridges.
  function cragOutline(r, x, y, h, w) {
    var ax = x + wob(r, w * 0.06), ay = y - h, lx = x - w * (0.5 + r() * 0.08), rx = x + w * (0.52 + r() * 0.1);
    var pts = [[lx, y]];
    function ridge(x0, y0, x1, y1, n, rough) {
      for (var i = 1; i < n; i++) {
        var t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        // concave flanks: sag the middle of each ridge a little, then notch it
        py += Math.sin(t * Math.PI) * h * 0.06 + (i % 2 ? -1 : 1) * rough * h * (0.03 + r() * 0.05);
        pts.push([px + wob(r, w * 0.02), py]);
      }
    }
    var subL = r() < 0.65, subR = r() < 0.55;
    if (subL) { var sx = lx + (ax - lx) * 0.42, sy = y - h * (0.55 + r() * 0.12); ridge(lx, y, sx, sy, 3, 0.8); pts.push([sx, sy]); ridge(sx, sy, ax, ay, 3, 1); }
    else ridge(lx, y, ax, ay, 5, 1);
    pts.push([ax, ay]);
    var apex = pts.length - 1;
    if (subR) { var tx = ax + (rx - ax) * 0.45, ty = y - h * (0.6 + r() * 0.12); ridge(ax, ay, tx, ty, 3, 1); pts.push([tx, ty]); ridge(tx, ty, rx, y, 4, 0.7); }
    else ridge(ax, ay, rx, y, 5, 0.9);
    pts.push([rx, y]);
    return { pts: pts, apex: apex, ax: ax, ay: ay, lx: lx, rx: rx };
  }
  function polyPath(g, pts) { g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  // rel: 0..1 how high this peak is within the view (for snow); depth: 0 front .. 1 back (paler)
  function mountain(g, r, x, y, h, w, k, ink, paperCol, wash, rel, depth) {
    var C = cragOutline(r, x, y, h, w), pts = C.pts;
    var inkA = 1 - depth * 0.35;
    // soft shadow cast on the paper, away from the light (upper left)
    g.save(); g.globalAlpha = 0.16 * inkA; g.fillStyle = "#5a3d1e";
    g.beginPath(); g.moveTo(C.ax, y); g.lineTo(C.rx + w * 0.55, y + h * 0.12); g.lineTo(C.rx + w * 0.15, y + 1 * k); g.lineTo(C.ax, y); g.closePath(); g.fill();
    g.restore();
    // body in paper colour hides peaks behind
    g.beginPath(); polyPath(g, pts); g.closePath(); g.fillStyle = paperCol; g.fill();
    // shadow face = everything right of the line from summit down to the base
    var footX = x + w * (0.08 + r() * 0.08);
    var face = [[C.ax, C.ay]].concat(pts.slice(C.apex + 1)).concat([[footX, y]]);
    g.save(); g.beginPath(); polyPath(g, face); g.closePath(); g.clip();
    g.fillStyle = wash; g.fillRect(C.ax - w, C.ay - h, w * 3, h * 3);
    g.strokeStyle = ink; g.globalAlpha = 0.85 * inkA; g.lineWidth = 0.65 * k;
    var step = Math.max(1.5 * k, w / 13), sl = (C.ax - C.lx) / h;
    g.beginPath();
    for (var t = C.ax - w * 0.3; t < C.rx + w * 0.6; t += step) {
      var x0 = t + wob(r, 0.25 * k);
      g.moveTo(x0, C.ay - 2 * k); g.lineTo(x0 - sl * h * 1.3, C.ay + h * 1.3);
    }
    g.stroke();
    // cross-hatch the deepest shadow, low on the face
    g.globalAlpha = 0.55 * inkA; g.beginPath();
    for (t = footX; t < C.rx + w * 0.3; t += step * 1.4) { g.moveTo(t, y - h * 0.45); g.lineTo(t + h * 0.35, y + 1); }
    g.stroke();
    g.restore();
    // snowcap on the highest peaks: a jagged snowline, left bright
    if (rel > 0.72) {
      var sh = h * (0.22 + (rel - 0.72) * 0.9);
      g.save(); g.beginPath(); polyPath(g, pts); g.closePath(); g.clip();
      g.beginPath(); g.moveTo(C.lx - w, C.ay - h);
      var n = 9;
      for (var i = 0; i <= n; i++) { var px = C.ax - w * 0.6 + w * 1.2 * i / n; g.lineTo(px, C.ay + sh * (0.7 + (i % 2 ? 0.45 : 0) * r())); }
      g.lineTo(C.rx + w, C.ay - h); g.closePath();
      g.fillStyle = "#fbf7ee"; g.globalAlpha = 0.95; g.fill();
      g.restore();
    }
    // a few short contour strokes on the lit face
    g.strokeStyle = ink; g.globalAlpha = 0.5 * inkA;
    for (var j = 0; j < 3; j++) {
      var f = 0.3 + j * 0.2, qx = C.lx + (C.ax - C.lx) * f + w * 0.06, qy = y + (C.ay - y) * f + h * 0.06;
      inkLine(g, r, [[qx, qy], [qx + w * 0.05, qy + h * 0.16]], 0.55 * k, 0.25 * k);
    }
    // outline: tapered, heavier down the shadow side; ridge from the summit into the face
    g.globalAlpha = inkA;
    inkLine(g, r, pts.slice(0, C.apex + 1), 1.15 * k, 0.25 * k);
    inkLine(g, r, pts.slice(C.apex), 1.6 * k, 0.25 * k);
    inkLine(g, r, [[C.ax, C.ay + 1 * k], [C.ax + w * 0.04, C.ay + h * 0.5], [footX, y - h * 0.04]], 0.9 * k, 0.35 * k);
    // scrubby ground line at the foot
    inkLine(g, r, [[C.lx - w * 0.05, y + 0.5 * k], [x, y + 1.2 * k], [C.rx + w * 0.2, y + 0.6 * k]], 0.6 * k, 0.5 * k);
    g.globalAlpha = 1;
  }
  function hill(g, r, x, y, h, w, k, ink, paperCol, wash) {
    var top = y - h * 2;
    g.beginPath(); g.moveTo(x - w / 2, y); g.bezierCurveTo(x - w * 0.3, top, x + w * 0.25, top, x + w / 2, y); g.closePath();
    g.fillStyle = paperCol; g.fill();
    g.save(); g.clip();
    g.strokeStyle = ink; g.lineWidth = 0.6 * k; g.globalAlpha = 0.75;
    g.beginPath();
    for (var t = x + w * 0.02; t < x + w * 0.6; t += Math.max(1.6 * k, w / 9)) { g.moveTo(t, top); g.lineTo(t - w * 0.18, y); }
    g.stroke(); g.restore(); g.globalAlpha = 1;
    g.strokeStyle = ink; g.beginPath(); g.moveTo(x - w / 2, y); g.bezierCurveTo(x - w * 0.3 + wob(r, 1), top, x + w * 0.25, top, x + w / 2, y);
    g.lineWidth = 1.2 * k; g.stroke();
  }

  // ---- sea creatures: woodcuts from Olaus Magnus's Carta Marina (1539), public domain ----
  var SPRITES = [], spritesReady = false;
  function loadSprites(urlFor, done) {
    var names = ["serpent", "maned", "ziphius", "swine", "swallow", "lobster"], left = names.length;
    names.forEach(function (n) {
      var im = new Image();
      im.onload = im.onerror = function () { if (im.naturalWidth) SPRITES.push({ name: n, img: im }); if (!--left) { spritesReady = true; if (done) done(); } };
      im.src = urlFor("img/creatures/" + n + ".png");
    });
  }

  // An engraved galleon, sailing before the wind (units ~100 wide, scaled by S)
  function galleon(g, x, y, S, ink, paperCol, red, flip) {
    g.save(); g.translate(x, y); g.scale(flip ? -S : S, S); g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = ink;
    // sea under the bow and stern
    g.lineWidth = 0.9; g.globalAlpha = 0.7; g.beginPath();
    for (var wv = -50; wv < 56; wv += 12) { g.moveTo(wv, 14); g.quadraticCurveTo(wv + 6, 10, wv + 12, 14); }
    g.stroke(); g.globalAlpha = 1;
    // hull, with planking
    var hull = new Path2D("M-44 -8 L-31 -8 L-27 -3 L30 -3 L38 -12 L45 -14 Q41 4 30 12 L-27 12 Q-41 8 -44 -8 Z");
    g.fillStyle = paperCol; g.fill(hull);
    g.save(); g.clip(hull); g.lineWidth = 0.7; g.beginPath();
    for (var pl = -6; pl < 13; pl += 3) { g.moveTo(-46, pl); g.lineTo(46, pl - 2); }
    g.stroke(); g.restore();
    g.lineWidth = 1.3; g.stroke(hull);
    // masts, bowsprit, rigging
    var masts = [[-18, 46], [4, 64], [25, 52]];
    g.lineWidth = 1.4; g.beginPath();
    masts.forEach(function (m) { g.moveTo(m[0], -3); g.lineTo(m[0], -m[1]); });
    g.moveTo(38, -12); g.lineTo(60, -24); g.stroke();
    g.lineWidth = 0.45; g.globalAlpha = 0.8; g.beginPath();
    masts.forEach(function (m) { g.moveTo(m[0], -m[1]); g.lineTo(-40, -6); g.moveTo(m[0], -m[1]); g.lineTo(44, -12); });
    g.stroke(); g.globalAlpha = 1;
    // square sails bellying to the right, shaded on the lee side
    function sail(cx, top, bot, w) {
      var P = new Path2D();
      P.moveTo(cx - w / 2, top); P.quadraticCurveTo(cx, top - 3, cx + w / 2, top);
      P.quadraticCurveTo(cx + w / 2 + 7, (top + bot) / 2, cx + w / 2, bot); P.quadraticCurveTo(cx, bot + 5, cx - w / 2, bot);
      P.quadraticCurveTo(cx - w / 2 + 5, (top + bot) / 2, cx - w / 2, top); P.closePath();
      g.fillStyle = paperCol; g.fill(P); g.save(); g.clip(P); g.lineWidth = 0.55; g.beginPath();
      for (var h = cx + w * 0.15; h < cx + w / 2 + 8; h += 2.2) { g.moveTo(h, top); g.lineTo(h + 2, bot + 4); }
      g.stroke(); g.restore(); g.lineWidth = 1; g.stroke(P);
    }
    sail(4, -60, -42, 26); sail(4, -38, -12, 36); sail(25, -48, -33, 22); sail(25, -30, -10, 28);
    // lateen on the mizzen
    var lat = new Path2D("M-18 -44 L-34 -8 L-18 -10 Z"); g.fillStyle = paperCol; g.fill(lat); g.lineWidth = 1; g.stroke(lat);
    // pennants
    g.fillStyle = red;
    masts.forEach(function (m) { g.beginPath(); g.moveTo(m[0], -m[1]); g.lineTo(m[0] + 12, -m[1] - 2); g.lineTo(m[0], -m[1] - 5); g.closePath(); g.fill(); });
    g.restore();
  }
  // The Maelstrom: an engraved whirlpool spiral with breaking water round it
  function whirlpool(g, x, y, R, ink) {
    g.save(); g.translate(x, y); g.strokeStyle = ink; g.lineCap = "round";
    for (var arm = 0; arm < 3; arm++) {
      g.beginPath();
      for (var t = 0; t <= 1.001; t += 0.01) {
        var a = arm * 2.094 + t * 9.4, r = R * (1 - t * 0.92), px = Math.cos(a) * r, py = Math.sin(a) * r * 0.7;
        if (t === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.globalAlpha = 0.75; g.lineWidth = Math.max(0.6, R / 40); g.stroke();
    }
    g.globalAlpha = 0.5; g.lineWidth = Math.max(0.5, R / 60);
    for (var c = 0; c < 18; c++) {
      var b = c / 18 * 6.2832, cx = Math.cos(b) * R * 1.12, cy = Math.sin(b) * R * 0.78;
      g.beginPath(); g.arc(cx, cy, R * 0.09, b + 2.2, b + 4.2); g.stroke();
    }
    g.restore();
  }

  // printed silk: warp and weft threads, slightly uneven, fixed to the map
  var WEAVE = null;
  function weave(g, info) {
    if (!WEAVE) {
      WEAVE = new OffscreenCanvas(64, 64); var w = WEAVE.getContext("2d"), r = rng(0.31);
      for (var y = 0; y < 64; y += 2) { w.fillStyle = "rgba(255,255,255," + (0.10 + r() * 0.12) + ")"; w.fillRect(0, y, 64, 1); w.fillStyle = "rgba(60,40,30," + (0.05 + r() * 0.06) + ")"; w.fillRect(0, y + 1, 64, 1); }
      for (var x = 0; x < 64; x += 2) { w.fillStyle = "rgba(60,40,30," + (0.04 + r() * 0.05) + ")"; w.fillRect(x, 0, 1, 64); }
    }
    var k = info.scale, a0 = info.toWorld(0, 0), pat = g.createPattern(WEAVE, "repeat");
    if (pat.setTransform) pat.setTransform(new DOMMatrix([k * 0.75, 0, 0, k * 0.75, -((a0[0] / info.tilePxPerCss) % 64) * k * 0.75, -((a0[1] / info.tilePxPerCss) % 64) * k * 0.75]));
    g.save(); g.fillStyle = pat; g.fillRect(0, 0, info.W, info.H); g.restore();
  }

  function fantasy(g, info, s) {
    var tF0 = performance.now();
    var k = info.scale, ink = s.decorInk || "#2b1d12", paperCol = s.decorPaper || s.neutralColor || "#efe2c4";
    var wash = rgba(s.decorWash || "#8a6234", 0.22);
    var tz = info.tz, mpp = info.mPerTilePx, vz = info.vz || tz;
    g.save();
    g.lineCap = "round"; g.lineJoin = "round";
    paper(g, info, s, (s.decorPaperTex == null ? 1 : s.decorPaperTex) * (0.8 + (s.paperWear || 0) * 0.07));
    if (s.decorKind === "silk") weave(g, info);
    var cg = coastGrid(info);
    if (s.decorCoast !== "none") coastWash(g, info, cg, s.decorCoast || "#7f9a4f", s.decorSea || "#5f9493");
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);

    function peaksAndCreatures() {
      // ---- a few pictorial peaks, only for the great ranges when zoomed out ----
      if (false) {   // pictorial peaks retired: they read as clip-art
        var cellCss = 26, cell = cellCss * info.tilePxPerCss, mPerCss = info.tilePxPerCss * mpp;
        var cx0 = Math.floor(a0[0] / cell) - 2, cx1 = Math.ceil(a1[0] / cell) + 2, cy0 = Math.floor(a0[1] / cell) - 2, cy1 = Math.ceil(a1[1] / cell) + 3;
        var nx = cx1 - cx0 + 1, ny = cy1 - cy0 + 1, glyphs = [];
        if (nx * ny < 30000) {
          var E = new Float32Array(nx * ny), PX = new Float32Array(nx * ny), PY = new Float32Array(nx * ny), i, j, q;
          for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
            var cx = cx0 + i, cy = cy0 + j; q = j * nx + i;
            var p = info.fromWorld((cx + 0.3 + hash(cx, cy, tz * 7 + 1) * 0.4) * cell, (cy + 0.3 + hash(cx, cy, tz * 7 + 2) * 0.4) * cell);
            PX[q] = p[0]; PY[q] = p[1]; E[q] = info.elevPx(p[0], p[1]);
          }
          var need = Math.max(250, 0.12 * mPerCss * cellCss * 3);
          for (j = 2; j < ny - 2; j++) for (i = 2; i < nx - 2; i++) {
            q = j * nx + i; var e = E[q], best = true, mn = e;
            if (!(e > 300)) continue;
            for (var dj = -2; dj <= 2 && best; dj++) for (var di = -2; di <= 2; di++) {
              var v = E[(j + dj) * nx + i + di]; if (v !== v) continue;
              if (v > e) { best = false; break; } if (v < mn) mn = v;
            }
            if (best && e - mn > need) glyphs.push({ x: PX[q], y: PY[q], pr: e - mn, h: hash(cx0 + i, cy0 + j, 77), rel: Math.max(0, Math.min(1, (e - info.lo) / Math.max(50, info.hi - info.lo))) });
          }
        }
        glyphs.sort(function (a, b) { return b.pr - a.pr; });
        var kept = [];
        glyphs.forEach(function (gl) { if (kept.length < 9 && kept.every(function (o) { return Math.hypot(o.x - gl.x, o.y - gl.y) > 150 * k; })) kept.push(gl); });
        kept.sort(function (a, b) { return a.y - b.y; });
        kept.forEach(function (gl) {
          var r = rng(gl.h), sz = Math.min(1.6, 0.8 + gl.pr / (need * 6));
          mountain(g, r, gl.x, gl.y + 8 * k, (20 + 14 * sz) * k, (22 + 12 * sz) * k, k, ink, paperCol, wash, gl.rel, 0);
        });
      }
      // ---- sea creatures: few and large, in open water only ----
      var golden = s.decorKind === "golden", ships = golden || !!s.decorShips;
      if (ships) {
        var red = s.decorRed || "#9b2f22";
        var sc = 620 * info.tilePxPerCss;
        var sx0 = Math.floor(a0[0] / sc) - 1, sx1 = Math.ceil(a1[0] / sc) + 1, sy0 = Math.floor(a0[1] / sc) - 1, sy1 = Math.ceil(a1[1] / sc) + 1;
        for (var shy = sy0; shy <= sy1; shy++) for (var shx = sx0; shx <= sx1; shx++) {
          var hv = hash(shx, shy, tz * 17 + 3);
          if (hv > 0.62) continue;
          var sp2 = info.fromWorld((shx + 0.2 + hash(shx, shy, tz * 17 + 4) * 0.6) * sc, (shy + 0.2 + hash(shx, shy, tz * 17 + 5) * 0.6) * sc);
          if (seaDist(cg, sp2[0], sp2[1]) < 9) continue;
          if (hv < 0.12) { if (golden && seaDist(cg, sp2[0], sp2[1]) >= 16) whirlpool(g, sp2[0], sp2[1], 34 * k, s.decorWaterInk || ink); continue; }
          if (!golden && hv > 0.3) continue;
          // ships retired: they read as clip-art
        }
      }
      if (spritesReady && SPRITES.length && s.decorCreatures !== "off") {
        var big = (golden ? 760 : 950) * info.tilePxPerCss;
        var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
        for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
          if (hash(bx, by, tz * 13 + 5) > (golden ? 0.55 : 0.45)) continue;
          var q2 = info.fromWorld((bx + 0.2 + hash(bx, by, tz * 13 + 6) * 0.6) * big, (by + 0.2 + hash(bx, by, tz * 13 + 7) * 0.6) * big);
          var sp = SPRITES[Math.floor(hash(bx, by, 99) * SPRITES.length)];
          var sw = (150 + hash(bx, by, 97) * 60) * k, sh = sw * (sp.img.naturalHeight || sp.img.height) / (sp.img.naturalWidth || sp.img.width);
          var clear = seaDist(cg, q2[0], q2[1]) >= 14;
          for (var t2 = 0; t2 < 16 && clear; t2++) {
            var ang = t2 * 0.3927;
            if (seaDist(cg, q2[0] + Math.cos(ang) * sw * 0.65, q2[1] + Math.sin(ang) * sh * 0.75) < 4) clear = false;
          }
          if (!clear) continue;
          g.save(); g.translate(q2[0], q2[1]);
          if (hash(bx, by, 98) < 0.5) g.scale(-1, 1);
          g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.85;
          g.drawImage(sp.img, -sw / 2, -sh / 2, sw, sh);
          g.restore();
        }
      }
    }
    var tE = performance.now();
    if (typeof RSEngrave !== "undefined") RSEngrave.draw(g, info, s, cg, { ink: ink, paper: paperCol, beforeLabels: peaksAndCreatures });
    if (typeof RSEngrave !== "undefined") RSEngrave.last.msPre = Math.round(tE - tF0) + " pre · " + Math.round(performance.now() - tE) + " engrave";
    else peaksAndCreatures();
    g.restore();
  }

  // ================= Paper wear (0-11), drawn onto the map =================
  // An irregular stain: pale inside, darker tide-mark rim where the liquid dried.
  function stainTide(g, r, x, y, rad, k, str) {
    var p1 = r() * 6, p2 = r() * 6, p3 = r() * 6, n = 40;
    g.beginPath();
    for (var i = 0; i <= n; i++) {
      var a = i / n * 6.2832, rr = rad * (1 + 0.16 * Math.sin(3 * a + p1) + 0.09 * Math.sin(7 * a + p2) + 0.05 * Math.sin(13 * a + p3));
      var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.85;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = "rgba(160,110,50," + (0.07 * str) + ")"; g.fill();
    g.strokeStyle = "rgba(125,78,30," + (0.16 * str) + ")"; g.lineWidth = 5 * k; g.stroke();
    g.strokeStyle = "rgba(110,66,24," + (0.3 * str) + ")"; g.lineWidth = 1.4 * k; g.stroke();
  }
  function stainBlob(g, r, x, y, rad, col, a) {
    g.beginPath();
    for (var i = 0; i <= 14; i++) {
      var an = i / 14 * Math.PI * 2, rr = rad * (0.75 + r() * 0.5);
      if (i === 0) g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); else g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    var gr = g.createRadialGradient(x, y, 0, x, y, rad * 1.2);
    gr.addColorStop(0, "rgba(" + col + "," + (a * 0.55) + ")"); gr.addColorStop(0.8, "rgba(" + col + "," + a + ")"); gr.addColorStop(1, "rgba(" + col + "," + (a * 0.2) + ")");
    g.fillStyle = gr; g.fill();
  }
  function stainBlobSolid(g, r, x, y, rad) {
    g.beginPath();
    for (var i = 0; i <= 12; i++) {
      var an = i / 12 * 6.283, rr = rad * (0.6 + r() * 0.6);
      if (i === 0) g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); else g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    g.closePath(); g.fill();
  }
  function coffeeRing(g, r, x, y, rad, k) {
    var start = r() * 6.28, sweep = 4 + r() * 2.2;
    for (var t = 0; t < 3; t++) {
      g.beginPath(); g.arc(x + wob(r, 1.5 * k), y + wob(r, 1.5 * k), rad * (1 - t * 0.03), start, start + sweep * (1 - t * 0.15));
      g.strokeStyle = "rgba(110,62,22," + (0.34 - t * 0.08) + ")"; g.lineWidth = (2.6 - t * 0.6) * k; g.stroke();
    }
    stainBlob(g, r, x, y, rad * 0.95, "150,98,48", 0.07);
  }
  function splatter(g, r, x, y, rad, k, ink) {
    g.fillStyle = ink; g.globalAlpha = 0.85;
    stainBlobSolid(g, r, x, y, rad);
    var n = 10 + Math.floor(r() * 12);
    for (var i = 0; i < n; i++) {
      var an = r() * 6.28, d = rad * (1.2 + r() * 2.8), dr = Math.max(0.6 * k, rad * (0.05 + r() * 0.16) * (1.8 - d / (rad * 4)));
      g.beginPath(); g.arc(x + Math.cos(an) * d, y + Math.sin(an) * d, dr, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  function wear(g, info, s) {
    var lv = Math.max(0, Math.min(11, s.paperWear || 0));
    if (!lv) return;
    var k = info.scale, tz = info.tz, ink = s.decorInk || "#2b2118";
    if (s.decor !== "fantasy") paper(g, info, s, 0.25 + lv * 0.11); // aged, blotchy paper
    var big = 520 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
    g.save();
    for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
      var r = rng(hash(bx, by, tz * 31 + 3));
      var at = function () { return info.fromWorld((bx + r()) * big, (by + r()) * big); };
      // foxing: rust-brown spots in little clusters
      var fox = Math.round(lv * 2.2), i, p;
      for (i = 0; i < fox; i++) {
        p = at();
        stainBlob(g, r, p[0], p[1], (1 + r() * 3.5) * k, "150,95,45", 0.25 + r() * 0.25);
        if (r() < 0.4) for (var j = 0; j < 4; j++) { g.beginPath(); g.arc(p[0] + wob(r, 9 * k), p[1] + wob(r, 9 * k), (0.4 + r()) * k, 0, 7); g.fillStyle = "rgba(140,85,40,0.3)"; g.fill(); }
      }
      // tide-marked stains
      if (lv >= 2) for (i = 0; i < Math.floor(lv / 3) + (r() < 0.5 ? 1 : 0); i++) { p = at(); stainTide(g, r, p[0], p[1], (25 + r() * 60) * k, k, 0.5 + lv * 0.07); }
      if (lv >= 4 && r() < 0.25 + lv * 0.05) { p = at(); coffeeRing(g, r, p[0], p[1], (26 + r() * 14) * k, k); }
      if (lv >= 6 && r() < 0.15 + (lv - 6) * 0.08) { p = at(); splatter(g, r, p[0], p[1], (4 + r() * 6) * k, k, ink); }
      if (lv >= 8 && r() < 0.2 + (lv - 8) * 0.1) { p = at(); stainTide(g, r, p[0], p[1], (120 + r() * 120) * k, k, 0.9); }
      // the oldest sheets: more foxing clusters and broad tide marks
      if (lv >= 10 && r() < 0.5) { p = at(); stainTide(g, r, p[0], p[1], (60 + r() * 90) * k, k, 0.6); }
    }
    g.restore();
  }

  // ================= Screen-fixed: border, folds, creases, tears, compass =================
  // Fractal noise along an edge: several octaves of seeded value noise.
  function edgeNoise(seed) {
    var oct = [[0.012, 1], [0.035, 0.5], [0.09, 0.25], [0.25, 0.12], [0.7, 0.06]];
    return function (u) { // u in pixels along the edge
      var v = 0;
      oct.forEach(function (o, i) {
        var x = u * o[0], i0 = Math.floor(x), f = x - i0, a = hash(i0, i, seed), b = hash(i0 + 1, i, seed);
        f = f * f * (3 - 2 * f); v += (a + (b - a) * f - 0.5) * 2 * o[1];
      });
      return v; // about -1.9 .. 1.9
    };
  }
  function frame(cv, w, h, s, dpr) {
    var lv = Math.max(0, Math.min(11, s.paperWear || 0)), fantasyOn = s.decor === "fantasy";
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    if (!lv && !fantasyOn) return false;
    var r = rng(0.4242), ink = s.decorInk || "#3a2a1c", paperCol = s.decorPaper || s.neutralColor || "#efe2c4";
    // yellowing: the whole sheet warms and dulls with age
    if (lv) { g.fillStyle = (s.decorMono ? "rgba(150,144,132," : "rgba(196,150,80,") + Math.min(0.2, lv * 0.017) + ")"; g.fillRect(0, 0, w, h); }
    // edge darkening, like old paper (more with age)
    var age = fantasyOn ? 0.34 + lv * 0.035 : lv * 0.05;
    if (age > 0) {
      var lamp = !!s.decorLamp, mono = !!s.decorMono, ec = lamp ? "8,5,2" : mono ? "30,30,30" : "95,60,25", mc = lamp ? "20,12,5" : mono ? "60,60,60" : "120,80,40";
      var gr = g.createRadialGradient(w * 0.46, h * 0.44, Math.min(w, h) * 0.22, w / 2, h / 2, Math.hypot(w, h) * 0.6);
      gr.addColorStop(0, "rgba(" + mc + ",0)"); gr.addColorStop(0.62, "rgba(" + mc + "," + (age * 0.3) + ")"); gr.addColorStop(1, "rgba(" + ec + "," + Math.min(0.75, age * (lamp ? 1.6 : 1)) + ")");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (lamp) { // a warm pool of lamplight towards the middle
        var gl2 = g.createRadialGradient(w * 0.45, h * 0.42, 0, w * 0.45, h * 0.42, Math.min(w, h) * 0.55);
        gl2.addColorStop(0, "rgba(255,190,110,0.10)"); gl2.addColorStop(1, "rgba(255,190,110,0)");
        g.save(); g.globalCompositeOperation = "screen"; g.fillStyle = gl2; g.fillRect(0, 0, w, h); g.restore();
      }
    }
    // ruled border with a graduated band, as on old charts
    var KF = s.decorKind || "";
    if (fantasyOn && KF === "mappa") {
      // a red band studded with gold, as round the Hereford map
      g.fillStyle = rgba(paperCol, 0.96); g.beginPath(); g.rect(0, 0, w, h); g.rect(10, 10, w - 20, h - 20); g.fill("evenodd");
      g.fillStyle = s.decorRed || "#b3261e"; g.beginPath(); g.rect(10, 10, w - 20, h - 20); g.rect(24, 24, w - 48, h - 48); g.fill("evenodd");
      g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(10, 10, w - 20, h - 20); g.strokeRect(24, 24, w - 48, h - 48);
      g.fillStyle = "#e0b347";
      for (var gx = 30; gx < w - 20; gx += 26) { g.beginPath(); g.arc(gx, 17, 2.6, 0, 6.3); g.fill(); g.beginPath(); g.arc(gx, h - 17, 2.6, 0, 6.3); g.fill(); }
      for (var gy = 30; gy < h - 20; gy += 26) { g.beginPath(); g.arc(17, gy, 2.6, 0, 6.3); g.fill(); g.beginPath(); g.arc(w - 17, gy, 2.6, 0, 6.3); g.fill(); }
    } else if (fantasyOn && KF === "shanshui") {
      // a silk mounting round the painting
      g.fillStyle = "rgba(92,104,98,0.92)"; g.beginPath(); g.rect(0, 0, w, h); g.rect(22, 22, w - 44, h - 44); g.fill("evenodd");
      g.strokeStyle = "rgba(230,222,200,0.9)"; g.lineWidth = 2; g.strokeRect(22, 22, w - 44, h - 44);
      g.strokeStyle = "rgba(40,40,36,0.6)"; g.lineWidth = 0.8; g.strokeRect(6, 6, w - 12, h - 12);
    } else if (fantasyOn && ["edo", "yuji", "genshtab", "portolan", "nolli", "sanborn", "ino", "daedong", "silk", "idrisi", "swiss", "usgs", "directory", "ostown"].indexOf(KF) >= 0) {
      g.fillStyle = rgba(paperCol, 0.96);
      g.beginPath(); g.rect(0, 0, w, h); g.rect(14, 14, w - 28, h - 28); g.fill("evenodd");
      g.strokeStyle = ink; g.lineWidth = 2.4; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 0.8; g.strokeRect(19, 19, w - 38, h - 38);
    } else if (fantasyOn) {
      var b = 12, band = 7;
      g.fillStyle = rgba(paperCol, 0.94);
      g.beginPath(); g.rect(0, 0, w, h); g.rect(b, b, w - 2 * b, h - 2 * b); g.fill("evenodd");
      g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(b, b, w - 2 * b, h - 2 * b);
      g.lineWidth = 0.8; g.strokeRect(b + band, b + band, w - 2 * (b + band), h - 2 * (b + band));
      g.fillStyle = rgba(ink, 0.85);
      var seg = 28, i;
      for (i = 0; b + band + i * seg < w - b - band; i += 2) { var x = b + band + i * seg, ww = Math.min(seg, w - b - band - x); g.fillRect(x, b + 1, ww, band - 1); g.fillRect(x, h - b - band, ww, band - 1); }
      for (i = 0; b + band + i * seg < h - b - band; i += 2) { var y = b + band + i * seg, hh = Math.min(seg, h - b - band - y); g.fillRect(b + 1, y, band - 1, hh); g.fillRect(w - b - band, y, band - 1, hh); }
    }
    // fold creases: a soft shadow on one side, light on the other, wear along the line
    if (lv >= 2) {
      var folds = [[w / 2, 0, w / 2, h]];
      if (lv >= 3) folds.push([0, h / 2, w, h / 2]);
      if (lv >= 6) folds.push([w / 4, 0, w / 4, h], [w * 3 / 4, 0, w * 3 / 4, h]);
      folds.forEach(function (f) {
        var vx = f[2] - f[0], vy = f[3] - f[1], L = Math.hypot(vx, vy), nx = -vy / L, ny = vx / L, sd = 16 + lv * 1.5;
        var gd = g.createLinearGradient(f[0] - nx * sd, f[1] - ny * sd, f[0] + nx * sd, f[1] + ny * sd);
        var dk = Math.min(0.22, 0.06 + lv * 0.014);
        gd.addColorStop(0, "rgba(80,50,20,0)"); gd.addColorStop(0.47, "rgba(80,50,20," + dk + ")");
        gd.addColorStop(0.5, "rgba(255,250,235," + (dk * 1.3) + ")"); gd.addColorStop(1, "rgba(255,250,235,0)");
        g.fillStyle = gd;
        g.beginPath(); g.moveTo(f[0] - nx * sd, f[1] - ny * sd); g.lineTo(f[2] - nx * sd, f[3] - ny * sd); g.lineTo(f[2] + nx * sd, f[3] + ny * sd); g.lineTo(f[0] + nx * sd, f[1] + ny * sd); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(f[0], f[1]);
        for (var u = 0.04; u <= 1.0001; u += 0.04) g.lineTo(f[0] + vx * u + wob(r, 0.8), f[1] + vy * u + wob(r, 0.8));
        g.strokeStyle = "rgba(70,45,20," + (0.12 + lv * 0.02) + ")"; g.lineWidth = 0.9; g.stroke();
        if (lv >= 5) for (var c = 0; c < lv * 3; c++) { var u2 = r(); g.beginPath(); g.arc(f[0] + vx * u2 + wob(r, 2), f[1] + vy * u2 + wob(r, 2), 0.5 + r() * 1.8, 0, 7); g.fillStyle = "rgba(255,248,232,0.55)"; g.fill(); }
      });
    }
    // crumple creases
    if (lv >= 5) {
      var nC = (lv - 4) * 4;
      for (var cI = 0; cI < nC; cI++) {
        var x0 = r() * w, y0 = r() * h, an = r() * 6.283, ln = (0.12 + r() * 0.35) * Math.min(w, h);
        var x1 = x0 + Math.cos(an) * ln, y1 = y0 + Math.sin(an) * ln, mx = (x0 + x1) / 2 + wob(r, ln * 0.12), my = (y0 + y1) / 2 + wob(r, ln * 0.12);
        var nx2 = -Math.sin(an), ny2 = Math.cos(an), sw = 10 + r() * 14;
        var gc = g.createLinearGradient(mx - nx2 * sw, my - ny2 * sw, mx + nx2 * sw, my + ny2 * sw);
        gc.addColorStop(0, "rgba(80,50,20,0)"); gc.addColorStop(0.5, "rgba(80,50,20,0.07)"); gc.addColorStop(0.52, "rgba(255,250,235,0.1)"); gc.addColorStop(1, "rgba(255,250,235,0)");
        g.fillStyle = gc;
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx - nx2 * sw, my - ny2 * sw, x1, y1); g.quadraticCurveTo(mx + nx2 * sw, my + ny2 * sw, x0, y0); g.fill();
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1);
        g.strokeStyle = "rgba(70,45,20,0.13)"; g.lineWidth = 0.7; g.stroke();
      }
    }
    // ---- the sheet's edge: torn (7+), scorched (9+), burnt away with a tear (11) ----
    if (fantasyOn) {
      var red = s.decorRed || "#8e2f1e", green = s.decorGreen || "#3f6b4c", kindF = s.decorKind || "";
      var cx = w - 105, cy = h - 260, L = Math.hypot(w, h), RR = Math.min(w, h) * 0.42;
      if (s.titleBox === "off") { /* no title box or compass */ }
      else if (kindF === "admiralty") {
        // chart rose: true ring graduated in degrees, magnetic ring within, offset by a variation
        g.save(); g.lineWidth = 0.6; g.strokeStyle = ink; g.globalAlpha = 0.16;
        for (var ri2 = 0; ri2 < 8; ri2++) { var an2 = ri2 / 8 * 6.2832; g.beginPath(); g.moveTo(cx + Math.cos(an2) * 70, cy + Math.sin(an2) * 70); g.lineTo(cx + Math.cos(an2) * L, cy + Math.sin(an2) * L); g.stroke(); }
        g.restore();
        chartRose(g, cx, cy, 66, ink, paperCol);
      } else if (kindF === "frontier") {
        northArrow(g, cx, cy, 40, ink, paperCol);
      } else if (["edo", "dufour", "yuji", "shanshui", "genshtab", "mappa", "nolli", "sanborn", "ino", "daedong", "silk", "idrisi", "cassini", "swiss", "usgs", "directory", "ostown"].indexOf(kindF) < 0) {
      var porto = kindF === "portolan";
      if (porto) { cx = w * 0.5; cy = h * 0.55; RR = Math.min(w, h) * 0.38; }
      g.save(); g.lineWidth = porto ? 0.8 : 0.55;
      var nodes = [[cx, cy]];
      for (var ni = 0; ni < 16; ni++) nodes.push([cx + Math.cos(ni / 16 * 6.2832) * RR, cy + Math.sin(ni / 16 * 6.2832) * RR]);
      nodes.forEach(function (nd, idx) {
        for (var ri = 0; ri < 16; ri++) {
          var an = ri / 16 * 6.2832;
          g.strokeStyle = ri % 4 === 0 ? ink : (ri % 2 === 0 ? red : green);
          g.globalAlpha = (ri % 4 === 0 ? 0.16 : 0.1) * (idx ? 0.75 : 1) * (porto ? 3.2 : 1);
          g.beginPath(); g.moveTo(nd[0] + Math.cos(an) * (idx ? 4 : 30), nd[1] + Math.sin(an) * (idx ? 4 : 30)); g.lineTo(nd[0] + Math.cos(an) * L, nd[1] + Math.sin(an) * L); g.stroke();
        }
      });
      g.restore();
      if (porto) [2, 6, 10, 14].forEach(function (ni) { compass(g, nodes[ni + 1][0], nodes[ni + 1][1], 20, ink, paperCol, red, false); });
      compass(g, cx, cy, porto ? 44 : 52, ink, paperCol, red, true);
      }
      if (s.titleBox !== "off") cartouche(g, w, h, s, ink, paperCol, red);
    }
    return true;
  }
  // Title cartouche (top right, clear of Google's search box) with a scale bar in period units.
  var ROMAN = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  function roman(n) { var o = ""; ROMAN.forEach(function (p) { while (n >= p[0]) { o += p[1]; n -= p[0]; } }); return o; }
  function cartouche(g, w, h, s, ink, paperCol, red) {
    if (typeof RSEngrave === "undefined") return;
    var last = RSEngrave.last, t = last.title, F = RSEngrave.face;
    if (s.customTitle) {   // the owner's own title replaces the place name in every title box
      var own = {}; for (var lk in last) own[lk] = last[lk];
      own.title = { name: String(s.customTitle).slice(0, 60), kind: "land" }; last = own;
    }
    var de = !!last.de, fr = !!last.fr || s.decorScript === "fraktur", kind = s.decorKind || "";
    if (fr) F = function (k, px) { return RSEngrave.face(k, px, true); };   // a German sheet is lettered in Fraktur throughout
    if (kind === "swiss" || kind === "usgs" || kind === "directory" || kind === "ostown") return sheetHeader(g, w, h, s, kind, ink, paperCol, red, last);
    if (kind === "edo" || kind === "shanshui" || kind === "ino" || kind === "daedong") return edoSlip(g, w, h, s, ink, paperCol, red, last, F);
    if (kind === "sanborn") return sanbornHeader(g, w, h, ink, paperCol, last, F);
    if (kind === "silk") return silkHeader(g, w, h, ink, paperCol, red, last);
    if (kind === "yuji") return yujiTitle(g, w, h, ink, red, last);
    if (kind === "genshtab") return sovHeader(g, w, h, s, ink, paperCol, red, last, F);
    var name = t ? t.name : (de ? "Unbekanntes Land" : "Terra Incognita"), sea = t && t.kind === "sea";
    var line1, line3, big;
    if (de) {
      line1 = sea ? "Karte des" : !t ? "Karte vom" : t.kind === "island" ? "Karte der Insel" :
        (t.kind === "city" || t.kind === "town" || t.kind === "village") ? "Karte der Umgebung von" : "Neueste Karte von";
      line3 = "Nach den neuesten Vermessungen entworfen \u00b7 " + new Date().getFullYear();
    } else if (kind === "admiralty") {
      line1 = sea ? "Chart of" : t && t.kind === "island" ? "Chart of the Island of" : "Chart of the Coast about";
      line3 = "Soundings in Fathoms \u00b7 Surveyed by the Officers of H.M. Ships \u00b7 " + new Date().getFullYear();
    } else if (kind === "nolli") {
      line1 = "Nuova Pianta di";
      line3 = "Alla maniera del Nolli \u00b7 " + roman(new Date().getFullYear());
    } else if (kind === "cassini") {
      line1 = "Carte G\u00e9n\u00e9rale de la France \u00b7";
      line3 = "Lev\u00e9e par ordre du Roi \u00b7 " + roman(new Date().getFullYear());
    } else if (kind === "idrisi") {
      line1 = "Nuzhat al-Musht\u0101q \u00b7 The Book of Roger";
      line3 = "In the manner of al-Idr\u012bs\u012b \u00b7 Palermo, 1154";
    } else if (kind === "portolan") {
      line1 = "Carta de navegar";
      line3 = "Feta en Mallorca \u00b7 any " + roman(new Date().getFullYear());
    } else if (kind === "mappa") {
      line1 = "Hic est descriptio";
      line3 = "Anno Domini " + roman(new Date().getFullYear());
    } else if (kind === "golden") {
      line1 = "Nova et Accurata Descriptio";
      line3 = "Amstelodami \u00b7 Anno " + roman(new Date().getFullYear());
    } else if (kind === "dufour") {
      line1 = "Topographic Map of";
      line3 = "Engraved from the Federal Survey \u00b7 " + new Date().getFullYear();
    } else if (kind === "hollandia") {
      line1 = t ? "The Coast of" : "Terra Australis Incognita";
      line3 = "Discovered and charted by the Ships of the Company \u00b7 " + new Date().getFullYear();
    } else if (kind === "frontier") {
      line1 = !t ? "Map of the Unexplored Country" : (t.kind === "city" || t.kind === "town" || t.kind === "village") ? "Map of the Country about" : "Map of";
      line3 = "Laid down from Actual Survey \u00b7 " + new Date().getFullYear();
    } else {
      line1 = sea ? "A New Chart of" : !t ? "A Chart of the Unknown Country" : t.kind === "island" ? "A New Map of the Isle of" :
        (t.kind === "city" || t.kind === "town" || t.kind === "village") ? "A New Map of the Country about" : "A New Map of";
      line3 = "Drawn from the latest Surveys \u00b7 " + roman(new Date().getFullYear());
    }
    if (t && t.kind === "island") name = name.replace(/^(Isle of|Island of|Insel)\s+/i, "");
    var scriptTitle = kind === "frontier" && last.script === "script";
    big = fr || scriptTitle ? name : name.toUpperCase();
    var TF = fr ? F("title", 30) : scriptTitle ? "34px RSScript, 'Snell Roundhand', cursive" : F("sc", 22), TS = fr || scriptTitle ? "0px" : "3px";
    g.save();
    g.font = TF; g.letterSpacing = TS;
    var bw = Math.max(g.measureText(big).width, 150) + 70;
    g.letterSpacing = "0px"; g.font = F("it", 11.5); bw = Math.max(bw, g.measureText(line1).width + 60, g.measureText(line3).width + 60);
    bw = Math.min(bw, w * 0.42);
    var bh = 128, x = w - bw - 38, y = 74;
    // shadow, scroll-ended ribbon frame
    g.fillStyle = "rgba(40,25,10,0.18)"; g.fillRect(x + 4, y + 5, bw, bh);
    g.fillStyle = paperCol; g.globalAlpha = 0.96; g.fillRect(x, y, bw, bh); g.globalAlpha = 1;
    g.strokeStyle = ink; g.lineWidth = 1.6; g.strokeRect(x, y, bw, bh);
    g.lineWidth = 0.6; g.strokeRect(x + 5, y + 5, bw - 10, bh - 10);
    if (kind === "golden") strapwork(g, x, y, bw, bh, ink, paperCol, red);
    // curled corners
    [[x, y, 1, 1], [x + bw, y, -1, 1], [x, y + bh, 1, -1], [x + bw, y + bh, -1, -1]].forEach(function (c) {
      g.beginPath(); g.arc(c[0] + c[2] * 9, c[1] + c[3] * 9, 6, 0, 6.2832); g.fillStyle = paperCol; g.fill(); g.lineWidth = 1; g.stroke();
      g.beginPath(); g.arc(c[0] + c[2] * 9, c[1] + c[3] * 9, 2.5, 0, 6.2832); g.stroke();
    });
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = ink;
    g.font = F("it", 11.5); g.fillText(line1, x + bw / 2, y + 28);
    g.font = TF; g.letterSpacing = TS; g.fillStyle = red;
    var fit = Math.min(1, (bw - 30) / Math.max(1, g.measureText(big).width));
    g.save(); g.translate(x + bw / 2, y + 56); g.scale(fit, 1); g.fillText(big, 0, 0); g.restore();
    g.letterSpacing = "0px"; g.fillStyle = ink;
    // flourishes either side of the rule
    g.lineWidth = 0.8; g.beginPath(); g.moveTo(x + 22, y + 66); g.quadraticCurveTo(x + bw / 2, y + 62, x + bw - 22, y + 66); g.stroke();
    g.font = F("it", 10.5); g.fillText(line3, x + bw / 2, y + 82);
    // scale bar
    var mpc = last.mPerCss;
    if (mpc > 0) {
      var units = de ? [["Deutsche Meilen", 7532.5], ["Kilometer", 1000], ["Ruthen", 3.766 * 10]] :
        kind === "admiralty" ? [["Nautical Miles", 1852], ["Cables", 185.2]] :
        kind === "golden" ? [["Milliaria Germanica", 7408], ["Milliaria Italica", 1480], ["Stadia", 185]] :
        kind === "portolan" ? [["Leguas", 5920], ["Millas", 1480]] :
        kind === "nolli" ? [["Miglia Romane", 1489], ["Cento Canne", 223.4], ["Dieci Canne", 22.34]] :
        kind === "cassini" ? [["Lieues", 4444], ["Mille Toises", 1949], ["Cent Toises", 194.9]] :
        kind === "idrisi" ? [["Farsakh", 5985], ["M\u012bl", 1995]] :
        kind === "mappa" ? [["Leucae", 2222], ["Stadia", 185]] :
        kind === "frontier" ? [["Miles", 1609.344], ["Rods", 5.0292 * 10]] :
        [["Leagues", 5556], ["Miles", 1609.344], ["Furlongs", 201.168], ["Chains", 20.1168]], pick = null;
      for (var u = 0; u < units.length && !pick; u++) {
        var px1 = units[u][1] / mpc;
        if (px1 <= (bw - 90) / 2) { var n = [1, 2, 3, 4, 5, 10, 20, 50, 100].filter(function (v) { return v * px1 <= bw - 90; }).pop(); if (n && n * px1 > 50) pick = [units[u][0], n, px1]; }
      }
      if (!pick) { var u0 = units[units.length - 1]; pick = [u0[0], 1, u0[1] / mpc]; }
      var sbw = pick[1] * pick[2], sx = x + (bw - sbw) / 2, sy = y + 98, segs = Math.min(pick[1], 5), sw2 = sbw / segs;
      for (var si = 0; si < segs; si++) { g.fillStyle = si % 2 ? paperCol : ink; g.fillRect(sx + si * sw2, sy, sw2, 4); }
      g.strokeStyle = ink; g.lineWidth = 0.8; g.strokeRect(sx, sy, sbw, 4);
      g.fillStyle = ink; g.font = F("rm", 9.5); g.textAlign = "center";
      g.fillText("0", sx, sy + 15); g.fillText(String(pick[1]), sx + sbw, sy + 15);
      g.font = F("it", 9.5); g.fillText(pick[0] === "Ruthen" ? "Zehn Ruthen" : pick[0] === "Rods" ? "Ten Rods" : pick[0], sx + sbw / 2, sy + 16);
    }
    g.restore();
  }
  // Dutch strapwork round the cartouche: scrolled brackets at the sides, a shell above, a drop below
  function strapwork(g, x, y, bw, bh, ink, paperCol, red) {
    g.save(); g.strokeStyle = ink; g.fillStyle = paperCol; g.lineJoin = "round"; g.lineCap = "round";
    function volute(cx, cy, r, dir) {
      g.beginPath();
      for (var t = 0; t <= 1.001; t += 0.02) { var a = t * 11 * dir, rr = r * (1 - t * 0.85); var px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (t === 0) g.moveTo(px, py); else g.lineTo(px, py); }
      g.lineWidth = 1.1; g.stroke();
    }
    [[-1, x], [1, x + bw]].forEach(function (sd) {
      var ox = sd[1], d = sd[0];
      var P = new Path2D();
      P.moveTo(ox, y + 14); P.bezierCurveTo(ox + d * 26, y + 10, ox + d * 30, y + bh * 0.4, ox + d * 14, y + bh / 2);
      P.bezierCurveTo(ox + d * 30, y + bh * 0.6, ox + d * 26, y + bh - 10, ox, y + bh - 14); P.closePath();
      g.fill(P); g.lineWidth = 1.2; g.stroke(P);
      volute(ox + d * 18, y + 20, 8, d); volute(ox + d * 18, y + bh - 20, 8, -d);
      g.beginPath(); g.arc(ox + d * 16, y + bh / 2, 3, 0, 6.2832); g.fillStyle = red; g.fill(); g.fillStyle = paperCol;
    });
    // shell crest above and a drop below
    var cx = x + bw / 2, R = 20;
    g.beginPath(); g.moveTo(cx - R, y); g.arc(cx, y, R, Math.PI, 0); g.closePath(); g.fill(); g.lineWidth = 1.1; g.stroke();
    g.lineWidth = 0.6; for (var f = 1; f < 9; f++) { var a = Math.PI + f / 9 * Math.PI; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); }
    g.beginPath(); g.moveTo(cx - 16, y + bh); g.quadraticCurveTo(cx, y + bh + 26, cx + 16, y + bh); g.closePath(); g.fill(); g.lineWidth = 1.1; g.stroke();
    volute(cx, y + bh + 11, 5, 1);
    g.restore();
  }
  // Edo: a tall paper title slip (daisen) with the name, a red seal, and a small scale in ri
  function edoSlip(g, w, h, s, ink, paperCol, red, last, F) {
    var t = last.title, name = t ? t.name : "Map", cjk = /[\u3040-\u30ff\u3400-\u9fff]/.test(name);
    var sw = 58, x = w - sw - 40, y = 70, sh = cjk ? Math.min(300, 40 + name.length * 34) : Math.min(320, 60 + name.length * 15);
    g.save();
    g.fillStyle = "rgba(40,30,15,0.18)"; g.fillRect(x + 3, y + 4, sw, sh);
    g.fillStyle = "#fbf6e8"; g.fillRect(x, y, sw, sh);
    g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(x, y, sw, sh); g.lineWidth = 0.6; g.strokeRect(x + 4, y + 4, sw - 8, sh - 8);
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    if (cjk) {
      g.font = F("rm", 28);
      for (var i = 0; i < name.length; i++) g.fillText(name[i], x + sw / 2, y + 30 + i * 34);
    } else {
      g.save(); g.translate(x + sw / 2, y + sh / 2); g.rotate(Math.PI / 2); g.font = F("rm", 22);
      var fit = Math.min(1, (sh - 30) / Math.max(1, g.measureText(name).width)); g.scale(fit, 1); g.fillText(name, 0, 0); g.restore();
    }
    // red seal
    var sx = x + sw / 2 - 19, sy = y + sh + 12;
    g.fillStyle = red; g.globalAlpha = 0.85; g.fillRect(sx, sy, 38, 38); g.globalAlpha = 1;
    g.strokeStyle = "#fbf6e8"; g.lineWidth = 1.5; g.strokeRect(sx + 3, sy + 3, 32, 32);
    g.fillStyle = "#fbf6e8"; g.font = "15px 'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif CJK JP', serif";
    var sk = s.decorKind, cn = sk === "shanshui" || sk === "daedong";
    var seal = sk === "shanshui" ? ["\u8f3f", "\u5716"] : sk === "daedong" ? ["\u5927", "\u6771"] : sk === "ino" ? ["\u8f3f", "\u5730"] : ["\u5730", "\u56f3"];
    g.fillText(seal[0], sx + 19, sy + 11); g.fillText(seal[1], sx + 19, sy + 28);
    // scale in ri (and cho)
    var mpc = last.mPerCss;
    if (mpc > 0) {
      var ri = 3927 / mpc, unit = "Ri", n = 1;
      if (cn) { ri = 556 * 10 / mpc; unit = "Ten Li"; if (ri < 12) { ri = 556 * 100 / mpc; unit = "Hundred Li"; } if (ri > 150) { ri = 556 / mpc; unit = "Li"; } }
      else if (ri > 150) { ri = 109.09 * 6 / mpc; unit = "Six Ch\u014d"; }
      [1, 2, 3, 5, 10].forEach(function (v) { if (v * ri <= 150) n = v; });
      var bx = w - 40 - n * ri, by = sy + 64;
      for (var q = 0; q < n; q++) { g.fillStyle = q % 2 ? "#fbf6e8" : ink; g.fillRect(bx + q * ri, by, ri, 4); }
      g.strokeStyle = ink; g.lineWidth = 0.8; g.strokeRect(bx, by, n * ri, 4);
      g.fillStyle = ink; g.font = F("rm", 10); g.textAlign = "right"; g.fillText(n + " " + unit, w - 40, by + 14);
    }
    g.restore();
  }
  // Yu Ji Tu: the stele's title carved in a column, with the grid's measure beside it
  var CN = { 1: "\u4e00", 5: "\u4e94", 10: "\u5341", 50: "\u4e94\u5341", 100: "\u767e", 500: "\u4e94\u767e", 1000: "\u5343" };
  function yujiTitle(g, w, h, ink, red, last) {
    var x = w - 70, y = 84, f = "30px RSBrush, 'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif CJK JP', serif";
    g.save(); g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = f;
    "\u79b9\u8de1\u5716".split("").forEach(function (c, i) { g.fillText(c, x, y + i * 38); });
    g.font = "14px RSBrush, 'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif CJK JP', serif"; g.globalAlpha = 0.85;
    var note = "\u6bcf\u65b9\u6298\u5730" + (CN[last.li] || "\u767e") + "\u91cc";
    note.split("").forEach(function (c, i) { g.fillText(c, x - 34, y - 4 + i * 17); });
    // a collector's seal, red on the black
    var sx = x - 17, sy = y + 3 * 38 + 6;
    g.globalAlpha = 0.85; g.fillStyle = red; g.fillRect(sx, sy, 34, 34); g.globalAlpha = 1;
    g.strokeStyle = "#1c1c1a"; g.lineWidth = 1.3; g.strokeRect(sx + 3, sy + 3, 28, 28);
    g.fillStyle = "#1c1c1a"; g.font = "13px 'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif CJK JP', serif";
    g.fillText("\u91d1", sx + 10, sy + 10); g.fillText("\u77f3", sx + 10, sy + 24); g.fillText("\u62d3", sx + 24, sy + 10); g.fillText("\u672c", sx + 24, sy + 24);
    g.restore();
  }
  // Soviet General Staff sheet heading: secrecy, sheet number, name, scale
  // Modern survey sheets and street plans: a plain title block with a true scale
  function niceScale(mpc) {
    var ratio = mpc / 0.0002646, mag = Math.pow(10, Math.floor(Math.log10(ratio)));
    return [1, 2, 2.5, 5, 10].map(function (v) { return v * mag; }).reduce(function (a, b) { return Math.abs(b - ratio) < Math.abs(a - ratio) ? b : a; });
  }
  function sheetHeader(g, w, h, s, kind, ink, paperCol, red, last) {
    var t = last.title, name = t ? t.name : "", sans = "'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif";
    var serif = "'IM Fell English', 'RSFell', Georgia, serif", mpc = last.mPerCss;
    var bw = 260, bh = 112, x = w - bw - 36, y = 70, imperial = kind === "usgs" || kind === "ostown";
    g.save(); g.textBaseline = "alphabetic";
    function fitText(txt, font, cx, cy, maxW) {
      g.font = font; var f = Math.min(1, maxW / Math.max(1, g.measureText(txt).width));
      g.save(); g.translate(cx, cy); g.scale(f, 1); g.fillText(txt, 0, 0); g.restore();
    }
    function bar(bx, by, unitPx, n, label, two) {
      var seg = unitPx * n / 4;
      for (var q = 0; q < 4; q++) { g.fillStyle = q % 2 ? paperCol : ink; g.fillRect(bx + q * seg, by, seg, two ? 5 : 4); }
      g.strokeStyle = ink; g.lineWidth = 0.7; g.strokeRect(bx, by, unitPx * n, two ? 5 : 4);
      g.fillStyle = ink; g.font = "9px " + sans; g.textAlign = "center"; g.fillText(label, bx + unitPx * n / 2, by + 16);
    }
    function pick(unitPx, maxPx) { var n = 1; [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100].forEach(function (v) { if (v * unitPx <= maxPx) n = v; }); return n; }
    if (kind === "directory") {
      bh = 74; g.fillStyle = "#f6cf4d"; g.fillRect(x, y, bw, bh);
      g.strokeStyle = "#3c3c3c"; g.lineWidth = 2; g.strokeRect(x, y, bw, bh);
      g.fillStyle = "#3c3c3c"; g.fillRect(x, y, 64, bh);
      g.fillStyle = "#f6cf4d"; g.textAlign = "center"; g.font = "bold 10px " + sans; g.fillText("MAP", x + 32, y + 22);
      g.font = "bold 28px " + sans; g.fillText(String(last.page || 1), x + 32, y + 54);
      g.fillStyle = "#1e1e1e"; g.textAlign = "left";
      fitText(name.toUpperCase(), "bold 19px " + sans, x + 76, y + 30, bw - 88);
      if (mpc > 0) { var kmP = 1000 / mpc, nk = pick(kmP, 110); bar(x + 76, y + 44, kmP, nk, nk < 1 ? nk * 1000 + " metres" : nk + " km"); }
      g.restore(); return;
    }
    g.fillStyle = paperCol; g.globalAlpha = 0.97; g.fillRect(x, y, bw, bh); g.globalAlpha = 1;
    g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(x, y, bw, bh);
    g.fillStyle = ink; g.textAlign = "center";
    if (kind === "swiss") {
      g.fillStyle = red; g.fillRect(x + 10, y + 10, 18, 18); g.fillStyle = "#fff"; g.fillRect(x + 17, y + 13, 4, 12); g.fillRect(x + 13, y + 17, 12, 4);
      g.fillStyle = ink; g.textAlign = "left"; g.font = "9px " + sans; g.fillText("LANDESKARTE DER SCHWEIZ", x + 36, y + 18); g.fillText("CARTE NATIONALE DE LA SUISSE", x + 36, y + 28);
      g.textAlign = "center"; fitText(name, "bold 22px " + sans, x + bw / 2, y + 58, bw - 24);
    } else if (kind === "usgs") {
      g.textAlign = "center"; g.font = "bold 9px " + sans; g.fillText("UNITED STATES DEPARTMENT OF THE INTERIOR", x + bw / 2, y + 16);
      g.font = "9px " + sans; g.fillText("GEOLOGICAL SURVEY \u00b7 7.5 MINUTE SERIES (TOPOGRAPHIC)", x + bw / 2, y + 28);
      g.textAlign = "center"; fitText(name.toUpperCase() + " QUADRANGLE", "bold 17px " + sans, x + bw / 2, y + 56, bw - 20);
    } else {
      g.font = "italic 10px " + serif; g.fillText("Ordnance Survey", x + bw / 2, y + 20);
      fitText(name.toUpperCase(), "22px " + serif, x + bw / 2, y + 50, bw - 24);
      g.font = "italic 10px " + serif; g.fillText(last.sheet ? "Sheet " + last.sheet : "", x + bw / 2, y + 64);
    }
    if (mpc > 0) {
      g.fillStyle = ink; g.textAlign = "center"; g.font = (kind === "ostown" ? "italic 10px " + serif : "10px " + sans);
      g.fillText("Scale 1:" + Math.round(niceScale(mpc)).toLocaleString("en-GB"), x + bw / 2, y + 76);
      if (imperial) {
        var miP = 1609.34 / mpc, nm = pick(miP, 180); bar(x + bw / 2 - nm * miP / 2, y + 84, miP, nm, nm + (nm === 1 ? " mile" : " miles"));
      } else {
        var kP = 1000 / mpc, nk2 = pick(kP, 180); bar(x + bw / 2 - nk2 * kP / 2, y + 84, kP, nk2, nk2 < 1 ? nk2 * 1000 + " m" : nk2 + " km");
      }
    }
    g.restore();
  }
  function sovHeader(g, w, h, s, ink, paperCol, red, last, F) {
    var t = last.title, name = t ? t.name : "", sans = "'Arial Narrow', 'PT Sans Narrow', 'Liberation Sans Narrow', Arial, 'DejaVu Sans', sans-serif";
    var bw = 250, bh = 118, x = w - bw - 36, y = 70;
    g.save();
    g.fillStyle = paperCol; g.globalAlpha = 0.97; g.fillRect(x, y, bw, bh); g.globalAlpha = 1;
    g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(x, y, bw, bh);
    g.textBaseline = "alphabetic"; g.fillStyle = red; g.textAlign = "right"; g.font = "bold 11px " + sans;
    g.fillText("\u0421\u0415\u041a\u0420\u0415\u0422\u041d\u041e", x + bw - 10, y + 18);
    g.fillStyle = ink; g.textAlign = "left"; g.font = "10px " + sans;
    g.fillText("\u0413\u0415\u041d\u0415\u0420\u0410\u041b\u042c\u041d\u042b\u0419 \u0428\u0422\u0410\u0411", x + 10, y + 18);
    g.textAlign = "center"; g.font = "bold 24px " + sans; g.fillText(last.sheet || "", x + bw / 2, y + 48);
    g.font = "bold 17px " + sans;
    var fit = Math.min(1, (bw - 24) / Math.max(1, g.measureText(name.toUpperCase()).width));
    g.save(); g.translate(x + bw / 2, y + 70); g.scale(fit, 1); g.fillText(name.toUpperCase(), 0, 0); g.restore();
    var mpc = last.mPerCss;
    if (mpc > 0) {
      var ratio = mpc / 0.0002646, mag = Math.pow(10, Math.floor(Math.log10(ratio))), nice = [1, 2, 2.5, 5, 10].map(function (v) { return v * mag; }).reduce(function (a, b) { return Math.abs(b - ratio) < Math.abs(a - ratio) ? b : a; });
      g.font = "11px " + sans; g.fillText("\u041c\u0430\u0441\u0448\u0442\u0430\u0431 1:" + Math.round(nice).toLocaleString("ru-RU"), x + bw / 2, y + 88);
      var km = 1000 / mpc, n = 1;
      [1, 2, 5, 10, 20, 50, 100].forEach(function (v) { if (v * km <= 160) n = v; });
      var seg = n * km / 4, bx = x + bw / 2 - n * km / 2, by = y + 96;
      for (var q = 0; q < 4; q++) { g.fillStyle = q % 2 ? paperCol : ink; g.fillRect(bx + q * seg, by, seg, 4); }
      g.strokeStyle = ink; g.lineWidth = 0.7; g.strokeRect(bx, by, n * km, 4);
      g.fillStyle = ink; g.font = "9px " + sans; g.fillText(n + " \u043a\u043c", x + bw / 2, by + 15);
    }
    g.restore();
  }
  // Sanborn: title block with the colour key (tinted by height, not material, and it says so)
  function sanbornHeader(g, w, h, ink, paperCol, last, F) {
    var t = last.title, name = (t ? t.name : "This District").toUpperCase(), bw = 270, bh = 150, x = w - bw - 36, y = 70;
    g.save(); g.fillStyle = paperCol; g.globalAlpha = 0.97; g.fillRect(x, y, bw, bh); g.globalAlpha = 1;
    g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(x, y, bw, bh); g.lineWidth = 0.6; g.strokeRect(x + 4, y + 4, bw - 8, bh - 8);
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = "bold 10px Georgia, serif"; g.fillText("INSURANCE MAPS OF", x + bw / 2, y + 24);
    g.font = "bold 20px Georgia, serif";
    var fit = Math.min(1, (bw - 24) / Math.max(1, g.measureText(name).width));
    g.save(); g.translate(x + bw / 2, y + 48); g.scale(fit, 1); g.fillText(name, 0, 0); g.restore();
    var keys = [["#f1d36b", "Low: up to 8 m"], ["#e79a9a", "Middle: 8 to 25 m"], ["#8fb0d6", "Tall: over 25 m"]];
    g.textAlign = "left"; g.font = "10px Georgia, serif";
    keys.forEach(function (kv, i) {
      var yy = y + 66 + i * 17; g.fillStyle = kv[0]; g.fillRect(x + 22, yy, 22, 11); g.strokeStyle = ink; g.lineWidth = 0.7; g.strokeRect(x + 22, yy, 22, 11);
      g.fillStyle = ink; g.fillText(kv[1], x + 52, yy + 9.5);
    });
    g.font = "italic 9px Georgia, serif"; g.fillText("Tinted by building height from OpenStreetMap,", x + 22, y + 128); g.fillText("not by material. Figures give storeys.", x + 22, y + 140);
    g.restore();
  }
  // WWII silk escape map: a plain printed sheet heading
  function silkHeader(g, w, h, ink, paperCol, red, last) {
    var t = last.title, name = (t ? t.name : "").toUpperCase(), bw = 230, bh = 84, x = w - bw - 36, y = 70;
    g.save(); g.fillStyle = paperCol; g.globalAlpha = 0.9; g.fillRect(x, y, bw, bh); g.globalAlpha = 1;
    g.strokeStyle = ink; g.lineWidth = 1; g.strokeRect(x, y, bw, bh);
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = "bold 10px Arial, sans-serif"; g.fillText("SHEET " + (last.sheet ? last.sheet.split("-")[0] : "A"), x + bw / 2, y + 18);
    g.font = "bold 18px Arial, sans-serif";
    var fit = Math.min(1, (bw - 20) / Math.max(1, g.measureText(name).width));
    g.save(); g.translate(x + bw / 2, y + 42); g.scale(fit, 1); g.fillText(name, 0, 0); g.restore();
    var mpc = last.mPerCss;
    if (mpc > 0) {
      var ratio = mpc / 0.0002646, mag = Math.pow(10, Math.floor(Math.log10(ratio))), nice = [1, 2, 2.5, 5, 10].map(function (v) { return v * mag; }).reduce(function (a, b) { return Math.abs(b - ratio) < Math.abs(a - ratio) ? b : a; });
      g.font = "10px Arial, sans-serif"; g.fillText("Scale 1:" + Math.round(nice).toLocaleString("en-GB") + "  \u00b7  Heights in metres", x + bw / 2, y + 62);
    }
    g.fillStyle = red; g.font = "bold 8px Arial, sans-serif"; g.fillText("PRINTED ON SILK", x + bw / 2, y + 76);
    g.restore();
  }
  function chartRose(g, x, y, R, ink, paperCol) {
    g.save(); g.translate(x, y); g.strokeStyle = ink; g.fillStyle = ink;
    g.globalAlpha = 0.9; g.fillStyle = rgba(paperCol, 0.85); g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.fillStyle = ink;
    g.lineWidth = 1; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R - 9, 0, 7); g.stroke();
    for (var d = 0; d < 360; d += 2) {
      var a = (d - 90) * Math.PI / 180, l = d % 10 === 0 ? 7 : 3.5;
      g.lineWidth = d % 10 === 0 ? 0.8 : 0.5; g.beginPath(); g.moveTo(Math.cos(a) * (R - 9), Math.sin(a) * (R - 9)); g.lineTo(Math.cos(a) * (R - 9 + l), Math.sin(a) * (R - 9 + l)); g.stroke();
    }
    g.font = "7px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    for (d = 0; d < 360; d += 30) { var a2 = (d - 90) * Math.PI / 180; g.fillText(String(d), Math.cos(a2) * (R + 8), Math.sin(a2) * (R + 8)); }
    // magnetic ring, rotated by a westerly variation
    g.rotate(-12 * Math.PI / 180);
    g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, R * 0.62, 0, 7); g.stroke();
    for (var p = 0; p < 32; p++) {
      var b = p / 32 * 6.2832 - Math.PI / 2, len = p % 8 === 0 ? R * 0.6 : p % 4 === 0 ? R * 0.45 : R * 0.3, wd = p % 8 === 0 ? 4 : 2.2;
      var c = Math.cos(b), s2 = Math.sin(b);
      g.beginPath(); g.moveTo(c * len, s2 * len); g.lineTo(-s2 * wd, c * wd); g.lineTo(s2 * wd, -c * wd); g.closePath();
      g.fillStyle = p % 2 ? paperCol : ink; g.fill(); g.lineWidth = 0.5; g.stroke();
    }
    g.fillStyle = ink; g.font = "italic 8px Georgia, serif"; g.fillText("Var. 12\u00b0 W", 0, R * 0.78);
    g.restore();
  }
  function northArrow(g, x, y, R, ink, paperCol) {
    g.save(); g.translate(x, y); g.strokeStyle = ink; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, R); g.lineTo(0, -R); g.stroke();
    g.beginPath(); g.moveTo(0, -R); g.lineTo(-R * 0.22, -R * 0.45); g.lineTo(0, -R * 0.58); g.closePath(); g.fillStyle = ink; g.fill();
    g.beginPath(); g.moveTo(0, -R); g.lineTo(R * 0.22, -R * 0.45); g.lineTo(0, -R * 0.58); g.closePath(); g.fillStyle = paperCol; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-R * 0.35, R * 0.15); g.lineTo(R * 0.35, R * 0.15); g.stroke();
    g.fillStyle = ink; g.font = "italic 600 15px Georgia, serif"; g.textAlign = "center"; g.fillText("N", 0, -R - 8);
    g.restore();
  }
  function compass(g, x, y, R, ink, paperCol, red, withN) {
    g.save(); g.translate(x, y); g.strokeStyle = ink; g.lineJoin = "round";
    g.fillStyle = paperCol; g.beginPath(); g.arc(0, 0, R * 0.62, 0, 7); g.fill();
    g.beginPath(); g.arc(0, 0, R * 0.62, 0, 7); g.lineWidth = Math.max(0.8, R / 46); g.stroke();
    g.beginPath(); g.arc(0, 0, R * 0.56, 0, 7); g.lineWidth = Math.max(0.5, R / 80); g.stroke();
    for (var i = 0; i < 32; i++) { var a = i / 32 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56); g.lineTo(Math.cos(a) * R * (i % 4 ? 0.6 : 0.66), Math.sin(a) * R * (i % 4 ? 0.6 : 0.66)); g.lineWidth = Math.max(0.4, R / 80); g.stroke(); }
    function point(a, len, wid, col) {
      var c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(c * len, s * len); g.lineTo(px * wid, py * wid); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = Math.max(0.5, R / 60); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(c * len, s * len); g.lineTo(-px * wid, -py * wid); g.closePath(); g.fillStyle = paperCol; g.fill(); g.stroke();
    }
    for (i = 0; i < 4; i++) point(i * 1.5708 + 0.7854, R * 0.5, R * 0.09, red || ink);
    for (i = 0; i < 4; i++) point(i * 1.5708 - 1.5708, R, R * 0.13, ink);
    g.beginPath(); g.arc(0, 0, R * 0.06, 0, 7); g.fillStyle = paperCol; g.fill(); g.stroke();
    if (withN) {
      g.fillStyle = ink; g.font = "italic 600 " + Math.round(R * 0.36) + "px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.fillText("N", 0, -R * 1.06);
    } else {
      // a small fleur at north instead of a letter
      g.beginPath(); g.moveTo(0, -R * 1.05); g.quadraticCurveTo(R * 0.08, -R * 0.95, 0, -R * 0.88); g.quadraticCurveTo(-R * 0.08, -R * 0.95, 0, -R * 1.05);
      g.fillStyle = ink; g.fill();
    }
    g.restore();
  }


  // ---- Hiking trails (OpenStreetMap via OpenFreeMap), drawn in the style's own ink ----
  var VT = { store: new Map(), asked: new Set(), fetch: null, done: null, timer: 0 };
  var DP = { store: new Map(), asked: new Set(), fetch: null };
  function depthSource(fetchFn) { DP.fetch = fetchFn; }
  function depthTile(z, x, y) {
    var k = z + "/" + x + "/" + y, d = DP.store.get(k);
    if (d) return d;
    if (!DP.asked.has(k) && DP.fetch) {
      DP.asked.add(k);
      DP.fetch(z, x, y).then(function (data) {
        DP.store.set(k, data);
        if (DP.store.size > 300) DP.store.delete(DP.store.keys().next().value);
        clearTimeout(VT.timer); VT.timer = setTimeout(function () { VT.done && VT.done(); }, 150);
      }, function () { DP.asked.delete(k); });
    }
    return null;
  }
  function trailSource(fetchFn, onArrive) { VT.fetch = fetchFn; VT.done = onArrive; }
  var TRAIL_INK = {
    cyanotype: "#f4f8fb", moonlit: "#e9e4d2", penink: "#2a1d14", inkwash: "#1d1b19", pencil: "#4a4a4a",
    riso: "#e0457b", linocut: "#3b2a1e", snowfield: "#9d2a2a", redcentre: "#5a1f12", fantasy: null
  };
  function trailTile(z, x, y) {
    var k = z + "/" + x + "/" + y, d = VT.store.get(k);
    if (d) return d;
    if (!VT.asked.has(k) && VT.fetch) {
      VT.asked.add(k);
      VT.fetch(z, x, y).then(function (data) {
        VT.store.set(k, data || { ext: 4096, lines: [] });
        if (VT.store.size > 400) VT.store.delete(VT.store.keys().next().value);
        clearTimeout(VT.timer); VT.timer = setTimeout(function () { VT.done && VT.done(); }, 120);
      }, function () { VT.asked.delete(k); });
    }
    return null;
  }
  function trails(g, info, s) {
    var vz = info.vz || 0;
    if (vz < 12.5) return;
    var zt = Math.min(14, Math.floor(vz)), f = Math.pow(2, zt - info.tz), n = Math.pow(2, zt);
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var tx0 = Math.floor(a0[0] * f / 256), tx1 = Math.floor(a1[0] * f / 256);
    var ty0 = Math.max(0, Math.floor(a0[1] * f / 256)), ty1 = Math.min(n - 1, Math.floor(a1[1] * f / 256));
    if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 80) return;   // far too wide a view for trail detail
    // world (at the relief's zoom) -> canvas is a plain scale and shift
    var o = info.fromWorld(0, 0), q = info.fromWorld(256, 256), sx = (q[0] - o[0]) / 256, sy = (q[1] - o[1]) / 256;
    var k = info.scale, fantasy = s.decor === "fantasy";
    var ink = fantasy ? (s.decorInk || "#3a2a1c") : (s.trailColor || TRAIL_INK[s.styleId] || "#a3271b");
    var halo = s.decorPaper || s.neutralColor || "#f4ecd8";
    var w = (vz >= 15 ? 1.9 : vz >= 14 ? 1.6 : 1.35) * k, alpha = Math.min(1, 0.55 + (vz - 12.5) * 0.45);
    var batches = { 1: [], 2: [], 3: [] };
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var d = trailTile(zt, ((tx % n) + n) % n, ty);
      if (!d) continue;
      var span = 256 / f / d.ext, bx = tx * 256 / f, by = ty * 256 / f;
      for (var i = 0; i < d.lines.length; i++) {
        var L = d.lines[i], pts = new Array(L.length - 1);
        for (var j = 1; j < L.length; j += 2) {
          pts[j - 1] = o[0] + (bx + L[j] * span) * sx;
          pts[j] = o[1] + (by + L[j + 1] * span) * sy;
        }
        batches[L[0]].push(pts);
      }
    }
    function path(list) {
      g.beginPath();
      for (var i = 0; i < list.length; i++) {
        var p = list[i]; g.moveTo(p[0], p[1]);
        for (var j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
      }
    }
    g.save(); g.lineJoin = "round"; g.globalAlpha = alpha;
    // a faint paper-coloured casing lifts the line off dark slopes
    g.lineCap = "round"; g.setLineDash([]); g.strokeStyle = halo; g.globalAlpha = alpha * 0.45;
    path(batches[1].concat(batches[2])); g.lineWidth = w * 2.6; g.stroke();
    g.globalAlpha = alpha; g.strokeStyle = ink;
    if (fantasy) {                                  // dotted route, as on an old explorer's chart
      g.lineCap = "round"; g.setLineDash([0.1 * k, 3.4 * k]);
      path(batches[1]); g.lineWidth = w * 1.25; g.stroke();
      g.setLineDash([0.1 * k, 2.0 * k]); path(batches[2]); g.stroke();
      g.globalAlpha = alpha * 0.6; g.setLineDash([3 * k, 3 * k]); g.lineCap = "butt"; path(batches[3]); g.lineWidth = w * 0.8; g.stroke();
    } else {
      g.lineCap = "butt"; g.setLineDash([5 * k, 3.2 * k]);
      path(batches[1]); g.lineWidth = w; g.stroke();
      g.setLineDash([1.2 * k, 1.2 * k]); path(batches[2]); g.lineWidth = w * 1.8; g.stroke();
      g.globalAlpha = alpha * 0.7; g.setLineDash([9 * k, 4 * k]); path(batches[3]); g.lineWidth = w * 0.75; g.stroke();
    }
    g.restore();
  }

  if (typeof RSEngrave !== "undefined") RSEngrave.init({ hash: hash, rng: rng, rgba: rgba, hexRgb: hexRgb, vtTile: function (z, x, y) { return trailTile(z, x, y); }, depthTile: depthTile });

  function draw(g, info, s) {
    var t0 = performance.now();
    if (s.decor === "fantasy") fantasy(g, info, s);
    var t1 = performance.now();
    if (s.trails === "on") trails(g, info, s);
    var t2 = performance.now();
    if (s.paperWear) wear(g, info, s);
    if (typeof RSEngrave !== "undefined") RSEngrave.last.msDecor = "fantasy " + Math.round(t1 - t0) + " · trails " + Math.round(t2 - t1) + " · wear " + Math.round(performance.now() - t2);
  }
  function wanted(s) { return s.decor === "fantasy" || (s.paperWear || 0) > 0 || s.trails === "on"; }

  return { draw: draw, frame: frame, wanted: wanted, loadSprites: loadSprites, trailSource: trailSource, depthSource: depthSource,
    sprites: function () { return SPRITES; }, setSprites: function (l) { SPRITES = l; spritesReady = true; }, vtTile: trailTile, depthTile: depthTile };
})();
