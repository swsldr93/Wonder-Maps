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
  function changed() { markPreset(); save(); }

  var COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function fmt(el, v) {
    var f = el.dataset.format, min = +el.dataset.min, unit = el.dataset.unit || "";
    if (f === "compass") return v + "° " + COMPASS[Math.round(v / 45) % 8];
    if (f === "steps") return v < 2 ? "Off" : v + " steps";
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
      state[key] = input.value; paint(); paintRamp(); changed();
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
      '<input type="range" min="' + min + '" max="' + max + '" step="1">';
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
  }

  rsLoad(function (s) { state = s; render(); });
  chrome.storage.local.set({ rs_compare: false });
})();
