importScripts("shared.js");

chrome.commands.onCommand.addListener(function (command) {
  if (command !== "toggle-grade") return;
  rsLoad(function (s) {
    s.enabled = !s.enabled;
    chrome.storage.local.set({ rs_settings: s });
  });
});

// ---- Elevation tiles: AWS Terrain Tiles (Terrarium encoding), public open data ----
// Three addresses for the same bucket: Chrome allows ~6 downloads per server at once,
// so spreading requests across them makes cold loads up to 3x faster.
var HOSTS = [
  "https://s3.amazonaws.com/elevation-tiles-prod",
  "https://elevation-tiles-prod.s3.amazonaws.com",
  "https://elevation-tiles-prod.s3.us-east-1.amazonaws.com"
];
var CACHE = "rs-tiles-v1", MAX_TILES = 2500; // ~120 MB, kept between sessions
var puts = 0;

function toBase64(buf) {
  var bytes = new Uint8Array(buf), bin = "", CH = 0x8000;
  for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}

async function trim(cache) {
  var keys = await cache.keys();
  if (keys.length <= MAX_TILES) return;
  // oldest first (insertion order)
  await Promise.all(keys.slice(0, keys.length - MAX_TILES).map(function (k) { return cache.delete(k); }));
}

// ---- Download queue ----
// Visible tiles (priority 2) always go first, then tiles just ahead of a drag (1), then
// background prefetch (0). A limited number download at once, so a burst of prefetching
// can never delay the tiles you are looking at.
var MAX_ACTIVE = 18, LOW_MAX = 12, active = 0, queue = [], pending = new Map();

function pump() {
  while (active < MAX_ACTIVE && queue.length) {
    // highest priority first; newest first within it (the map has usually moved on from old asks)
    var best = 0;
    for (var i = 1; i < queue.length; i++) {
      if (queue[i].prio > queue[best].prio || (queue[i].prio === queue[best].prio && queue[i].seq > queue[best].seq)) best = i;
    }
    if (queue[best].prio === 0 && active >= LOW_MAX) break; // keep slots free for visible tiles
    var job = queue.splice(best, 1)[0];
    active++;
    download(job).finally(function () { active--; pump(); });
  }
}

var seq = 0;
async function download(job) {
  try {
    var host = HOSTS[(job.x + job.y) % HOSTS.length];
    var r = await fetch(host + "/terrarium/" + job.z + "/" + job.x + "/" + job.y + ".png");
    if (!r.ok) throw new Error("HTTP " + r.status);
    var buf = await r.arrayBuffer();
    job.waiters.forEach(function (w) { w.resolve(buf); });
    var cache = await caches.open(CACHE);
    await cache.put(job.url, new Response(buf, { headers: { "Content-Type": "image/png" } }));
    if (++puts % 100 === 0) trim(cache);
  } catch (e) {
    job.waiters.forEach(function (w) { w.reject(e); });
  } finally {
    pending.delete(job.url);
  }
}

async function getTile(z, x, y, prio) {
  var key = "https://rs-tiles/" + z + "/" + x + "/" + y + ".png"; // stable cache key, whichever host served it
  var cache = await caches.open(CACHE);
  var hit = await cache.match(key);
  if (hit) return hit.arrayBuffer();
  return new Promise(function (resolve, reject) {
    var job = pending.get(key);
    if (job) {
      job.waiters.push({ resolve: resolve, reject: reject });
      if (prio > job.prio) { job.prio = prio; job.seq = ++seq; } // asked for again, more urgently
      return;
    }
    job = { url: key, z: z, x: x, y: y, prio: prio, seq: ++seq, waiters: [{ resolve: resolve, reject: reject }] };
    pending.set(key, job);
    queue.push(job);
    // background prefetch that has piled up is dropped (oldest first)
    var low = queue.filter(function (j) { return j.prio === 0; });
    if (low.length > 120) {
      low.sort(function (a, b) { return a.seq - b.seq; }).slice(0, low.length - 120).forEach(function (j) {
        queue.splice(queue.indexOf(j), 1); pending.delete(j.url);
        j.waiters.forEach(function (w) { w.reject(new Error("dropped")); });
      });
    }
    pump();
  });
}

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg || msg.type !== "rs-tile") return;
  getTile(msg.z, msg.x, msg.y, msg.prio == null ? 2 : msg.prio)
    .then(function (b) { reply({ ok: true, data: toBase64(b) }); })
    .catch(function (e) { reply({ ok: false, error: String(e) }); });
  return true; // async reply
});
