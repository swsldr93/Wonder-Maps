// Wonder Maps — 3D view (prototype).
// Lifts the current view into a landscape you can turn and tilt: the heights come from the same elevation
// tiles as the relief, and the picture draped over them is a capture of the map exactly as styled.
var RS3D = (function () {
  var box = null, gl = null, prog = null, sprog = null, sbuf = null, raf = 0, cam = null, mesh = null, tex = null, bufs = {}, ibuf = null, meta = null;

  function m4persp(fov, asp, n, f) { var t = 1 / Math.tan(fov / 2), r = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (n + f) * r, -1, 0, 0, 2 * n * f * r, 0]; }
  function m4mul(a, b) { var o = new Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function lookAt(e, t, u) {
    var z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross(u, z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  var VS = "attribute vec3 p;attribute vec2 uv;attribute vec3 n;uniform mat4 M;uniform float ex;varying vec2 v;varying vec3 nn;varying float side;" +
    "void main(){v=uv;nn=normalize(vec3(n.x*ex,n.y,n.z*ex));side=step(0.5,n.y)*0.0+step(n.y,-0.5);gl_Position=M*vec4(p.x,p.y*ex,p.z,1.0);}";
  var FS = "precision mediump float;uniform sampler2D t;uniform vec3 paper;uniform vec3 ink;varying vec2 v;varying vec3 nn;varying float side;" +
    "void main(){vec3 L=normalize(vec3(-0.5,0.8,-0.4));float d=clamp(dot(normalize(nn),L),0.0,1.0);" +
    "if(side>0.5){vec3 w=paper*(0.62+0.26*v.y);if(v.y>0.985)w=ink;gl_FragColor=vec4(w,1.0);return;}" +
    "vec3 c=texture2D(t,v).rgb;gl_FragColor=vec4(c*(0.78+0.3*d),1.0);}";
  // a soft shadow on the table under the model
  var SVS = "attribute vec2 q;uniform mat4 M;uniform vec2 hs;varying vec2 p;void main(){p=q;gl_Position=M*vec4(q.x*hs.x*1.6,-0.031,q.y*hs.y*1.6,1.0);}";
  var SFS = "precision mediump float;uniform vec2 hs;varying vec2 p;void main(){vec2 d=abs(p*1.6)-vec2(1.0);float o=length(max(d,0.0))*min(hs.x,hs.y)*1.6/0.12;float a=0.45*exp(-o*o*2.2);gl_FragColor=vec4(0.0,0.0,0.0,a);}";

  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }

  // Heights over the window, sampled from what the relief layer last drew
  function buildMesh(src) {
    var W = innerWidth, H = innerHeight, NX = Math.min(480, Math.round(W / 2.5)), NY = Math.round(NX * H / W);
    var info = src.info, r = src.layer.getBoundingClientRect(), fx = src.layer.width / r.width, fy = src.layer.height / r.height;
    var mPerLayerPx = info.mPerTilePx * info.tilePxPerCss / info.scale;   // metres per relief-layer pixel
    var mPerCss = mPerLayerPx * fx;
    var E = new Float32Array((NX + 1) * (NY + 1)), lo = 1e9;
    for (var j = 0; j <= NY; j++) for (var i = 0; i <= NX; i++) {
      var cx = i / NX * W, cy = j / NY * H, e = (info.elevHi || info.elevPx)((cx - r.left) * fx, (cy - r.top) * fy);
      if (!(e === e) || e < 0) e = 0;
      E[j * (NX + 1) + i] = e; if (e < lo) lo = e;
    }
    // world: x across, z down the screen, y up; one unit = one css pixel; heights in the same unit
    var S = 1 / W, pos = [], uv = [], nrm = [], idx = [];
    function h(i, j) { return (E[j * (NX + 1) + i] - lo) / mPerCss * S; }
    for (j = 0; j <= NY; j++) for (i = 0; i <= NX; i++) {
      var x = (i / NX - 0.5), z = (j / NY - 0.5) * H / W;
      var hx = h(Math.min(NX, i + 1), j) - h(Math.max(0, i - 1), j), hz = h(i, Math.min(NY, j + 1)) - h(i, Math.max(0, j - 1));
      var d = 2 / NX;
      pos.push(x, h(i, j), z); uv.push(i / NX, j / NY);
      var nv = norm([-hx / d, 1, -hz / d]); nrm.push(nv[0], nv[1], nv[2]);
    }
    for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { var a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
    // a plinth round the edge, so it reads as a model
    var base = -0.03, n0 = pos.length / 3;
    function wall(list) {
      for (var q = 0; q < list.length - 1; q++) {
        var A = list[q], B = list[q + 1], s0 = pos.length / 3;
        [[A, 1], [B, 1], [A, 0], [B, 0]].forEach(function (pp) { var k = pp[0] * 3; pos.push(pos[k], pp[1] ? pos[k + 1] : base, pos[k + 2]); uv.push(0, pp[1]); nrm.push(0, -1, 0); });
        idx.push(s0, s0 + 2, s0 + 1, s0 + 1, s0 + 2, s0 + 3);
      }
    }
    var top = [], bot = [], left = [], right = [];
    for (i = 0; i <= NX; i++) { top.push(i); bot.push(NY * (NX + 1) + i); }
    for (j = 0; j <= NY; j++) { left.push(j * (NX + 1)); right.push(j * (NX + 1) + NX); }
    wall(top); wall(bot); wall(left); wall(right);
    void n0;
    var maxH = 0; for (var q = 1; q < pos.length; q += 3) maxH = Math.max(maxH, pos[q]);
    return { pos: new Float32Array(pos), uv: new Float32Array(uv), nrm: new Float32Array(nrm), idx: new Uint32Array(idx), maxH: maxH, depth: H / W, mPerCss: mPerCss, reliefM: (maxH / S) * mPerCss };
  }

  function buf(data, attr, size) {
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    bufs[attr] = { b: b, size: size };
  }
  function bindMesh() {
    gl.useProgram(prog);
    for (var a in bufs) { var loc = gl.getAttribLocation(prog, a); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[a].b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, bufs[a].size, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
  }

  function open(imgUrl, src, paperHex, styleName, title, sub) {
    close();
    if (!src || !src.info) return false;
    box = document.createElement("div");
    box.className = "rs-3d";
    box.innerHTML = '<canvas></canvas><div class="rs-3d-bar"><b>WONDER MAPS \u00b7 3D</b><span>Drag to turn \u00b7 Shift-drag or right-drag to tilt \u00b7 Scroll to zoom</span>' +
      '<label>Height <input type="range" min="0.5" max="6" step="0.1" value="1.5"></label><button class="rs-3d-save">Save picture</button><button class="rs-3d-poster">Save as poster</button><button class="rs-3d-x">Back to the map</button></div>';
    document.documentElement.appendChild(box);
    var cv = box.querySelector("canvas"), dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    gl = cv.getContext("webgl", { antialias: true, preserveDrawingBuffer: true });
    if (!gl) { close(); return false; }
    gl.getExtension("OES_element_index_uint");
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    mesh = buildMesh(src);
    buf(mesh.pos, "p", 3); buf(mesh.uv, "uv", 2); buf(mesh.nrm, "n", 3);
    ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    sprog = gl.createProgram(); gl.attachShader(sprog, sh(gl.VERTEX_SHADER, SVS)); gl.attachShader(sprog, sh(gl.FRAGMENT_SHADER, SFS)); gl.linkProgram(sprog);
    sbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.useProgram(prog);
    var pc = paperHex && /^#[0-9a-f]{6}$/i.test(paperHex) ? [1, 3, 5].map(function (o) { return parseInt(paperHex.substr(o, 2), 16) / 255; }) : [0.92, 0.88, 0.8];
    gl.uniform3fv(gl.getUniformLocation(prog, "paper"), pc);
    gl.uniform3fv(gl.getUniformLocation(prog, "ink"), [0.18, 0.14, 0.1]);
    meta = { title: title, sub: sub };
    // exaggerate gentle country more, so it doesn't look flat; steep country less
    var auto = Math.max(1, Math.min(3, 0.045 / Math.max(0.005, mesh.maxH)));
    var slider = box.querySelector("input"); slider.value = auto.toFixed(1);
    cam = { yaw: 0, pitch: 0.62, dist: 1.0, ex: auto };
    tex = gl.createTexture();
    var img = new Image();
    img.onload = function () {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      kick();
    };
    img.src = imgUrl;
    // controls
    var drag = null;
    cv.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    cv.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, tilt: e.shiftKey || e.button === 2 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.tilt) cam.pitch = Math.max(0.12, Math.min(1.5, cam.pitch + dy * 0.006));
      else { cam.yaw -= dx * 0.006; cam.pitch = Math.max(0.12, Math.min(1.5, cam.pitch + dy * 0.004)); }
      kick();
    });
    cv.addEventListener("pointerup", function () { drag = null; });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); cam.dist = Math.max(0.35, Math.min(3, cam.dist * Math.exp(e.deltaY * 0.0012))); kick(); }, { passive: false });
    slider.addEventListener("input", function () { cam.ex = +slider.value; kick(); });
    box.querySelector(".rs-3d-x").addEventListener("click", close);
    function big(scale) {   // the view drawn again at a larger size, on the paper backdrop
      var w0 = cv.width, h0 = cv.height, max = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 8192;
      var sc = Math.min(scale, max / w0, max / h0);
      cv.width = Math.round(w0 * sc); cv.height = Math.round(h0 * sc); draw();
      var out = document.createElement("canvas"); out.width = cv.width; out.height = cv.height;
      var o = out.getContext("2d"), bgc = getComputedStyle(box).backgroundImage;
      var gr = o.createRadialGradient(out.width / 2, out.height * 0.35, out.height * 0.1, out.width / 2, out.height * 0.5, Math.hypot(out.width, out.height) * 0.6);
      gr.addColorStop(0, "#f6efdd"); gr.addColorStop(1, "#d9ccae"); o.fillStyle = gr; o.fillRect(0, 0, out.width, out.height);
      o.drawImage(cv, 0, 0);
      cv.width = w0; cv.height = h0; draw();
      void bgc; return out;
    }
    function download(c, name) {
      c.toBlob(function (b) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name.replace(/[^A-Za-z0-9 ._-]/g, "") + ".png";
        document.documentElement.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      }, "image/png");
    }
    box.querySelector(".rs-3d-save").addEventListener("click", function () { download(big(2), "Wonder Maps 3D - " + (styleName || "map")); });
    var pb = box.querySelector(".rs-3d-poster");
    if (pb) pb.addEventListener("click", function () {
      if (!window.RSPoster) return;
      var shot = big(3);
      // crop to the poster's map area, A-series
      var area = wmPosterMap(shot.width * 1.11), sc2 = Math.min(shot.width / area.w, shot.height / area.h);
      var cw = Math.round(area.w * sc2), ch = Math.round(area.h * sc2), crop = document.createElement("canvas"); crop.width = cw; crop.height = ch;
      crop.getContext("2d").drawImage(shot, (shot.width - cw) / 2, (shot.height - ch) / 2, cw, ch, 0, 0, cw, ch);
      window.RSPoster.frame(crop, meta.title, meta.sub).then(function (c) { download(c, "Wonder Maps 3D poster - " + (meta.title || styleName || "map")); });
    });
    addEventListener("keydown", onKey, true);
    addEventListener("resize", onResize);
    return true;
  }
  function onKey(e) { if (e.key === "Escape" && box) { e.stopPropagation(); close(); } }
  function onResize() { if (!box) return; var cv = box.querySelector("canvas"), dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; kick(); }
  function kick() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); }); }
  function draw() {
    if (!gl || !box) return;
    var cv = gl.canvas; gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var eye = [Math.sin(cam.yaw) * cp * cam.dist, sp * cam.dist, Math.cos(cam.yaw) * cp * cam.dist];
    var V = lookAt(eye, [0, mesh.maxH * cam.ex * 0.3, 0], [0, 1, 0]), P = m4persp(0.75, cv.width / cv.height, 0.02, 20);
    var MV = new Float32Array(m4mul(P, V));
    // the shadow first, blended onto the backdrop, then the model
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(sprog);
    gl.uniformMatrix4fv(gl.getUniformLocation(sprog, "M"), false, MV);
    gl.uniform2f(gl.getUniformLocation(sprog, "hs"), 0.5, mesh.depth / 2);
    var ql = gl.getAttribLocation(sprog, "q"); gl.bindBuffer(gl.ARRAY_BUFFER, sbuf); gl.enableVertexAttribArray(ql); gl.vertexAttribPointer(ql, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(ql);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    bindMesh();
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, "M"), false, MV);
    gl.uniform1f(gl.getUniformLocation(prog, "ex"), cam.ex);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_INT, 0);
  }
  function close() {
    if (raf) cancelAnimationFrame(raf), raf = 0;
    if (box) box.remove();
    box = null; gl = null; mesh = null;
    removeEventListener("keydown", onKey, true); removeEventListener("resize", onResize);
  }
  return { open: open, close: close, isOpen: function () { return !!box; } };
})();
