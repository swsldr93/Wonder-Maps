// Relief Studio — hand-drawn decorations and paper wear.
// Map decorations are drawn into the relief image once per redraw (never per frame), so they
// pan with the map. Placement is seeded from world position: the same spot always gets the
// same mountain, creature or stain, so nothing reshuffles while you move around.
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

  // ---- shared drawing helpers: slightly wobbly ink lines ----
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

  // ================= Fantasy map =================

  // A mountain seen side-on: outline, hatched shadow side (light from the upper left), filled
  // with paper so ones behind are hidden.
  function mountain(g, r, x, y, h, w, k, ink, paper) {
    var ax = x + wob(r, w * 0.12), ay = y - h;
    var lx = x - w / 2, rx = x + w / 2;
    // a shoulder on one side for variety
    var sh = r() < 0.5, sx = sh ? x - w * 0.28 : x + w * 0.28, sy = y - h * (0.45 + r() * 0.15);
    var pts = sh ? [[lx, y], [sx, sy], [ax, ay], [rx, y]] : [[lx, y], [ax, ay], [sx, sy], [rx, y]];
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath(); g.fillStyle = paper; g.fill();
    g.strokeStyle = ink;
    inkLine(g, r, pts, 1.3 * k, 0.6 * k);
    // shadow hatching down the right-hand face
    var n = Math.max(2, Math.round(h / (3.2 * k)));
    for (var t = 1; t <= n; t++) {
      var f = t / (n + 1), px = ax + (rx - ax) * f, py = ay + (y - ay) * f;
      var len = (y - py) * (0.55 + r() * 0.3);
      inkLine(g, r, [[px, py + 1 * k], [px - len * 0.35, py + len]], 0.8 * k, 0.4 * k);
    }
    // a little ridge line from the summit
    inkLine(g, r, [[ax, ay + 2 * k], [ax - w * 0.08, ay + h * 0.35]], 0.7 * k, 0.4 * k);
  }
  function hill(g, r, x, y, h, w, k, ink, paper) {
    g.beginPath(); g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x, y - h * 2, x + w / 2, y);
    g.closePath(); g.fillStyle = paper; g.fill();
    g.strokeStyle = ink;
    g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x + wob(r, w * 0.1), y - h * 2, x + w / 2, y);
    g.lineWidth = 1.1 * k; g.stroke();
    for (var t = 0; t < 2; t++) {
      var px = x + w * (0.12 + t * 0.14);
      inkLine(g, r, [[px, y - h * (0.7 - t * 0.25)], [px - w * 0.05, y - 1 * k]], 0.7 * k, 0.3 * k);
    }
  }

  // Ink ripple lines following the coast, out to sea (a classic engraved-map touch).
  function waterLines(g, info, k, ink) {
    var cs = Math.max(2, Math.round(3.5 * info.scale)), gw = Math.ceil(info.W / cs) + 1, gh = Math.ceil(info.H / cs) + 1;
    var D = new Float32Array(gw * gh), INF = 1e9, any = false;
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) {
      var e = info.elevPx(i * cs, j * cs);
      var land = !(e <= 0.5) || e !== e; // unknown counts as land: no ripples into missing data
      D[j * gw + i] = land ? 0 : INF;
      if (!land) any = true;
    }
    if (!any) return;
    // two-pass chamfer distance (in cells)
    for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) {
      var q = j * gw + i, v = D[q];
      if (i > 0) v = Math.min(v, D[q - 1] + 1);
      if (j > 0) { v = Math.min(v, D[q - gw] + 1); if (i > 0) v = Math.min(v, D[q - gw - 1] + 1.414); if (i < gw - 1) v = Math.min(v, D[q - gw + 1] + 1.414); }
      D[q] = v;
    }
    for (j = gh - 1; j >= 0; j--) for (i = gw - 1; i >= 0; i--) {
      q = j * gw + i; v = D[q];
      if (i < gw - 1) v = Math.min(v, D[q + 1] + 1);
      if (j < gh - 1) { v = Math.min(v, D[q + gw] + 1); if (i < gw - 1) v = Math.min(v, D[q + gw + 1] + 1.414); if (i > 0) v = Math.min(v, D[q + gw - 1] + 1.414); }
      D[q] = v;
    }
    var levels = [1.3, 2.6, 4.0, 5.6], alphas = [0.7, 0.5, 0.34, 0.2];
    g.strokeStyle = ink; g.lineCap = "round";
    levels.forEach(function (lv, li) {
      g.globalAlpha = alphas[li]; g.lineWidth = (li === 0 ? 1.1 : 0.8) * k;
      g.beginPath();
      // marching squares, straight segments
      for (var j2 = 0; j2 < gh - 1; j2++) for (var i2 = 0; i2 < gw - 1; i2++) {
        var a = D[j2 * gw + i2], b = D[j2 * gw + i2 + 1], c = D[(j2 + 1) * gw + i2 + 1], d = D[(j2 + 1) * gw + i2];
        var idx = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        var x0 = i2 * cs, y0 = j2 * cs;
        function lerp(p, q2) { return (lv - p) / ((q2 - p) || 1e-6); }
        var T = [x0 + cs * lerp(a, b), y0], R = [x0 + cs, y0 + cs * lerp(b, c)], B = [x0 + cs * lerp(d, c), y0 + cs], L = [x0, y0 + cs * lerp(a, d)];
        var segs = { 1: [L, B], 2: [B, R], 3: [L, R], 4: [T, R], 5: [L, T, B, R], 6: [T, B], 7: [L, T], 8: [L, T], 9: [T, B], 10: [L, B, T, R], 11: [T, R], 12: [L, R], 13: [B, R], 14: [L, B] }[idx];
        for (var s2 = 0; s2 < segs.length; s2 += 2) { g.moveTo(segs[s2][0], segs[s2][1]); g.lineTo(segs[s2 + 1][0], segs[s2 + 1][1]); }
      }
      g.stroke();
    });
    g.globalAlpha = 1;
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
    var k = info.scale, ink = s.decorInk || "#3a2a1c", paper = s.decorPaper || s.neutralColor || "#efe2c4";
    var tz = info.tz, mpp = info.mPerTilePx; // metres per tile pixel
    g.save();
    g.lineCap = "round"; g.lineJoin = "round";
    waterLines(g, info, k, ink);

    // mountains and hills from the real terrain, on a world-fixed grid ~24 screen px apart.
    // A spot counts by how far it rises above the lowest ground within ~3 cells, in metres, so
    // only real ranges get mountains (not every slope once zoomed in).
    var cellCss = 24, cell = cellCss * info.tilePxPerCss, glyphs = [];
    var mPerCss = info.tilePxPerCss * mpp, zoomIn = Math.max(0, Math.min(1, (16 - tz) / 3)); // thins out towards street level
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var cx0 = Math.floor(a0[0] / cell) - 1, cx1 = Math.ceil(a1[0] / cell) + 1, cy0 = Math.floor(a0[1] / cell) - 1, cy1 = Math.ceil(a1[1] / cell) + 2;
    var span = Math.max(50, info.hi - info.lo);
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var h0 = hash(cx, cy, tz * 7 + 1);
      var wx = (cx + 0.15 + h0 * 0.7) * cell, wy = (cy + 0.15 + hash(cx, cy, tz * 7 + 2) * 0.7) * cell;
      if (zoomIn <= 0) break;
      var p = info.fromWorld(wx, wy), e = info.elevPx(p[0], p[1]);
      if (!(e > 0.5)) continue;
      var mn = e, mx = e;
      for (var ring = 1; ring <= 3; ring++) for (var t = 0; t < 8; t++) {
        var an = t * 0.785 + ring * 0.3, rr = info.scale * cellCss * ring;
        var ee = info.elevPx(p[0] + Math.cos(an) * rr, p[1] + Math.sin(an) * rr);
        if (ee === ee) { mn = Math.min(mn, ee); mx = Math.max(mx, ee); }
      }
      var rise = e - mn;                         // metres above the surrounding low ground
      var top = (e - mn) / Math.max(1, mx - mn); // near the local high point?
      // the higher the map's scale, the bigger a rise must be to count (a range, not a hillock)
      var need = Math.max(60, Math.min(350, 0.05 * mPerCss * cellCss * 3));
      var sc = rise / need;
      if (hash(cx, cy, tz * 7 + 3) > zoomIn) continue;
      if (sc > 1.7 && top > 0.5) glyphs.push({ x: p[0], y: p[1], m: true, sz: Math.min(1.6, 0.6 + sc * 0.12), h: h0 });
      else if (sc > 1 && top > 0.45) glyphs.push({ x: p[0], y: p[1], m: false, sz: Math.min(1.2, 0.6 + sc * 0.15), h: h0 });
    }
    glyphs.sort(function (a, b) { return a.y - b.y; });
    glyphs.forEach(function (gl) {
      var r = rng(gl.h);
      if (gl.m) mountain(g, r, gl.x, gl.y + 6 * k, (12 + 10 * gl.sz) * k, (16 + 8 * gl.sz) * k, k, ink, paper);
      else hill(g, r, gl.x, gl.y + 4 * k, (4 + 3 * gl.sz) * k, (14 + 6 * gl.sz) * k, k, ink, paper);
    });

    // sea creatures and ships in open water: world cells ~380 px apart, only with clear sea around
    var big = 300 * info.tilePxPerCss;
    var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
    for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
      var hh = hash(bx, by, tz * 13 + 5);
      if (hh > 0.85) continue;
      var sx = (bx + 0.2 + hash(bx, by, tz * 13 + 6) * 0.6) * big, sy = (by + 0.2 + hash(bx, by, tz * 13 + 7) * 0.6) * big;
      var q = info.fromWorld(sx, sy), clear = true;
      for (var t2 = 0; t2 < 12 && clear; t2++) {
        var ang = t2 * 0.5236;
        for (var rad = 0; rad <= 1; rad += 0.5) {
          var ev = info.elevPx(q[0] + Math.cos(ang) * 95 * k * (0.4 + rad * 0.6), q[1] + Math.sin(ang) * 65 * k * (0.4 + rad * 0.6));
          if (!(ev <= 0.5)) { clear = false; break; }
        }
      }
      if (!clear) continue;
      var r2 = rng(hh), fn = CREATURES[Math.floor(hash(bx, by, 99) * CREATURES.length)];
      fn(g, r2, q[0], q[1], k * 1.35, hash(bx, by, 98) < 0.5, ink, paper);
    }
    g.restore();
  }

  // ================= Paper wear (0-11), drawn onto the map =================
  function stainBlob(g, r, x, y, rad, col, a) {
    g.beginPath();
    var n = 14;
    for (var i = 0; i <= n; i++) {
      var an = i / n * Math.PI * 2, rr = rad * (0.75 + r() * 0.5);
      var px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr;
      if (i === 0) g.moveTo(px, py); else g.quadraticCurveTo(x + Math.cos(an - 0.22) * rr * 1.08, y + Math.sin(an - 0.22) * rr * 1.08, px, py);
    }
    var gr = g.createRadialGradient(x, y, 0, x, y, rad * 1.2);
    gr.addColorStop(0, "rgba(" + col + "," + (a * 0.55) + ")"); gr.addColorStop(0.8, "rgba(" + col + "," + a + ")"); gr.addColorStop(1, "rgba(" + col + "," + (a * 0.2) + ")");
    g.fillStyle = gr; g.fill();
  }
  function coffeeRing(g, r, x, y, rad, k) {
    var start = r() * 6.28, sweep = 4 + r() * 2.2;
    for (var t = 0; t < 3; t++) {
      g.beginPath(); g.arc(x + wob(r, 1.5 * k), y + wob(r, 1.5 * k), rad * (1 - t * 0.03), start, start + sweep * (1 - t * 0.15));
      g.strokeStyle = "rgba(110,62,22," + (0.32 - t * 0.08) + ")"; g.lineWidth = (2.6 - t * 0.6) * k; g.stroke();
    }
    stainBlob(g, r, x, y, rad * 0.95, "150,98,48", 0.07);
  }
  function splatter(g, r, x, y, rad, k, ink) {
    g.fillStyle = ink;
    g.globalAlpha = 0.85;
    stainBlobSolid(g, r, x, y, rad);
    var n = 10 + Math.floor(r() * 12);
    for (var i = 0; i < n; i++) {
      var an = r() * 6.28, d = rad * (1.2 + r() * 2.8), dr = Math.max(0.6 * k, rad * (0.05 + r() * 0.16) * (1.8 - d / (rad * 4)));
      g.beginPath(); g.arc(x + Math.cos(an) * d, y + Math.sin(an) * d, dr, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  function stainBlobSolid(g, r, x, y, rad) {
    g.beginPath();
    for (var i = 0; i <= 12; i++) {
      var an = i / 12 * 6.283, rr = rad * (0.6 + r() * 0.6);
      if (i === 0) g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); else g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    g.closePath(); g.fill();
  }
  function tideLine(g, r, x, y, len, k) {
    g.beginPath();
    for (var u = 0; u <= 1.0001; u += 0.04) {
      var px = x + (u - 0.5) * len, py = y + Math.sin(u * 9 + r() * 0.6) * 10 * k + wob(r, 3 * k);
      if (u === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokeStyle = "rgba(120,80,35,0.35)"; g.lineWidth = 2.2 * k; g.stroke();
    g.lineTo(x + len / 2, y + 160 * k); g.lineTo(x - len / 2, y + 160 * k); g.closePath();
    g.fillStyle = "rgba(160,120,60,0.07)"; g.fill();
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
    var big = 520 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var bx0 = Math.floor(a0[0] / big) - 1, bx1 = Math.ceil(a1[0] / big) + 1, by0 = Math.floor(a0[1] / big) - 1, by1 = Math.ceil(a1[1] / big) + 1;
    g.save();
    for (var by = by0; by <= by1; by++) for (var bx = bx0; bx <= bx1; bx++) {
      var r = rng(hash(bx, by, tz * 31 + 3));
      function at() { var w = info.fromWorld((bx + r()) * big, (by + r()) * big); return w; }
      // foxing: little rust-brown spots, more with each level
      var fox = Math.round(lv * 2.2);
      for (var i = 0; i < fox; i++) {
        var p = at(), rad = (1 + r() * 3.5) * k;
        stainBlob(g, r, p[0], p[1], rad, "150,95,45", 0.25 + r() * 0.25);
        if (r() < 0.4) for (var j = 0; j < 4; j++) { var q = [p[0] + wob(r, 9 * k), p[1] + wob(r, 9 * k)]; g.beginPath(); g.arc(q[0], q[1], (0.4 + r()) * k, 0, 7); g.fillStyle = "rgba(140,85,40,0.3)"; g.fill(); }
      }
      // broad stains
      if (lv >= 2) for (i = 0; i < Math.floor(lv / 3) + (r() < 0.5 ? 1 : 0); i++) { p = at(); stainBlob(g, r, p[0], p[1], (30 + r() * 70) * k, "160,112,55", 0.06 + lv * 0.013); }
      // coffee rings
      if (lv >= 4 && r() < 0.25 + lv * 0.05) { p = at(); coffeeRing(g, r, p[0], p[1], (26 + r() * 14) * k, k); }
      // ink splatters
      if (lv >= 6 && r() < 0.15 + (lv - 6) * 0.08) { p = at(); splatter(g, r, p[0], p[1], (4 + r() * 6) * k, k, ink); }
      // water damage tide lines
      if (lv >= 8 && r() < 0.18 + (lv - 8) * 0.1) { p = at(); tideLine(g, r, p[0], p[1], (220 + r() * 200) * k, k); }
      // scorch marks, and burnt-through holes at 11
      if (lv >= 10 && r() < (lv === 11 ? 0.45 : 0.2)) { p = at(); burn(g, r, p[0], p[1], (10 + r() * 16) * k, k, lv === 11 && r() < 0.6); }
    }
    g.restore();
  }

  // ================= Screen-fixed: folds, edge, tears, compass =================
  function frame(cv, w, h, s, dpr) {
    var lv = Math.max(0, Math.min(11, s.paperWear || 0)), fantasyOn = s.decor === "fantasy";
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    if (!lv && !fantasyOn) return false;
    var r = rng(0.4242);
    // edge darkening, like old paper
    if (lv) {
      var gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.62);
      gr.addColorStop(0, "rgba(120,80,40,0)"); gr.addColorStop(1, "rgba(110,70,30," + Math.min(0.55, lv * 0.05) + ")");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    // fold creases: a light ridge beside a shadow
    if (lv >= 2) {
      var folds = [[w / 2, 0, w / 2, h]];
      if (lv >= 3) folds.push([0, h / 2, w, h / 2]);
      if (lv >= 6) folds.push([w / 4, 0, w / 4, h], [w * 3 / 4, 0, w * 3 / 4, h]);
      folds.forEach(function (f) {
        var vx = f[2] - f[0], vy = f[3] - f[1], L = Math.hypot(vx, vy), nx = -vy / L, ny = vx / L;
        for (var t = 0; t < 2; t++) {
          g.beginPath(); g.moveTo(f[0] + nx * (t ? 1.5 : -1), f[1] + ny * (t ? 1.5 : -1));
          for (var u = 0.05; u <= 1.0001; u += 0.05) g.lineTo(f[0] + vx * u + wob(r, 1.2) + nx * (t ? 1.5 : -1), f[1] + vy * u + wob(r, 1.2) + ny * (t ? 1.5 : -1));
          g.strokeStyle = t ? "rgba(255,250,235,0.35)" : "rgba(90,60,30," + Math.min(0.35, 0.1 + lv * 0.025) + ")";
          g.lineWidth = t ? 2 : 1.2 + lv * 0.08; g.stroke();
        }
        // wear along the fold
        if (lv >= 5) for (var c = 0; c < lv * 2; c++) { var u2 = r(); g.beginPath(); g.arc(f[0] + vx * u2 + wob(r, 2), f[1] + vy * u2 + wob(r, 2), 0.6 + r() * 1.6, 0, 7); g.fillStyle = "rgba(255,250,240,0.5)"; g.fill(); }
      });
    }
    // torn, ragged edges: a wavy line with fine jags and a few broad bites taken out
    if (lv >= 7) {
      var depth = 4 + (lv - 7) * 4, desk = "#241a12";
      g.fillStyle = desk;
      [[0, 0, w, 0, 0, 1], [w, 0, w, h, -1, 0], [w, h, 0, h, 0, -1], [0, h, 0, 0, 1, 0]].forEach(function (e) {
        var len = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.max(40, Math.round(len / 4));
        var p1 = r() * 6, p2 = r() * 6, a1 = 6 + r() * 6, a2 = 17 + r() * 10, bites = [];
        for (var bI = 0; bI < Math.round((lv - 6) * 0.8 + r()); bI++) bites.push([r(), 0.02 + r() * 0.05, depth * (1.5 + r() * 2.5)]);
        g.beginPath(); g.moveTo(e[0], e[1]);
        for (var i = 0; i <= n; i++) {
          var u = i / n, x = e[0] + (e[2] - e[0]) * u, y = e[1] + (e[3] - e[1]) * u;
          var d = depth * (0.55 + 0.25 * Math.sin(u * a1 + p1) + 0.15 * Math.sin(u * a2 + p2)) + depth * 0.35 * r();
          bites.forEach(function (bt) { var t = (u - bt[0]) / bt[1]; d += bt[2] * Math.exp(-t * t); });
          g.lineTo(x + e[4] * d, y + e[5] * d);
        }
        g.lineTo(e[2], e[3]); g.closePath(); g.fill();
      });
      // a big tear at 11
      if (lv === 11) {
        g.beginPath(); g.moveTo(w * 0.62, 0);
        var x = w * 0.62, y = 0;
        for (var i = 0; i < 14; i++) { x += wob(r, 14) - 2; y += h * 0.018 + r() * 6; g.lineTo(x, y); }
        g.lineTo(x + 8, y - 2);
        for (i = 0; i < 14; i++) { x += wob(r, 10) + 3; y -= h * 0.018 + r() * 6; g.lineTo(x + 10, Math.max(0, y)); }
        g.closePath(); g.fill();
      }
    }
    // compass rose on the right, above Google's zoom buttons (the left edge sits under its side panel)
    if (fantasyOn) compass(g, w - 95, h - 250, 46, s.decorInk || "#3a2a1c", s.decorPaper || s.neutralColor || "#efe2c4");
    return true;
  }
  function compass(g, x, y, R, ink, paper) {
    g.save(); g.translate(x, y); g.strokeStyle = ink; g.fillStyle = paper; g.lineJoin = "round";
    g.beginPath(); g.arc(0, 0, R * 0.62, 0, 7); g.lineWidth = 1; g.stroke();
    g.beginPath(); g.arc(0, 0, R * 0.56, 0, 7); g.lineWidth = 0.6; g.stroke();
    for (var i = 0; i < 32; i++) { var a = i / 32 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56); g.lineTo(Math.cos(a) * R * (i % 4 ? 0.6 : 0.66), Math.sin(a) * R * (i % 4 ? 0.6 : 0.66)); g.lineWidth = 0.6; g.stroke(); }
    function point(a, len, wid) {
      var c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
      // two halves: one inked, one paper
      g.beginPath(); g.moveTo(0, 0); g.lineTo(c * len, s * len); g.lineTo(px * wid, py * wid); g.closePath(); g.fillStyle = ink; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(c * len, s * len); g.lineTo(-px * wid, -py * wid); g.closePath(); g.fillStyle = paper; g.fill(); g.lineWidth = 0.8; g.stroke();
    }
    for (i = 0; i < 4; i++) point(i * 1.5708 + 0.7854, R * 0.5, R * 0.09);
    for (i = 0; i < 4; i++) point(i * 1.5708 - 1.5708, R, R * 0.13);
    g.beginPath(); g.arc(0, 0, R * 0.06, 0, 7); g.fillStyle = paper; g.fill(); g.stroke();
    g.fillStyle = ink; g.font = "italic 600 " + Math.round(R * 0.36) + "px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillText("N", 0, -R * 1.06);
    g.restore();
  }

  function draw(g, info, s) {
    if (s.decor === "fantasy") fantasy(g, info, s);
    if (s.paperWear) wear(g, info, s);
  }
  function wanted(s) { return s.decor === "fantasy" || (s.paperWear || 0) > 0; }

  return { draw: draw, frame: frame, wanted: wanted };
})();
