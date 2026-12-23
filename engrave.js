// Wonder Maps · Fantasy Realm, engraved: hachured relief, cliffs, woods, period lettering and
// copperplate water, in the manner of 18th and 19th-century survey maps and sea charts.
// Called from decor.js with its helpers. Map data for lettering, cliffs and woods:
// © OpenStreetMap contributors, © OpenMapTiles, tiles by OpenFreeMap.
var RSEngrave = (function () {
  // a canvas: on the page, or an OffscreenCanvas when drawing in the background worker
  function newCanvas() { return typeof document !== "undefined" && document.createElement ? document.createElement("canvas") : new OffscreenCanvas(1, 1); }
  var H = null; // helpers from decor.js: hash, rng, rgba, hexRgb, vtTile
  function init(helpers) { H = helpers; }

  // ---------- fonts (IM Fell English, SIL Open Font License) ----------
  var FONTS = { ready: false, fraktur: false };
  function setFontsReady() { FONTS.ready = true; }
  // M: the current style's engraving settings (Munster: Fraktur, German, dense)
  var M = { gl: false, fr: false, de: false, dense: 1, script: "", local: false, boxed: false, cyr: false, kind: "", red: "#8e2f1e" };
  // Latin to Cyrillic, roughly as a Soviet cartographer would have transcribed a foreign name
  var CYR2 = [["shch", "\u0449"], ["sch", "\u0448"], ["tsch", "\u0447"], ["sh", "\u0448"], ["ch", "\u0447"], ["zh", "\u0436"], ["kh", "\u0445"], ["ts", "\u0446"], ["tz", "\u0446"],
    ["ya", "\u044f"], ["yu", "\u044e"], ["yo", "\u0451"], ["ph", "\u0444"], ["th", "\u0442"], ["qu", "\u043a\u0432"], ["ck", "\u043a"], ["ee", "\u0438"], ["oo", "\u0443"], ["ou", "\u0443"], ["ie", "\u0438"]];
  var CYR1 = { a: "\u0430", b: "\u0431", d: "\u0434", e: "\u0435", f: "\u0444", g: "\u0433", h: "\u0445", i: "\u0438", j: "\u0434\u0436", k: "\u043a", l: "\u043b", m: "\u043c",
    n: "\u043d", o: "\u043e", p: "\u043f", q: "\u043a", r: "\u0440", s: "\u0441", t: "\u0442", u: "\u0443", v: "\u0432", w: "\u0432", x: "\u043a\u0441", z: "\u0437",
    "\u00e9": "\u0435", "\u00e8": "\u0435", "\u00ea": "\u0435", "\u00e4": "\u0435", "\u00f6": "\u0451", "\u00fc": "\u044e", "\u00df": "\u0441\u0441", "\u00e5": "\u043e", "\u00f8": "\u0451",
    "\u00e6": "\u0435", "\u00e1": "\u0430", "\u00ed": "\u0438", "\u00f3": "\u043e", "\u00fa": "\u0443", "\u00e0": "\u0430", "\u00f1": "\u043d\u044c", "\u00e7": "\u0441", "\u0101": "\u0430", "\u014d": "\u043e", "\u016b": "\u0443" };
  function cyrWord(w) {
    var lo = w.toLowerCase(), out = "", i = 0, V = "aeiouy";
    while (i < lo.length) {
      var hit = null;
      for (var d = 0; d < CYR2.length; d++) if (lo.substr(i, CYR2[d][0].length) === CYR2[d][0]) { hit = CYR2[d]; break; }
      if (hit) { out += hit[1]; i += hit[0].length; continue; }
      var ch = lo[i], nx = lo[i + 1] || "";
      if (ch === "c") out += "eiy".indexOf(nx) >= 0 && nx ? "\u0446" : "\u043a";
      else if (ch === "y") out += i === lo.length - 1 ? "\u0438" : V.indexOf(nx) >= 0 ? "\u0439" : "\u0438";
      else if (ch === "e" && i === 0) out += "\u044d";
      else if (CYR1[ch]) out += CYR1[ch];
      else out += ch;
      i++;
    }
    return w[0] && w[0] !== w[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out;
  }
  function cyr(n) {
    if (!n || /[\u0400-\u04ff\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(n)) return n;
    return n.replace(/[A-Za-z\u00c0-\u017f]+/g, cyrWord);
  }
  var CJK = "'Yu Mincho', 'YuMincho', 'Hiragino Mincho ProN', 'Noto Serif CJK JP', 'Noto Serif JP', 'MS Mincho', serif";
  function face(kind, px, fraktur) {
    if (M.script === "sans") return (kind === "it" ? "italic " : "") + (kind === "title" || kind === "sc" ? "bold " : "") + px.toFixed(1) + "px 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif";
    if (M.script === "sov") return (kind === "it" ? "italic " : kind === "sc" || kind === "title" ? "bold " : "") + px.toFixed(1) + "px 'Arial Narrow', 'PT Sans Narrow', 'Liberation Sans Narrow', Arial, 'DejaVu Sans', sans-serif";
    if (M.script === "brush" && FONTS.brush) return px.toFixed(1) + "px RSBrush, " + CJK;
    if (M.script === "script" && FONTS.script && (kind === "rm" || kind === "it"))
      return (px * 1.32).toFixed(1) + "px RSScript, 'Snell Roundhand', cursive";
    if (fraktur == null ? M.fr : fraktur) {
      var famF = kind === "title" ? "RSFrakturCook" : "RSFraktur";
      return px.toFixed(1) + "px " + famF + ", 'Old English Text MT', 'UnifrakturMaguntia', serif";
    }
    var fam = kind === "sc" || kind === "title" ? "RSFellSC" : "RSFell";
    var it = kind === "it" ? "italic " : "";
    return it + px.toFixed(1) + "px " + fam + ", 'Iowan Old Style', Georgia, 'Times New Roman', serif";
  }

  function jit(x, y, sd) {   // fast integer hash, 0..1
    var h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(sd, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function nice(v) {
    var steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];
    for (var i = 0; i < steps.length; i++) if (steps[i] >= v) return steps[i];
    return 2000;
  }

  // ---------- elevation grid in canvas space ----------
  function elevGrid(info, cssCell) {
    var k = info.scale, cs = Math.max(2, cssCell * k), gw = Math.ceil(info.W / cs) + 2, gh = Math.ceil(info.H / cs) + 2;
    var E = new Float32Array(gw * gh), src = info.elevHi || info.elevPx;
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) E[j * gw + i] = src(i * cs, j * cs);
    // one light 3x3 smoothing pass: strokes follow the landform, not the data's pixel steps
    var S = new Float32Array(gw * gh);
    for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) {
      var q = j * gw + i, sum = 0, wsum = 0;
      for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
        var ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) continue;
        var v = E[jj * gw + ii]; if (v !== v) continue;
        var w = (di ? 1 : 2) * (dj ? 1 : 2); sum += v * w; wsum += w;
      }
      S[q] = E[q] === E[q] && wsum ? sum / wsum : NaN;
    }
    return { cs: cs, gw: gw, gh: gh, E: S };
  }
  function sampleE(G, x, y) {
    var fx = x / G.cs, fy = y / G.cs, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= G.gw - 1 || j >= G.gh - 1) return NaN;
    var ax = fx - i, ay = fy - j, q = j * G.gw + i, E = G.E;
    return (E[q] * (1 - ax) + E[q + 1] * ax) * (1 - ay) + (E[q + G.gw] * (1 - ax) + E[q + G.gw + 1] * ax) * ay;
  }

  // ---------- hachures ----------
  // Strokes run straight down the slope between contour levels (left unseen), starting just
  // below each level and stopping just above the next: rows of fine lines, dense and heavy on
  // steep ground, sparse on gentle ground, none on the flat. Slopes facing the light (north-west)
  // are drawn finer, those facing away heavier, as on the Swiss Dufour map.
  function hachures(g, info, s, ink) {
    var tH = performance.now();
    try { return hachures0(g, info, s, ink); } finally { LAST.msHach = (LAST.msHach || 0) + Math.round(performance.now() - tH); }
  }
  function hachures0(g, info, s, ink) {
    var k = info.scale, mPerCss = info.mPerTilePx * info.tilePxPerCss, mPerPx = mPerCss / k;
    var G = elevGrid(info, 2.4);
    // contour interval from the slopes in view: the steeper third of the land gets rows
    // about 7 screen px deep (gentler ground longer rows, capped; flat ground none)
    var gs = [];
    for (var jq = 1; jq < G.gh - 1; jq += 3) for (var iq = 1; iq < G.gw - 1; iq += 3) {
      var qq = jq * G.gw + iq, e0 = G.E[qq];
      if (!(e0 > 1)) continue;
      var gx0 = (G.E[qq + 1] - G.E[qq - 1]) / (2 * G.cs * mPerPx), gy0 = (G.E[qq + G.gw] - G.E[qq - G.gw]) / (2 * G.cs * mPerPx), gm0 = Math.hypot(gx0, gy0);
      if (gm0 > 0.04) gs.push(gm0);
    }
    if (gs.length < 30) return G;
    gs.sort(function (a, b) { return a - b; });
    var p70 = gs[Math.floor(gs.length * 0.7)];
    var dn = M.dense;
    var I = nice(Math.max(2, p70 * 7 / dn * mPerCss));
    var d = 3.0 / Math.sqrt(M.dense) * info.tilePxPerCss;   // seed spacing, in world px (stable while panning)
    var stepPx = 1.0 * k, maxSteps = Math.round(15 * k / stepPx), gMin = Math.max(0.025, p70 * 0.28 / dn);
    if (M.rock) gMin = Math.max(gMin, 0.7);   // rock faces only: slopes over about 35 degrees
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0 = Math.floor(a0[0] / d), x1 = Math.ceil(a1[0] / d), y0 = Math.floor(a0[1] / d), y1 = Math.ceil(a1[1] / d);
    if ((x1 - x0) * (y1 - y0) > 1.6e6) return;
    var LX = -0.7071, LY = -0.7071;            // light from the north-west (screen up-left)
    var NB = 6, paths = [], lit = [];
    for (var b = 0; b < NB; b++) { paths.push(new Path2D()); lit.push(new Path2D()); }
    var o = info.fromWorld(0, 0), q1 = info.fromWorld(d, d), sx = (q1[0] - o[0]) / d, sy = (q1[1] - o[1]) / d;
    var seedPx = d * sx;
    // slopes worked out once per cell; strokes read the nearest cell
    var GX = new Float32Array(G.gw * G.gh), GY = new Float32Array(G.gw * G.gh), den = 2 * G.cs * mPerPx;
    for (var gj = 1; gj < G.gh - 1; gj++) for (var gi = 1; gi < G.gw - 1; gi++) {
      var gq = gj * G.gw + gi;
      GX[gq] = (G.E[gq + 1] - G.E[gq - 1]) / den; GY[gq] = (G.E[gq + G.gw] - G.E[gq - G.gw]) / den;
    }
    var GR = [0, 0];
    function grad(x, y) {
      var i = Math.round(x / G.cs), j = Math.round(y / G.cs);
      if (i < 1 || j < 1 || i >= G.gw - 1 || j >= G.gh - 1) { GR[0] = NaN; GR[1] = NaN; return GR; }
      var q = j * G.gw + i; GR[0] = GX[q]; GR[1] = GY[q]; return GR;
    }
    for (var yy = y0; yy <= y1; yy++) {
      for (var xx = x0; xx <= x1; xx++) {
        var jx = jit(xx, yy, 911) - 0.5, jy = jit(xx, yy, 912) - 0.5;
        var px = o[0] + (xx + 0.5 + jx * 0.7) * d * sx, py = o[1] + (yy + 0.5 + jy * 0.7) * d * sy;
        var ci = Math.round(px / G.cs), cj = Math.round(py / G.cs);
        if (ci < 1 || cj < 1 || ci >= G.gw - 1 || cj >= G.gh - 1) continue;
        var cq = cj * G.gw + ci, grx = GX[cq], gry = GY[cq], gm = Math.sqrt(grx * grx + gry * gry);
        if (!(gm > gMin)) continue;
        var e = sampleE(G, px, py);
        if (!(e > 1)) continue;
        // keep only seeds in the strip just below a contour level: they sit in a row along it
        var lvTop = Math.ceil(e / I) * I, below = lvTop - e;
        if (below > gm * seedPx * mPerPx * 1.05) continue;
        var stopAt = lvTop - I * 0.9, x = px, y = py, n = 0, pts = [x, y];
        for (; n < maxSteps; n++) {
          var gg = grad(x, y), m = Math.hypot(gg[0], gg[1]);
          if (!(m > gMin * 0.6)) break;
          x -= gg[0] / m * stepPx; y -= gg[1] / m * stepPx;
          var ee = sampleE(G, x, y);
          if (!(ee > stopAt) || !(ee > 0.5)) break;
          pts.push(x, y);
        }
        if (pts.length < 6) continue;
        var bucket = Math.min(NB - 1, Math.floor(Math.min(1, gm / (p70 * 2.2)) * NB));
        var dxs = -grx / gm, dys = -gry / gm, facing = dxs * LX + dys * LY; // >0: downhill towards the light
        var P = facing > 0.25 ? lit[bucket] : paths[bucket];
        P.moveTo(pts[0], pts[1]);
        for (var t = 2; t < pts.length; t += 2) P.lineTo(pts[t], pts[t + 1]);
      }
    }
    g.save(); g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round";
    for (b = 0; b < NB; b++) {
      var f = (b + 0.5) / NB;
      var wm = dn > 1 ? 1.3 : 1, sh = s.decorShade || 1, lt = s.decorLit || 1;
      g.globalAlpha = Math.min(1, (0.55 + 0.4 * f) * wm * Math.min(1.2, sh)); g.lineWidth = (0.32 + 1.0 * f) * k * wm * sh; g.stroke(paths[b]);
      g.globalAlpha = Math.min(1, (0.35 + 0.3 * f) * wm * lt); g.lineWidth = (0.22 + 0.45 * f) * k * wm * lt; g.stroke(lit[b]);
    }
    g.restore();
    G.gMax = p70 * 0.9;
    return G;
  }

  // ---------- vector features for the view ----------
  // Lettering, cliffs and woods come from tiles one zoom level coarser than the view
  // (fewer, more important names; a quarter of the downloads).
  function viewTiles(info, zl, cb, cap) {
    var f = Math.pow(2, zl - info.tz), n = Math.pow(2, zl);
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var tx0 = Math.floor(a0[0] * f / 256), tx1 = Math.floor(a1[0] * f / 256);
    var ty0 = Math.max(0, Math.floor(a0[1] * f / 256)), ty1 = Math.min(n - 1, Math.floor(a1[1] * f / 256));
    if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > (cap || 64)) return;
    var o = info.fromWorld(0, 0), q = info.fromWorld(256, 256), sx = (q[0] - o[0]) / 256, sy = (q[1] - o[1]) / 256;
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var d = H.vtTile(zl, ((tx % n) + n) % n, ty);
      if (!d) continue;
      var span = 256 / f / d.ext, bx = tx * 256 / f, by = ty * 256 / f;
      cb(d, function (u, v) { return [o[0] + (bx + u * span) * sx, o[1] + (by + v * span) * sy]; });
    }
  }
  // tile coordinates to canvas pixels, dropping points closer than about half a pixel to the last one
  // kept: zoomed out, a road or coast carries far more detail than the screen can show
  function toPts(arr, from, P) {
    var out = [], lx = 1e9, ly = 1e9, last = arr.length - 2;
    for (var i = from; i + 1 < arr.length; i += 2) {
      var p = P(arr[i], arr[i + 1]), dx = p[0] - lx, dy = p[1] - ly;
      if (dx * dx + dy * dy < 0.36 && i < last) continue;
      out.push(p[0], p[1]); lx = p[0]; ly = p[1];
    }
    return out;
  }

  // Cliffs: a firm line with short ticks falling away on the drop side (the right of the way).
  function cliffs(g, info, list, ink) {
    if (!list.length) return;
    var k = info.scale, line = new Path2D(), ticks = new Path2D(), tick = 3.2 * k, gap = 2.3 * k;
    list.forEach(function (p) {
      line.moveTo(p[0], p[1]);
      var carry = 0;
      for (var i = 2; i < p.length; i += 2) {
        line.lineTo(p[i], p[i + 1]);
        var dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], L = Math.hypot(dx, dy);
        if (!L) continue;
        var nx = -dy / L, ny = dx / L;                       // right-hand normal in screen space
        for (var t = gap - carry; t < L; t += gap) {
          var x = p[i - 2] + dx * t / L, y = p[i - 1] + dy * t / L, len = tick * (0.7 + 0.6 * H.hash(Math.round(x), Math.round(y), 7));
          ticks.moveTo(x, y); ticks.lineTo(x - nx * len, y - ny * len);
        }
        carry = (L + carry) % gap;
      }
    });
    g.save(); g.strokeStyle = ink; g.lineCap = "round";
    g.globalAlpha = 0.9; g.lineWidth = 1.0 * k; g.stroke(line);
    g.globalAlpha = 0.7; g.lineWidth = 0.55 * k; g.stroke(ticks);
    g.restore();
  }

  // Woods: little hand-drawn trees on a world-fixed scatter inside the woodland outlines.
  function woods(g, info, rings, ink, paperCol, G) {
    if (!rings.length) return;
    var k = info.scale, cs = 4 * k, mw = Math.ceil(info.W / cs), mh = Math.ceil(info.H / cs);
    var mc = new OffscreenCanvas(mw, mh), mg = mc.getContext("2d");
    mg.fillStyle = "#fff"; mg.beginPath();
    rings.forEach(function (p) { mg.moveTo(p[0] / cs, p[1] / cs); for (var i = 2; i < p.length; i += 2) mg.lineTo(p[i] / cs, p[i + 1] / cs); mg.closePath(); });
    mg.fill("evenodd");
    var mask = mg.getImageData(0, 0, mw, mh).data;
    var d = 12 / Math.sqrt(M.dense) * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var mPerPx = info.mPerTilePx * info.tilePxPerCss / k;
    var x0 = Math.floor(a0[0] / d), x1 = Math.ceil(a1[0] / d), y0 = Math.floor(a0[1] / d), y1 = Math.ceil(a1[1] / d);
    if ((x1 - x0) * (y1 - y0) > 60000) return;
    var trees = [];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      if (H.hash(x, y, 31) > 0.7) continue;
      var p = info.fromWorld((x + 0.15 + H.hash(x, y, 32) * 0.7 + (y & 1) * 0.5) * d, (y + 0.15 + H.hash(x, y, 33) * 0.7) * d);
      var mi = Math.floor(p[0] / cs), mj = Math.floor(p[1] / cs);
      if (mi < 0 || mj < 0 || mi >= mw || mj >= mh || !mask[(mj * mw + mi) * 4 + 3]) continue;
      if (G && G.gMax) {   // steep ground is left to the hachures
        var e1 = sampleE(G, p[0] + 3 * k, p[1]), e0 = sampleE(G, p[0] - 3 * k, p[1]), f1 = sampleE(G, p[0], p[1] + 3 * k), f0 = sampleE(G, p[0], p[1] - 3 * k);
        if (Math.hypot(e1 - e0, f1 - f0) / (6 * k * mPerPx) > G.gMax) continue;
      }
      trees.push([p[0], p[1], H.hash(x, y, 34)]);
    }
    trees.sort(function (a, b) { return a[1] - b[1]; });
    g.save(); g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round";
    trees.forEach(function (t) {
      var r = (1.6 + t[2] * 0.7) * k, x = t[0], y = t[1];
      g.globalAlpha = 1; g.fillStyle = paperCol;
      g.beginPath(); g.arc(x, y - r, r, 0, 6.2832); g.fill();
      g.globalAlpha = 0.7; g.lineWidth = 0.55 * k;
      g.beginPath(); g.arc(x, y - r, r, Math.PI * 0.85, Math.PI * 2.35); g.stroke();
      // shadow side: a few short strokes on the lower right of the crown
      g.globalAlpha = 0.6; g.lineWidth = 0.45 * k; g.beginPath();
      for (var h = 0; h < 3; h++) { var a = 0.15 + h * 0.35; g.moveTo(x + Math.cos(a) * r * 0.2, y - r + Math.sin(a) * r * 0.2); g.lineTo(x + Math.cos(a) * r * 0.95, y - r + Math.sin(a) * r * 0.95); }
      g.stroke();
      g.globalAlpha = 0.85; g.lineWidth = 0.6 * k; g.beginPath(); g.moveTo(x, y - r * 0.1); g.lineTo(x, y + r * 0.5); g.stroke();
    });
    g.restore();
  }

  // ---------- roads, railways and borders ----------
  function polyPath2(list) {
    var P = new Path2D();
    list.forEach(function (p) { P.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); });
    return P;
  }
  // hand-tinted band along frontiers (under the hachures)
  function borderBands(g, info, borders, col, vz, palette) {
    var k = info.scale, c2 = [], c4 = [];
    if (palette) {   // each frontier washed in its own colour, as the colourists did
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      borders.forEach(function (b) {
        var p = b.pts; if (p.length < 4) return;
        g.strokeStyle = palette[Math.floor(jit(Math.round(p[0] / 50), Math.round(p[1] / 50), 81) * palette.length)];
        g.globalAlpha = b.lv === 2 ? 0.42 : 0.22; g.lineWidth = (b.lv === 2 ? 10 : 6) * k;
        var P = new Path2D(); P.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); g.stroke(P);
      });
      g.restore(); return;
    }
    borders.forEach(function (b) { (b.lv === 2 ? c2 : c4).push(b.pts); });
    g.save(); g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = col;
    if (c2.length) { g.globalAlpha = 0.26; g.lineWidth = 8 * k; g.stroke(polyPath2(c2)); }
    if (c4.length && vz >= 5) { g.globalAlpha = 0.13; g.lineWidth = 5 * k; g.stroke(polyPath2(c4)); }
    g.restore();
  }
  function borderLines(g, info, borders, ink, vz, dotted) {
    if (M.gl) return;
    var k = info.scale, c2 = [], c4 = [];
    if (dotted) {
      borders.forEach(function (b) { (b.lv === 2 ? c2 : c4).push(b.pts); });
      g.save(); g.strokeStyle = ink; g.lineCap = "round";
      if (c4.length && vz >= 5) { g.globalAlpha = 0.6; g.lineWidth = 1.1 * k; g.setLineDash([0.1, 3.2 * k]); g.stroke(polyPath2(c4)); }
      if (c2.length) { g.globalAlpha = 0.9; g.lineWidth = 1.7 * k; g.setLineDash([0.1, 3.4 * k]); g.stroke(polyPath2(c2)); }
      g.restore(); return;
    }
    borders.forEach(function (b) { (b.lv === 2 ? c2 : c4).push(b.pts); });
    g.save(); g.strokeStyle = ink; g.lineCap = "butt"; g.lineJoin = "round";
    if (c4.length && vz >= 5) { g.globalAlpha = 0.6; g.lineWidth = 0.85 * k; g.setLineDash([5 * k, 3 * k]); g.stroke(polyPath2(c4)); }
    if (c2.length) { g.globalAlpha = 0.9; g.lineWidth = 1.4 * k; g.setLineDash([9 * k, 3 * k, 2 * k, 3 * k]); g.stroke(polyPath2(c2)); }
    g.restore();
  }
  // roads as on engraved maps: main roads double-ruled (inked edges, coloured or paper centre),
  // lesser roads single lines, railways the black-and-white chequered line
  function roads(g, info, list, ink, paperCol, fill, vz, mode) {
    if (!list.length || M.gl) return;
    if (mode === "red" || mode === "trail" || mode === "thin") {
      var k2 = info.scale, zf2 = Math.max(0.6, Math.min(1.15, (vz - 5) / 8)), mr = vz < 8 ? 2 : vz < 10 ? 3 : vz < 12 ? 4 : 5;
      if (mode === "red") mr = vz < 10 ? 2 : vz < 12 ? 3 : 4;
      var main = [], minor = [], rail = [];
      list.forEach(function (r) { if (r.rk === 6) { if (mode !== "red" && vz >= 9) rail.push(r.pts); } else if (r.rk <= mr) (r.rk <= 3 ? main : minor).push(r.pts); });
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      if (mode === "red") {
        g.strokeStyle = fill; g.globalAlpha = 0.55; g.lineWidth = 1.0 * k2 * zf2; if (minor.length) g.stroke(polyPath2(minor));
        g.globalAlpha = 0.9; g.lineWidth = 2.4 * k2 * zf2; if (main.length) g.stroke(polyPath2(main));
      } else if (mode === "trail") {
        g.strokeStyle = ink; g.globalAlpha = 0.85; g.setLineDash([6 * k2, 3 * k2]);
        g.lineWidth = 1.1 * k2 * zf2; if (main.length) g.stroke(polyPath2(main));
        g.globalAlpha = 0.6; g.lineWidth = 0.7 * k2 * zf2; if (minor.length) g.stroke(polyPath2(minor));
        g.setLineDash([]);
      } else {
        g.strokeStyle = ink; g.globalAlpha = 0.6; g.lineWidth = 0.9 * k2 * zf2; if (main.length) g.stroke(polyPath2(main));
        g.globalAlpha = 0.4; g.lineWidth = 0.5 * k2 * zf2; if (minor.length) g.stroke(polyPath2(minor));
      }
      if (rail.length) {
        var R2 = polyPath2(rail); g.globalAlpha = 1; g.lineCap = "butt"; g.strokeStyle = ink; g.lineWidth = 2.1 * k2 * zf2; g.stroke(R2);
        g.strokeStyle = paperCol; g.lineWidth = 1.0 * k2 * zf2; g.setLineDash([5 * k2, 5 * k2]); g.stroke(R2); g.setLineDash([]);
      }
      g.restore();
      return;
    }
    var k = info.scale, zf = Math.max(0.55, Math.min(1.15, (vz - 5) / 8)), maxRank = vz < 8 ? 2 : vz < 10 ? 3 : vz < 12 ? 4 : 6;
    var by = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    list.forEach(function (r) { if (r.rk <= maxRank || r.rk === 6 && vz >= 9) by[r.rk].push(r.pts); });
    var P = {}; for (var r = 1; r <= 6; r++) P[r] = by[r].length ? polyPath2(by[r]) : null;
    g.save(); g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = ink;
    if (P[5]) { g.globalAlpha = 0.6; g.lineWidth = 0.6 * k * zf; g.stroke(P[5]); }
    if (P[4]) { g.globalAlpha = 0.85; g.lineWidth = 1.0 * k * zf; g.stroke(P[4]); }
    // casings first, so junctions join cleanly, then the centres
    var cas = { 1: 3.8, 2: 3.1, 3: 2.5 }, mid = { 1: 2.1, 2: 1.6, 3: 1.2 };
    g.globalAlpha = 1;
    [3, 2, 1].forEach(function (rk) { if (P[rk]) { g.strokeStyle = ink; g.lineWidth = cas[rk] * k * zf; g.stroke(P[rk]); } });
    [3, 2, 1].forEach(function (rk) { if (P[rk]) { g.strokeStyle = rk === 3 ? paperCol : fill; g.lineWidth = mid[rk] * k * zf; g.stroke(P[rk]); } });
    if (P[6]) {
      g.lineCap = "butt"; g.strokeStyle = ink; g.lineWidth = 2.3 * k * zf; g.stroke(P[6]);
      g.strokeStyle = paperCol; g.lineWidth = 1.1 * k * zf; g.setLineDash([5 * k, 5 * k]); g.stroke(P[6]); g.setLineDash([]);
    }
    g.restore();
  }

  // ---------- Admiralty: soundings and depth contours ----------
  function depthField(info, vz) {
    var zd = Math.max(1, Math.min(10, Math.floor(vz) - 1)), f = Math.pow(2, zd - info.tz), n = Math.pow(2, zd);
    var o = info.fromWorld(0, 0), q = info.fromWorld(256, 256), sx = (q[0] - o[0]) / 256, sy = (q[1] - o[1]) / 256;
    return function (px, py) {      // canvas px -> depth in metres (negative at sea), or NaN
      var wx = (px - o[0]) / sx * f, wy = (py - o[1]) / sy * f, tx = Math.floor(wx / 256), ty = Math.floor(wy / 256);
      if (ty < 0 || ty >= n) return NaN;
      var d = H.depthTile(zd, ((tx % n) + n) % n, ty);
      if (!d) return NaN;
      var u = (wx - tx * 256) / 4 - 0.5, v = (wy - ty * 256) / 4 - 0.5, i = Math.max(0, Math.min(62, Math.floor(u))), j = Math.max(0, Math.min(62, Math.floor(v)));
      var a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j));
      return (d[j * 64 + i] * (1 - a) + d[j * 64 + i + 1] * a) * (1 - b) + (d[(j + 1) * 64 + i] * (1 - a) + d[(j + 1) * 64 + i + 1] * a) * b;
    };
  }
  function admiralty(g, info, cg, ink, vz) {
    if (!cg.anySea) return;
    var k = info.scale, depth = depthField(info, vz), cs = cg.cs, gw = cg.gw, gh = cg.gh;
    var D = new Float32Array(gw * gh);
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) {
      var q = j * gw + i;
      D[q] = cg.sea[q] ? Math.max(0, -depth(i * cs, j * cs)) / 1.8288 : 0;   // fathoms; land counts as 0
      if (cg.sea[q] && !(D[q] === D[q])) D[q] = 0;
    }
    // shoal water tinted, as on later Admiralty charts (under 10 fathoms)
    var c = newCanvas(); c.width = gw; c.height = gh;
    var x = c.getContext("2d"), img = x.createImageData(gw, gh), dd = img.data;
    for (q = 0; q < D.length; q++) if (cg.sea[q] && D[q] < 10) { var o = q * 4; dd[o] = 150; dd[o + 1] = 196; dd[o + 2] = 214; dd[o + 3] = Math.round(110 * (1 - D[q] / 14)); }
    x.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(c, -cs / 2, -cs / 2, gw * cs, gh * cs); g.restore();
    // depth contours: dotted at 5, 10, 20 fathoms, dashed at 50 and 100
    var seg = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [0, 1], 5: [3, 0, 2, 1], 6: [0, 2], 7: [3, 0], 8: [3, 0], 9: [0, 2], 10: [3, 2, 0, 1], 11: [0, 1], 12: [3, 1], 13: [2, 1], 14: [3, 2] };
    [[5, [0.1, 2.6]], [10, [0.1, 2.2]], [20, [0.1, 1.6, 0.1, 4]], [50, [4, 2.5]], [100, [7, 3]]].forEach(function (lv) {
      var L = lv[0], P = new Path2D(), any = false;
      for (var j2 = 0; j2 < gh - 1; j2++) for (var i2 = 0; i2 < gw - 1; i2++) {
        var a = D[j2 * gw + i2], b = D[j2 * gw + i2 + 1], cc = D[(j2 + 1) * gw + i2 + 1], d = D[(j2 + 1) * gw + i2];
        var idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (cc > L ? 2 : 0) | (d > L ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        var x0 = i2 * cs, y0 = j2 * cs;
        var E = [[x0 + cs * (L - a) / ((b - a) || 1e-6), y0], [x0 + cs, y0 + cs * (L - b) / ((cc - b) || 1e-6)],
          [x0 + cs * (L - d) / ((cc - d) || 1e-6), y0 + cs], [x0, y0 + cs * (L - a) / ((d - a) || 1e-6)]], sg = seg[idx];
        for (var t = 0; t < sg.length; t += 2) { P.moveTo(E[sg[t]][0], E[sg[t]][1]); P.lineTo(E[sg[t + 1]][0], E[sg[t + 1]][1]); any = true; }
      }
      if (!any) return;
      g.save(); g.strokeStyle = ink; g.globalAlpha = 0.7; g.lineCap = "round"; g.lineWidth = (L < 50 ? 0.9 : 0.6) * k;
      g.setLineDash(lv[1].map(function (v) { return v * k; })); g.stroke(P); g.restore();
    });
    // soundings: a world-fixed scatter of depths in fathoms, small italic figures
    var sp = 42 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0b = Math.floor(a0[0] / sp), x1b = Math.ceil(a1[0] / sp), y0b = Math.floor(a0[1] / sp), y1b = Math.ceil(a1[1] / sp);
    if ((x1b - x0b) * (y1b - y0b) > 6000) return;
    g.save(); g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = face("it", 9 * k, false);
    var out = [];
    for (var yy = y0b; yy <= y1b; yy++) for (var xx = x0b; xx <= x1b; xx++) {
      var p = info.fromWorld((xx + 0.2 + jit(xx, yy, 41) * 0.6) * sp, (yy + 0.2 + jit(xx, yy, 42) * 0.6) * sp);
      var ii = Math.round(p[0] / cs), jj = Math.round(p[1] / cs);
      if (ii < 0 || jj < 0 || ii >= gw || jj >= gh || !cg.sea[jj * gw + ii] || (cg.Dsea && cg.Dsea[jj * gw + ii] < 1.2)) continue;
      var fm = -depth(p[0], p[1]) / 1.8288;
      if (!(fm > 0.5)) continue;
      out.push([p[0], p[1], fm < 10 ? String(Math.round(fm * 2) / 2).replace(".5", "\u00bd") : String(Math.round(fm))]);
    }
    out.forEach(function (o2) { g.fillText(o2[2], o2[0], o2[1]); });
    g.restore();
  }

  // ---------- Edo: painted mountain clusters and seigaiha seas ----------
  function edoMountains(g, info, G, s) {
    if (!G) return;
    var k = info.scale, cell = 24 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0 = Math.floor(a0[0] / cell) - 1, x1 = Math.ceil(a1[0] / cell) + 1, y0 = Math.floor(a0[1] / cell) - 1, y1 = Math.ceil(a1[1] / cell) + 2;
    if ((x1 - x0) * (y1 - y0) > 20000) return;
    var mPerPx = info.mPerTilePx * info.tilePxPerCss / k, hills = [];
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) {
      var p = info.fromWorld((xx + 0.2 + jit(xx, yy, 51) * 0.6) * cell, (yy + 0.2 + jit(xx, yy, 52) * 0.6) * cell);
      var e = sampleE(G, p[0], p[1]);
      if (!(e > 5)) continue;
      var r = 18 * k, ring = 0, hi = 0;
      for (var a = 0; a < 6; a++) { var v = sampleE(G, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); if (v === v) { ring += v; hi++; } }
      if (!hi) continue;
      var rise = e - ring / hi, rel = rise / (r * mPerPx);            // how much the spot stands above its surroundings
      if (rel < 0.025) continue;
      hills.push([p[0], p[1], Math.min(1.7, 0.7 + rel * 4), jit(xx, yy, 53)]);
    }
    hills.sort(function (a2, b2) { return a2[1] - b2[1]; });
    var dark = s.decorMount || "#3f6b52", light = s.decorMountLight || "#9cc2a0", edge = s.decorInk || "#2a2a22";
    g.save(); g.lineJoin = "round";
    hills.forEach(function (h) {
      var w = (26 + 16 * h[3]) * k * h[2], ht = (13 + 9 * h[3]) * k * h[2], x = h[0], y = h[1] + ht * 0.4;
      var gr = g.createLinearGradient(x, y - ht, x, y);
      gr.addColorStop(0, dark); gr.addColorStop(0.55, H.rgba(light, 0.95)); gr.addColorStop(1, H.rgba(light, 0.0));
      g.beginPath(); g.moveTo(x - w / 2, y);
      g.bezierCurveTo(x - w * 0.42, y - ht * 0.9, x - w * 0.12, y - ht * 1.08, x + w * 0.04, y - ht);
      g.bezierCurveTo(x + w * 0.22, y - ht * 0.95, x + w * 0.42, y - ht * 0.75, x + w / 2, y);
      g.fillStyle = gr; g.globalAlpha = 0.92; g.fill();
      g.globalAlpha = 0.75; g.strokeStyle = edge; g.lineWidth = 0.8 * k;
      g.beginPath(); g.moveTo(x - w / 2, y);
      g.bezierCurveTo(x - w * 0.42, y - ht * 0.9, x - w * 0.12, y - ht * 1.08, x + w * 0.04, y - ht);
      g.bezierCurveTo(x + w * 0.22, y - ht * 0.95, x + w * 0.42, y - ht * 0.75, x + w / 2, y * 1 - ht * 0.05);
      g.stroke();
      // a few brush strokes of texture on the shaded side
      g.globalAlpha = 0.35; g.lineWidth = 0.6 * k; g.beginPath();
      for (var t = 0; t < 3; t++) { var u = 0.1 + t * 0.12; g.moveTo(x + w * u, y - ht * (0.75 - t * 0.15)); g.lineTo(x + w * (u + 0.1), y - ht * (0.3 - t * 0.08)); }
      g.stroke();
    });
    g.restore();
  }
  function seigaiha(g, info, cg, s) {
    if (!cg.anySea) return;
    var k = info.scale, R = 9 * k, tile = newCanvas();
    tile.width = Math.ceil(2 * R); tile.height = Math.ceil(R);
    var tg = tile.getContext("2d"), col = s.decorWaterInk || "#2c4f73";
    tg.strokeStyle = col; tg.lineWidth = 0.7 * k;
    [[R, R], [0, R / 2], [2 * R, R / 2], [0, R * 1.5], [2 * R, R * 1.5], [R, 0]].forEach(function (c) {
      for (var r = R * 0.95; r > 1; r -= R / 3.2) { tg.beginPath(); tg.arc(c[0], c[1], r, Math.PI, 2 * Math.PI); tg.stroke(); }
    });
    var layer = newCanvas(); layer.width = info.W; layer.height = info.H;
    var lg = layer.getContext("2d"), pat = lg.createPattern(tile, "repeat"), w0 = info.toWorld(0, 0);
    if (pat.setTransform) pat.setTransform(new DOMMatrix([1, 0, 0, 1, -((w0[0] / info.tilePxPerCss * k) % tile.width), -((w0[1] / info.tilePxPerCss * k) % tile.height)]));
    lg.fillStyle = pat; lg.globalAlpha = 0.55; lg.fillRect(0, 0, info.W, info.H);
    // keep it to the open sea
    var m = newCanvas(); m.width = cg.gw; m.height = cg.gh;
    var mx = m.getContext("2d"), img = mx.createImageData(cg.gw, cg.gh);
    for (var q = 0; q < cg.sea.length; q++) if (cg.sea[q] && (!cg.Dsea || cg.Dsea[q] > 2.5)) img.data[q * 4 + 3] = 255;
    mx.putImageData(img, 0, 0);
    lg.globalCompositeOperation = "destination-in"; lg.globalAlpha = 1; lg.imageSmoothingEnabled = true;
    lg.drawImage(m, -cg.cs / 2, -cg.cs / 2, cg.gw * cg.cs, cg.gh * cg.cs);
    g.drawImage(layer, 0, 0);
  }

  // ---------- Golden Age atlas: molehill mountains, stippled sea, coloured frontiers ----------
  function molehills(g, info, G, ink, paperCol, painter, cellCss) {
    if (!G) return;
    var k = info.scale, cell = (cellCss || 30) * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0 = Math.floor(a0[0] / cell) - 1, x1 = Math.ceil(a1[0] / cell) + 1, y0 = Math.floor(a0[1] / cell) - 1, y1 = Math.ceil(a1[1] / cell) + 2;
    if ((x1 - x0) * (y1 - y0) > 20000) return;
    var mPerPx = info.mPerTilePx * info.tilePxPerCss / k, cand = [], r = 18 * k;
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) {
      var p = info.fromWorld((xx + 0.2 + jit(xx, yy, 61) * 0.6) * cell, (yy + 0.2 + jit(xx, yy, 62) * 0.6) * cell);
      var e = sampleE(G, p[0], p[1]);
      if (!(e > 5)) continue;
      var n = 0, mx = e, mn = e;
      for (var a = 0; a < 12; a++) {
        var rr = a < 6 ? r : r * 0.5, an = a * 1.047 + (a < 6 ? 0 : 0.52);
        var v = sampleE(G, p[0] + Math.cos(an) * rr, p[1] + Math.sin(an) * rr);
        if (v === v) { n++; if (v > mx) mx = v; if (v < mn) mn = v; }
      }
      if (n < 9 || mx > e + 0.35 * (mx - mn) + 1) continue;    // on the upper part of the ground, not in the valleys
      cand.push([p[0], p[1], mx - mn, jit(xx, yy, 63)]);
    }
    if (!cand.length) return;
    var rs = cand.map(function (c) { return c[2]; }).sort(function (a2, b2) { return a2 - b2; });
    var thr = Math.max(rs[Math.floor(rs.length * 0.6)], Math.min(300, 0.1 * r * mPerPx));
    var hills = cand.filter(function (c) { return c[2] >= thr; });
    hills.sort(function (a2, b2) { return a2[1] - b2[1]; });
    g.save(); g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = ink;
    hills.forEach(function (h) {
      var f = Math.min(1.6, 0.7 + 0.45 * Math.log2(h[2] / thr));
      if (painter) { painter(g, h[0], h[1], f, h[3], k); return; }
      var w = (17 + 9 * h[3]) * k * f, ht = (11 + 7 * h[3]) * k * f, x = h[0], y = h[1] + ht * 0.45;
      var path = new Path2D();
      path.moveTo(x - w / 2, y);
      path.bezierCurveTo(x - w * 0.36, y - ht * 0.9, x - w * 0.1, y - ht * 1.05, x + w * 0.02, y - ht);
      path.bezierCurveTo(x + w * 0.2, y - ht * 0.95, x + w * 0.4, y - ht * 0.65, x + w / 2, y);
      g.globalAlpha = 0.22; g.fillStyle = ink;                // cast shadow to the lower right
      g.beginPath(); g.ellipse(x + w * 0.35, y - ht * 0.02, w * 0.4, ht * 0.14, 0, 0, 6.2832); g.fill();
      g.globalAlpha = 0.55; g.fillStyle = paperCol; g.fill(path);
      g.save(); g.clip(path); g.globalAlpha = 0.85; g.lineWidth = 0.75 * k; g.beginPath();
      var step = Math.max(1.7 * k, w / 9);
      for (var t = x + w * 0.08; t < x + w * 0.6; t += step) { g.moveTo(t, y - ht * 1.1); g.quadraticCurveTo(t + w * 0.02, y - ht * 0.4, t + w * 0.12, y + 1); }
      g.stroke(); g.restore();
      g.globalAlpha = 1; g.lineWidth = 1.15 * k; g.stroke(path);
    });
    g.restore();
  }
  function seaStipple(g, info, cg, k, ink) {
    if (!cg.anySea) return;
    var sp = 3.2 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0 = Math.floor(a0[0] / sp), x1 = Math.ceil(a1[0] / sp), y0 = Math.floor(a0[1] / sp), y1 = Math.ceil(a1[1] / sp);
    if ((x1 - x0) * (y1 - y0) > 900000) return;
    var o = info.fromWorld(0, 0), q = info.fromWorld(sp, sp), sx = q[0] - o[0], sy = q[1] - o[1], P = new Path2D(), r = 0.45 * k;
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) {
      var px = o[0] + (xx + jit(xx, yy, 71)) * sx, py = o[1] + (yy + jit(xx, yy, 72)) * sy;
      var i = Math.round(px / cg.cs), j = Math.round(py / cg.cs);
      if (i < 0 || j < 0 || i >= cg.gw || j >= cg.gh) continue;
      var qq = j * cg.gw + i;
      if (!cg.sea[qq]) continue;
      var ds = cg.Dsea ? cg.Dsea[qq] : 99, pr = 0.08 + 0.7 * Math.exp(-ds / 5);   // denser towards the shore
      if (jit(xx, yy, 73) > pr) continue;
      P.moveTo(px + r, py); P.arc(px, py, r, 0, 6.2832);
    }
    g.save(); g.fillStyle = ink; g.globalAlpha = 0.55; g.fill(P); g.restore();
  }

  // ---------- painters for the newer styles ----------
  // Shan shui: tall brush peaks, dark at the summit and fading into mist, with texture strokes and moss dots
  function inkPeaks(ink) {
    return function (g, x, y, f, rnd, k) {
      var n = rnd < 0.35 ? 1 : rnd < 0.75 ? 2 : 3, base = (16 + 10 * rnd) * k * f;
      for (var i = n - 1; i >= 0; i--) {
        var sd = rnd * 97 + i * 13, w = base * (i ? 0.72 : 1), ht = w * (1.5 + 0.5 * jit(sd, 1, 3)), px = x + (i === 1 ? -0.55 : i === 2 ? 0.6 : 0) * base, py = y + (i ? 0.08 : 0) * base;
        var ax = px + (jit(sd, 2, 3) - 0.5) * w * 0.3, top = py - ht;
        var P = new Path2D();
        P.moveTo(px - w * 0.62, py);
        P.bezierCurveTo(px - w * 0.5, py - ht * 0.35, ax - w * 0.32, top + ht * 0.28, ax - w * 0.06, top + ht * 0.04);
        P.quadraticCurveTo(ax, top - ht * 0.03, ax + w * 0.08, top + ht * 0.05);
        P.bezierCurveTo(ax + w * 0.28, top + ht * 0.3, px + w * 0.48, py - ht * 0.4, px + w * 0.62, py);
        P.closePath();
        var gr = g.createLinearGradient(0, top, 0, py);
        gr.addColorStop(0, H.rgba(ink, 0.62)); gr.addColorStop(0.45, H.rgba(ink, 0.24)); gr.addColorStop(1, H.rgba(ink, 0));
        g.save(); g.globalAlpha = 1; g.fillStyle = gr; g.fill(P); g.clip(P);
        g.strokeStyle = ink; g.lineWidth = 0.6 * k; g.globalAlpha = 0.45; g.beginPath();
        for (var c = 0; c < 7; c++) {   // "hemp-fibre" texture strokes running down the face
          var cx = ax + (jit(sd, c, 5) - 0.5) * w * 0.9, cy = top + ht * (0.1 + 0.25 * jit(sd, c, 6));
          g.moveTo(cx, cy); g.quadraticCurveTo(cx - w * 0.06, cy + ht * 0.25, cx + (jit(sd, c, 7) - 0.5) * w * 0.2, cy + ht * 0.5);
        }
        g.stroke(); g.restore();
        g.save(); g.strokeStyle = ink; g.globalAlpha = 0.9; g.lineWidth = 1.3 * k;
        g.beginPath(); g.moveTo(px - w * 0.36, py - ht * 0.42); g.bezierCurveTo(px - w * 0.3, py - ht * 0.6, ax - w * 0.2, top + ht * 0.22, ax - w * 0.04, top + ht * 0.04);
        g.quadraticCurveTo(ax, top - ht * 0.03, ax + w * 0.08, top + ht * 0.05); g.lineTo(ax + w * 0.2, top + ht * 0.18); g.stroke();
        g.fillStyle = ink; g.globalAlpha = 0.85;
        for (var d = 0; d < 5; d++) { g.beginPath(); g.arc(ax + (jit(sd, d, 8) - 0.5) * w * 0.4, top + ht * (0.06 + 0.18 * jit(sd, d, 9)), (0.7 + jit(sd, d, 10)) * k, 0, 6.2832); g.fill(); }
        g.restore();
      }
    };
  }
  // Mappa Mundi: a range drawn as rounded, curled lobes in ochre
  function curlRange(ink, fill) {
    return function (g, x, y, f, rnd, k) {
      var n = 2 + Math.floor(rnd * 2), w = (12 + 6 * rnd) * k * f, ht = w * 0.9;
      g.save(); g.lineJoin = "round"; g.strokeStyle = ink;
      for (var i = 0; i < n; i++) {
        var px = x + (i - (n - 1) / 2) * w * 0.7, py = y + (i % 2) * w * 0.12, P = new Path2D();
        P.moveTo(px - w / 2, py); P.bezierCurveTo(px - w / 2, py - ht * 1.1, px + w / 2, py - ht * 1.1, px + w / 2, py); P.closePath();
        g.fillStyle = fill; g.globalAlpha = 0.95; g.fill(P);
        g.globalAlpha = 1; g.lineWidth = 1.1 * k; g.stroke(P);
        g.lineWidth = 0.7 * k; g.globalAlpha = 0.8; g.beginPath();   // the curl inside each lobe
        for (var t = 0; t <= 1.001; t += 0.05) { var a = Math.PI * (1 + t * 2.2), rr = w * 0.28 * (1 - t * 0.75); var qx = px + Math.cos(a) * rr, qy = py - ht * 0.42 + Math.sin(a) * rr * 0.9; if (t === 0) g.moveTo(qx, qy); else g.lineTo(qx, qy); }
        g.stroke();
      }
      g.restore();
    };
  }
  // A square grid anchored to the ground, in round units of a period measure
  function groundGrid(info, unitM, ladder, minCss) {
    var mPerCss = info.mPerTilePx * info.tilePxPerCss, n = ladder[ladder.length - 1];
    for (var i = 0; i < ladder.length; i++) if (ladder[i] * unitM / mPerCss >= minCss) { n = ladder[i]; break; }
    return { n: n, step: n * unitM / info.mPerTilePx };
  }
  function gridLines(g, info, step, ink, alpha, lw, label) {
    var a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H), k = info.scale;
    var i0 = Math.floor(a0[0] / step), i1 = Math.ceil(a1[0] / step), j0 = Math.floor(a0[1] / step), j1 = Math.ceil(a1[1] / step);
    if ((i1 - i0) + (j1 - j0) > 400) return;
    g.save(); g.strokeStyle = ink; g.globalAlpha = alpha; g.lineWidth = lw * k; g.beginPath();
    for (var i = i0; i <= i1; i++) { var p = info.fromWorld(i * step, 0); g.moveTo(p[0], 0); g.lineTo(p[0], info.H); }
    for (var j = j0; j <= j1; j++) { var q = info.fromWorld(0, j * step); g.moveTo(0, q[1]); g.lineTo(info.W, q[1]); }
    g.stroke();
    if (label) label(i0, i1, j0, j1, step);
    g.restore();
  }
  // The look of a rubbing: specks and patches where the ink didn't reach the stone
  function rubbing(g, info, col) {
    var k = info.scale, sp = 5 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var x0 = Math.floor(a0[0] / sp), x1 = Math.ceil(a1[0] / sp), y0 = Math.floor(a0[1] / sp), y1 = Math.ceil(a1[1] / sp);
    if ((x1 - x0) * (y1 - y0) > 400000) return;
    var o = info.fromWorld(0, 0), q = info.fromWorld(sp, sp), sx = q[0] - o[0], sy = q[1] - o[1], P = new Path2D();
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) {
      if (jit(xx, yy, 91) > 0.22) continue;
      var px = o[0] + (xx + jit(xx, yy, 92)) * sx, py = o[1] + (yy + jit(xx, yy, 93)) * sy, r = (0.3 + 0.7 * jit(xx, yy, 94)) * k;
      P.moveTo(px + r, py); P.arc(px, py, r, 0, 6.2832);
    }
    g.save(); g.fillStyle = col; g.globalAlpha = 0.16; g.fill(P);
    var bs = 70 * info.tilePxPerCss, bx0 = Math.floor(a0[0] / bs), bx1 = Math.ceil(a1[0] / bs), by0 = Math.floor(a0[1] / bs), by1 = Math.ceil(a1[1] / bs);
    var bo = info.fromWorld(0, 0), bq = info.fromWorld(bs, bs), bsx = bq[0] - bo[0];
    for (yy = by0; yy <= by1; yy++) for (xx = bx0; xx <= bx1; xx++) {
      if (jit(xx, yy, 95) > 0.35) continue;
      var cx = bo[0] + (xx + jit(xx, yy, 96)) * bsx, cy = bo[1] + (yy + jit(xx, yy, 97)) * bsx, rr = bsx * (0.3 + 0.5 * jit(xx, yy, 98));
      var gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, H.rgba(col, 0.07)); gr.addColorStop(1, H.rgba(col, 0));
      g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    g.restore();
  }
  // Portolan: islands painted in red, gold, green and blue
  function islandColours(g, info, cg, palette) {
    if (!cg.anySea || !cg.anyLand) return;
    var gw = cg.gw, gh = cg.gh, lab = new Int32Array(gw * gh), comps = [], stack = [];
    for (var q0 = 0; q0 < gw * gh; q0++) {
      if (cg.sea[q0] || lab[q0]) continue;
      var id = comps.length + 1, cells = [], edge = false; lab[q0] = id; stack.push(q0);
      while (stack.length) {
        var q = stack.pop(), i = q % gw, j = (q - i) / gw; cells.push(q);
        if (i === 0 || j === 0 || i === gw - 1 || j === gh - 1) edge = true;
        if (i > 0 && !cg.sea[q - 1] && !lab[q - 1]) { lab[q - 1] = id; stack.push(q - 1); }
        if (i < gw - 1 && !cg.sea[q + 1] && !lab[q + 1]) { lab[q + 1] = id; stack.push(q + 1); }
        if (j > 0 && !cg.sea[q - gw] && !lab[q - gw]) { lab[q - gw] = id; stack.push(q - gw); }
        if (j < gh - 1 && !cg.sea[q + gw] && !lab[q + gw]) { lab[q + gw] = id; stack.push(q + gw); }
      }
      comps.push({ cells: cells, edge: edge });
    }
    var byCol = {};
    comps.forEach(function (c) {
      if (c.edge || c.cells.length < 3 || c.cells.length > gw * gh * 0.05) return;
      var q = c.cells[0], w = info.toWorld((q % gw) * cg.cs, Math.floor(q / gw) * cg.cs), u = 40 * info.tilePxPerCss;
      var col = palette[Math.floor(jit(Math.floor(w[0] / u), Math.floor(w[1] / u), 99) * palette.length)];
      (byCol[col] = byCol[col] || []).push(c);
    });
    for (var col in byCol) {
      var oc = new OffscreenCanvas(gw, gh), og = oc.getContext("2d"), im = og.createImageData(gw, gh), rgb = H.hexRgb(col);
      byCol[col].forEach(function (c) { c.cells.forEach(function (q) { im.data[q * 4] = rgb[0]; im.data[q * 4 + 1] = rgb[1]; im.data[q * 4 + 2] = rgb[2]; im.data[q * 4 + 3] = 255; }); });
      og.putImageData(im, 0, 0);
      g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = 0.6; g.drawImage(oc, -cg.cs / 2, -cg.cs / 2, gw * cg.cs, gh * cg.cs); g.restore();
    }
  }
  // Soviet sheets: woods as flat green
  function flatWoods(g, rings, col) {
    if (!rings.length) return;
    g.save(); g.fillStyle = col; g.globalAlpha = 0.75; g.beginPath();
    rings.forEach(function (p) { g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); });
    g.fill("nonzero"); g.restore();
  }
  function lonLat(info, px, py) {
    var w = info.toWorld(px, py), n = 256 * Math.pow(2, info.tz);
    return [w[0] / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * w[1] / n))) * 180 / Math.PI];
  }
  // the international sheet number of the 1:100,000 sheet at the centre (e.g. K-37-12)
  function sheetName(info) {
    var ll = lonLat(info, info.W / 2, info.H / 2), lat = ll[1], lng = ll[0], south = lat < 0, al = Math.abs(lat);
    var row = Math.floor(al / 4), col = Math.floor((lng + 180) / 6) + 1;
    if (row > 21) return "";
    var top = (row + 1) * 4, r = Math.min(11, Math.floor((top - al) * 3)), c = Math.min(11, Math.floor((lng - (col - 1) * 6 + 180) * 2));
    if (south) r = 11 - r;
    return "ABCDEFGHIJKLMNOPQRSTUV"[row] + "-" + col + "-" + (r * 12 + c + 1) + (south ? " (\u042e)" : "");
  }

  // ---------- buildings, for the city plans ----------
  // Buildings as several smaller paths: one path of tens of thousands of outlines is very slow to fill
  function buildingPaths(list, test) {
    var out = [], P = null, n = 0;
    list.forEach(function (b) {
      if (test && !test(b)) return;
      var p = b.pts; if (p.length < 6) return;
      if (!P || n >= 300) { P = new Path2D(); out.push(P); n = 0; }
      P.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); P.closePath(); n++;
    });
    return out.length ? out : null;
  }
  function fillAll(g, P) { for (var i = 0; i < P.length; i++) g.fill(P[i], "nonzero"); }
  function strokeAll(g, P) { for (var i = 0; i < P.length; i++) g.stroke(P[i]); }

  // Nolli: buildings dark and finely hatched, streets and open ground left white
  // A tile of diagonal hatching as a fill pattern, anchored to the ground so it doesn't swim when
  // the map moves: far quicker than clipping and stroking every line over the whole view
  var HATCH = {};
  function hatchFill(g, info, col, lw, sp) {
    var key = col + "|" + lw.toFixed(2) + "|" + sp.toFixed(2), t = HATCH[key];
    if (!t) {
      var n = Math.max(2, Math.round(sp)), c = newCanvas(); c.width = c.height = n;
      var cg = c.getContext("2d"); cg.strokeStyle = col; cg.lineWidth = lw; cg.beginPath();
      for (var o = -n; o <= n; o += n) { cg.moveTo(o, n); cg.lineTo(o + n, 0); }
      cg.stroke(); t = HATCH[key] = { c: c, n: n };
    }
    var p = g.createPattern(t.c, "repeat"), o0 = info.fromWorld(0, 0);
    if (p.setTransform && typeof DOMMatrix !== "undefined") p.setTransform(new DOMMatrix([1, 0, 0, 1, ((o0[0] % t.n) + t.n) % t.n, ((o0[1] % t.n) + t.n) % t.n]));
    return p;
  }
  function nolliBuildings(g, info, list, ink, paperCol) {
    var P = buildingPaths(list); if (!P) return;
    var k = info.scale;
    g.save(); g.fillStyle = H.rgba(ink, 0.82); fillAll(g, P);
    if ((info.vz || 0) < 14.5) { g.restore(); g.save(); g.strokeStyle = ink; g.lineWidth = 0.6 * k; strokeAll(g, P); g.restore(); return; }   // too small to hatch
    g.fillStyle = hatchFill(g, info, H.rgba(paperCol, 0.35), 0.5 * k, 2.2 * k); fillAll(g, P); g.restore();
    g.save(); g.strokeStyle = ink; g.lineWidth = 0.8 * k; strokeAll(g, P); g.restore();
  }
  // Sanborn: footprints tinted by height class, outlined, storeys written in the bigger ones
  var SANBORN = [[8, "#f1d36b"], [25, "#e79a9a"], [1e9, "#8fb0d6"]];
  function sanbornBuildings(g, info, list, ink) {
    var k = info.scale;
    g.save(); g.lineJoin = "miter";
    SANBORN.forEach(function (cls, i) {
      var lo = i ? SANBORN[i - 1][0] : -1, P = buildingPaths(list, function (b) { return b.h > lo && b.h <= cls[0]; });
      if (!P) return;
      g.fillStyle = cls[1]; g.globalAlpha = 0.92; fillAll(g, P);
      g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 0.7 * k; strokeAll(g, P);
    });
    if ((info.vz || 0) >= 16.5) {
      g.fillStyle = ink; g.font = (8 * k).toFixed(1) + "px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      list.forEach(function (b) {
        var p = b.pts, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (var i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; }
        if (x1 - x0 < 16 * k || y1 - y0 < 14 * k || !b.h) return;
        g.fillText(String(Math.max(1, Math.round(b.h / 3.3))), (x0 + x1) / 2, (y0 + y1) / 2);
      });
    }
    g.restore();
  }
  // Kim Jeong-ho: the mountains as one continuous web of ridgelines
  function ridgeWeb(g, info, G, ink) {
    if (!G) return;
    var k = info.scale, cs = G.cs, gw = G.gw, gh = G.gh, mPerPx = info.mPerTilePx * info.tilePxPerCss / k;
    // how much a point stands above the ground on either side of it, at a set distance
    var D = 5 * cs;
    function crest(x, y) {
      var c = sampleE(G, x, y); if (!(c > 2)) return 0;
      var best = 0;
      for (var t = 0; t < 4; t++) { var a = t * 0.785, dx = Math.cos(a) * D, dy = Math.sin(a) * D, u = sampleE(G, x + dx, y + dy), v = sampleE(G, x - dx, y - dy); if (u === u && v === v) best = Math.max(best, c - Math.max(u, v)); }
      return best;
    }
    var sp = 4, seeds = [], vals = [];
    for (var j = 2; j < gh - 2; j += sp) for (var i = 2; i < gw - 2; i += sp) {
      var x = i * cs, y = j * cs, v = crest(x, y);
      if (v > 0) { vals.push(v); seeds.push([x, y, v, sampleE(G, x, y)]); }
    }
    if (vals.length < 20) return;
    vals.sort(function (a, b) { return a - b; });
    var thr = Math.max(vals[Math.floor(vals.length * 0.72)], 0.03 * D * mPerPx);
    seeds = seeds.filter(function (s0) { return s0[2] >= thr; }).sort(function (a, b) { return b[3] - a[3]; });
    var oc = 3 * cs, ow = Math.ceil(info.W / oc) + 1, occ = new Uint8Array(ow * (Math.ceil(info.H / oc) + 1));
    function taken(x, y) { var q = Math.floor(y / oc) * ow + Math.floor(x / oc); return occ[q]; }
    function take(x, y) { var q = Math.floor(y / oc) * ow + Math.floor(x / oc); if (q >= 0 && q < occ.length) occ[q] = 1; }
    var lines = [], step = 2 * cs;
    seeds.forEach(function (s0) {
      if (taken(s0[0], s0[1])) return;
      var halves = [];
      [1, -1].forEach(function (sgn) {
        var x = s0[0], y = s0[1], hx = 0, hy = 0, pts = [];
        for (var n = 0; n < 160; n++) {
          // the crest runs along the direction of least bending (the ground curves most sharply across it)
          var hh = 3 * cs, c0 = sampleE(G, x, y);
          var hxx = sampleE(G, x + hh, y) + sampleE(G, x - hh, y) - 2 * c0, hyy = sampleE(G, x, y + hh) + sampleE(G, x, y - hh) - 2 * c0;
          var hxy = (sampleE(G, x + hh, y + hh) - sampleE(G, x + hh, y - hh) - sampleE(G, x - hh, y + hh) + sampleE(G, x - hh, y - hh)) / 4;
          var th = 0.5 * Math.atan2(2 * hxy, hxx - hyy), tx = Math.cos(th), ty = Math.sin(th);
          if (n === 0) { tx *= sgn; ty *= sgn; } else if (tx * hx + ty * hy < 0) { tx = -tx; ty = -ty; }
          if (n) { tx = (tx + hx * 2) / 3; ty = (ty + hy * 2) / 3; var tl = Math.hypot(tx, ty); tx /= tl; ty /= tl; }
          var nx = x + tx * step, ny = y + ty * step;
          // settle onto the crest: the highest of a few points across it
          var bx = nx, by = ny, be = sampleE(G, nx, ny);
          for (var o = -2; o <= 2; o++) { if (!o) continue; var px = nx - ty * o * cs * 0.7, py = ny + tx * o * cs * 0.7, pe = sampleE(G, px, py); if (pe > be) { be = pe; bx = px; by = py; } }
          if (!(be > 2) || bx < 0 || by < 0 || bx > info.W || by > info.H) break;
          if (crest(bx, by) < thr * 0.55) break;
          if (n > 1 && taken(bx, by)) { pts.push(bx, by); break; }
          hx = (bx - x) / step; hy = (by - y) / step; var hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
          x = bx; y = by; pts.push(x, y);
        }
        halves.push(pts);
      });
      var a = halves[0], b = halves[1], line = [];
      for (var q = b.length - 2; q >= 0; q -= 2) line.push(b[q], b[q + 1]);
      line.push(s0[0], s0[1]); line = line.concat(a);
      if (line.length < 16) return;
      for (var m = 0; m < line.length; m += 2) take(line[m], line[m + 1]);
      lines.push([line, s0[2]]);
    });
    g.save(); g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round";
    lines.forEach(function (L) {
      var p = L[0]; g.beginPath(); g.moveTo(p[0], p[1]);
      for (var m = 2; m + 2 < p.length; m += 2) g.quadraticCurveTo(p[m], p[m + 1], (p[m] + p[m + 2]) / 2, (p[m + 1] + p[m + 3]) / 2);
      g.lineTo(p[p.length - 2], p[p.length - 1]);
      g.globalAlpha = 0.92; g.lineWidth = Math.min(3.4, 1.4 + 1.2 * Math.log2(L[1] / thr + 1)) * k; g.stroke();
    });
    g.restore();
  }
  // rivers as a double line, the woodblock way
  function doubleRivers(g, info, rivers, ink, paperCol, vz) {
    if (!rivers.length) return;
    var k = info.scale, big = [];
    rivers.forEach(function (r) { if (r.cls === "river" || vz >= 11) big.push(r.pts); });
    if (!big.length) return;
    var P = polyPath2(big);
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    g.strokeStyle = ink; g.lineWidth = 3.4 * k; g.stroke(P);
    g.strokeStyle = paperCol; g.lineWidth = 1.6 * k; g.stroke(P);
    g.restore();
  }
  // Ino: survey traverses in red along the main roads, with a station mark every so often
  function surveyLines(g, info, list, red, vz) {
    var k = info.scale, mr = vz < 9 ? 1 : vz < 11 ? 2 : 3, lines = [];
    list.forEach(function (r) { if (r.rk <= mr) lines.push(r.pts); });
    if (!lines.length) return;
    g.save(); g.strokeStyle = red; g.fillStyle = red; g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = 0.85; g.lineWidth = 1.1 * k;
    g.stroke(polyPath2(lines));
    var gap = 34 * k;
    lines.forEach(function (p) {
      var acc = 0;
      for (var i = 2; i < p.length; i += 2) {
        acc += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        if (acc >= gap) { acc = 0; star(g, p[i], p[i + 1], 2.4 * k); }
      }
    });
    g.restore();
  }
  function star(g, x, y, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  // Al-Idrisi: white wave lines across a deep blue sea
  function idrisiWaves(g, info, cg, col) {
    if (!cg.anySea) return;
    var k = info.scale, row = 9 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var r0 = Math.floor(a0[1] / row), r1 = Math.ceil(a1[1] / row), o = info.fromWorld(0, 0), q = info.fromWorld(row, row), dy = q[1] - o[1];
    if (r1 - r0 > 600) return;
    g.save(); g.strokeStyle = col; g.lineWidth = 0.9 * k; g.globalAlpha = 0.7; g.beginPath();
    var gw = cg.gw, cs = cg.cs, wl = dy * 1.4;
    for (var r = r0; r <= r1; r++) {
      var y = o[1] + r * dy, j = Math.round(y / cs); if (j < 0 || j >= cg.gh) continue;
      var x0 = (o[0] + (r % 2) * wl * 0.5) % wl - wl;
      for (var x = x0; x < info.W; x += wl) {
        var i = Math.round((x + wl / 2) / cs); if (i < 0 || i >= gw || !cg.sea[j * gw + i] || (cg.Dsea && cg.Dsea[j * gw + i] < 2)) continue;
        g.moveTo(x, y); g.quadraticCurveTo(x + wl * 0.25, y - dy * 0.28, x + wl * 0.5, y); g.quadraticCurveTo(x + wl * 0.75, y + dy * 0.28, x + wl, y);
      }
    }
    g.stroke(); g.restore();
  }
  // Al-Idrisi: ranges as banded, rounded forms in red, ochre and violet
  function bandedRange(palette, ink) {
    return function (g, x, y, f, rnd, k) {
      var w = (22 + 10 * rnd) * k * f, ht = w * 0.5, col = palette[Math.floor(rnd * palette.length)];
      g.save(); var P = new Path2D();
      P.moveTo(x - w / 2, y); P.bezierCurveTo(x - w / 2, y - ht * 1.3, x + w / 2, y - ht * 1.3, x + w / 2, y); P.closePath();
      g.fillStyle = col; g.globalAlpha = 0.9; g.fill(P);
      g.clip(P); g.strokeStyle = "rgba(255,248,230,0.55)"; g.lineWidth = 1.1 * k; g.beginPath();
      for (var b = 1; b < 4; b++) { var yy = y - ht * b * 0.3; g.moveTo(x - w / 2, yy); g.bezierCurveTo(x - w * 0.3, yy - ht * 0.25, x + w * 0.3, yy - ht * 0.25, x + w / 2, yy); }
      g.stroke(); g.restore();
      g.save(); g.strokeStyle = ink; g.lineWidth = 0.8 * k; g.globalAlpha = 0.8; g.stroke(P); g.restore();
    };
  }
  // the most important place near the middle, for styles that keep Google's own labels
  function centralTitle(info, feats) {
    var best = null, bs = 1e9;
    feats.places.forEach(function (p) {
      var st = PLACE[p.cls]; if (!st || p.cls === "country") return;
      var d = Math.hypot(p.x - info.W / 2, p.y - info.H / 2) / Math.max(info.W, info.H), sc = st.pr + d * 6;
      if (d < 0.35 && sc < bs) { bs = sc; best = { name: p.name, kind: p.cls, s: sc }; }
    });
    return best;
  }

  // ---------- survey sheets and street plans ----------
  // Roads coloured by class: casing first, then fills, widest last so junctions read cleanly
  function roadsColored(g, info, list, casing, fills, vz, wmul) {
    if (!list.length || M.gl) return;
    var k = info.scale * (wmul || 1), zf = Math.max(0.6, Math.min(1.6, (vz - 6) / 7)), maxRank = vz < 8 ? 2 : vz < 10 ? 3 : vz < 12 ? 4 : 5;
    var W = { 1: 3.4, 2: 3.0, 3: 2.6, 4: 2.1, 5: 1.5 };
    if (vz >= 15) W = { 1: 6, 2: 5.4, 3: 4.8, 4: 4.2, 5: 3.4 };
    var by = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    list.forEach(function (r) { if (r.rk <= maxRank || (r.rk === 6 && vz >= 9)) by[r.rk].push(r.pts); });
    var P = {}; for (var r = 1; r <= 6; r++) P[r] = by[r].length ? polyPath2(by[r]) : null;
    g.save(); g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = 1;
    [5, 4, 3, 2, 1].forEach(function (rk) { if (P[rk]) { g.strokeStyle = casing; g.lineWidth = (W[rk] + 1.4) * k * zf; g.stroke(P[rk]); } });
    [5, 4, 3, 2, 1].forEach(function (rk) { if (P[rk]) { g.strokeStyle = fills[rk]; g.lineWidth = W[rk] * k * zf; g.stroke(P[rk]); } });
    if (P[6]) {
      g.lineCap = "butt"; g.strokeStyle = casing; g.lineWidth = 2.2 * k * zf; g.stroke(P[6]);
      g.strokeStyle = "#ffffff"; g.lineWidth = 1.0 * k * zf; g.setLineDash([5 * k, 5 * k]); g.stroke(P[6]); g.setLineDash([]);
    }
    g.restore();
  }
  // Buildings as plain dark blocks (survey sheets), or hatched in a tint (Ordnance Survey town plans)
  function flatBuildings(g, info, list, col, alpha) {
    var P = buildingPaths(list); if (!P) return;
    g.save(); g.fillStyle = col; g.globalAlpha = alpha; fillAll(g, P); g.restore();
  }
  function osBuildings(g, info, list, ink, tint, hatch) {
    var P = buildingPaths(list); if (!P) return;
    var k = info.scale;
    g.save(); g.fillStyle = tint; g.globalAlpha = 0.85; fillAll(g, P);
    g.globalAlpha = 0.6; g.fillStyle = hatchFill(g, info, hatch, 0.55 * k, 2.6 * k); fillAll(g, P); g.restore();
    g.save(); g.strokeStyle = ink; g.lineWidth = 0.8 * k; g.globalAlpha = 0.9; strokeAll(g, P); g.restore();
  }
  // Street names laid along their streets, kept upright, one of each name nearby, clear of other lettering
  function streetNames(g, info, list, font, col, halo, vz, caps, boxes) {
    if (!list.length || M.gl) return;
    var k = info.scale, done = [], minRank = vz >= 16 ? 5 : vz >= 15 ? 4 : vz >= 14 ? 3 : 2;
    list = list.filter(function (r) { return r.name && r.rk <= minRank; }).sort(function (a, b) { return a.rk - b.rk; });
    g.save(); g.font = font; g.textBaseline = "middle";
    list.forEach(function (r) {
      var text = caps ? r.name.toUpperCase() : r.name, p = r.pts, n = p.length / 2;
      if (n < 2) return;
      var cum = [0];
      for (var i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
      var L = cum[n - 1], tw = g.measureText(text).width + text.length * 0.6 * k;
      if (L < tw * 1.15) return;
      var s0 = (L - tw) / 2, mid = at(L / 2);
      if (mid[0] < 0 || mid[1] < 0 || mid[0] > info.W || mid[1] > info.H) return;
      for (var d = 0; d < done.length; d++) if (done[d][0] === text && Math.hypot(done[d][1] - mid[0], done[d][2] - mid[1]) < 320 * k) return;
      var a = at(s0), b = at(s0 + tw), flip = b[0] < a[0];
      var bx = [Math.min(a[0], b[0], mid[0]) - 6 * k, Math.min(a[1], b[1], mid[1]) - 7 * k, Math.max(a[0], b[0], mid[0]) + 6 * k, Math.max(a[1], b[1], mid[1]) + 7 * k];
      for (var q = 0; q < boxes.length; q++) { var o = boxes[q]; if (bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1]) return; }
      boxes.push(bx); done.push([text, mid[0], mid[1]]);
      if (LAST.hits) LAST.hits.push([Math.round(bx[0]), Math.round(bx[1]), Math.round(bx[2]), Math.round(bx[3]), r.name, "street"]);
      var chars = flip ? text.split("").reverse() : text.split(""), pos = s0;
      chars.forEach(function (c) {
        var cw = g.measureText(c).width, sp = 0.6 * k, m = pos + cw / 2, pt = at(m), pa = at(Math.max(0, m - 2)), pb = at(Math.min(L, m + 2));
        var ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]); if (flip) ang += Math.PI;
        g.save(); g.translate(pt[0], pt[1]); g.rotate(ang);
        if (halo) { g.strokeStyle = halo; g.lineWidth = 2.6 * k; g.lineJoin = "round"; g.strokeText(c, -cw / 2, 0); }
        g.fillStyle = col; g.fillText(c, -cw / 2, 0); g.restore();
        pos += cw + sp;
      });
      function at(dd) {
        var lo = 0; while (lo < n - 2 && cum[lo + 1] < dd) lo++;
        var seg = cum[lo + 1] - cum[lo] || 1, t = (dd - cum[lo]) / seg;
        return [p[lo * 2] + (p[lo * 2 + 2] - p[lo * 2]) * t, p[lo * 2 + 1] + (p[lo * 2 + 3] - p[lo * 2 + 1]) * t];
      }
    });
    g.restore();
  }
  // Street directory grid: lettered columns, numbered rows, the reference in each square's corner
  function directoryGrid(g, info, ink, paperCol) {
    var gk = groundGrid(info, 1, [250, 500, 1000, 2000, 5000, 10000, 20000, 50000], 150), k = info.scale;
    gridLines(g, info, gk.step, ink, 0.45, 0.7, function (i0, i1, j0, j1, step) {
      g.globalAlpha = 1; g.font = "bold " + (9.5 * k).toFixed(1) + "px Arial, 'Liberation Sans', sans-serif"; g.textBaseline = "top"; g.textAlign = "left";
      for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) {
        var pp = info.fromWorld(i * step, j * step), ref = String.fromCharCode(65 + ((i % 26) + 26) % 26) + (((j % 40) + 40) % 40 + 1);
        var w = g.measureText(ref).width;
        g.fillStyle = paperCol; g.fillRect(pp[0] + 2 * k, pp[1] + 2 * k, w + 5 * k, 12 * k);
        g.fillStyle = ink; g.fillText(ref, pp[0] + 4.5 * k, pp[1] + 3.5 * k);
      }
    });
    LAST.page = Math.abs(Math.round(info.toWorld(info.W / 2, info.H / 2)[0] / (gk.step * 4)) * 7 + Math.round(info.toWorld(info.W / 2, info.H / 2)[1] / (gk.step * 4)) * 3) % 600 + 1;
  }

  // ---------- Frontier: rivers traced heavily, explorer's notes in empty country ----------
  function riverLines(g, info, rivers, ink, vz, wf) {
    if (!rivers.length) return;
    var k = info.scale * (wf || 1), big = [], small = [];
    rivers.forEach(function (r) { (r.cls === "river" ? big : small).push(r.pts); });
    g.save(); g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round";
    if (small.length && vz >= 10) { g.globalAlpha = 0.75; g.lineWidth = 0.8 * k; g.stroke(polyPath2(small)); }
    if (big.length) { g.globalAlpha = 0.95; g.lineWidth = (vz >= 10 ? 2.0 : 1.5) * k; g.stroke(polyPath2(big)); }
    g.restore();
  }
  function notes(g, info, G, boxes, wd, ink, vz) {
    if (!G || vz < 6 || vz > 12.5) return;
    var k = info.scale, cell = 230 * k, mPerPx = info.mPerTilePx * info.tilePxPerCss / k, placed = 0;
    var woodMask = null;
    var cand = [];
    for (var cy = cell * 0.5; cy < info.H - cell * 0.4; cy += cell) for (var cx = cell * 0.5; cx < info.W - cell * 0.4; cx += cell) {
      var es = [], n = 0, land = 0;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) { var e = sampleE(G, cx + dx * cell * 0.2, cy + dy * cell * 0.2); n++; if (e > 2) { land++; es.push(e); } }
      if (land < n) continue;                                   // whole cell on land
      es.sort(function (a, b) { return a - b; });
      var span = es[es.length - 1] - es[0], mean = es[Math.floor(es.length / 2)], rough = span / (cell * 0.8 * mPerPx);
      var txt = mean > 2600 ? "Snowy Range" : rough > 0.25 ? "Broken Country" : rough < 0.04 ? (mean < 600 ? "Extensive Plains" : "High Level Prairie") : rough < 0.1 ? "Rolling Hills" : "";
      if (txt) cand.push([cx, cy, txt, rough]);
    }
    g.save(); g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    var used = {};
    cand.sort(function (a, b) { return Math.abs(b[3] - 0.12) - Math.abs(a[3] - 0.12); });
    cand.forEach(function (c) {
      if (placed >= 4 || used[c[2]] >= 2) return;
      g.font = face("sc", 11 * k, false); g.letterSpacing = (3 * k).toFixed(1) + "px";
      var w = g.measureText(c[2].toUpperCase()).width;
      // try a few spots inside the area before giving up
      for (var t = 0; t < 9; t++) {
        var x = c[0] + ((t % 3) - 1) * cell * 0.28, y = c[1] + (Math.floor(t / 3) - 1) * cell * 0.3;
        var b = [x - w / 2 - 4 * k, y - 9 * k, x + w / 2 + 4 * k, y + 9 * k], ok = b[0] > info.W * 0.12 && b[2] < info.W * 0.88 && b[1] > info.H * 0.14 && b[3] < info.H * 0.86;
        for (var i = 0; i < boxes.length && ok; i++) { var o = boxes[i]; if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) ok = false; }
        if (!ok) continue;
        boxes.push(b); placed++; used[c[2]] = (used[c[2]] || 0) + 1;
        g.globalAlpha = 0.72; g.fillText(c[2].toUpperCase(), x, y);
        break;
      }
    });
    g.letterSpacing = "0px"; g.restore();
  }

  function coastalNames(g, info, feats, ink, paperCol, boxes, free, measure) {
    var cg = feats.cg, k = info.scale, vz = info.vz || 0, titles = [];
    if (!cg || !cg.Dland) return null;
    var limit = 7, cand = [];
    feats.places.forEach(function (p) {
      var st = PLACE[p.cls]; if (!st || vz < st.min - 1 || vz > st.max) return;
      var i = Math.round(p.x / cg.cs), j = Math.round(p.y / cg.cs);
      if (i < 1 || j < 1 || i >= cg.gw - 1 || j >= cg.gh - 1) return;
      var q = j * cg.gw + i;
      if (cg.sea[q] || cg.Dland[q] > limit) return;
      var gx = cg.Dland[q + 1] - cg.Dland[q - 1], gy = cg.Dland[q + cg.gw] - cg.Dland[q - cg.gw], gl = Math.hypot(gx, gy);
      if (!gl) return;
      cand.push({ x: p.x, y: p.y, ux: gx / gl, uy: gy / gl, name: p.name, pr: st.pr + p.rank * 0.01, cls: p.cls });
    });
    cand.sort(function (a, b) { return a.pr - b.pr; });
    // the cartouche prefers the island or land itself
    feats.places.forEach(function (p) {
      if ((p.cls === "island" || p.cls === "state") && Math.hypot(p.x - info.W / 2, p.y - info.H / 2) < Math.min(info.W, info.H) * 0.4)
        titles.push({ name: p.name, kind: p.cls === "island" ? "island" : "state", s: -1 });
    });
    var seen = {};
    g.save();
    cand.forEach(function (c) {
      if (seen[c.name]) return;
      var font = face("it", (c.cls === "city" ? 12 : c.cls === "town" ? 10.5 : 9.5) * k), w = measure(c.name, font, 0.3), hgt = 9 * k;
      var ang = Math.atan2(c.uy, c.ux), flip = Math.abs(ang) > Math.PI / 2;
      // axis-aligned box of the rotated label, from the place inland
      var ex = c.x + c.ux * (w + 6 * k), ey = c.y + c.uy * (w + 6 * k);
      var b = [Math.min(c.x, ex) - hgt / 2, Math.min(c.y, ey) - hgt / 2, Math.max(c.x, ex) + hgt / 2, Math.max(c.y, ey) + hgt / 2];
      if (!free(b)) return;
      boxes.push(b); seen[c.name] = 1;
      if (LAST.hits) LAST.hits.push([Math.round(b[0]), Math.round(b[1]), Math.round(b[2]), Math.round(b[3]), c.name, c.cls]);
      g.fillStyle = ink; g.globalAlpha = 1; g.beginPath(); g.arc(c.x, c.y, 1.6 * k, 0, 6.2832); g.fill();
      g.save(); g.translate(c.x + c.ux * 4 * k, c.y + c.uy * 4 * k); g.rotate(flip ? ang + Math.PI : ang);
      g.font = font; g.textBaseline = "middle"; g.textAlign = flip ? "right" : "left"; g.letterSpacing = (0.3 * k).toFixed(1) + "px";
      g.strokeStyle = paperCol; g.globalAlpha = 0.8; g.lineWidth = 3 * k; g.strokeText(c.name, 0, 0);
      g.globalAlpha = 1; g.fillStyle = M.kind === "portolan" && (c.cls === "city" || jit(c.name.length, c.name.charCodeAt(0), 5) < 0.4) ? M.red : ink;
      g.fillText(c.name, 0, 0); g.letterSpacing = "0px";
      g.restore();
      if (Math.hypot(c.x - info.W / 2, c.y - info.H / 2) < Math.min(info.W, info.H) * 0.45) titles.push({ name: c.name, kind: c.cls, s: c.pr });
    });
    // sea and bay names as usual, in italic capitals
    feats.waters.forEach(function (w) {
      if (!w.pts.length) return;
      var sea = w.cls === "ocean" || w.cls === "sea", fs = sea ? 16 : 11, f2 = face("it", fs * k), t2 = sea ? w.name.toUpperCase() : w.name;
      var ww = measure(t2, f2, sea ? 5 : 1), bw = [w.pts[0] - ww / 2, w.pts[1] - fs * k * 0.6, w.pts[0] + ww / 2, w.pts[1] + fs * k * 0.6];
      if (!free(bw)) return;
      boxes.push(bw); g.font = f2; g.textAlign = "center"; g.textBaseline = "middle"; g.letterSpacing = ((sea ? 5 : 1) * k).toFixed(1) + "px";
      g.fillStyle = ink; g.fillText(t2, w.pts[0], w.pts[1]); g.letterSpacing = "0px";
    });
    g.restore();
    LAST.boxes = boxes;
    titles.sort(function (a, b) { return a.s - b.s; });
    return titles[0] || null;
  }

  // ---------- engraved water ----------
  // Fine ripple lines following the coast, spreading wider apart away from the shore.
  function ripples(g, cg, k, ink, soft) {
    if (!cg.Dsea) return;
    var D = cg.Dsea, gw = cg.gw, gh = cg.gh, cs = cg.cs;
    var levels = [0.9, 1.75, 2.65, 3.7, 4.9, 6.3, 7.9, 9.8, 12.0], seg = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [0, 1], 5: [3, 0, 2, 1], 6: [0, 2], 7: [3, 0], 8: [3, 0], 9: [0, 2], 10: [3, 2, 0, 1], 11: [0, 1], 12: [3, 1], 13: [2, 1], 14: [3, 2] };
    g.save(); g.strokeStyle = ink; g.lineCap = "round";
    levels.forEach(function (lv, li) {
      g.globalAlpha = Math.max(0.1, 0.62 - li * 0.06) * (soft || 1); g.lineWidth = (li === 0 ? 0.95 : 0.55) * k;
      g.beginPath();
      for (var j = 0; j < gh - 1; j++) for (var i = 0; i < gw - 1; i++) {
        var a = D[j * gw + i], b = D[j * gw + i + 1], c = D[(j + 1) * gw + i + 1], d = D[(j + 1) * gw + i];
        var idx = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        var x0 = i * cs, y0 = j * cs;
        var E = [[x0 + cs * (lv - a) / ((b - a) || 1e-6), y0], [x0 + cs, y0 + cs * (lv - b) / ((c - b) || 1e-6)],
          [x0 + cs * (lv - d) / ((c - d) || 1e-6), y0 + cs], [x0, y0 + cs * (lv - a) / ((d - a) || 1e-6)]], s = seg[idx];
        for (var t = 0; t < s.length; t += 2) { g.moveTo(E[s[t]][0], E[s[t]][1]); g.lineTo(E[s[t + 1]][0], E[s[t + 1]][1]); }
      }
      g.stroke();
    });
    g.restore();
  }
  // The shoreline itself, traced smoothly through the heights (not the stepped coast grid)
  function shoreline(g, cg, k, ink, w) {
    if (!cg.anySea || !cg.anyLand || !cg.E) return;
    var E = cg.E, gw = cg.gw, gh = cg.gh, cs = cg.cs, L = 0.5, P = new Path2D();
    var seg = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [0, 1], 5: [3, 0, 2, 1], 6: [0, 2], 7: [3, 0], 8: [3, 0], 9: [0, 2], 10: [3, 2, 0, 1], 11: [0, 1], 12: [3, 1], 13: [2, 1], 14: [3, 2] };
    function v(q) { var e = E[q]; return e === e ? e : 1; }
    for (var j = 0; j < gh - 1; j++) for (var i = 0; i < gw - 1; i++) {
      var a = v(j * gw + i), b = v(j * gw + i + 1), c = v((j + 1) * gw + i + 1), d = v((j + 1) * gw + i);
      var idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      var x0 = i * cs, y0 = j * cs;
      var Ee = [[x0 + cs * (L - a) / ((b - a) || 1e-6), y0], [x0 + cs, y0 + cs * (L - b) / ((c - b) || 1e-6)],
        [x0 + cs * (L - d) / ((c - d) || 1e-6), y0 + cs], [x0, y0 + cs * (L - a) / ((d - a) || 1e-6)]], sg = seg[idx];
      for (var t = 0; t < sg.length; t += 2) { P.moveTo(Ee[sg[t]][0], Ee[sg[t]][1]); P.lineTo(Ee[sg[t + 1]][0], Ee[sg[t + 1]][1]); }
    }
    g.save(); g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round"; g.globalAlpha = 0.95; g.lineWidth = w * k; g.stroke(P); g.restore();
  }
  // Open sea: engraved horizontal ruling, fixed to the world, broken here and there.
  function seaRuling(g, info, cg, k, ink) {
    if (!cg.anySea) return;
    var row = 3.4 * info.tilePxPerCss, a0 = info.toWorld(0, 0), a1 = info.toWorld(info.W, info.H);
    var r0 = Math.floor(a0[1] / row), r1 = Math.ceil(a1[1] / row), o = info.fromWorld(0, 0), q = info.fromWorld(0, row), dy = q[1] - o[1];
    if (r1 - r0 > 3000) return;
    g.save(); g.strokeStyle = ink; g.lineWidth = 0.45 * k; g.globalAlpha = 0.26; g.beginPath();
    var gw = cg.gw, cs = cg.cs;
    for (var r = r0; r <= r1; r++) {
      var y = o[1] + r * dy, j = Math.round(y / cs);
      if (j < 0 || j >= cg.gh) continue;
      var run = -1;
      for (var i = 0; i <= gw; i++) {
        var on = i < gw && cg.sea[j * gw + i] && cg.Dsea && cg.Dsea[j * gw + i] > 13 && H.hash(i >> 3, r, 61) > 0.06;
        if (on && run < 0) run = i;
        if (!on && run >= 0) { g.moveTo(run * cs, y); g.lineTo((i - 1) * cs, y); run = -1; }
      }
    }
    g.stroke(); g.restore();
  }

  // ---------- lettering ----------
  // the town symbol differs by style: a ring, a black block, a little castle
  function placeSymbol(g, c, sym, k, ink, paperCol) {
    g.save(); g.globalAlpha = 1; g.lineJoin = "miter";
    if (M.kind === "genshtab") {
      g.fillStyle = ink;
      if (c.cls === "city") g.fillRect(c.x - sym, c.y - sym * 0.7, sym * 2, sym * 1.4);
      else { g.strokeStyle = ink; g.lineWidth = 1 * k; g.fillStyle = paperCol; g.beginPath(); g.arc(c.x, c.y, sym * 0.8, 0, 6.2832); g.fill(); g.stroke(); }
    } else if (M.kind === "mappa") {
      var s = sym, x = c.x, y = c.y + s * 0.5, tw = s * 0.42;
      g.strokeStyle = ink; g.lineWidth = 0.9 * k;
      g.fillStyle = M.red; g.fillRect(x - s * 0.7, y - s * 0.9, s * 1.4, s * 0.9); g.strokeRect(x - s * 0.7, y - s * 0.9, s * 1.4, s * 0.9);
      [-1, 1].forEach(function (d) {    // two towers with battlements
        var tx = x + d * s * 0.7 - tw / 2;
        g.fillStyle = M.red; g.fillRect(tx, y - s * 1.45, tw, s * 1.45); g.strokeRect(tx, y - s * 1.45, tw, s * 1.45);
        g.fillStyle = ink; g.fillRect(tx, y - s * 1.6, tw * 0.3, s * 0.18); g.fillRect(tx + tw * 0.7, y - s * 1.6, tw * 0.3, s * 0.18);
      });
      g.fillStyle = "#d9a93a"; g.beginPath(); g.arc(x, y - s * 0.9, s * 0.42, Math.PI, 0); g.closePath(); g.fill(); g.stroke();   // gilded dome
      g.beginPath(); g.moveTo(x, y - s * 1.32); g.lineTo(x, y - s * 1.65); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.arc(x, y - s * 0.28, s * 0.2, Math.PI, 0); g.lineTo(x + s * 0.2, y); g.lineTo(x - s * 0.2, y); g.closePath(); g.fill();
    } else if (M.kind === "cassini") {   // a church: a ring with a cross on top
      g.fillStyle = paperCol; g.strokeStyle = ink; g.lineWidth = 0.9 * k;
      g.beginPath(); g.arc(c.x, c.y, sym * 0.75, 0, 6.2832); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(c.x, c.y - sym * 0.75); g.lineTo(c.x, c.y - sym * 1.9); g.moveTo(c.x - sym * 0.45, c.y - sym * 1.45); g.lineTo(c.x + sym * 0.45, c.y - sym * 1.45); g.stroke();
    } else if (M.kind === "daedong") {
      g.fillStyle = paperCol; g.strokeStyle = ink; g.lineWidth = 1.1 * k;
      g.beginPath(); g.arc(c.x, c.y, sym * 1.1, 0, 6.2832); g.fill(); g.stroke();
    } else if (M.kind === "ino") {   // a red survey station
      g.fillStyle = M.red; g.beginPath(); g.arc(c.x, c.y, sym * 0.7, 0, 6.2832); g.fill();
    } else if (M.kind === "yuji" || M.kind === "shanshui") {
      g.strokeStyle = ink; g.lineWidth = 0.9 * k; g.strokeRect(c.x - sym * 0.8, c.y - sym * 0.8, sym * 1.6, sym * 1.6);
    } else {
      g.fillStyle = paperCol; g.strokeStyle = ink; g.lineWidth = 0.9 * k;
      g.beginPath(); g.arc(c.x, c.y, sym, 0, 6.2832); g.fill(); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.arc(c.x, c.y, sym * 0.38, 0, 6.2832); g.fill();
    }
    g.restore();
  }
  var PLACE = {
    country: { f: "sc", px: 17, sp: 5, min: 0, max: 6.5, pr: 0 }, state: { f: "sc", px: 11, sp: 3, min: 5.5, max: 9, pr: 1.5, faint: true },
    province: { f: "sc", px: 11, sp: 3, min: 5.5, max: 9, pr: 1.5, faint: true }, city: { f: "rm", px: 15.5, sp: 0.6, min: 4, max: 99, pr: 3, sym: 2.6 },
    town: { f: "rm", px: 12.5, sp: 0.4, min: 8, max: 99, pr: 4, sym: 2 }, village: { f: "rm", px: 10.5, sp: 0.3, min: 11, max: 99, pr: 6, sym: 1.5 },
    island: { f: "it", px: 11, sp: 1.5, min: 8, max: 99, pr: 5 }, suburb: { f: "it", px: 9.5, sp: 0.8, min: 13, max: 99, pr: 8 },
    hamlet: { f: "it", px: 9.5, sp: 0.3, min: 13, max: 99, pr: 8 }, neighbourhood: { f: "it", px: 9, sp: 0.6, min: 14, max: 99, pr: 9 },
    locality: { f: "it", px: 9, sp: 0.3, min: 13, max: 99, pr: 9 }, isolated_dwelling: { f: "it", px: 8.5, sp: 0.2, min: 15, max: 99, pr: 10 }
  };
  function lettering(g, info, s, feats, ink, waterInk, paperCol) {
    if (!FONTS.ready) return null;
    var k = info.scale, vz = (info.vz || 0) + (M.dense > 1 ? 1.5 : 0), boxes = [], cand = [];
    var hits = LAST.hits = [];   // where each name was written, so a click on it can find the place
    var DE = feats.de || {}, LOC = feats.loc || {};
    function nameOf(n) {
      if (M.kind === "idrisi") { var ar = LOC[n] && LOC[n].match(/[\u0600-\u06ff][\u0600-\u06ff ]*/); return ar ? ar[0].trim() : n; }
      if (M.local && LOC[n] && /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(LOC[n])) return LOC[n].split(" / ")[0];
      if (M.cyr) return LOC[n] && /[\u0400-\u04ff]/.test(LOC[n]) ? LOC[n] : cyr(n);
      return M.de && DE[n] ? DE[n] : n;
    }
    // capitals don't work in blackletter: Fraktur maps letter-space instead (Sperrsatz)
    function up(t) { return M.fr ? t : t.toUpperCase(); }
    function spx(sp, upper) { return M.fr && upper ? sp * 0.6 + 1.2 : sp; }
    var title = null, titles = [];
    function central(x, y) { return x > info.W * 0.22 && x < info.W * 0.78 && y > info.H * 0.22 && y < info.H * 0.78; }
    function free(b) {
      for (var i = 0; i < boxes.length; i++) { var o = boxes[i]; if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false; }
      return b[0] > -50 && b[1] > -50 && b[2] < info.W + 50 && b[3] < info.H + 50;
    }
    function spaced(text, sp) { return sp; }
    function measure(text, font, sp) { g.font = font; return g.measureText(text).width + sp * k * Math.max(0, text.length - 1); }
    function drawStraight(text, x, y, font, sp, col, align, boxed) {
      g.font = font; g.textBaseline = "middle"; g.letterSpacing = (sp * k).toFixed(1) + "px";
      g.textAlign = align || "center";
      if (boxed) {
        var bw2 = g.measureText(text).width + 8 * k, bh2 = parseFloat(font) * 1.25, bx2 = align === "left" ? x - 4 * k : x - bw2 / 2;
        g.globalAlpha = 1; g.fillStyle = M.boxFill || "#fbf6e8"; g.fillRect(bx2, y - bh2 / 2, bw2, bh2);
        g.strokeStyle = col; g.lineWidth = 0.8 * k; g.strokeRect(bx2, y - bh2 / 2, bw2, bh2);
        g.fillStyle = col; g.fillText(text, x, y); g.letterSpacing = "0px"; return;
      }
      g.lineJoin = "round"; g.strokeStyle = paperCol; g.globalAlpha = M.fr ? 0.94 : 0.82; g.lineWidth = (M.fr ? 4.6 : 3.4) * k; g.strokeText(text, x, y);
      g.globalAlpha = 1; g.fillStyle = col; g.fillText(text, x, y);
      g.letterSpacing = "0px";
    }
    // text along a line: centred on its middle, kept upright, skipped if the line bends too sharply
    var alongBox = null;
    function hit(b, name, kind) { if (b && name) hits.push([Math.round(b[0]), Math.round(b[1]), Math.round(b[2]), Math.round(b[3]), name, kind]); }
    function drawAlong(text, pts, font, sp, col, maxBend) {
      if (/[\u0600-\u06ff]/.test(text)) return false;
      g.font = font;
      var ws = [], total = 0;
      for (var c = 0; c < text.length; c++) { var w = g.measureText(text[c]).width + sp * k; ws.push(w); total += w; }
      var L = [0];
      for (var i = 2; i < pts.length; i += 2) L.push(L[L.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
      var len = L[L.length - 1];
      if (len < total * 1.15) return false;
      if (pts[pts.length - 2] < pts[0]) { var rev = []; for (i = pts.length - 2; i >= 0; i -= 2) rev.push(pts[i], pts[i + 1]); pts = rev; L = [0]; for (i = 2; i < pts.length; i += 2) L.push(L[L.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1])); }
      function at(d) {
        var j = 1; while (j < L.length - 1 && L[j] < d) j++;
        var t = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1), x = pts[(j - 1) * 2] + (pts[j * 2] - pts[(j - 1) * 2]) * t, y = pts[(j - 1) * 2 + 1] + (pts[j * 2 + 1] - pts[(j - 1) * 2 + 1]) * t;
        return [x, y, Math.atan2(pts[j * 2 + 1] - pts[(j - 1) * 2 + 1], pts[j * 2] - pts[(j - 1) * 2])];
      }
      var start = (len - total) / 2, glyphs = [], d = start, last = null, bs = [];
      for (c = 0; c < text.length; c++) {
        var p = at(d + ws[c] / 2);
        if (last !== null) { var da = Math.abs(((p[2] - last + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (da > (maxBend || 0.5)) return false; }
        if (Math.abs(p[2]) > 1.75) return false;
        last = p[2]; glyphs.push([text[c], p[0], p[1], p[2]]);
        var hs = parseFloat(font.match(/([\d.]+)px/)[1]) * 0.6;
        bs.push([p[0] - hs, p[1] - hs, p[0] + hs, p[1] + hs]);
        d += ws[c];
      }
      for (i = 0; i < bs.length; i++) if (!free(bs[i])) return false;
      bs.forEach(function (b) { boxes.push(b); });
      var ub = [1e9, 1e9, -1e9, -1e9]; bs.forEach(function (b) { ub[0] = Math.min(ub[0], b[0]); ub[1] = Math.min(ub[1], b[1]); ub[2] = Math.max(ub[2], b[2]); ub[3] = Math.max(ub[3], b[3]); });
      alongBox = ub;
      g.textAlign = "center"; g.textBaseline = "middle";
      glyphs.forEach(function (q) {
        g.save(); g.translate(q[1], q[2]); g.rotate(q[3]);
        g.lineJoin = "round"; g.strokeStyle = paperCol; g.globalAlpha = M.fr ? 0.92 : 0.8; g.lineWidth = (M.fr ? 4.2 : 3) * k; g.strokeText(q[0], 0, 0);
        g.globalAlpha = 1; g.fillStyle = col; g.fillText(q[0], 0, 0);
        g.restore();
      });
      return true;
    }

    // Hollandia Nova: only coastal places, written at right angles to the shore, running inland
    if (M.coastal) return coastalNames(g, info, feats, ink, paperCol, boxes, free, measure);
    // gather
    var seen = {};
    feats.places.forEach(function (p) {
      var st = PLACE[p.cls]; if (!st || vz < st.min || vz > st.max + (M.dense > 1 ? 1.5 : 0)) return;
      cand.push({ pr: st.pr + p.rank * 0.01, kind: "place", st: st, x: p.x, y: p.y, name: nameOf(p.name), upper: st.f === "sc", sym: st.sym, cls: p.cls, cap: p.capital });
    });
    feats.waters.forEach(function (w) {
      var sea = w.cls === "ocean" || w.cls === "sea";
      if (!sea && vz < 9) return;
      cand.push({ pr: sea ? 2 : (w.cls === "bay" || w.cls === "strait" ? 5 : 6), kind: "water", sea: sea, cls: w.cls, pts: w.pts, name: nameOf(w.name) });
    });
    feats.peaks.forEach(function (p) { if (vz >= 9) cand.push({ pr: 5.5 - Math.min(1, (p.ele || 0) / 9000), kind: "peak", x: p.x, y: p.y, name: nameOf(p.name), ele: p.ele }); });
    feats.ridges.forEach(function (r) { if (vz >= 10) cand.push({ pr: 6.5, kind: "ridge", pts: r.pts, name: nameOf(r.name) }); });
    feats.rivers.forEach(function (r) {
      if (r.cls === "stream" ? vz < 13.5 : vz < 9.5) return;
      cand.push({ pr: r.cls === "stream" ? 8.5 : 7, kind: "river", pts: r.pts, name: nameOf(r.name) });
    });
    feats.parks.forEach(function (p) {
      var np = p.cls === "national_park";
      if (vz < (np ? 9 : 13)) return;
      cand.push({ pr: np ? 6.8 : 9.2, kind: "park", x: p.x, y: p.y, name: nameOf(p.name) });
    });
    cand.sort(function (a, b) { return a.pr - b.pr || (a.name < b.name ? -1 : 1); });

    g.save();
    cand.forEach(function (c) {
      var key = c.kind + ":" + c.name;
      if (c.x != null) {
        var prev = seen[key];
        if (prev && Math.hypot(prev[0] - c.x, prev[1] - c.y) < 400 * k) return;
      } else if (seen[key]) return;
      var ok = false;
      if (c.kind === "place") {
        var st = c.st, text = c.upper ? up(c.name) : c.name, font = face(st.f, st.px * k * (M.fr ? 1.12 : 1)), stsp = spx(st.sp, c.upper);
        var w = measure(text, font, stsp) + (M.boxed ? 10 * k : 0), hgt = st.px * k * (M.boxed ? 1.35 : 1), sym = c.sym && !M.boxed ? c.sym * k * (M.kind === "mappa" ? 2.6 : 1) : 0;
        var tries = sym ? [[1, 0], [-1, 0], [0, -1], [0, 1]] : [[0, 0]];
        for (var t = 0; t < tries.length && !ok; t++) {
          var dx = tries[t][0], dy = tries[t][1], gap = sym + 3 * k;
          var cx = c.x + dx * (w / 2 + gap), cy = c.y + dy * (hgt * 0.75 + gap);
          var b = [cx - w / 2 - 2 * k, cy - hgt * 0.6, cx + w / 2 + 2 * k, cy + hgt * 0.6];
          if (!free(b)) continue;
          if (sym && !free([c.x - sym - 1, c.y - sym - 1, c.x + sym + 1, c.y + sym + 1])) continue;
          boxes.push(b);
          if (sym) {
            boxes.push([c.x - sym - 1, c.y - sym - 1, c.x + sym + 1, c.y + sym + 1]);
            placeSymbol(g, c, sym, k, ink, paperCol);
          }
          if (st.faint) g.globalAlpha = 0.75;
          var pcol = st.faint ? H.rgba(ink, 0.72) : ink;
          if (M.kind === "mappa" && !st.faint && (c.cls === "city" || c.cls === "country" || jit(c.name.length, c.name.charCodeAt(0), 6) < 0.35)) pcol = M.red;
          drawStraight(text, cx, cy, font, stsp, pcol, null, M.boxed && !st.faint && c.cls !== "island");
          ok = true; hit(b, c.name, c.cls);
          if (central(c.x, c.y)) titles.push({ name: c.name, kind: c.cls, s: (c.cls === "island" ? -2 : 0) + c.pr + Math.hypot(c.x - info.W / 2, c.y - info.H / 2) / Math.max(info.W, info.H) });
        }
        if (ok) seen[key] = [c.x, c.y];
      } else if (c.kind === "peak") {
        var fpk = face("it", 9.5 * k), wp = measure(c.name, fpk, 0.2), tri = 3.4 * k;
        var bx = [c.x - tri, c.y - tri, c.x + tri + 4 * k + wp, c.y + tri + 2 * k];
        if (free(bx)) {
          boxes.push(bx);
          g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.moveTo(c.x, c.y - tri); g.lineTo(c.x + tri * 0.9, c.y + tri * 0.6); g.lineTo(c.x - tri * 0.9, c.y + tri * 0.6); g.closePath(); g.fill();
          drawStraight(c.name, c.x + tri + 3 * k, c.y, fpk, 0.2, ink, "left");
          seen[key] = [c.x, c.y]; hit(bx, c.name, "peak");
        }
      } else if (c.kind === "park") {
        var fp = face("sc", 9.5 * k * (M.fr ? 1.15 : 1)), tp = up(c.name), wpk = measure(tp, fp, spx(2, true));
        var bp = [c.x - wpk / 2, c.y - 6 * k, c.x + wpk / 2, c.y + 6 * k];
        if (free(bp)) { boxes.push(bp); g.globalAlpha = 0.85; drawStraight(tp, c.x, c.y, fp, spx(2, true), ink); seen[key] = [c.x, c.y]; hit(bp, c.name, "park"); }
      } else if (c.kind === "water") {
        var pts = c.pts;
        if (pts.length >= 4) {
          var fw = c.sea ? face("it", 17 * k) : face("it", 11 * k), tw = c.sea ? up(c.name) : c.name;
          ok = drawAlong(tw, pts.slice(), fw, c.sea ? spx(6, true) : 1, waterInk, 0.35);
          if (ok) hit(alongBox, c.name, c.cls);
        }
        if (!ok) {
          var px = pts[0], py = pts[1], fs = c.sea ? 16 : 11, f2 = face("it", fs * k), t2 = c.sea ? up(c.name) : c.name, sp2 = c.sea ? spx(5, true) : 1;
          var ww = measure(t2, f2, sp2), bw = [px - ww / 2, py - fs * k * 0.6, px + ww / 2, py + fs * k * 0.6];
          if (free(bw)) { boxes.push(bw); drawStraight(t2, px, py, f2, sp2, waterInk); ok = true; hit(bw, c.name, c.cls); }
        }
        if (ok) { seen[key] = 1; if (c.sea && vz < 7.5 && central(pts[0], pts[1])) titles.push({ name: c.name, kind: "sea", s: c.pr - 1 }); }
      } else if (c.kind === "river") {
        if (drawAlong(c.name, c.pts.slice(), face("it", (c.pr > 8 ? 8.5 : 9.8) * k), 0.8, waterInk, 0.45)) { seen[key] = 1; hit(alongBox, c.name, "river"); }
      } else if (c.kind === "ridge") {
        if (drawAlong(up(c.name), c.pts.slice(), face("sc", 9.5 * k * (M.fr ? 1.15 : 1)), spx(2.5, true), ink, 0.4)) { seen[key] = 1; hit(alongBox, c.name, "ridge"); }
      }
    });
    g.restore();
    titles.sort(function (a, b) { return a.s - b.s; });
    LAST.boxes = boxes;
    return titles[0] || null;
  }

  // ---------- the engraved fantasy layer ----------
  var LAST = { title: null, mPerCss: 0, key: "" };
  function draw(g, info, s, cg, opt) {
    LAST.msHach = 0; LAST.hits = []; var T0 = performance.now();
    var german = false;
    M.fr = (s.decorScript === "fraktur" || german) && FONTS.fraktur; M.de = s.decorLang === "de" || german; M.dense = s.decorDense || 1;
    M.script = german ? "" : (s.decorScript || ""); M.local = !german && s.decorLang === "local"; M.boxed = !!s.decorBoxed; M.boxFill = s.decorBoxFill;
    M.coastal = s.decorKind === "hollandia" || s.decorKind === "portolan";
    // "Blended" (or a style that keeps Google's labels): Google's own roads and names show, so ours are left out
    M.gl = s.decorLabels === "google" || s.layering === "blend" || s.lettering === "google";
    M.cyr = s.decorLang === "cyr"; M.kind = s.decorKind || ""; M.red = s.decorRed || "#8e2f1e";
    var ink = opt.ink, paperCol = opt.paper, waterInk = s.decorWaterInk || "#2c4650";
    var k = info.scale, vz = info.vz || 0, kind = s.decorKind || "engraved";
    // features from the coarser tiles
    var zl = Math.max(0, Math.min(14, Math.floor(vz) - 1));
    var feats = { places: [], waters: [], peaks: [], ridges: [], rivers: [], parks: [], de: {}, loc: {} }, cl = [], wd = [], rd = [], bd = [], bl = [];
    var CITY_Z = 13, wantB = kind === "nolli" || kind === "sanborn" || !!s.decorCity || kind === "swiss" || kind === "usgs" || kind === "ostown";
    feats.streets = [];
    viewTiles(info, zl, function (d, P) {
      if (d.de) for (var dk in d.de) feats.de[dk] = d.de[dk];
      if (d.loc) for (var lk in d.loc) feats.loc[lk] = d.loc[lk];
      (d.places || []).forEach(function (p) { var q = P(p[0], p[1]); feats.places.push({ x: q[0], y: q[1], cls: p[2], rank: p[3], name: p[4], capital: p[5] }); });
      (d.peaks || []).forEach(function (p) { var q = P(p[0], p[1]); feats.peaks.push({ x: q[0], y: q[1], name: p[2], ele: p[3] }); });
      (d.waters || []).forEach(function (w) { feats.waters.push({ cls: w[0], name: w[1], pts: toPts(w, 2, P) }); });
      (d.ridges || []).forEach(function (r) { feats.ridges.push({ name: r[0], pts: toPts(r, 1, P) }); });
      (d.rivers || []).forEach(function (r) { feats.rivers.push({ cls: r[0], name: r[1], pts: toPts(r, 2, P) }); });
      (d.parks || []).forEach(function (p) { var q = P(p[0], p[1]); feats.parks.push({ x: q[0], y: q[1], cls: p[2], name: p[3] }); });
      if (vz >= 12) (d.cliffs || []).forEach(function (c) { cl.push(toPts(c, 0, P)); });
      (d.roads || []).forEach(function (r) { rd.push({ rk: r[0], pts: toPts(r, 1, P) }); });
      if (vz >= 13.5) (d.streets || []).forEach(function (r) { feats.streets.push({ rk: r[0], name: r[1], pts: toPts(r, 2, P) }); });
      (d.borders || []).forEach(function (b) { bd.push({ lv: b[0], pts: toPts(b, 1, P) }); });
      if (vz >= 10.5) (d.woods || []).forEach(function (w) { wd.push(toPts(w, 0, P)); });
    });
    // buildings are only complete in the finest (z14) tiles, so read those, even when zoomed out to 13
    if (wantB && vz >= CITY_Z) viewTiles(info, 14, function (d, P) {
      var minA = (vz < 14 ? 9 : vz < 15 ? 3 : 0) * k * k, o0 = P(0, 0), o1 = P(1, 1), su = Math.abs(o1[0] - o0[0]), sv = Math.abs(o1[1] - o0[1]);
      (d.buildings || []).forEach(function (b) {
        if (minA) {   // when zoomed out, skip buildings too small to see
          var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (var bi = 1; bi < b.length; bi += 2) { var u = b[bi], v = b[bi + 1]; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
          if ((x1 - x0) * su * (y1 - y0) * sv < minA) return;
        }
        bl.push({ h: b[0], pts: toPts(b, 1, P) });
      });
    }, 110);
    var T1 = performance.now();
    var red = s.decorRed || "#8e2f1e", roadFill = s.decorRoadFill || red, band = s.decorBorder || red, G = null;
    feats.cg = cg;
    if (kind === "swiss") {        // Swiss national map: green woods, grey rock, blue water, red and yellow roads, black buildings
      flatWoods(g, wd, s.decorGreen || "#c9dfb1");
      M.rock = true; G = hachures(g, info, s, "#55585c"); M.rock = false;
      shoreline(g, cg, k, waterInk, 1.0);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.8);
      roadsColored(g, info, rd, "#2a2a2a", { 1: "#d84a38", 2: "#e9673f", 3: "#f3d25a", 4: "#ffffff", 5: "#ffffff" }, vz);
      if (vz >= 14) flatBuildings(g, info, bl, "#2a2a2a", 0.85);
      borderLines(g, info, bd, band, vz);
    } else if (kind === "directory") {   // street directory: coloured roads by class, a lettered grid
      flatWoods(g, wd, s.decorGreen || "#cfe6b8");
      shoreline(g, cg, k, waterInk, 1.0);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.8);
      roadsColored(g, info, rd, "#6b6b6b", { 1: "#e35a33", 2: "#f29a35", 3: "#f6cf4d", 4: "#fbeeb0", 5: "#ffffff" }, vz, 1.15);
      directoryGrid(g, info, "#3c3c3c", paperCol);
    } else if (kind === "ostown") {      // Ordnance Survey: an engraved one-inch sheet, a pink-hatched town plan when zoomed in
      if (vz >= 14) {
        roadsColored(g, info, rd, ink, { 1: paperCol, 2: paperCol, 3: paperCol, 4: paperCol, 5: paperCol }, vz);
        osBuildings(g, info, bl, ink, s.decorTint || "#efc2b6", s.decorRed || "#b04a3a");
        G = elevGrid(info, 3);
      } else {
        G = hachures(g, info, s, ink);
        woods(g, info, wd, ink, paperCol, null);
        roads(g, info, rd, ink, paperCol, roadFill, vz, "");
      }
      shoreline(g, cg, k, ink, 1.2);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.8);
      LAST.sheet = sheetName(info);
    } else if (kind === "usgs") {        // USGS quadrangle: green woods, red highways, black roads and buildings
      flatWoods(g, wd, s.decorGreen || "#cfe5c1");
      shoreline(g, cg, k, waterInk, 1.0);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.8);
      roadsColored(g, info, rd, "#1a1a1a", { 1: "#d8432f", 2: "#d8432f", 3: "#ffffff", 4: "#ffffff", 5: "#ffffff" }, vz);
      if (vz >= 14) { flatBuildings(g, info, bl, "#e7a9a0", 0.55); flatBuildings(g, info, bl.filter(function (b) { return b.h <= 12; }), "#1a1a1a", 0.75); }   // houses in black, the big blocks under a pink urban tint
      borderLines(g, info, bd, band, vz);
    } else if (kind === "nolli") {
      if (vz < 14) roads(g, info, rd, ink, paperCol, roadFill, vz, "thin");
      nolliBuildings(g, info, bl, ink, paperCol);
      shoreline(g, cg, k, ink, 1.2);
      ripples(g, cg, k, waterInk, 0.5);
    } else if (kind === "sanborn") {
      if (vz < 14) roads(g, info, rd, ink, paperCol, roadFill, vz, "thin");
      sanbornBuildings(g, info, bl, ink);
    } else if (kind === "daedong") {
      G = elevGrid(info, 3);
      ridgeWeb(g, info, G, ink);
      shoreline(g, cg, k, ink, 1.4);
      doubleRivers(g, info, feats.rivers, ink, paperCol, vz);
      roads(g, info, rd, ink, paperCol, roadFill, vz, "thin");
    } else if (kind === "ino") {
      ripples(g, cg, k, waterInk, 0.45);
      shoreline(g, cg, k, M.red, 1.3);
      G = elevGrid(info, 3);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.7);
      surveyLines(g, info, rd, M.red, vz);
    } else if (kind === "idrisi") {
      idrisiWaves(g, info, cg, "#f3ead2");
      shoreline(g, cg, k, ink, 1.4);
      riverLines(g, info, feats.rivers, s.decorRiver || "#4f8f6a", vz, 1.8);
      G = elevGrid(info, 3);
    } else if (kind === "silk") {
      shoreline(g, cg, k, waterInk, 0.9);
      LAST.sheet = sheetName(info);
    } else if (kind === "yuji") {
      rubbing(g, info, "#cfcabd");
      var gy = groundGrid(info, 556, [1, 5, 10, 50, 100, 500, 1000], 55);   // the stone's grid: each square so many li
      gridLines(g, info, gy.step, ink, 0.5, 0.8);
      LAST.li = gy.n;
      shoreline(g, cg, k, ink, 1.9);
      riverLines(g, info, feats.rivers, ink, vz, 1.1);
    } else if (kind === "shanshui") {
      ripples(g, cg, k, waterInk, 0.5);
      shoreline(g, cg, k, ink, 1.0);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.8);
      G = elevGrid(info, 3);
      woods(g, info, wd, ink, paperCol, null);
    } else if (kind === "portolan") {
      islandColours(g, info, cg, [M.red, "#c99a2e", "#3d6b3a", "#2f5d8c"]);
      shoreline(g, cg, k, ink, 1.6);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.7);
    } else if (kind === "genshtab") {
      flatWoods(g, wd, s.decorGreen || "#9ccc8a");
      shoreline(g, cg, k, waterInk, 1.0);
      riverLines(g, info, feats.rivers, waterInk, vz, 0.8);
      roads(g, info, rd, ink, paperCol, roadFill, vz, "");
      borderLines(g, info, bd, band, vz);
      var gk = groundGrid(info, 1000, [1, 2, 5, 10, 20, 50, 100], 70);
      gridLines(g, info, gk.step, ink, 0.55, 0.6, function (i0, i1, j0, j1, step) {
        var mpt = info.mPerTilePx, f = face("rm", 8.5 * k);
        g.globalAlpha = 0.9; g.fillStyle = ink; g.font = f; g.textBaseline = "bottom"; g.textAlign = "left";
        for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) {
          if ((i + j) % 3) continue;
          var p = info.fromWorld(i * step, j * step), e = Math.round(i * step * mpt / 1000) % 100, n = (1000 - Math.round(j * step * mpt / 1000) % 100) % 100;
          g.fillText((e < 10 ? "0" : "") + e + "\u00b7" + (n < 10 ? "0" : "") + n, p[0] + 2 * k, p[1] - 1 * k);
        }
      });
      LAST.sheet = sheetName(info);
      var ll = lonLat(info, info.W / 2, info.H / 2); LAST.ll = ll;
    } else if (kind === "mappa") {
      shoreline(g, cg, k, ink, 2.2);
      riverLines(g, info, feats.rivers, s.decorRiver || "#2f5e9e", vz, 2.2);
      G = elevGrid(info, 3);
    } else if (kind === "golden") {
      seaStipple(g, info, cg, k, waterInk);
      ripples(g, cg, k, waterInk, 0.75);
      shoreline(g, cg, k, ink, 1.3);
      borderBands(g, info, bd, band, vz, ["#d98c8c", "#e0bd52", "#86ad72", "#c79ad0", "#e39f62"]);
      G = elevGrid(info, 3);
      woods(g, info, wd, ink, paperCol, null);
      roads(g, info, rd, ink, paperCol, roadFill, vz, "thin");
      borderLines(g, info, bd, ink, vz, true);
    } else if (kind === "hollandia") {
      seaRuling(g, info, cg, k, waterInk);
      ripples(g, cg, k, waterInk, 1.35);
      shoreline(g, cg, k, ink, 1.5);
    } else if (kind === "edo") {
      seigaiha(g, info, cg, s);
      borderBands(g, info, bd, band, vz);
      G = elevGrid(info, 3);
      woods(g, info, wd, s.decorMount || ink, paperCol, null);
      roads(g, info, rd, ink, paperCol, roadFill, vz, "red");
      borderLines(g, info, bd, ink, vz);
    } else {
      if (kind === "admiralty") admiralty(g, info, cg, waterInk, vz);
      else seaRuling(g, info, cg, k, waterInk);
      ripples(g, cg, k, waterInk, s.decorLamp ? 0.5 : kind === "admiralty" ? 0.6 : 1);
      shoreline(g, cg, k, kind === "admiralty" ? ink : waterInk, 1.1);
      borderBands(g, info, bd, band, vz);
      if (s.decorWoodWash) flatWoods(g, wd, s.decorWoodWash);   // woods washed in green by hand
      G = s.decorCity && vz >= 14 ? elevGrid(info, 3) : hachures(g, info, s, ink);
      woods(g, info, wd, ink, paperCol, G);
      if (s.decorWoodWash) riverLines(g, info, feats.rivers, waterInk, vz, 0.9);
      cliffs(g, info, cl, ink);
      if (kind === "frontier" || kind === "admiralty") riverLines(g, info, feats.rivers, waterInk, vz, kind === "admiralty" ? 0.8 : undefined);
      roads(g, info, rd, ink, paperCol, roadFill, vz, kind === "frontier" ? "trail" : "");
      borderLines(g, info, bd, ink, vz);
    }
    var T2 = performance.now();
    if (s.decorCity && vz >= CITY_Z && bl.length) {   // the city plan when zoomed in: Nolli's black hatched blocks, or Sanborn's tinted ones
      if (s.decorCity === "sanborn") sanbornBuildings(g, info, bl, ink);
      else if (s.decorCity === "os") osBuildings(g, info, bl, ink, s.decorTint || "#efc2b6", s.decorRed || "#b04a3a");
      else nolliBuildings(g, info, bl, ink, paperCol);
    }
    var T3 = performance.now();
    if (opt.beforeLabels) opt.beforeLabels();
    if (s.decorSurvey) { shoreline(g, cg, k, M.red, 1.2); surveyLines(g, info, rd, M.red, vz); }
    var title = M.gl ? centralTitle(info, feats) : lettering(g, info, s, feats, ink, waterInk, paperCol);
    if (kind === "frontier") notes(g, info, G, LAST.boxes || [], wd, ink, vz);
    if (s.decorStreets && vz >= 13.5) {
      var sf = s.decorStreets === "fell" ? face("it", 10.5 * k) : (s.decorStreets === "bold" ? "bold " : "") + (9.5 * k).toFixed(1) + "px 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif";
      streetNames(g, info, feats.streets, sf, ink, s.decorStreets === "fell" ? paperCol : "rgba(255,255,255,0.85)", vz, s.decorStreets !== "fell", LAST.boxes || []);
    }
    LAST.msPh = "gather " + Math.round(T1 - T0) + " · ground " + Math.round(T2 - T1) + " · city " + Math.round(T3 - T2) + " · letters " + Math.round(performance.now() - T3);
    LAST.mPerCss = info.mPerTilePx * info.tilePxPerCss;
    LAST.title = title;
    LAST.de = M.de; LAST.fr = M.fr; LAST.kind = kind; LAST.script = M.script;
    LAST.key = (LAST.title ? LAST.title.name : "") + "|" + Math.round(Math.log2(LAST.mPerCss) * 4) + "|" + M.fr + M.de + "|" + (LAST.page || "") + (LAST.sheet || "");
  }

  // the place a view is centred on, for a poster's title (when no drawings name it)
  function titleAt(info) {
    var vz = info.vz || 0, zl = Math.max(0, Math.min(14, Math.floor(vz) - 1)), feats = { places: [] };
    viewTiles(info, zl, function (d, P) {
      (d.places || []).forEach(function (p) { var q = P(p[0], p[1]); feats.places.push({ x: q[0], y: q[1], cls: p[2], rank: p[3], name: p[4] }); });
    });
    return centralTitle(info, feats);
  }
  // Posters: Google's own water isn't in a poster, so lakes and wide rivers are filled from the map data
  function posterWater(g, info, col) {
    var vz = info.vz || 0, zl = Math.max(0, Math.min(14, Math.floor(vz) - 1)), P = new Path2D(), n = 0;
    viewTiles(info, Math.max(6, zl), function (d, Pf) {
      (d.lakes || []).forEach(function (r) {
        var p = toPts(r, 0, Pf); if (p.length < 6) return;
        P.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); P.closePath(); n++;
      });
    }, 160);
    if (!n) return;
    g.save(); g.fillStyle = col; g.fill(P, "nonzero"); g.restore();
  }
  function setFrakturReady() { FONTS.fraktur = true; }
  function setScriptReady(name) { FONTS[name] = true; }
  return { init: init, draw: draw, posterWater: posterWater, titleAt: titleAt, setFontsReady: setFontsReady, setFrakturReady: setFrakturReady, setScriptReady: setScriptReady, face: face, last: LAST, mode: M };
})();
