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

  // Rhumb lines: straight compass lines radiating from wind roses out at sea (old sea charts).
  function rhumbs(g, info, cg, k, ink, red) {
    if (!cg.anySea) return [];
    var big = 900 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H), roses = [];
    var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
    for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
      if (hash(bx, by, 601) > 0.7) continue;
      var p = info.fromWorld((bx + 0.25 + hash(bx, by, 602) * 0.5) * big, (by + 0.25 + hash(bx, by, 603) * 0.5) * big);
      var ds = seaDist(cg, p[0], p[1]);
      if (ds < 0 && !(p[0] < 0 || p[1] < 0 || p[0] > info.W || p[1] > info.H)) continue; // on land, in view
      if (ds >= 0 && ds < 12) continue;
      roses.push(p);
    }
    var L = Math.hypot(info.W, info.H) * 1.5;
    g.save(); g.lineWidth = 0.6 * k;
    roses.forEach(function (p) {
      for (var i = 0; i < 32; i++) {
        var a = i / 32 * Math.PI * 2;
        g.strokeStyle = i % 4 === 0 ? ink : (i % 2 === 0 ? red : rgba("#3f6b4c", 1));
        g.globalAlpha = i % 4 === 0 ? 0.34 : 0.24;
        g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L); g.stroke();
      }
    });
    g.restore();
    return roses;
  }

  // ================= Mountains =================
  // Shaded hummocks seen side-on: an ink outline, a brown wash and hatching on the shadow side,
  // filled with paper so ones behind are hidden.
  function mountain(g, r, x, y, h, w, k, ink, paperCol, wash) {
    var ax = x + wob(r, w * 0.12), ay = y - h;
    var lx = x - w / 2, rx = x + w / 2;
    var sh = r() < 0.5, sx = sh ? x - w * 0.28 : x + w * 0.28, sy = y - h * (0.45 + r() * 0.15);
    var pts = sh ? [[lx, y], [sx, sy], [ax, ay], [rx, y]] : [[lx, y], [ax, ay], [sx, sy], [rx, y]];
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath(); g.fillStyle = paperCol; g.fill();
    // wash over the shadow side
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(rx, y); g.lineTo(ax - w * 0.05, y); g.closePath();
    g.fillStyle = wash; g.fill();
    g.strokeStyle = ink;
    inkLine(g, r, pts, 1.3 * k, 0.6 * k);
    var n = Math.max(2, Math.round(h / (3 * k)));
    for (var t = 1; t <= n; t++) {
      var f = t / (n + 1), px = ax + (rx - ax) * f, py = ay + (y - ay) * f;
      var len = (y - py) * (0.55 + r() * 0.3);
      inkLine(g, r, [[px, py + 1 * k], [px - len * 0.35, py + len]], 0.75 * k, 0.4 * k);
    }
    inkLine(g, r, [[ax, ay + 2 * k], [ax - w * 0.08, ay + h * 0.35]], 0.7 * k, 0.4 * k);
    // a short ground shadow to the right, so they sit on the paper
    inkLine(g, r, [[x + w * 0.1, y + 1.2 * k], [x + w * 0.75, y + 1.2 * k]], 0.6 * k, 0.3 * k);
  }
  function hill(g, r, x, y, h, w, k, ink, paperCol, wash) {
    g.beginPath(); g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x, y - h * 2, x + w / 2, y);
    g.closePath(); g.fillStyle = paperCol; g.fill();
    g.beginPath(); g.moveTo(x, y - h * 0.95); g.quadraticCurveTo(x + w * 0.35, y - h, x + w / 2, y); g.lineTo(x, y); g.closePath(); g.fillStyle = wash; g.fill();
    g.strokeStyle = ink;
    g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x + wob(r, w * 0.1), y - h * 2, x + w / 2, y);
    g.lineWidth = 1.1 * k; g.stroke();
    for (var t = 0; t < 3; t++) {
      var px = x + w * (0.08 + t * 0.12);
      inkLine(g, r, [[px, y - h * (0.8 - t * 0.22)], [px - w * 0.05, y - 1 * k]], 0.65 * k, 0.3 * k);
    }
  }
  // ---- sea creatures and ships (original drawings, simple ink line work) ----
  function ripples(g, r, x, y, w, k) {
    for (var t = 0; t < 3; t++) {
      var yy = y + t * 3.2 * k, ww = w * (1 - t * 0.22);
      g.beginPath();
      for (var u = 0; u <= 1.001; u += 0.1) {
        var px = x - ww / 2 + ww * u, py = yy + Math.sin(u * Math.PI * 4 + t) * 1.2 * k;
        if (u === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.globalAlpha = 0.7 - t * 0.2; g.lineWidth = 0.8 * k; g.stroke();
    }
    g.globalAlpha = 1;
  }
  function serpent(g, r, x, y, k, flip, ink, paper) {
    var s = 1.6 * k, dir = flip ? -1 : 1;
    g.save(); g.translate(x, y); g.scale(dir, 1);
    g.strokeStyle = ink; g.fillStyle = paper; g.lineCap = "round"; g.lineJoin = "round";
    // three coils rising from the water
    for (var c = 0; c < 3; c++) {
      var cx = (-30 + c * 18) * s, h = (12 - c * 2) * s, w = 12 * s;
      g.beginPath(); g.moveTo(cx - w / 2, 0); g.bezierCurveTo(cx - w / 2, -h, cx + w / 2, -h, cx + w / 2, 0);
      g.lineTo(cx + w / 2 - 3.5 * s, 0); g.bezierCurveTo(cx + w / 2 - 3.5 * s, -h + 4 * s, cx - w / 2 + 3.5 * s, -h + 4 * s, cx - w / 2 + 3.5 * s, 0);
      g.closePath(); g.fill(); g.lineWidth = 1.1 * k; g.stroke();
      // spines
      for (var sp = 0; sp < 3; sp++) { var a = Math.PI * (0.3 + sp * 0.2); g.beginPath(); g.moveTo(cx - Math.cos(a) * w * 0.45, -Math.sin(a) * h * 0.95); g.lineTo(cx - Math.cos(a) * w * 0.6, -Math.sin(a) * h * 1.25); g.lineWidth = 0.9 * k; g.stroke(); }
    }
    // neck and head
    var hx = 26 * s;
    g.beginPath(); g.moveTo(14 * s, 0); g.bezierCurveTo(16 * s, -16 * s, 22 * s, -24 * s, hx, -22 * s);
    g.lineTo(hx + 9 * s, -24 * s); g.lineTo(hx + 4 * s, -19.5 * s); g.lineTo(hx + 8 * s, -16 * s);
    g.bezierCurveTo(hx - 2 * s, -16 * s, 22 * s, -10 * s, 19 * s, 0); g.closePath(); g.fill(); g.lineWidth = 1.1 * k; g.stroke();
    g.beginPath(); g.arc(hx + 1 * s, -21 * s, 0.9 * k, 0, 7); g.fillStyle = ink; g.fill();
    // tail flick
    g.beginPath(); g.moveTo(-42 * s, 0); g.quadraticCurveTo(-48 * s, -8 * s, -44 * s, -13 * s); g.lineWidth = 1.2 * k; g.stroke();
    g.restore();
    ripples(g, r, x, y + 1 * k, 95 * k, k);
  }
  function whale(g, r, x, y, k, flip, ink, paper) {
    var s = 1.5 * k;
    g.save(); g.translate(x, y); g.scale(flip ? -1 : 1, 1);
    g.strokeStyle = ink; g.fillStyle = paper; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(-26 * s, 0);
    g.bezierCurveTo(-24 * s, -14 * s, 14 * s, -16 * s, 24 * s, -4 * s);
    g.quadraticCurveTo(26 * s, 0, 20 * s, 0); g.closePath(); g.fill(); g.lineWidth = 1.2 * k; g.stroke();
    // flukes
    g.beginPath(); g.moveTo(-26 * s, -1 * s); g.lineTo(-34 * s, -10 * s); g.lineTo(-30 * s, -3 * s); g.lineTo(-38 * s, -2 * s); g.closePath(); g.fill(); g.stroke();
    // eye, mouth line, belly lines
    g.beginPath(); g.arc(15 * s, -5 * s, 0.9 * k, 0, 7); g.fillStyle = ink; g.fill();
    g.beginPath(); g.moveTo(22 * s, -2.5 * s); g.quadraticCurveTo(14 * s, -1 * s, 8 * s, -2 * s); g.lineWidth = 0.8 * k; g.stroke();
    for (var b = 0; b < 4; b++) { g.beginPath(); g.moveTo((-8 + b * 6) * s, -1.5 * s); g.lineTo((-4 + b * 6) * s, -5 * s); g.stroke(); }
    // spout
    for (var sp = -1; sp <= 1; sp++) { g.beginPath(); g.moveTo(8 * s, -13 * s); g.quadraticCurveTo((8 + sp * 3) * s, -22 * s, (8 + sp * 8) * s, -21 * s); g.lineWidth = 0.9 * k; g.stroke(); }
    g.restore();
    ripples(g, r, x, y + 1 * k, 85 * k, k);
  }
  function kraken(g, r, x, y, k, flip, ink, paper) {
    var s = 1.5 * k;
    g.save(); g.translate(x, y); g.scale(flip ? -1 : 1, 1);
    g.strokeStyle = ink; g.fillStyle = paper; g.lineCap = "round";
    var arms = [[-28, 16, -1], [-14, 24, 1], [2, 20, -1], [16, 26, 1], [28, 15, -1]];
    arms.forEach(function (a) {
      var bx = a[0] * s, h = a[1] * s, curl = a[2];
      // tapering arm: several strokes of decreasing width
      for (var t = 0; t < 7; t++) {
        var u0 = t / 7, u1 = (t + 1) / 7;
        function pt(u) { return [bx + Math.sin(u * 3.2) * 6 * s * curl, -h * u + Math.cos(u * 5) * 1.5 * s]; }
        var p0 = pt(u0), p1 = pt(u1);
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]);
        g.lineWidth = (3.6 - t * 0.45) * k; g.strokeStyle = ink; g.stroke();
        g.lineWidth = Math.max(0.1, (2.2 - t * 0.35) * k); g.strokeStyle = paper; g.stroke();
      }
      // curled tip
      var tip = [bx + Math.sin(3.2) * 6 * s * curl, -h + Math.cos(5) * 1.5 * s];
      g.beginPath(); g.arc(tip[0] + 2.5 * s * curl, tip[1], 2.5 * s, Math.PI, Math.PI * (curl > 0 ? 2.6 : -0.6), curl < 0);
      g.lineWidth = 0.9 * k; g.strokeStyle = ink; g.stroke();
    });
    g.restore();
    ripples(g, r, x, y + 1 * k, 95 * k, k);
  }
  function ship(g, r, x, y, k, flip, ink, paper) {
    var s = 1.5 * k;
    g.save(); g.translate(x, y); g.scale(flip ? -1 : 1, 1);
    g.strokeStyle = ink; g.fillStyle = paper; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(-18 * s, -6 * s); g.lineTo(18 * s, -7 * s); g.quadraticCurveTo(14 * s, 1 * s, 0, 1 * s); g.quadraticCurveTo(-14 * s, 1 * s, -18 * s, -6 * s); g.closePath(); g.fill(); g.lineWidth = 1.2 * k; g.stroke();
    for (var p = 0; p < 2; p++) { g.beginPath(); g.moveTo(-14 * s, (-3.5 + p * 2) * s); g.lineTo(14 * s, (-4 + p * 2) * s); g.lineWidth = 0.6 * k; g.stroke(); }
    [[-6, 30], [7, 24]].forEach(function (m) {
      var mx = m[0] * s, mh = m[1] * s;
      g.beginPath(); g.moveTo(mx, -6 * s); g.lineTo(mx, -6 * s - mh); g.lineWidth = 1 * k; g.stroke();
      for (var sl = 0; sl < 2; sl++) {
        var top = -6 * s - mh + 3 * s + sl * mh * 0.45, bot = top + mh * 0.38, hw = (9 - sl * 1.5) * s;
        g.beginPath(); g.moveTo(mx - hw, top); g.quadraticCurveTo(mx, top - 2 * s, mx + hw, top);
        g.quadraticCurveTo(mx + hw + 3 * s, (top + bot) / 2, mx + hw, bot); g.quadraticCurveTo(mx, bot + 2 * s, mx - hw, bot);
        g.quadraticCurveTo(mx - hw + 3 * s, (top + bot) / 2, mx - hw, top); g.closePath(); g.fill(); g.lineWidth = 0.9 * k; g.stroke();
      }
      g.beginPath(); g.moveTo(mx, -6 * s - mh); g.lineTo(mx + 6 * s, -4 * s - mh); g.lineTo(mx, -2.5 * s - mh); g.lineWidth = 0.8 * k; g.stroke();
    });
    g.restore();
    ripples(g, r, x, y + 2 * k, 70 * k, k);
  }
  var CREATURES = [serpent, whale, kraken, ship, ship, whale];

  function fantasy(g, info, s) {
    var k = info.scale, ink = s.decorInk || "#3a2a1c", paperCol = s.decorPaper || s.neutralColor || "#efe2c4";
    var wash = rgba(s.decorWash || "#8a6234", 0.3), red = s.decorRed || "#9b3a26";
    var tz = info.tz, mpp = info.mPerTilePx;
    g.save();
    g.lineCap = "round"; g.lineJoin = "round";
    paper(g, info, s, 0.8 + (s.paperWear || 0) * 0.07);
    var cg = coastGrid(info);
    coastWash(g, info, cg, s.decorCoast || "#7f9a4f", s.decorSea || "#5f9493");
    var roses = rhumbs(g, info, cg, k, ink, red);
    seaHatch(g, info, cg, k, ink);
    waterLines(g, cg, k, ink);

    // mountains and hills from the real terrain, on a world-fixed grid ~24 screen px apart.
    // A spot counts by how far it rises above the lowest ground within ~3 cells, in metres, so
    // only real ranges get mountains (not every slope once zoomed in).
    var cellCss = 24, cell = cellCss * info.tilePxPerCss, glyphs = [];
    var mPerCss = info.tilePxPerCss * mpp, zoomIn = Math.max(0, Math.min(1, (15.5 - tz) / 3.5));
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var cx0 = Math.floor(a0[0] / cell) - 1, cx1 = Math.ceil(a1[0] / cell) + 1, cy0 = Math.floor(a0[1] / cell) - 1, cy1 = Math.ceil(a1[1] / cell) + 2;
    for (var cy = cy0; cy <= cy1 && zoomIn > 0; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var h0 = hash(cx, cy, tz * 7 + 1);
      var wx = (cx + 0.15 + h0 * 0.7) * cell, wy = (cy + 0.15 + hash(cx, cy, tz * 7 + 2) * 0.7) * cell;
      var p = info.fromWorld(wx, wy), e = info.elevPx(p[0], p[1]);
      if (!(e > 0.5)) continue;
      if (hash(cx, cy, tz * 7 + 3) > zoomIn) continue;
      var mn = e, mx = e;
      for (var ring = 1; ring <= 3; ring++) for (var t = 0; t < 8; t++) {
        var an = t * 0.785 + ring * 0.3, rr = info.scale * cellCss * ring;
        var ee = info.elevPx(p[0] + Math.cos(an) * rr, p[1] + Math.sin(an) * rr);
        if (ee === ee) { mn = Math.min(mn, ee); mx = Math.max(mx, ee); }
      }
      var top = (e - mn) / Math.max(1, mx - mn);
      var need = Math.max(60, Math.min(350, 0.05 * mPerCss * cellCss * 3));
      var sc = (e - mn) / need;
      if (sc > 1.7 && top > 0.5) glyphs.push({ x: p[0], y: p[1], m: true, sz: Math.min(1.6, 0.6 + sc * 0.12), h: h0 });
      else if (sc > 1 && top > 0.45) glyphs.push({ x: p[0], y: p[1], m: false, sz: Math.min(1.2, 0.6 + sc * 0.15), h: h0 });
    }
    glyphs.sort(function (a, b) { return a.y - b.y; });
    glyphs.forEach(function (gl) {
      var r = rng(gl.h);
      if (gl.m) mountain(g, r, gl.x, gl.y + 6 * k, (12 + 10 * gl.sz) * k, (16 + 8 * gl.sz) * k, k, ink, paperCol, wash);
      else hill(g, r, gl.x, gl.y + 4 * k, (4 + 3 * gl.sz) * k, (14 + 6 * gl.sz) * k, k, ink, paperCol, wash);
    });

    // wind roses where the rhumb lines meet
    roses.forEach(function (p) { if (p[0] > -60 && p[1] > -60 && p[0] < info.W + 60 && p[1] < info.H + 60) compass(g, p[0], p[1], 30 * k, ink, paperCol, red, false); });

    // sea creatures and ships in open water: world cells ~300 px apart, only with clear sea around
    var big = 300 * info.tilePxPerCss;
    var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
    for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
      var hh = hash(bx, by, tz * 13 + 5);
      if (hh > 0.8) continue;
      var sx = (bx + 0.2 + hash(bx, by, tz * 13 + 6) * 0.6) * big, sy = (by + 0.2 + hash(bx, by, tz * 13 + 7) * 0.6) * big;
      var q = info.fromWorld(sx, sy);
      var ds = seaDist(cg, q[0], q[1]);
      if (ds < 0 || ds < 22 * k / cg.cs * 3.5) continue;
      var clear = true;
      for (var t2 = 0; t2 < 12 && clear; t2++) {
        var ang = t2 * 0.5236;
        if (seaDist(cg, q[0] + Math.cos(ang) * 95 * k, q[1] + Math.sin(ang) * 65 * k) < 0) clear = false;
      }
      if (!clear || roses.some(function (rp) { return Math.hypot(rp[0] - q[0], rp[1] - q[1]) < 110 * k; })) continue;
      var r2 = rng(hh), fn = CREATURES[Math.floor(hash(bx, by, 99) * CREATURES.length)];
      fn(g, r2, q[0], q[1], k * 1.35, hash(bx, by, 98) < 0.5, ink, paperCol);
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
    var gr = g.createRadialGradient(x, y, rad * 0.2, x, y, rad * 1.6);
    gr.addColorStop(0, "rgba(40,22,10,0.85)"); gr.addColorStop(0.45, "rgba(90,50,20,0.55)"); gr.addColorStop(1, "rgba(150,100,50,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 1.6, 0, 7); g.fill();
    if (hole) {
      g.fillStyle = "#1d1611"; stainBlobSolid(g, r, x, y, rad * 0.75);
      g.strokeStyle = "rgba(20,10,4,0.9)"; g.lineWidth = 1.5 * k; g.stroke();
    }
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
  function edgePath(g, r, w, h, inset, lv, jag) {
    // a closed outline of the sheet with ragged edges (used to cut the tears and draw the rim)
    var sides = [[0, 0, w, 0, 0, 1], [w, 0, w, h, -1, 0], [w, h, 0, h, 0, -1], [0, h, 0, 0, 1, 0]];
    var pts = [];
    sides.forEach(function (e) {
      var len = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.max(40, Math.round(len / 4));
      var p1 = r() * 6, p2 = r() * 6, a1 = 6 + r() * 6, a2 = 17 + r() * 10, bites = [];
      for (var b = 0; b < Math.round((lv - 6) * 0.8 + r()); b++) bites.push([r(), 0.02 + r() * 0.05, inset * (1.5 + r() * 2.5)]);
      for (var i = 0; i < n; i++) {
        var u = i / n, x = e[0] + (e[2] - e[0]) * u, y = e[1] + (e[3] - e[1]) * u;
        var d = inset * (0.55 + 0.25 * Math.sin(u * a1 + p1) + 0.15 * Math.sin(u * a2 + p2)) + inset * jag * r();
        bites.forEach(function (bt) { var t = (u - bt[0]) / bt[1]; d += bt[2] * Math.exp(-t * t); });
        pts.push([x + e[4] * d, y + e[5] * d]);
      }
    });
    return pts;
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
    // torn edges: browned band inside the tear, a pale fibrous rim, the desk beyond
    if (lv >= 7) {
      var inset = 4 + (lv - 7) * 4, pts = edgePath(g, r, w, h, inset, lv, 0.35), desk = "#241a12";
      g.beginPath(); pts.forEach(function (p, i2) { if (i2) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
      g.save(); g.clip();
      g.strokeStyle = "rgba(110,70,30,0.22)"; g.lineWidth = 26; g.stroke();
      g.strokeStyle = "rgba(110,70,30,0.25)"; g.lineWidth = 10; g.stroke();
      g.restore();
      g.fillStyle = desk;
      g.beginPath(); g.rect(-2, -2, w + 4, h + 4);
      pts.forEach(function (p, i2) { if (i2) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
      g.fill("evenodd");
      g.beginPath(); pts.forEach(function (p, i2) { if (i2) g.lineTo(p[0] + wob(r, 0.6), p[1] + wob(r, 0.6)); else g.moveTo(p[0], p[1]); }); g.closePath();
      g.strokeStyle = "rgba(246,236,214,0.85)"; g.lineWidth = 1.6; g.stroke();
      if (lv === 11) {
        // a tear running in from the top edge
        var tx = w * 0.62, ty = 0, left = [[tx, ty]], right = [[tx + 2, ty]];
        for (var t3 = 0; t3 < 16; t3++) { tx += wob(r, 12) - 1.5; ty += h * 0.017 + r() * 5; var gap = Math.max(1, 10 - t3 * 0.6); left.push([tx, ty]); right.push([tx + gap + r() * 2, ty + wob(r, 2)]); }
        g.beginPath(); left.forEach(function (p, i2) { if (i2) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
        for (var q = right.length - 1; q >= 0; q--) g.lineTo(right[q][0], right[q][1]);
        g.closePath(); g.fillStyle = desk; g.fill();
        g.strokeStyle = "rgba(246,236,214,0.8)"; g.lineWidth = 1.2; g.stroke();
      }
    }
    if (fantasyOn) compass(g, w - 95, h - 250, 46, ink, paperCol, s.decorRed || "#9b3a26", true);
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

  return { draw: draw, frame: frame, wanted: wanted };
})();
