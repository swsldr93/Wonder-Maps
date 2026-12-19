importScripts("shared.js");

chrome.commands.onCommand.addListener(function (command) {
  if (command !== "toggle-grade") return;
  rsLoad(function (s) {
    s.enabled = !s.enabled;
    chrome.storage.local.set({ rs_settings: s });
  });
});

// Elevation tiles: AWS Terrain Tiles (Terrarium encoding), public open data.
var TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

function toBase64(buf) {
  var bytes = new Uint8Array(buf), bin = "", CH = 0x8000;
  for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg || msg.type !== "rs-tile") return;
  var url = TILE_URL.replace("{z}", msg.z).replace("{x}", msg.x).replace("{y}", msg.y);
  fetch(url, { cache: "force-cache" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); })
    .then(function (b) { reply({ ok: true, data: toBase64(b) }); })
    .catch(function (e) { reply({ ok: false, error: String(e) }); });
  return true; // async reply
});
