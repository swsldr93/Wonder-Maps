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

async function getTile(z, x, y) {
  var key = "https://rs-tiles/" + z + "/" + x + "/" + y + ".png"; // stable cache key, whichever host served it
  var cache = await caches.open(CACHE);
  var hit = await cache.match(key);
  if (hit) return hit.arrayBuffer();
  var host = HOSTS[(x + y) % HOSTS.length];
  var r = await fetch(host + "/terrarium/" + z + "/" + x + "/" + y + ".png");
  if (!r.ok) throw new Error("HTTP " + r.status);
  var buf = await r.arrayBuffer();
  await cache.put(key, new Response(buf, { headers: { "Content-Type": "image/png" } }));
  if (++puts % 100 === 0) trim(cache);
  return buf;
}

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg || msg.type !== "rs-tile") return;
  getTile(msg.z, msg.x, msg.y)
    .then(function (b) { reply({ ok: true, data: toBase64(b) }); })
    .catch(function (e) { reply({ ok: false, error: String(e) }); });
  return true; // async reply
});
