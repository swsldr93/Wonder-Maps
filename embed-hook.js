// Wonder Maps (experimental, personal build): relief under Google maps embedded in other sites.
// Runs in the page itself (MAIN world) at document start. It finds the page's google.maps.Map
// objects, adds one overlay per map in Google's lowest overlay pane (above the base map,
// below markers), keeps a canvas there sized to the view, and asks the extension's content
// script to draw the relief into it whenever the map settles. Nothing is read from the page
// apart from where its map is looking.
(function () {
  if (window.__rsEmbedHook) return;
  window.__rsEmbedHook = true;
  var seen = typeof WeakSet === "function" ? new WeakSet() : null, n = 0, patched = new WeakSet();

  function attach(map) {
    if (!map || (seen && seen.has(map)) || !window.google || !google.maps || !google.maps.OverlayView) return;
    if (seen) seen.add(map);
    var id = "m" + (++n), ov = new google.maps.OverlayView(), cv = null, last = "";
    ov.onAdd = function () {
      cv = document.createElement("canvas");
      cv.className = "rs-embed";
      cv.dataset.rsId = id;
      cv.style.cssText = "position:absolute;pointer-events:none;visibility:hidden;mix-blend-mode:multiply;";
      this.getPanes().mapPane.appendChild(cv);
    };
    ov.onRemove = function () { if (cv) cv.remove(); cv = null; };
    ov.draw = function () {
      var proj = this.getProjection(), b = map.getBounds(), div = map.getDiv();
      if (!cv || !proj || !b || !div) return;
      var heading = map.getHeading && map.getHeading(), tilt = map.getTilt && map.getTilt();
      var type = map.getMapTypeId && map.getMapTypeId();
      if (heading || tilt || type === "satellite" || type === "hybrid") { cv.style.visibility = "hidden"; return; }
      var sw = proj.fromLatLngToDivPixel(b.getSouthWest()), ne = proj.fromLatLngToDivPixel(b.getNorthEast());
      var w = ne.x - sw.x, h = sw.y - ne.y;
      if (!(w > 0 && h > 0) || w > 6000 || h > 6000) return;
      // draw a quarter of the view extra on each side, so a short pan shows no edge
      var mx = Math.round(w * 0.25), my = Math.round(h * 0.25), x = Math.round(sw.x) - mx, y = Math.round(ne.y) - my;
      w = Math.round(w) + 2 * mx; h = Math.round(h) + 2 * my;
      var c = proj.fromDivPixelToLatLng(new google.maps.Point(x + w / 2, y + h / 2)), z = map.getZoom();
      var key = [x, y, w, h, z, c.lat().toFixed(6), c.lng().toFixed(6)].join("|");
      if (key === last) return;
      last = key;
      cv.style.left = x + "px"; cv.style.top = y + "px"; cv.style.width = w + "px"; cv.style.height = h + "px";
      window.postMessage({ __rs: "embed", id: id, lat: c.lat(), lng: c.lng(), z: z, w: w, h: h }, "*");
    };
    ov.setMap(map);
    map.addListener("idle", function () { ov.draw(); });
  }

  // Catch maps however the page makes them: through calls the page makes on its maps
  // (every site that searches by area asks its map for bounds or zoom), and through new ones.
  function patch(MapClass) {
    if (!MapClass || !MapClass.prototype || patched.has(MapClass)) return;
    patched.add(MapClass);
    ["getBounds", "getZoom", "getCenter", "setCenter", "setZoom", "fitBounds", "panTo", "setOptions", "addListener"].forEach(function (m) {
      var orig = MapClass.prototype[m];
      if (typeof orig !== "function") return;
      MapClass.prototype[m] = function () {
        try { if (!(seen && seen.has(this))) setTimeout(attach.bind(null, this), 0); } catch (e) {}
        return orig.apply(this, arguments);
      };
    });
  }
  function hookLibrary(gm) {
    if (!gm) return;
    if (gm.Map) patch(gm.Map);
    if (typeof gm.importLibrary === "function" && !gm.importLibrary.__rs) {
      var imp = gm.importLibrary;
      gm.importLibrary = function () {
        return imp.apply(this, arguments).then(function (lib) { try { if (lib && lib.Map) patch(lib.Map); } catch (e) {} return lib; });
      };
      gm.importLibrary.__rs = true;
    }
  }
  var tries = 0, timer = setInterval(function () {
    if (window.google && google.maps) hookLibrary(google.maps);
    if (++tries > 600) clearInterval(timer);          // keep watching for two minutes
  }, 200);
})();
