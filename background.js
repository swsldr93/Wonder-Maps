importScripts("shared.js", "vt.js", "ExtPay.js");

// ---- Payments: ExtensionPay (Stripe). The paid flag is cached in storage for the page and panel. ----
var extpay = ExtPay(WM_PAY_ID);
extpay.startBackground();
function refreshPaid() {
  if (WM_PERSONAL) { chrome.storage.local.set({ rs_paid: true }); return Promise.resolve(true); }
  // the price as set at ExtensionPay, so the panel and sticker always show the real one
  ExtPay(WM_PAY_ID).getPlans().then(function (plans) {
    var p = (plans || []).find(function (x) { return x.interval === "once"; }) || (plans || [])[0];
    if (p) chrome.storage.local.set({ rs_price: (p.currency || "usd").toUpperCase().replace("USD", "US$").replace("AUD", "A$") + (p.currency && !/usd|aud/i.test(p.currency) ? " " : "") + (p.unitAmountCents / 100).toFixed(2) });
  }).catch(function () { });
  return ExtPay(WM_PAY_ID).getUser().then(function (u) {
    chrome.storage.local.set({ rs_paid: !!u.paid }); return !!u.paid;
  }).catch(function () { return null; });   // offline: keep whatever was last known
}
extpay.onPaid.addListener(function () { chrome.storage.local.set({ rs_paid: true }); });
chrome.runtime.onStartup.addListener(refreshPaid);
chrome.runtime.onInstalled.addListener(refreshPaid);
chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg) return;
  if (msg.type === "rs-upgrade") { ExtPay(WM_PAY_ID).openPaymentPage(); reply({ ok: true }); return; }
  if (msg.type === "rs-restore") { ExtPay(WM_PAY_ID).openLoginPage(); reply({ ok: true }); return; }
  if (msg.type === "rs-open" && /^https:\/\//.test(msg.url || "") && WM_PRINT_URL && msg.url.indexOf(WM_PRINT_URL + "/") === 0) { chrome.tabs.create({ url: msg.url }); reply({ ok: true }); return; }
  if (msg.type === "rs-checkpaid") { refreshPaid().then(function (p) { reply({ paid: p }); }); return true; }
});

chrome.commands.onCommand.addListener(function (command) {
  if (command !== "toggle-grade") return;
  rsLoad(function (s) {
    s.enabled = !s.enabled;
    chrome.storage.local.set({ rs_settings: s });
  });
});

// ---- Elevation sources (both Terrarium-encoded: height = R*256 + G + B/256 - 32768) ----
// Mapterhorn: 512 px lossless WebP tiles, served by Cloudflare (edge servers worldwide,
// including Sydney). One 512 tile at zoom z covers four 256 tiles at z+1, so a view needs a
// quarter of the downloads. Global 30 m data up to its zoom 12; finer in some regions.
// AWS Terrain Tiles: 256 px PNG from one US data centre. Used for zoom 0, for zooms beyond
// Mapterhorn's global range, and as a fallback if a Mapterhorn tile fails.
var MT = "https://tiles.mapterhorn.com";
var AWS = [
  "https://s3.amazonaws.com/elevation-tiles-prod",
  "https://elevation-tiles-prod.s3.amazonaws.com",
  "https://elevation-tiles-prod.s3.us-east-1.amazonaws.com"
];
var CACHE = "rs-tiles-v1", MAX_TILES = 6000; // recently used tiles, trimmed oldest first
var SAVED = "rs-saved-v1";                     // saved areas: never trimmed
var puts = 0;

function toBase64(buf) {
  var bytes = new Uint8Array(buf), bin = "", CH = 0x8000;
  for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}
function unitKey(src, z, x, y) {
  // AWS keys stay as before so tiles cached by older versions keep working
  return src === "mt" ? "https://rs-tiles/mt/" + z + "/" + x + "/" + y + ".webp" : "https://rs-tiles/" + z + "/" + x + "/" + y + ".png";
}
function unitUrl(src, z, x, y) {
  return src === "mt" ? MT + "/" + z + "/" + x + "/" + y + ".webp" : AWS[(x + y) % AWS.length] + "/terrarium/" + z + "/" + x + "/" + y + ".png";
}
async function fetchUnit(src, z, x, y) {
  var r = await fetch(unitUrl(src, z, x, y));
  if (!r.ok) throw new Error("HTTP " + r.status);
  var buf = await r.arrayBuffer();
  // Mapterhorn answers areas it has no data for at that zoom with a tiny blank image
  if (src === "mt" && buf.byteLength < 200) throw new Error("no data");
  return buf;
}

async function trim(cache) {
  var keys = await cache.keys();
  if (keys.length <= MAX_TILES) return;
  await Promise.all(keys.slice(0, keys.length - MAX_TILES).map(function (k) { return cache.delete(k); }));
}

// ---- Download queue ----
// Visible tiles (priority 2) first, then tiles just ahead of a drag (1), then background
// prefetch (0). Prefetch never takes the last few slots, so it can't delay what's on screen.
var MAX_ACTIVE = 18, LOW_MAX = 12, active = 0, queue = [], pending = new Map(), seq = 0;

function pump() {
  while (active < MAX_ACTIVE && queue.length) {
    var best = 0;
    for (var i = 1; i < queue.length; i++) {
      if (queue[i].prio > queue[best].prio || (queue[i].prio === queue[best].prio && queue[i].seq > queue[best].seq)) best = i;
    }
    if (queue[best].prio === 0 && active >= LOW_MAX) break;
    var job = queue.splice(best, 1)[0];
    active++;
    runJob(job).finally(function () { active--; pump(); });
  }
}
async function runJob(job) {
  try {
    var buf = await fetchUnit(job.src, job.z, job.x, job.y);
    job.waiters.forEach(function (w) { w.resolve(buf); });
    var cache = await caches.open(CACHE);
    await cache.put(job.key, new Response(buf));
    if (++puts % 100 === 0) trim(cache);
  } catch (e) {
    job.waiters.forEach(function (w) { w.reject(e); });
  } finally {
    pending.delete(job.key);
  }
}

async function getUnit(src, z, x, y, prio, localOnly) {
  var key = unitKey(src, z, x, y);
  var hit = await (await caches.open(SAVED)).match(key);
  if (!hit) hit = await (await caches.open(CACHE)).match(key);
  if (hit) return { buf: await hit.arrayBuffer(), local: true };
  if (localOnly) throw new Error("not stored");
  var buf = await new Promise(function (resolve, reject) {
    var job = pending.get(key);
    if (job) {
      job.waiters.push({ resolve: resolve, reject: reject });
      if (prio > job.prio) { job.prio = prio; job.seq = ++seq; }
      return;
    }
    job = { key: key, src: src, z: z, x: x, y: y, prio: prio, seq: ++seq, waiters: [{ resolve: resolve, reject: reject }] };
    pending.set(key, job);
    queue.push(job);
    var low = queue.filter(function (j) { return j.prio === 0; });
    if (low.length > 120) {
      low.sort(function (a, b) { return a.seq - b.seq; }).slice(0, low.length - 120).forEach(function (j) {
        queue.splice(queue.indexOf(j), 1); pending.delete(j.key);
        j.waiters.forEach(function (w) { w.reject(new Error("dropped")); });
      });
    }
    pump();
  });
  return { buf: buf, local: false };
}


// ---- Hiking trails: OpenFreeMap vector tiles (OpenMapTiles schema, OpenStreetMap data) ----
// The tile address carries a build date, so it comes from OpenFreeMap's TileJSON, re-read daily.
var OFM = "https://tiles.openfreemap.org/planet", VTCACHE = "rs-vt-v1", VT_MAX = 2500, vtTemplate = null, vtAt = 0, vtPuts = 0;
var vtPending = new Map();
async function vtUrl(z, x, y) {
  if (!vtTemplate || Date.now() - vtAt > 864e5) {
    var j = await (await fetch(OFM)).json();
    vtTemplate = j.tiles[0]; vtAt = Date.now();
  }
  return vtTemplate.replace("{z}", z).replace("{x}", x).replace("{y}", y);
}
async function gunzipIfNeeded(buf) {
  var u8 = new Uint8Array(buf);
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return u8;
  var ds = new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip")));
  return new Uint8Array(await ds.arrayBuffer());
}
async function getTrails(z, x, y) {
  var key = "https://rs-vt/" + z + "/" + x + "/" + y + ".pbf";
  if (vtPending.has(key)) return vtPending.get(key);
  var job = (async function () {
    var cache = await caches.open(VTCACHE), hit = await cache.match(key), buf;
    if (hit) buf = await hit.arrayBuffer();
    else {
      var r = await fetch(await vtUrl(z, x, y));
      if (r.status === 404) buf = new ArrayBuffer(0);
      else if (!r.ok) throw new Error("HTTP " + r.status);
      else buf = await r.arrayBuffer();
      await cache.put(key, new Response(buf));
      if (++vtPuts % 100 === 0) {
        var keys = await cache.keys();
        if (keys.length > VT_MAX) await Promise.all(keys.slice(0, keys.length - VT_MAX).map(function (k) { return cache.delete(k); }));
      }
    }
    return buf.byteLength ? RSVT.decode(await gunzipIfNeeded(buf), z) : { ext: 4096, lines: [] };
  })();
  vtPending.set(key, job);
  job.finally(function () { vtPending.delete(key); });
  return job;
}

// ---- Sea depths for the Admiralty Chart style ----
// Mapterhorn records the sea as 0 m; AWS Terrain Tiles carry the sea floor (from ETOPO1 and
// similar). A depth tile here: 64 x 64 heights (metres, negative below sea level), whole numbers.
var depthPending = new Map();
async function getDepth(z, x, y) {
  var key = z + "/" + x + "/" + y;
  if (depthPending.has(key)) return depthPending.get(key);
  var job = (async function () {
    var buf = await getUnit("aws", z, x, y, 1, false).then(function (r) { return r.buf; });
    var bmp = await createImageBitmap(new Blob([buf]));
    var oc = new OffscreenCanvas(64, 64), g = oc.getContext("2d");
    g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0, 256, 256, 0, 0, 64, 64);
    var d = g.getImageData(0, 0, 64, 64).data, out = new Array(4096);
    for (var i = 0; i < 4096; i++) out[i] = Math.round(d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768);
    return out;
  })();
  depthPending.set(key, job);
  job.finally(function () { depthPending.delete(key); });
  return job;
}

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg) return;
  if (msg.type === "rs-tile") {
    var t0 = Date.now();
    getUnit(msg.src || "aws", msg.z, msg.x, msg.y, msg.prio == null ? 2 : msg.prio, !!msg.localOnly)
      .then(function (r) { reply({ ok: true, data: toBase64(r.buf), local: r.local, ms: Date.now() - t0 }); })
      .catch(function (e) { reply({ ok: false, error: String(e) }); });
    return true; // async reply
  }
  if (msg.type === "rs-depth") {
    getDepth(msg.z, msg.x, msg.y).then(function (d) { reply({ ok: true, data: d }); })
      .catch(function (e) { reply({ ok: false, error: String(e) }); });
    return true;
  }
  if (msg.type === "rs-vt") {
    getTrails(msg.z, msg.x, msg.y).then(function (d) { reply({ ok: true, data: d }); })
      .catch(function (e) { reply({ ok: false, error: String(e) }); });
    return true;
  }
  if (msg.type === "rs-area-save") { startArea(msg.area); reply({ ok: true }); return; }
  if (msg.type === "rs-area-delete") { deleteArea(msg.id).then(function () { reply({ ok: true }); }); return true; }
  if (msg.type === "rs-area-pause") { pauseArea(msg.id); reply({ ok: true }); return; }
  if (msg.type === "rs-area-resume") {
    updateArea(msg.id, function (a) { if (a.status === "paused") a.status = "downloading"; }).then(resumeAreas);
    reply({ ok: true }); return;
  }
});

// ---- Saved areas ----
// An area is a box (west, south, east, north) and a top zoom on the 256 px grid. Saving
// downloads every Mapterhorn tile covering it, at every zoom up to that, into the SAVED
// cache. Progress is kept in storage so a download carries on after a browser restart.
// Record: { id, name, bbox:[w,s,e,n], maxz, total, done, bytes, status, cursor }
var running = null;

function tileX(lng, z) { return Math.floor((lng + 180) / 360 * Math.pow(2, z)); }
function tileY(lat, z) {
  var r = lat * Math.PI / 180, n = Math.pow(2, z);
  return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n);
}
// Mapterhorn units (512 px) for an area: zooms 0 .. maxz-1 (= 256 px zooms 1 .. maxz)
function areaRanges(a) {
  var out = [];
  for (var z = 0; z <= a.maxz - 1; z++) {
    var n = Math.pow(2, z);
    var x0 = Math.max(0, tileX(a.bbox[0], z)), x1 = Math.min(n - 1, tileX(a.bbox[2], z));
    var y0 = Math.max(0, tileY(a.bbox[3], z)), y1 = Math.min(n - 1, tileY(a.bbox[1], z));
    out.push({ z: z, x0: x0, x1: x1, y0: y0, y1: y1, count: (x1 - x0 + 1) * (y1 - y0 + 1) });
  }
  return out;
}
function unitAt(ranges, i) {
  for (var k = 0; k < ranges.length; k++) {
    var r = ranges[k];
    if (i < r.count) { var w = r.x1 - r.x0 + 1; return { z: r.z, x: r.x0 + i % w, y: r.y0 + Math.floor(i / w) }; }
    i -= r.count;
  }
  return null;
}

function getAreas() { return new Promise(function (res) { chrome.storage.local.get("rs_areas", function (r) { res((r && r.rs_areas) || []); }); }); }
function setAreas(a) { return new Promise(function (res) { chrome.storage.local.set({ rs_areas: a }, res); }); }

async function updateArea(id, fn) {
  var areas = await getAreas();
  var a = areas.find(function (x) { return x.id === id; });
  if (!a) return null;
  fn(a);
  await setAreas(areas);
  return a;
}

async function startArea(area) {
  var areas = await getAreas();
  var ranges = areaRanges(area);
  area.total = ranges.reduce(function (s, r) { return s + r.count; }, 0);
  area.done = 0; area.bytes = 0; area.cursor = 0; area.status = "downloading";
  areas.push(area);
  await setAreas(areas);
  resumeAreas();
}

async function pauseArea(id) {
  await updateArea(id, function (a) { if (a.status === "downloading") a.status = "paused"; });
  if (running && running.id === id) running.stop = true;
}

async function deleteArea(id) {
  if (running && running.id === id) running.stop = true;
  var areas = await getAreas();
  var a = areas.find(function (x) { return x.id === id; });
  areas = areas.filter(function (x) { return x.id !== id; });
  await setAreas(areas);
  if (!a) return;
  // remove its tiles, except those another saved area also covers
  var saved = await caches.open(SAVED), ranges = areaRanges(a), others = areas.map(function (o) { return areaRanges(o); });
  for (var k = 0; k < ranges.length; k++) {
    var r = ranges[k];
    for (var y = r.y0; y <= r.y1; y++) for (var x = r.x0; x <= r.x1; x++) {
      var shared = others.some(function (or) { var q = or[r.z]; return q && x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1; });
      if (!shared) await saved.delete(unitKey("mt", r.z, x, y));
    }
  }
}

async function resumeAreas() {
  if (running) return;
  var areas = await getAreas();
  var a = areas.find(function (x) { return x.status === "downloading"; });
  if (!a) return;
  running = { id: a.id, stop: false };
  var saved = await caches.open(SAVED), normal = await caches.open(CACHE);
  var ranges = areaRanges(a), i = a.cursor || 0, done = a.done || 0, bytes = a.bytes || 0, lastSave = Date.now();
  var CONC = 8;
  async function worker() {
    while (!running.stop) {
      var idx = i++;
      if (idx >= a.total) return;
      var u = unitAt(ranges, idx), key = unitKey("mt", u.z, u.x, u.y);
      try {
        var hit = await saved.match(key);
        if (!hit) {
          var buf, cached = await normal.match(key);
          if (cached) buf = await cached.arrayBuffer();
          else {
            for (var attempt = 0; ; attempt++) {
              try { buf = await fetchUnit("mt", u.z, u.x, u.y); break; }
              catch (e) {
                if (String(e).indexOf("no data") >= 0) { buf = null; break; } // nothing there to keep
                if (attempt >= 3) throw e;
                await new Promise(function (r) { setTimeout(r, 1000 * (attempt + 1)); });
              }
            }
          }
          if (buf) { await saved.put(key, new Response(buf)); bytes += buf.byteLength; }
        }
      } catch (e) { /* skipped: the tile will download normally when viewed */ }
      done++;
      if (Date.now() - lastSave > 1000) {
        lastSave = Date.now();
        // a storage write each second also keeps the background worker alive while it works
        await updateArea(a.id, function (r) { r.done = done; r.bytes = bytes; r.cursor = Math.max(0, i - CONC); });
      }
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));
  var stopped = running.stop;
  running = null;
  await updateArea(a.id, function (r) {
    r.done = done; r.bytes = bytes; r.cursor = Math.max(0, i - CONC);
    if (!stopped) { r.status = "done"; r.done = r.total; r.cursor = r.total; }
  });
  if (!stopped) resumeAreas(); // next queued area, if any
}

chrome.runtime.onStartup.addListener(resumeAreas);
chrome.runtime.onInstalled.addListener(resumeAreas);
resumeAreas();
