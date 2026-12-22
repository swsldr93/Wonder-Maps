// Wonder Maps — hand-drawn decorations and paper wear.
// Map decorations are drawn once per redraw (never per frame) on a canvas that pans with the
// map. Placement is seeded from world position: the same spot always gets the same mountain,
// creature or stain, so nothing reshuffles while you move around.
// The fantasy look borrows the visual language of old Scandinavian sea charts (Olaus Magnus's
// Carta Marina, the Skalholt map): hatched seas, rhumb lines from wind roses, hand-coloured
// coasts, shaded hummock mountains, a ruled border, ink sunk into mottled vellum.
var RSDecor = (function () {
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
    var c = document.createElement("canvas"); c.width = c.height = 256;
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
    var c = document.createElement("canvas"); c.width = nw; c.height = nh;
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
    mottle(g, info, 520, 0.22 * strength, 10, "#8a5f2a");
    mottle(g, info, 260, 0.30 * strength, 11, "#6e4a22");
    mottle(g, info, 70, 0.16 * strength, 12, "#7a5328");
    mottle(g, info, 22, 0.08 * strength, 13, "#6a4520");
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
    for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) E[j * gw + i] = info.elevPx(i * cs, j * cs);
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
    return { cs: cs, gw: gw, gh: gh, sea: sea, anySea: anySea, anyLand: anyLand,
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
    var c = document.createElement("canvas"); c.width = cg.gw; c.height = cg.gh;
    var x = c.getContext("2d"), img = x.createImageData(cg.gw, cg.gh), d = img.data, L = hexRgb(landCol), S = hexRgb(seaCol);
    for (var q = 0; q < cg.sea.length; q++) {
      var o = q * 4;
      if (cg.sea[q]) { var ds = cg.Dsea[q]; if (ds < 7) { d[o] = S[0]; d[o + 1] = S[1]; d[o + 2] = S[2]; d[o + 3] = Math.round(255 * 0.30 * Math.pow(1 - ds / 7, 1.4)); } }
      else { var dl = cg.Dland[q]; if (dl < 6) { d[o] = L[0]; d[o + 1] = L[1]; d[o + 2] = L[2]; d[o + 3] = Math.round(255 * 0.42 * Math.pow(1 - dl / 6, 1.2)); } }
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
    var names = ["serpent", "maned", "ziphius", "swine", "swallow"], left = names.length;
    names.forEach(function (n) {
      var im = new Image();
      im.onload = im.onerror = function () { if (im.naturalWidth) SPRITES.push({ name: n, img: im }); if (!--left) { spritesReady = true; if (done) done(); } };
      im.src = urlFor("img/creatures/" + n + ".png");
    });
  }

  function fantasy(g, info, s) {
    var k = info.scale, ink = s.decorInk || "#3a2a1c", paperCol = s.decorPaper || s.neutralColor || "#efe2c4";
    var wash = rgba(s.decorWash || "#8a6234", 0.22);
    var tz = info.tz, mpp = info.mPerTilePx;
    g.save();
    g.lineCap = "round"; g.lineJoin = "round";
    paper(g, info, s, 0.8 + (s.paperWear || 0) * 0.07);
    var cg = coastGrid(info);
    coastWash(g, info, cg, s.decorCoast || "#7f9a4f", s.decorSea || "#5f9493");
    seaHatch(g, info, cg, k, ink);
    waterLines(g, cg, k, ink);

    // ---- mountains along the real ridgelines ----
    // Sample a world-fixed grid ~15 screen px apart. A sample becomes a peak if it rises well
    // above the low ground within ~3 cells AND is the highest of its neighbours, so peaks land
    // on summits and ridge crests and chain along ranges; lesser rises become foothills.
    var cellCss = 14, cell = cellCss * info.tilePxPerCss;
    var mPerCss = info.tilePxPerCss * mpp, zoomIn = Math.max(0, Math.min(1, (15.5 - tz) / 3.5));
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var cx0 = Math.floor(a0[0] / cell) - 2, cx1 = Math.ceil(a1[0] / cell) + 2, cy0 = Math.floor(a0[1] / cell) - 2, cy1 = Math.ceil(a1[1] / cell) + 4;
    var nx = cx1 - cx0 + 1, ny = cy1 - cy0 + 1, glyphs = [];
    if (zoomIn > 0 && nx * ny < 40000) {
      var E = new Float32Array(nx * ny), PX = new Float32Array(nx * ny), PY = new Float32Array(nx * ny);
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
        var cx = cx0 + i, cy = cy0 + j, q = j * nx + i;
        var p = info.fromWorld((cx + 0.2 + hash(cx, cy, tz * 7 + 1) * 0.6) * cell, (cy + 0.2 + hash(cx, cy, tz * 7 + 2) * 0.6) * cell);
        PX[q] = p[0]; PY[q] = p[1]; E[q] = info.elevPx(p[0], p[1]);
      }
      var need = Math.max(60, Math.min(350, 0.05 * mPerCss * 24 * 3));
      for (j = 2; j < ny - 2; j++) for (i = 2; i < nx - 2; i++) {
        q = j * nx + i; var e = E[q];
        if (!(e > 0.5)) continue;
        var mn = e, mx = e;
        for (var dj = -3; dj <= 3; dj++) for (var di = -3; di <= 3; di++) {
          var jj = j + dj, ii = i + di; if (jj < 0 || ii < 0 || jj >= ny || ii >= nx) continue;
          var v = E[jj * nx + ii]; if (v !== v) continue;
          if (v < mn) mn = v; if (v > mx) mx = v;
        }
        // "top": how near this spot is to the local crest (1 = the highest point around)
        var sc = (e - mn) / need, top = (e - mn) / Math.max(1, mx - mn), hh = hash(cx0 + i, cy0 + j, tz * 7 + 3);
        if (hh > zoomIn) continue;
        if (sc > 1.6 && top > 0.66 && hh < zoomIn * 0.7) glyphs.push({ x: PX[q], y: PY[q], m: true, sz: Math.min(2.2, 0.6 + sc * 0.16 + top * 0.4), h: hash(cx0 + i, cy0 + j, 77), rel: Math.max(0, Math.min(1, (e - info.lo) / Math.max(50, info.hi - info.lo))) });
        else if (sc > 0.8 && top > 0.5 && hh < 0.45) glyphs.push({ x: PX[q], y: PY[q], m: false, sz: Math.min(1.2, 0.6 + sc * 0.2), h: hash(cx0 + i, cy0 + j, 78) });
      }
    }
    glyphs.sort(function (a, b) { return a.y - b.y; });
    glyphs.forEach(function (gl) {
      var r = rng(gl.h);
      if (gl.m) mountain(g, r, gl.x, gl.y + 10 * k, (16 + 20 * gl.sz) * k, (20 + 15 * gl.sz) * k, k, ink, paperCol, wash, gl.rel, Math.max(0, 1 - gl.sz / 1.4) * 0.8);
      else hill(g, r, gl.x, gl.y + 4 * k, (3.5 + 3 * gl.sz) * k, (14 + 8 * gl.sz) * k, k, ink, paperCol, wash);
    });

    // ---- sea creatures: few, in open water only (world cells ~650 px apart) ----
    if (spritesReady && SPRITES.length) {
      var big = 650 * info.tilePxPerCss;
      var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
      for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
        if (hash(bx, by, tz * 13 + 5) > 0.55) continue;
        var q2 = info.fromWorld((bx + 0.2 + hash(bx, by, tz * 13 + 6) * 0.6) * big, (by + 0.2 + hash(bx, by, tz * 13 + 7) * 0.6) * big);
        var sp = SPRITES[Math.floor(hash(bx, by, 99) * SPRITES.length)];
        var sw = (110 + hash(bx, by, 97) * 40) * k, sh = sw * sp.img.naturalHeight / sp.img.naturalWidth;
        var clear = seaDist(cg, q2[0], q2[1]) >= 0;
        for (var t2 = 0; t2 < 16 && clear; t2++) {
          var ang = t2 * 0.3927;
          if (seaDist(cg, q2[0] + Math.cos(ang) * sw * 0.65, q2[1] + Math.sin(ang) * sh * 0.75) < 0) clear = false;
        }
        if (!clear) continue;
        g.save(); g.translate(q2[0], q2[1]);
        if (hash(bx, by, 98) < 0.5) g.scale(-1, 1);
        g.globalAlpha = 0.95;
        g.drawImage(sp.img, -sw / 2, -sh / 2, sw, sh);
        g.restore();
      }
    }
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
    if (lv) { g.fillStyle = "rgba(196,150,80," + Math.min(0.2, lv * 0.017) + ")"; g.fillRect(0, 0, w, h); }
    // edge darkening, like old paper (more with age)
    var age = fantasyOn ? 0.18 + lv * 0.035 : lv * 0.05;
    if (age > 0) {
      var gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.6);
      gr.addColorStop(0, "rgba(120,80,40,0)"); gr.addColorStop(0.7, "rgba(120,80,40," + (age * 0.35) + ")"); gr.addColorStop(1, "rgba(95,60,25," + Math.min(0.6, age) + ")");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    // ruled border with a graduated band, as on old charts
    if (fantasyOn) {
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
      // one compass rose, with faint rhumb lines running out from it across the chart
      var cx = w - 95, cy = h - 250, L = Math.hypot(w, h);
      g.save(); g.lineWidth = 0.6;
      for (var ri = 0; ri < 32; ri++) {
        var an = ri / 32 * 6.2832;
        g.strokeStyle = ri % 4 === 0 ? ink : (ri % 2 === 0 ? (s.decorRed || "#9b3a26") : "#3f6b4c");
        g.globalAlpha = ri % 4 === 0 ? 0.2 : 0.14;
        g.beginPath(); g.moveTo(cx + Math.cos(an) * 30, cy + Math.sin(an) * 30); g.lineTo(cx + Math.cos(an) * L, cy + Math.sin(an) * L); g.stroke();
      }
      g.restore();
      compass(g, cx, cy, 46, ink, paperCol, s.decorRed || "#9b3a26", true);
    }
    return true;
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

  function draw(g, info, s) {
    if (s.decor === "fantasy") fantasy(g, info, s);
    if (s.trails === "on") trails(g, info, s);
    if (s.paperWear) wear(g, info, s);
  }
  function wanted(s) { return s.decor === "fantasy" || (s.paperWear || 0) > 0 || s.trails === "on"; }

  return { draw: draw, frame: frame, wanted: wanted, loadSprites: loadSprites, trailSource: trailSource };
})();
