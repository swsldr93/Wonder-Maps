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
    b.addEventListener("click", function () { state = rsPresetSettings(p, true); render(); save(); });
    presetBox.appendChild(b);
  });
  function markPreset() {
    var match = null;
    RS_PRESETS.forEach(function (p) {
      var ps = rsPresetSettings(p, state.enabled);
      var same = Object.keys(RS_DEFAULTS).every(function (k) { return ps[k] === state[k]; });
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
    state = Object.assign({}, RS_DEFAULTS, { enabled: true });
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
