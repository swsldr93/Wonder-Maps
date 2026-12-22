// Relief Studio — hand-drawn decorations and paper wear.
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
    mottle(g, info, 260, 0.30 * strength, 11, "#6e4a22");
    mottle(g, info, 70, 0.16 * strength, 12, "#7a5328");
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
  function peakPath(r, x, y, h, w) {
    var ax = x + wob(r, w * 0.08), ay = y - h;
    var lx = x - w * (0.48 + r() * 0.1), rx = x + w * (0.48 + r() * 0.12);
    // left ridge with a shoulder, right ridge with a notch
    var l1 = [lx + (ax - lx) * 0.45 + wob(r, w * 0.04), y - h * (0.42 + r() * 0.12)];
    var l2 = [lx + (ax - lx) * 0.8, y - h * (0.82 + r() * 0.06)];
    var r1 = [ax + (rx - ax) * 0.22, y - h * (0.8 + r() * 0.05)];
    var r2 = [ax + (rx - ax) * 0.34, y - h * (0.84 + r() * 0.06)];
    var r3 = [ax + (rx - ax) * 0.62, y - h * (0.42 + r() * 0.12)];
    return { L: [[lx, y], l1, l2, [ax, ay]], R: [[ax, ay], r1, r2, r3, [rx, y]], ax: ax, ay: ay, lx: lx, rx: rx };
  }
  function polyPath(g, pts) { g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  function mountain(g, r, x, y, h, w, k, ink, paperCol, wash) {
    var P = peakPath(r, x, y, h, w);
    // body in paper colour hides peaks behind
    g.beginPath(); polyPath(g, P.L.concat(P.R.slice(1))); g.closePath(); g.fillStyle = paperCol; g.fill();
    // shadow face: wash, then hatching parallel to the left ridge, running down the slope
    var face = [[P.ax, P.ay]].concat(P.R.slice(1)).concat([[x + w * 0.04, y]]);
    g.beginPath(); polyPath(g, face); g.closePath(); g.fillStyle = wash; g.fill();
    g.save(); g.beginPath(); polyPath(g, face); g.closePath(); g.clip();
    g.strokeStyle = ink; g.lineWidth = 0.7 * k; g.globalAlpha = 0.85;
    var dx = P.ax - P.lx, dy = P.ay - y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    var step = Math.max(1.6 * k, w / 11);
    g.beginPath();
    for (var t = P.ax - w * 0.1; t < P.rx + w * 0.5; t += step) {
      var x0 = t + wob(r, 0.3 * k), y0 = P.ay - 2 * k;
      g.moveTo(x0, y0); g.lineTo(x0 - ux * h * 1.6, y0 - uy * h * 1.6);
    }
    g.stroke(); g.restore();
    // a few short strokes on the lit face, near the ridge
    g.strokeStyle = ink; g.globalAlpha = 0.6; g.lineWidth = 0.6 * k;
    for (var j = 0; j < 2; j++) { var f = 0.35 + j * 0.25, px = P.lx + (P.ax - P.lx) * f, py = y + (P.ay - y) * f; inkLine(g, r, [[px + 1.5 * k, py + 1 * k], [px + 1.5 * k + w * 0.06, py + h * 0.22]], 0.6 * k, 0.3 * k); }
    g.globalAlpha = 1;
    // outline: heavier on the shadow side
    inkLine(g, r, P.L, 1.25 * k, 0.35 * k);
    inkLine(g, r, P.R, 1.55 * k, 0.35 * k);
    // the ridge line dropping from the summit into the face
    inkLine(g, r, [[P.ax, P.ay + 1 * k], [P.ax + w * 0.05, P.ay + h * 0.45], [x + w * 0.04, y - h * 0.05]], 0.9 * k, 0.4 * k);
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
        if (sc > 1.5 && top > 0.6) glyphs.push({ x: PX[q], y: PY[q], m: true, sz: Math.min(1.8, 0.5 + sc * 0.12 + top * 0.3), h: hash(cx0 + i, cy0 + j, 77) });
        else if (sc > 0.8 && top > 0.5 && hh < 0.45) glyphs.push({ x: PX[q], y: PY[q], m: false, sz: Math.min(1.2, 0.6 + sc * 0.2), h: hash(cx0 + i, cy0 + j, 78) });
      }
    }
    glyphs.sort(function (a, b) { return a.y - b.y; });
    glyphs.forEach(function (gl) {
      var r = rng(gl.h);
      if (gl.m) mountain(g, r, gl.x, gl.y + 8 * k, (14 + 16 * gl.sz) * k, (18 + 13 * gl.sz) * k, k, ink, paperCol, wash);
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
  function burn(g, r, x, y, rad, k, hole) {
    var n = edgeNoise(Math.floor(r() * 1e6)), pts = [], m = 64;
    for (var i = 0; i < m; i++) { var a = i / m * 6.2832, rr = rad * (0.85 + 0.35 * n(i * 9)); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9]); }
    // scorch spreading out, darkening to char at the edge
    var gr = g.createRadialGradient(x, y, rad * 0.5, x, y, rad * 2.4);
    gr.addColorStop(0, "rgba(60,30,10,0.75)"); gr.addColorStop(0.4, "rgba(110,60,22,0.4)"); gr.addColorStop(1, "rgba(150,100,50,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 2.4, 0, 7); g.fill();
    g.beginPath(); tracePts(g, pts);
    if (hole) { g.fillStyle = deskPattern(g); g.fill(); }
    else { g.fillStyle = "rgba(30,15,6,0.55)"; g.fill(); }
    g.strokeStyle = "rgba(70,35,12,0.6)"; g.lineWidth = 6 * k; g.stroke();
    g.strokeStyle = "rgba(20,10,4,0.9)"; g.lineWidth = 2.2 * k; g.stroke();
  }

  function wear(g, info, s) {
    var lv = Math.max(0, Math.min(11, s.paperWear || 0));
    if (!lv) return;
    var k = info.scale, tz = info.tz, ink = s.decorInk || "#2b2118";
    if (s.decor !== "fantasy") paper(g, info, s, lv * 0.09); // aged, blotchy paper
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
      if (lv >= 10 && r() < (lv === 11 ? 0.45 : 0.2)) { p = at(); burn(g, r, p[0], p[1], (10 + r() * 16) * k, k, lv === 11 && r() < 0.6); }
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
  // Outline of the sheet, inset from the screen edge by a fractal amount; perimeter walked clockwise.
  function sheetOutline(w, h, depth, rough, seed, bites) {
    var n = edgeNoise(seed), pts = [], per = 2 * (w + h), step = 2;
    for (var u = 0; u < per; u += step) {
      var x, y, nx, ny;
      if (u < w) { x = u; y = 0; nx = 0; ny = 1; }
      else if (u < w + h) { x = w; y = u - w; nx = -1; ny = 0; }
      else if (u < 2 * w + h) { x = w - (u - w - h); y = h; nx = 0; ny = -1; }
      else { x = 0; y = h - (u - 2 * w - h); nx = 1; ny = 0; }
      var d = depth * (1 + 0.55 * n(u) * rough);
      bites.forEach(function (bt) { var t = (u - bt[0]) / bt[1]; if (Math.abs(t) < 3) d += bt[2] * Math.exp(-t * t) * (0.8 + 0.4 * n(u * 3 + 999)); });
      pts.push([x + nx * Math.max(1, d), y + ny * Math.max(1, d)]);
    }
    return pts;
  }
  function tracePts(g, pts) { g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  var deskCache = null;
  function deskPattern(g) {
    if (!deskCache) {
      var c = document.createElement("canvas"); c.width = 512; c.height = 512;
      var x = c.getContext("2d"), r = rng(0.913);
      x.fillStyle = "#2a1d13"; x.fillRect(0, 0, 512, 512);
      for (var i = 0; i < 140; i++) {
        var y0 = r() * 512, a = 0.04 + r() * 0.1;
        x.strokeStyle = r() < 0.5 ? "rgba(0,0,0," + a + ")" : "rgba(120,80,45," + a + ")"; x.lineWidth = 0.6 + r() * 2.5;
        x.beginPath(); x.moveTo(0, y0);
        for (var t = 0; t <= 512; t += 32) x.lineTo(t, y0 + Math.sin(t * 0.01 + i) * 6 + wob(r, 1.5));
        x.stroke();
      }
      deskCache = c;
    }
    return g.createPattern(deskCache, "repeat");
  }
  function edges(g, r, w, h, lv) {
    var burnt = lv >= 9, depth = 6 + (lv - 7) * 5, bites = [], per = 2 * (w + h);
    var nb = lv >= 8 ? (lv - 6) * 2 : 1;
    for (var i = 0; i < nb; i++) bites.push([r() * per, 25 + r() * 70, depth * (1.5 + r() * 3)]);
    var pts = sheetOutline(w, h, depth, burnt ? 1.4 : 0.9, 31 + lv, bites);
    // the desk beyond the sheet, with the sheet's shadow falling on it
    g.save();
    g.beginPath(); g.rect(-4, -4, w + 8, h + 8); tracePts(g, pts); g.clip("evenodd");
    g.fillStyle = deskPattern(g); g.fillRect(0, 0, w, h);
    g.beginPath(); tracePts(g, pts);
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 18; g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 7; g.stroke();
    g.restore();
    // on the sheet side of the edge
    g.save();
    g.beginPath(); tracePts(g, pts); g.clip();
    if (burnt) {
      // scorch: a wide uneven brown band, darkening to char at the edge
      var s2 = sheetOutline(w, h, depth + 10, 2.2, 77 + lv, bites);
      g.beginPath(); tracePts(g, s2); g.strokeStyle = "rgba(140,85,35,0.22)"; g.lineWidth = 70 + lv * 4; g.stroke();
      g.beginPath(); tracePts(g, s2); g.strokeStyle = "rgba(110,60,22,0.3)"; g.lineWidth = 34; g.stroke();
      g.beginPath(); tracePts(g, pts); g.strokeStyle = "rgba(70,35,12,0.55)"; g.lineWidth = 16; g.stroke();
      g.beginPath(); tracePts(g, pts); g.strokeStyle = "rgba(25,12,5,0.9)"; g.lineWidth = 6; g.stroke();
      // flecks of ash and char just inside the edge
      for (i = 0; i < pts.length; i += 3) {
        if (r() < 0.35) {
          var p = pts[i], q = pts[(i + 4) % pts.length], nx = -(q[1] - p[1]), ny = q[0] - p[0], L = Math.hypot(nx, ny) || 1, d = 2 + r() * 10;
          g.fillStyle = r() < 0.6 ? "rgba(20,10,4,0.75)" : "rgba(160,150,140,0.55)";
          g.beginPath(); g.arc(p[0] + nx / L * d, p[1] + ny / L * d, 0.6 + r() * 1.6, 0, 7); g.fill();
        }
      }
    } else {
      // torn: a slightly browned band, then the pale torn-through fibres at the very edge
      g.beginPath(); tracePts(g, pts); g.strokeStyle = "rgba(120,80,35,0.16)"; g.lineWidth = 30; g.stroke();
      g.beginPath(); tracePts(g, pts); g.strokeStyle = "rgba(250,244,228,0.9)"; g.lineWidth = 5; g.stroke();
    }
    g.restore();
    if (!burnt) {
      // loose fibres sticking out past the tear
      g.save(); g.strokeStyle = "rgba(245,238,220,0.75)"; g.lineWidth = 0.6;
      g.beginPath();
      for (i = 0; i < pts.length; i += 2) {
        if (r() < 0.55) {
          var p2 = pts[i], q2 = pts[(i + 3) % pts.length], ox = q2[1] - p2[1], oy = -(q2[0] - p2[0]), L2 = Math.hypot(ox, oy) || 1, len = 1 + r() * 4, an = wob(r, 0.8);
          var dx = ox / L2, dy = oy / L2, cs = Math.cos(an), sn = Math.sin(an);
          g.moveTo(p2[0], p2[1]); g.lineTo(p2[0] + (dx * cs - dy * sn) * len, p2[1] + (dx * sn + dy * cs) * len);
        }
      }
      g.stroke(); g.restore();
    }
    if (lv === 11) {
      // a tear running in from the top, its edges scorched
      var tx = w * 0.62, ty = 0, left = [[tx - 6, -2]], right = [[tx + 6, -2]];
      for (var t3 = 0; t3 < 18; t3++) { tx += wob(r, 10) - 1; ty += h * 0.018 + r() * 5; var gap = Math.max(0.5, 12 - t3 * 0.7); left.push([tx - gap / 2 + wob(r, 1), ty]); right.push([tx + gap / 2 + wob(r, 1), ty + wob(r, 2)]); }
      g.save();
      g.beginPath(); left.forEach(function (p3, i3) { if (i3) g.lineTo(p3[0], p3[1]); else g.moveTo(p3[0], p3[1]); });
      for (var qq = right.length - 1; qq >= 0; qq--) g.lineTo(right[qq][0], right[qq][1]);
      g.closePath();
      g.strokeStyle = "rgba(90,45,15,0.45)"; g.lineWidth = 14; g.stroke();
      g.strokeStyle = "rgba(25,12,5,0.85)"; g.lineWidth = 4; g.stroke();
      g.fillStyle = deskPattern(g); g.fill();
      g.restore();
    }
  }
  function frame(cv, w, h, s, dpr) {
    var lv = Math.max(0, Math.min(11, s.paperWear || 0)), fantasyOn = s.decor === "fantasy";
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    if (!lv && !fantasyOn) return false;
    var r = rng(0.4242), ink = s.decorInk || "#3a2a1c", paperCol = s.decorPaper || s.neutralColor || "#efe2c4";
    // edge darkening, like old paper (more with age)
    var age = fantasyOn ? 0.18 + lv * 0.035 : lv * 0.045;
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
    if (lv >= 7) edges(g, r, w, h, lv);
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

  function draw(g, info, s) {
    if (s.decor === "fantasy") fantasy(g, info, s);
    if (s.paperWear) wear(g, info, s);
  }
  function wanted(s) { return s.decor === "fantasy" || (s.paperWear || 0) > 0; }

  return { draw: draw, frame: frame, wanted: wanted, loadSprites: loadSprites };
})();
