// Wonder Maps — the engraved drawings, drawn in a background worker so the page never stalls.
// The page builds this worker from engrave.js + decor.js + this file. It sends elevation tiles
// (once each), the view and the settings; the worker draws and hands back a finished picture.
(function () {
  var tiles = new Map(), CAP = 600;   // key -> { small, f }: same first-in-first-out order as the page's record of what it sent
  var pending = new Map(), seq = 0, job = null, busy = false, low = false;

  // prio 2: needed for the view being drawn; 0: fetched ahead, only when nothing else is waiting
  function ask(kind, z, x, y) {
    var prio = low ? 0 : 2;
    return new Promise(function (res, rej) { var id = ++seq; pending.set(id, { res: res, rej: rej }); postMessage({ type: "fetch", id: id, kind: kind, z: z, x: x, y: y, prio: prio }); });
  }
  RSDecor.trailSource(function (z, x, y) { return ask("vt", z, x, y); }, function () { postMessage({ type: "refresh" }); });
  RSDecor.depthSource(function (z, x, y) { return ask("depth", z, x, y); });

  function decode(bmp) {
    var oc = new OffscreenCanvas(256, 256), g = oc.getContext("2d", { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    var d = g.getImageData(0, 0, 256, 256).data, f = new Float32Array(65536), sm = new Float32Array(4096);
    for (var i = 0; i < 65536; i++) f[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    for (var j = 0; j < 64; j++) for (var q = 0; q < 64; q++) sm[j * 64 + q] = f[(j * 4 + 2) * 256 + q * 4 + 2];
    if (bmp.close) bmp.close();
    return { small: sm, f: f };
  }
  function store(key, e) {
    tiles.set(key, e);
    if (tiles.size > CAP) tiles.delete(tiles.keys().next().value);
  }
  // a quarter (eighth...) of a coarser tile, blended up, as the page does
  function sub(anc, dz, sx, sy) {
    var k = "_" + dz + "_" + sx + "_" + sy;
    if (anc[k]) return anc[k];
    var n = 1 << dz, span = 256 / n, ox = sx * span, oy = sy * span, af = anc.f, out = new Float32Array(65536), sm = new Float32Array(4096);
    for (var j = 0; j < 256; j++) {
      var yy = oy + (j + 0.5) / n - 0.5, y0 = Math.max(0, Math.min(255, Math.floor(yy))), y1 = Math.min(255, y0 + 1), fy = Math.max(0, Math.min(1, yy - Math.floor(yy)));
      for (var i = 0; i < 256; i++) {
        var xx = ox + (i + 0.5) / n - 0.5, x0 = Math.max(0, Math.min(255, Math.floor(xx))), x1 = Math.min(255, x0 + 1), fx = Math.max(0, Math.min(1, xx - Math.floor(xx)));
        out[j * 256 + i] = (af[y0 * 256 + x0] * (1 - fx) + af[y0 * 256 + x1] * fx) * (1 - fy) + (af[y1 * 256 + x0] * (1 - fx) + af[y1 * 256 + x1] * fx) * fy;
      }
    }
    var span64 = 64 / n;
    for (j = 0; j < 64; j++) for (i = 0; i < 64; i++) sm[j * 64 + i] = anc.small[Math.min(63, Math.floor(sy * span64 + j / n)) * 64 + Math.min(63, Math.floor(sx * span64 + i / n))];
    return (anc[k] = { small: sm, f: out });
  }

  function infoFor(m) {
    var P = m.plan, step = P.step, offx = P.offx, entries = {};
    m.tiles.forEach(function (t) {
      var e = null;
      if (t.key) e = tiles.get(t.key);
      else if (t.anc) { var a = tiles.get(t.anc); if (a) e = sub(a, t.dz, t.sx, t.sy); }
      if (e) entries[t.lx + "," + t.ly] = e;
    });
    function at(ix, iy) { return entries[ix + "," + iy] || null; }
    function elevPx(px, py) {
      var tx = P.x0 + (px + 1.5) * step, ty = P.y0 + (py + 1.5) * step;
      var ix = Math.floor(tx / 256), iy = Math.floor(ty / 256), en = at(ix, iy);
      if (!en) return NaN;
      var fx = (tx - ix * 256) / 4 - 0.5, fy = (ty - iy * 256) / 4 - 0.5;
      var x0 = Math.max(0, Math.min(63, Math.floor(fx))), y0 = Math.max(0, Math.min(63, Math.floor(fy)));
      var x1 = Math.min(63, x0 + 1), y1 = Math.min(63, y0 + 1), ax = Math.max(0, Math.min(1, fx - x0)), ay = Math.max(0, Math.min(1, fy - y0));
      var sm = en.small;
      return (sm[y0 * 64 + x0] * (1 - ax) + sm[y0 * 64 + x1] * ax) * (1 - ay) + (sm[y1 * 64 + x0] * (1 - ax) + sm[y1 * 64 + x1] * ax) * ay;
    }
    var lix = NaN, liy = NaN, lf = null;
    function elevHi(px, py) {
      var tx = P.x0 + (px + 1.5) * step, ty = P.y0 + (py + 1.5) * step;
      var ix = Math.floor(tx / 256), iy = Math.floor(ty / 256), f;
      if (ix === lix && iy === liy) f = lf;
      else { var en = at(ix, iy); f = en ? en.f : null; lix = ix; liy = iy; lf = f; }
      if (!f) return NaN;
      var fx = tx - ix * 256 - 0.5, fy = ty - iy * 256 - 0.5;
      var x0 = Math.max(0, Math.min(255, Math.floor(fx))), y0 = Math.max(0, Math.min(255, Math.floor(fy)));
      var x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1), ax = Math.max(0, Math.min(1, fx - x0)), ay = Math.max(0, Math.min(1, fy - y0));
      return (f[y0 * 256 + x0] * (1 - ax) + f[y0 * 256 + x1] * ax) * (1 - ay) + (f[y1 * 256 + x0] * (1 - ax) + f[y1 * 256 + x1] * ax) * ay;
    }
    return {
      W: m.W, H: m.H, scale: m.scale, tz: P.z, poster: !!m.poster, vz: m.vz, lo: m.lo, hi: m.hi, elevHi: elevHi, elevPx: elevPx,
      tilePxPerCss: step * m.scale, mPerTilePx: 40075016.686 * Math.cos(m.lat * Math.PI / 180) / (256 * Math.pow(2, P.z)),
      toWorld: function (px, py) { return [P.x0 + (px + 1.5) * step + offx, P.y0 + (py + 1.5) * step]; },
      fromWorld: function (wx, wy) { return [(wx - offx - P.x0) / step - 1.5, (wy - P.y0) / step - 1.5]; }
    };
  }

  function lastSnapshot() {
    var L = RSEngrave.last, o = {};
    for (var k in L) if (k !== "boxes" && typeof L[k] !== "function") o[k] = L[k];
    var Mo = RSEngrave.mode, mo = {};   // the lettering mode too: the page letters the title box in the same hand
    for (var j in Mo) if (typeof Mo[j] !== "function" && typeof Mo[j] !== "object") mo[j] = Mo[j];
    o.__mode = mo;
    return o;
  }
  // A poster is drawn once, in full, and never skipped for a newer view of the map
  var posters = [];
  function runPoster(m) {
    var t0 = performance.now(), info = infoFor(m), water = null;
    try {
      if (m.waterCol) {
        var wc = new OffscreenCanvas(m.W, m.H);
        RSEngrave.posterWater(wc.getContext("2d"), info, m.waterCol);
        water = wc.transferToImageBitmap();
      }
      var cv = new OffscreenCanvas(m.W, m.H), g = cv.getContext("2d");
      if (m.decor) RSDecor.draw(g, info, m.s);
      if (m.s.decor !== "fantasy") RSEngrave.last.title = RSEngrave.titleAt(info);
      var bmp = cv.transferToImageBitmap(), tr = [bmp]; if (water) tr.push(water);
      postMessage({ type: "done", id: m.id, bmp: bmp, water: water, last: lastSnapshot(), pending: pending.size, ms: Math.round(performance.now() - t0) }, tr);
    } catch (e) { postMessage({ type: "error", id: m.id, error: String(e && e.stack || e) }); }
  }
  function run() {
    busy = false;
    if (posters.length) { runPoster(posters.shift()); if (posters.length || job) { busy = true; setTimeout(run, 0); } return; }
    var m = job; job = null;
    if (!m) return;
    var t0 = performance.now(), cv = new OffscreenCanvas(m.W, m.H), g = cv.getContext("2d");
    try { RSDecor.draw(g, infoFor(m), m.s); }
    catch (e) { postMessage({ type: "error", id: m.id, error: String(e && e.stack || e) }); return; }
    var bmp = cv.transferToImageBitmap();
    postMessage({ type: "done", id: m.id, bmp: bmp, last: lastSnapshot(), ms: Math.round(performance.now() - t0) }, [bmp]);
  }

  onmessage = function (e) {
    var m = e.data;
    if (m.bitmaps) for (var key in m.bitmaps) store(key, decode(m.bitmaps[key]));
    if (m.type === "fonts") {
      m.list.forEach(function (f) {
        var ff = new FontFace(f[0], f[1], f[2] ? { style: f[2] } : {});
        self.fonts.add(ff);
        ff.load().then(function () {
          if (f[3] === "fell") RSEngrave.setFontsReady(); else if (f[3] === "fraktur") RSEngrave.setFrakturReady(); else if (f[3]) RSEngrave.setScriptReady(f[3]);
          postMessage({ type: "refresh" });
        });
      });
    } else if (m.type === "sprites") {
      RSDecor.setSprites(m.list);
    } else if (m.type === "fetched") {
      var p = pending.get(m.id); pending.delete(m.id);
      if (p) { if (m.ok) p.res(m.data); else p.rej(m.error); }
    } else if (m.type === "prefetch") {
      low = true;
      try { (m.vt || []).forEach(function (t) { RSDecor.vtTile(t[0], t[1], t[2]); }); } finally { low = false; }
    } else if (m.type === "poster") {
      posters.push(m);
      if (!busy) { busy = true; setTimeout(run, 0); }
    } else if (m.type === "draw") {
      job = m;   // only the newest view is drawn; older ones still waiting are skipped
      if (!busy) { busy = true; setTimeout(run, 0); }
    }
  };
  postMessage({ type: "ready" });
})();
