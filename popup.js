(function () {
  var state = Object.assign({}, RS_DEFAULTS);
  var renderers = [];

  // Save on the next animation frame so dragging stays smooth.
  var pending = false;
  function save() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      chrome.storage.local.set({ rs_settings: state });
    });
  }
  function changed() { markPreset(); markMine(); save(); }

  var COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function fmt(el, v) {
    var f = el.dataset.format, min = +el.dataset.min, unit = el.dataset.unit || "";
    if (f === "compass") return v + "° " + COMPASS[Math.round(v / 45) % 8];
    if (f === "steps") return v < 2 ? "Off" : v + " steps";
    if (f === "bands") return v < 2 ? "Smooth" : v + " bands";
    if (f === "size") return v === 0 ? "Off" : "Size " + v;
    return (v > 0 && min < 0 ? "+" : "") + v + unit;
  }

  // ---- Colour inputs (anything with data-colorkey) ----
  function wireColor(input) {
    var key = input.dataset.colorkey;
    var chip = input.parentElement.querySelector(".chip");
    function paint() {
      input.value = state[key];
      chip.style.background = state[key];
      chip.style.setProperty("--chip-glow", state[key] + "66");
    }
    input.addEventListener("input", function () {
      state[key] = input.value; paint(); paintRamp(); paintHeight(); changed();
    });
    renderers.push(paint);
  }

  // ---- Sliders ----
  document.querySelectorAll(".ctrl").forEach(function (el) {
    var key = el.dataset.key;
    var min = +el.dataset.min, max = +el.dataset.max;
    var chip = el.dataset.color
      ? '<label class="color"><input type="color" data-colorkey="' + el.dataset.color + '"><span class="chip"></span></label>'
      : "";
    el.innerHTML =
      '<div class="row"><span class="lblwrap">' + chip + '<span class="lbl">' + el.dataset.label + '</span></span>' +
      '<span class="val" title="Click to reset"></span></div>' +
      '<input type="range" min="' + min + '" max="' + max + '" step="' + (el.dataset.step || 1) + '">';
    var input = el.querySelector('input[type=range]');
    var val = el.querySelector(".val");
    function paint() {
      input.value = state[key];
      var v = +input.value;
      val.textContent = fmt(el, v);
      input.style.setProperty("--fill", ((v - min) / (max - min)) * 100 + "%");
    }
    input.addEventListener("input", function () { state[key] = +input.value; paint(); changed(); });
    val.addEventListener("click", function () { state[key] = RS_DEFAULTS[key]; paint(); changed(); });
    renderers.push(paint);
  });
  document.querySelectorAll("input[data-colorkey]").forEach(wireColor);

  // ---- Tone ramp + mode ----
  var ramp = document.getElementById("ramp");
  function paintRamp() {
    ramp.style.setProperty("--ramp-a", state.shadowColor);
    ramp.style.setProperty("--ramp-b", state.highlightColor);
  }
  renderers.push(paintRamp);
  var seg = document.getElementById("toneMode");
  seg.querySelectorAll("button").forEach(function (b) {
    b.addEventListener("click", function () { state.toneMode = b.dataset.mode; paintSeg(); changed(); });
  });
  function paintSeg() {
    seg.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.mode === state.toneMode); });
  }
  renderers.push(paintSeg);

  // ---- Colour by height ----
  var rampBox = document.getElementById("ramps");
  Object.keys(RS_RAMPS).forEach(function (id) {
    var b = document.createElement("button");
    b.className = "rampbtn"; b.dataset.ramp = id;
    b.innerHTML = '<span class="bar"></span>' + RS_RAMPS[id].name;
    b.addEventListener("click", function () { state.heightRamp = id; paintHeight(); changed(); });
    rampBox.appendChild(b);
  });
  var rangeSeg = document.getElementById("heightRange");
  rangeSeg.querySelectorAll("button").forEach(function (b) {
    b.addEventListener("click", function () { state.heightAuto = b.dataset.auto === "1"; paintHeight(); changed(); });
  });
  var heightBlend = document.getElementById("heightBlend");
  heightBlend.addEventListener("change", function () { state.heightBlend = heightBlend.value; changed(); });
  function paintHeight() {
    rampBox.querySelectorAll(".rampbtn").forEach(function (b) {
      var id = b.dataset.ramp;
      var stops = id === "custom" ? [state.heightLow, state.heightHigh] : RS_RAMPS[id].stops;
      b.querySelector(".bar").style.background = rsRampCss(stops);
      b.classList.toggle("on", id === state.heightRamp);
    });
    document.getElementById("customRamp").hidden = state.heightRamp !== "custom";
    document.getElementById("hramp").style.background = rsRampCss([state.heightLow, state.heightHigh]);
    rangeSeg.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("on", (b.dataset.auto === "1") === !!state.heightAuto);
    });
    document.getElementById("fixedRange").hidden = !!state.heightAuto;
    heightBlend.value = state.heightBlend;
  }
  renderers.push(paintHeight);
  var hstatus = document.getElementById("hstatus");
  function showStatus(t) { hstatus.textContent = state.heightStrength > 0 ? (t || "") : ""; }
  var lastStatus = "";
  chrome.storage.local.get({ rs_height_status: "" }, function (r) { lastStatus = r.rs_height_status; showStatus(lastStatus); });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area === "local" && ch.rs_height_status) { lastStatus = ch.rs_height_status.newValue; showStatus(lastStatus); }
  });
  renderers.push(function () { showStatus(lastStatus); });

  // ---- While moving ----
  var moveSeg = document.getElementById("moveMode");
  moveSeg.querySelectorAll("button").forEach(function (b) {
    b.addEventListener("click", function () { state.moveMode = b.dataset.mode; paintMove(); changed(); });
  });
  function paintMove() {
    moveSeg.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.mode === state.moveMode); });
  }
  renderers.push(paintMove);

  // ---- My presets ----
  var mine = [];
  var mylist = document.getElementById("mylist");
  var saveBtn = document.getElementById("saveBtn");
  var saveForm = document.getElementById("saveForm");
  var saveName = document.getElementById("saveName");
  function lookOf(s) {
    var v = Object.assign({}, s); delete v.enabled; return v;
  }
  function dotColor(v) {
    if (v.toneStrength > 0) return v.highlightColor;
    if (v.heightStrength > 0) { var st = rsRampStops(v); return st[Math.floor(st.length / 2)]; }
    if (v.tintStrength > 0) return v.tintColor;
    if (v.waterStrength > 0) return v.waterColor;
    if (v.greenStrength > 0) return v.greenColor;
    if (v.invert > 50) return "#3a86ff";
    return "#5eead4";
  }
  function storeMine() { chrome.storage.local.set({ rs_custom: mine }); }
  function renderMine() {
    mylist.querySelectorAll(".mine-chip").forEach(function (c) { c.remove(); });
    mine.forEach(function (p, idx) {
      var b = document.createElement("button");
      b.className = "mine-chip"; b.dataset.idx = idx;
      b.style.setProperty("--dot", dotColor(Object.assign({}, RS_DEFAULTS, p.values)));
      var dot = document.createElement("span"); dot.className = "dot";
      var name = document.createElement("span"); name.textContent = p.name;
      var x = document.createElement("span"); x.className = "x"; x.title = "Delete"; x.textContent = "×";
      b.append(dot, name, x);
      b.addEventListener("click", function (e) {
        if (e.target === x) {
          if (!x.classList.contains("arm")) {
            x.classList.add("arm"); x.textContent = "Delete?";
            setTimeout(function () { x.classList.remove("arm"); x.textContent = "×"; }, 2500);
          } else { mine.splice(idx, 1); storeMine(); renderMine(); }
          return;
        }
        state = Object.assign({}, RS_DEFAULTS, p.values, { enabled: true });
        render(); save();
      });
      mylist.insertBefore(b, saveBtn);
    });
    markMine();
  }
  function markMine() {
    var cur = JSON.stringify(lookOf(state));
    mylist.querySelectorAll(".mine-chip").forEach(function (b) {
      var p = mine[+b.dataset.idx];
      b.classList.toggle("active", JSON.stringify(lookOf(Object.assign({}, RS_DEFAULTS, p.values))) === cur);
    });
  }
  saveBtn.addEventListener("click", function () {
    saveForm.hidden = false; saveBtn.hidden = true;
    saveName.value = "Look " + (mine.length + 1); saveName.focus(); saveName.select();
  });
  function closeForm() { saveForm.hidden = true; saveBtn.hidden = false; }
  document.getElementById("saveCancel").addEventListener("click", closeForm);
  saveForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = saveName.value.trim() || "Look " + (mine.length + 1);
    var existing = mine.findIndex(function (p) { return p.name.toLowerCase() === name.toLowerCase(); });
    var entry = { name: name, values: lookOf(state) };
    if (existing >= 0) mine[existing] = entry; else mine.push(entry);
    storeMine(); renderMine(); closeForm();
  });
  rsLoadCustom(function (list) { mine = list; renderMine(); });

  // ---- Styles ----
  var styleBox = document.getElementById("styles"), styleNote = document.getElementById("stylenote");
  function catHead(t) { var h = document.createElement("h3"); h.className = "stylecat"; h.textContent = t; styleBox.appendChild(h); }
  var drawn = function (st) { return st.values && st.values.decor === "fantasy"; };
  var ordered = RS_STYLES.filter(function (st) { return !drawn(st); }).concat(RS_STYLES.filter(drawn));
  ordered.forEach(function (st, i) {
    if (i === 0) catHead("Relief maps");
    if (drawn(st) && !drawn(ordered[i - 1])) catHead("Figurative maps");
    var b = document.createElement("button");
    b.className = "stylecard"; b.dataset.id = st.id;
    b.innerHTML = '<span class="art" style="background:' + st.swatch + '"></span>' + st.name + (drawn(st) ? '<span class="pv">Preview</span>' : "");
    b.addEventListener("click", function () {
      var keepMove = state.moveMode, keepWear = state.paperWear, keepTrails = state.trails, keepIcons = state.icons, keepLt = state.lettering, keepTb = state.titleBox, keepCt = state.customTitle;
      state = rsStyleSettings(st); state.styleId = st.id; state.moveMode = keepMove;
      // paper wear is a personal taste: carry it over unless the style brings its own
      if (!(st.values && "paperWear" in st.values)) state.paperWear = keepWear || 0;
      state.trails = keepTrails || "on"; state.icons = keepIcons || "on"; state.lettering = keepLt || "period"; state.titleBox = keepTb || "on"; state.customTitle = keepCt || "";
      render(); save();
    });
    styleBox.appendChild(b);
  });
  function paintStyles() {
    var cur = null;
    styleBox.querySelectorAll(".stylecard").forEach(function (b) {
      var on = b.dataset.id === state.styleId; b.classList.toggle("on", on);
      if (on) cur = RS_STYLES.find(function (x) { return x.id === b.dataset.id; });
    });
    styleNote.textContent = cur ? (cur.note || "Google Maps as it comes") : "Custom look";
    document.getElementById("simple").classList.toggle("locked", !(state.heightStrength > 0));
  }
  renderers.push(paintStyles);

  // ---- Light + labels ----
  function segWire(id, attr, key) {
    var box = document.getElementById(id);
    box.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { state[key] = b.dataset[attr]; paint(); changed(); });
    });
    function paint() { box.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset[attr] === state[key]); }); }
    renderers.push(paint);
  }
  segWire("terrainLight", "light", "terrainLight");
  segWire("lettering", "lt", "lettering");
  segWire("titleBox", "tb", "titleBox");
  (function () {   // your own title: replaces the place name in the title box, and heads posters
    var ct = document.getElementById("customTitle");
    if (!ct) return;
    ct.addEventListener("input", function () { state.customTitle = ct.value.slice(0, 60); changed(); });
    renderers.push(function () { if (document.activeElement !== ct) ct.value = state.customTitle || ""; });
  })();
  segWire("layering", "ly", "layering");
  segWire("decor", "dc", "decor");
  segWire("trails", "tr", "trails");
  segWire("icons", "ic", "icons");
  segWire("contours", "ct", "contours");
  segWire("renderQuality", "q", "renderQuality");

  // ---- Sun dial ----
  var dial = document.getElementById("dial"), sun = document.getElementById("sun"), glow = document.getElementById("sunglow");
  var dialval = document.getElementById("dialval");
  function paintDial() {
    var a = state.sunAngle * Math.PI / 180, x = 50 + 36 * Math.sin(a), y = 50 - 36 * Math.cos(a);
    sun.setAttribute("cx", x); sun.setAttribute("cy", y); glow.setAttribute("cx", x); glow.setAttribute("cy", y);
    dialval.textContent = COMPASS[Math.round(state.sunAngle / 45) % 8] + " · " + state.sunAngle + "°";
  }
  function dialAt(e) {
    var r = dial.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    var deg = Math.round((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360);
    state.sunAngle = deg; paintDial(); changed();
  }
  dial.addEventListener("pointerdown", function (e) { dial.setPointerCapture(e.pointerId); dialAt(e); });
  dial.addEventListener("pointermove", function (e) { if (dial.hasPointerCapture(e.pointerId)) dialAt(e); });
  renderers.push(paintDial);

  var tstatus = document.getElementById("tstatus");
  renderers.push(function () { tstatus.textContent = state.heightStrength > 0 ? lastStatus : ""; });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area === "local" && ch.rs_height_status && state.heightStrength > 0) tstatus.textContent = ch.rs_height_status.newValue;
  });

  // ---- Tint blend ----
  var tintBlend = document.getElementById("tintBlend");
  tintBlend.addEventListener("change", function () { state.tintBlend = tintBlend.value; changed(); });
  renderers.push(function () { tintBlend.value = state.tintBlend; });

  // ---- Presets ----
  var presetBox = document.getElementById("presets");
  RS_PRESETS.forEach(function (p) {
    var b = document.createElement("button");
    b.className = "preset";
    b.dataset.id = p.id;
    b.innerHTML = '<span class="sw" style="background:' + p.swatch + '"></span>' + p.name;
    b.addEventListener("click", function () { state = rsPresetSettings(p, true); state.styleId = ""; render(); save(); });
    presetBox.appendChild(b);
  });
  function markPreset() {
    var match = null;
    RS_PRESETS.forEach(function (p) {
      var ps = rsPresetSettings(p, state.enabled);
      var same = Object.keys(RS_DEFAULTS).every(function (k) { return k === "styleId" || k === "moveMode" || ps[k] === state[k]; });
      if (same && !match) match = p.id;
    });
    presetBox.querySelectorAll(".preset").forEach(function (b) {
      b.classList.toggle("active", b.dataset.id === match);
    });
  }

  // ---- On/off ----
  var enabled = document.getElementById("enabled");
  var main = document.getElementById("main");
  enabled.addEventListener("change", function () {
    state.enabled = enabled.checked;
    main.classList.toggle("off", !state.enabled);
    save();
  });
  renderers.push(function () {
    enabled.checked = state.enabled;
    main.classList.toggle("off", !state.enabled);
  });

  // ---- Footer ----
  document.getElementById("reset").addEventListener("click", function () {
    var keepMove = state.moveMode;
    state = Object.assign({}, RS_DEFAULTS, { enabled: true, moveMode: keepMove });
    render(); save();
  });
  var compare = document.getElementById("compare");
  function setCompare(on) {
    compare.classList.toggle("held", on);
    chrome.storage.local.set({ rs_compare: on });
  }
  compare.addEventListener("pointerdown", function () { setCompare(true); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
    compare.addEventListener(ev, function () { if (compare.classList.contains("held")) setCompare(false); });
  });
  window.addEventListener("blur", function () { setCompare(false); });

  function render() {
    renderers.forEach(function (r) { r(); });
    markPreset();
    markMine();
  }

  rsLoad(function (s) { state = s; render(); });
  chrome.storage.local.set({ rs_compare: false });
})();

// ---- Save area ----
(function () {
  var REGIONS = {
    sydney: ["Sydney & Blue Mountains", [149.9, -34.4, 151.5, -33.3]],
    nsw: ["New South Wales", [140.9, -37.6, 153.7, -28.1]],
    vic: ["Victoria", [140.9, -39.3, 150.1, -33.9]],
    qld: ["Queensland", [137.9, -29.2, 153.6, -9.9]],
    tas: ["Tasmania", [143.5, -43.8, 148.6, -39.4]],
    aus: ["Australia", [112.8, -43.8, 153.8, -9.9]],
    nz: ["New Zealand", [166.2, -47.4, 178.7, -34.3]]
  };
  var AVG_KB = 96; // typical size of one stored tile (measured)
  var pick = document.getElementById("areaPick"), est = document.getElementById("areaEst");
  var saveBtn = document.getElementById("areaSave"), list = document.getElementById("areaList");
  var detail = "12", view = null;
  function tx(lng, z) { return Math.floor((lng + 180) / 360 * Math.pow(2, z)); }
  function ty(lat, z) { var r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z)); }
  function units(b, maxz) {
    var n = 0;
    for (var z = 0; z <= maxz - 1; z++) n += (tx(b[2], z) - tx(b[0], z) + 1) * (ty(b[1], z) - ty(b[3], z) + 1);
    return n;
  }
  function mb(bytes) { return bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(bytes / 1e6)) + " MB"; }
  function current() {
    var k = pick.value;
    if (k === "view") {
      if (!view) return null;
      var dl = 1, dg = 1 / Math.cos(view.lat * Math.PI / 180);
      return { name: "Around " + view.lat.toFixed(2) + ", " + view.lng.toFixed(2), bbox: [view.lng - dg, Math.max(-85, view.lat - dl), view.lng + dg, Math.min(85, view.lat + dl)] };
    }
    return { name: REGIONS[k][0], bbox: REGIONS[k][1] };
  }
  function estimate() {
    var c = current();
    if (!c) { est.textContent = "Open Google Maps first"; saveBtn.disabled = true; return; }
    saveBtn.disabled = false;
    est.textContent = "≈ " + mb(units(c.bbox, +detail) * AVG_KB * 1000);
  }
  var seg = document.getElementById("areaDetail");
  function paintSeg() { seg.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.d === detail); }); }
  seg.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { detail = b.dataset.d; paintSeg(); estimate(); }); });
  pick.addEventListener("change", estimate);
  saveBtn.addEventListener("click", function () {
    var c = current(); if (!c) return;
    var area = { id: "a" + Date.now(), name: c.name + (detail === "11" ? " (half detail)" : ""), bbox: c.bbox.map(function (v) { return Math.round(v * 1e4) / 1e4; }), maxz: +detail };
    chrome.runtime.sendMessage({ type: "rs-area-save", area: area });
  });

  var armed = null;
  function render(areas) {
    list.textContent = "";
    areas.forEach(function (a) {
      var li = document.createElement("li"), info = document.createElement("div");
      var pct = a.total ? Math.min(100, Math.round(100 * a.done / a.total)) : 0;
      var nm = document.createElement("span"); nm.className = "aname"; nm.textContent = a.name;
      var sub = document.createElement("span"); sub.className = "ainfo";
      sub.textContent = a.status === "done" ? "Saved · " + mb(a.bytes) : (a.status === "paused" ? "Paused · " : "Downloading · ") + pct + "% · " + mb(a.bytes);
      info.appendChild(nm); info.appendChild(sub);
      if (a.status !== "done") { var bar = document.createElement("div"); bar.className = "bar"; var i = document.createElement("i"); i.style.width = pct + "%"; bar.appendChild(i); info.appendChild(bar); }
      li.appendChild(info);
      var act = document.createElement("button"); act.className = "ghost sm";
      if (a.status === "downloading") { act.textContent = "Pause"; act.onclick = function () { chrome.runtime.sendMessage({ type: "rs-area-pause", id: a.id }); }; }
      else if (a.status === "paused") { act.textContent = "Resume"; act.onclick = function () { chrome.runtime.sendMessage({ type: "rs-area-resume", id: a.id }); }; }
      else act.style.visibility = "hidden";
      li.appendChild(act);
      var del = document.createElement("button"); del.className = "ghost sm";
      del.textContent = armed === a.id ? "Sure?" : "Delete";
      del.onclick = function () {
        if (armed !== a.id) { armed = a.id; render(areas); return; }
        armed = null; chrome.runtime.sendMessage({ type: "rs-area-delete", id: a.id });
      };
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  // speed readout from the last redraw on the map
  var speed = document.getElementById("speed");
  function showSpeed(p) {
    if (!p) { speed.textContent = ""; return; }
    var parts = ["first relief " + (p.first || 0) + " ms", "tiles " + p.tiles + " ms", "draw " + p.draw + " ms"];
    if (p.net) parts.push(p.net + " downloaded (avg " + p.netMs + " ms)");
    if (p.local) parts.push(p.local + " from this computer");
    speed.textContent = "Last redraw: " + parts.join(" · ");
  }

  chrome.storage.local.get(["rs_areas", "rs_view", "rs_perf"], function (r) {
    view = r.rs_view || null; render(r.rs_areas || []); showSpeed(r.rs_perf); paintSeg(); estimate();
  });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area !== "local") return;
    if (ch.rs_areas) render(ch.rs_areas.newValue || []);
    if (ch.rs_view) { view = ch.rs_view.newValue; estimate(); }
    if (ch.rs_perf) showSpeed(ch.rs_perf.newValue);
  });
})();

// ---- Paid tier: the unlock box, Preview badges, and the paid flag for saved pictures ----
var wmPaid = WM_PERSONAL, wmWall = null;
(function () {
  // No sales box up front: the offer appears where you meet a Pro feature, by previewing a
  // figurative map or asking for a poster, and goes again once you move on.
  var box = document.getElementById("unlock");
  if (!box) return;
  var styleId = null, asked = "";
  document.getElementById("u-price").textContent = WM_PRICE;
  chrome.storage.local.get("rs_price", function (r) { if (r && r.rs_price) document.getElementById("u-price").textContent = r.rs_price; });
  function render() {
    var st = RS_STYLES.find(function (x) { return x.id === styleId; }), fig = st && rsIsFigurative(st.values);
    var why = asked || (fig ? "Previewing " + st.name : "");
    box.hidden = wmPaid || !why;
    document.getElementById("u-title").textContent = why;
    document.querySelectorAll(".stylecard .pv").forEach(function (p) { p.hidden = wmPaid; });
  }
  function show(paid) { wmPaid = WM_PERSONAL || !!paid; render(); }
  wmWall = function (what) { asked = what; render(); box.scrollIntoView({ block: "center", behavior: "smooth" }); };
  chrome.storage.local.get(["rs_paid", "rs_settings"], function (r) { styleId = r.rs_settings && r.rs_settings.styleId; show(r && r.rs_paid); });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area !== "local") return;
    if (ch.rs_paid) show(ch.rs_paid.newValue);
    if (ch.rs_settings && ch.rs_settings.newValue && ch.rs_settings.newValue.styleId !== styleId) { styleId = ch.rs_settings.newValue.styleId; asked = ""; render(); }
  });
  if (!WM_PERSONAL) chrome.runtime.sendMessage({ type: "rs-checkpaid" }, function () { void chrome.runtime.lastError; });
  document.getElementById("u-buy").addEventListener("click", function () { chrome.runtime.sendMessage({ type: "rs-upgrade" }); });
  document.getElementById("u-restore").addEventListener("click", function () { chrome.runtime.sendMessage({ type: "rs-restore" }); });
})();

// ---- Save picture: the map alone, without Google's interface ----
(function () {
  var btn = document.getElementById("snap");
  if (!btn) return;
  var trailsOn = false;
  chrome.storage.local.get("rs_settings", function (r) { trailsOn = !!(r.rs_settings && r.rs_settings.trails === "on"); });
  chrome.storage.onChanged.addListener(function (ch, area) { if (area === "local" && ch.rs_settings && ch.rs_settings.newValue) trailsOn = ch.rs_settings.newValue.trails === "on"; });
  // credit line in the corner: map data belongs to Google, elevation to its open-data sources
  function stamp(url, done) {
    var im = new Image();
    im.onload = function () {
      var c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      var g = c.getContext("2d"); g.drawImage(im, 0, 0);
      var k = Math.max(1, im.width / 1400), text = "Map data \u00a9 Google \u00b7 Elevation: Mapterhorn, AWS Terrain Tiles" +
        (trailsOn ? " \u00b7 Trails: OpenFreeMap \u00a9 OpenMapTiles, OpenStreetMap" : "") + " \u00b7 Wonder Maps";
      g.font = Math.round(11 * k) + "px system-ui, sans-serif";
      var tw = g.measureText(text).width, pad = 6 * k, h = 18 * k;
      g.fillStyle = "rgba(255,255,255,0.72)"; g.fillRect(im.width - tw - pad * 2, im.height - h, tw + pad * 2, h);
      g.fillStyle = "rgba(30,30,30,0.9)"; g.textBaseline = "middle"; g.fillText(text, im.width - tw - pad, im.height - h / 2);
      if (!wmPaid) {   // free tier: a small poster-style label, bottom left
        var t1 = "MADE WITH WONDER MAPS", t2 = "Feel like an explorer from your desktop";
        var f1 = Math.round(20 * k) + "px 'WM Goudy', Georgia, serif", f2 = Math.round(12 * k) + "px 'WM Goudy', Georgia, serif";
        g.font = f1; var w1 = g.measureText(t1).width + 4 * k * t1.length * 0.12; g.font = f2; var w2 = g.measureText(t2).width;
        var bw = Math.max(w1, w2) + 36 * k, bh = 60 * k, bx = 18 * k, by = im.height - bh - 28 * k;
        g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(bx + 4 * k, by + 5 * k, bw, bh);
        g.fillStyle = "#f4e8c8"; g.fillRect(bx, by, bw, bh);
        g.strokeStyle = "#241c14"; g.lineWidth = 2 * k; g.strokeRect(bx, by, bw, bh);
        g.strokeStyle = "#2e5434"; g.lineWidth = 1 * k; g.strokeRect(bx + 4 * k, by + 4 * k, bw - 8 * k, bh - 8 * k);
        g.textAlign = "center"; g.textBaseline = "alphabetic";
        g.fillStyle = "#b2281f"; g.font = f1; if ("letterSpacing" in g) g.letterSpacing = (2 * k) + "px"; g.fillText(t1, bx + bw / 2, by + 29 * k);
        if ("letterSpacing" in g) g.letterSpacing = "0px";
        g.fillStyle = "#241c14"; g.font = f2; g.fillText(t2, bx + bw / 2, by + 48 * k);
        g.textAlign = "start";
      }
      done(c.toDataURL("image/png"));
    };
    im.onerror = function () { done(url); };
    im.src = url;
  }
  function send(tabId, msg) { return new Promise(function (res) { chrome.tabs.sendMessage(tabId, msg, function (r) { void chrome.runtime.lastError; res(r); }); }); }
  var b3 = document.getElementById("view3d");
  if (b3) b3.addEventListener("click", function () {
    var label = b3.lastChild;
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab) return;
      send(tab.id, { type: "rs-clean", on: true, noFrame: true }).then(function (r) {
        if (!r) { label.textContent = " Open Google Maps first"; return; }
        chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 92 }, function (url) {
          var err = chrome.runtime.lastError;
          send(tab.id, { type: "rs-clean", on: false }).then(function () {
            if (err || !url) { label.textContent = " Couldn't capture"; return; }
            send(tab.id, { type: "rs-3d", img: url }).then(function (r2) {
              if (r2 && r2.ok) window.close(); else label.textContent = " No heights here yet";
            });
          });
        });
      });
    });
  });
  btn.addEventListener("click", function () {
    var label = btn.lastChild;
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab) return;
      send(tab.id, { type: "rs-clean", on: true }).then(function (r) {
        if (!r) { label.textContent = " Open Google Maps first"; return; }
        chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" }, function (url) {
          var err = chrome.runtime.lastError;
          send(tab.id, { type: "rs-clean", on: false });
          if (err || !url) { label.textContent = " Couldn't capture"; return; }
          stamp(url, function (url) { chrome.storage.local.get(["rs_view", "rs_settings"], function (st) {
            var v = st.rs_view, styleName = (RS_STYLES.find(function (x) { return st.rs_settings && x.id === st.rs_settings.styleId; }) || {}).name || "Wonder Maps";
            var place = v ? v.lat.toFixed(3) + " " + v.lng.toFixed(3) + " z" + Math.round(v.z) : "map";
            var a = document.createElement("a");
            a.href = url; a.download = ("Wonder Maps - " + styleName + " - " + place + ".png").replace(/[^A-Za-z0-9 ._-]/g, "");
            document.body.appendChild(a); a.click(); a.remove();
            label.textContent = wmPaid ? " Saved" : " Saved, watermarked";
            setTimeout(function () { label.textContent = " Picture"; }, 2200);
          }); });
        });
      });
    });
  });
})();


// ---- Poster: the map alone, framed on paper with a title, sized for printing (Pro) ----
(function () {
  var btn = document.getElementById("poster");
  if (!btn) return;
  function send(tabId, msg) { return new Promise(function (res) { chrome.tabs.sendMessage(tabId, msg, function (r) { void chrome.runtime.lastError; res(r); }); }); }
  function deg(v, pos, neg) { return Math.abs(v).toFixed(3) + "\u00b0 " + (v >= 0 ? pos : neg); }
  function spaced(g, text, x, y, track) {   // letter-spaced, centred
    var w = 0, ch = text.split(""); ch.forEach(function (c) { w += g.measureText(c).width + track; }); w -= track;
    var cx = x - w / 2; g.textAlign = "left";
    ch.forEach(function (c) { g.fillText(c, cx, y); cx += g.measureText(c).width + track; });
    return w;
  }
  function build(url, title, sub, done) {
    var im = new Image();
    im.onload = function () {
      var w = im.width, m = Math.round(w * 0.055), W = w + 2 * m, H = Math.round(W / Math.SQRT2), band = Math.round(H * 0.15);
      var mh = Math.min(im.height, H - 2 * m - band), sy = Math.round((im.height - mh) / 2);
      if (mh < im.height * 0.75) { H = Math.round(im.height * 0.92 + 2 * m + band); mh = H - 2 * m - band; sy = Math.round((im.height - mh) / 2); }
      var c = document.createElement("canvas"); c.width = W; c.height = H;
      var g = c.getContext("2d");
      g.fillStyle = "#f3ead4"; g.fillRect(0, 0, W, H);
      // a little paper tooth
      var n = Math.round(W * H / 900);
      for (var i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(120,90,50,0.05)" : "rgba(255,255,255,0.18)"; g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5); }
      g.drawImage(im, 0, sy, w, mh, m, m, w, mh);
      var u = W / 1000;
      g.strokeStyle = "#2e3a2c"; g.lineWidth = 2.2 * u; g.strokeRect(m - 4 * u, m - 4 * u, w + 8 * u, mh + 8 * u);
      g.strokeStyle = "#3f6b4c"; g.lineWidth = 0.8 * u; g.strokeRect(m - 9 * u, m - 9 * u, w + 18 * u, mh + 18 * u);
      var ty = m + mh + band * 0.52;
      g.fillStyle = "#b2281f"; g.textBaseline = "alphabetic";
      var size = 42 * u; g.font = size + 'px "WM Goudy", Georgia, serif';
      var T = (title || "Wonder Maps").toUpperCase();
      while (size > 14 * u) { g.font = size + 'px "WM Goudy", Georgia, serif'; var tw = 0; T.split("").forEach(function (ch) { tw += g.measureText(ch).width + size * 0.18; }); if (tw < w * 0.86) break; size -= 2 * u; }
      spaced(g, T, W / 2, ty, size * 0.18);
      g.fillStyle = "#3f6b4c"; g.fillRect(W / 2 - 60 * u, ty + 13 * u, 120 * u, 1.4 * u);
      g.fillStyle = "#3a2f25"; g.font = "italic " + (15 * u) + 'px "WM Goudy", Georgia, serif'; g.textAlign = "center";
      g.fillText(sub, W / 2, ty + 36 * u);
      g.font = (7.5 * u) + 'px "WM Goudy", Georgia, serif'; g.fillStyle = "rgba(58,47,37,0.7)";
      g.textAlign = "left"; g.fillText("Map data \u00a9 Google \u00b7 Elevation: Mapterhorn, AWS Terrain Tiles", m, H - m * 0.45);
      g.textAlign = "right"; g.fillText("Made with Wonder Maps", m + w, H - m * 0.45);
      done(c);
    };
    im.src = url;
  }
  btn.addEventListener("click", function () {
    var label = btn.lastChild;
    if (!wmPaid) { if (wmWall) wmWall("Posters are a Pro feature"); return; }
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab) return;
      label.textContent = " Making\u2026";
      send(tab.id, { type: "rs-clean", on: true, noFrame: true }).then(function (r) {
        if (!r) { label.textContent = " Open Google Maps first"; return; }
        chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" }, function (url) {
          var err = chrome.runtime.lastError;
          send(tab.id, { type: "rs-clean", on: false });
          if (err || !url) { label.textContent = " Couldn't capture"; return; }
          chrome.storage.local.get(["rs_view", "rs_settings"], function (st) {
            var s = st.rs_settings || {}, v = st.rs_view, sty = (RS_STYLES.find(function (x) { return x.id === s.styleId; }) || {}).name || "Wonder Maps";
            var title = (s.customTitle || "").trim() || r.place || sty;
            var sub = (v ? deg(v.lat, "N", "S") + "  \u00b7  " + deg(v.lng, "E", "W") + "  \u00b7  " : "") + sty;
            document.fonts.load('40px "WM Goudy"').then(function () { return document.fonts.load('italic 40px "WM Goudy"'); }).catch(function () { }).then(function () {
              build(url, title, sub, function (c) {
                var a = document.createElement("a"); a.href = c.toDataURL("image/png");
                a.download = ("Wonder Maps poster - " + title + ".png").replace(/[^A-Za-z0-9 ._-]/g, "");
                document.body.appendChild(a); a.click(); a.remove();
                label.textContent = " Saved"; setTimeout(function () { label.textContent = " Poster"; }, 1800);
              });
            });
          });
        });
      });
    });
  });
})();
