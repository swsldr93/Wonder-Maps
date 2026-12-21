// Relief Studio GPU renderer (WebGL2).
// Same look as terrain.js, but runs on the graphics card: elevation tiles are
// uploaded as textures and decoded, smoothed, shaded and coloured per pixel.
// Also draws contour lines.
var RSGpu = (function () {
  var VS = "#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "#version 300 es",
    "precision highp float;precision highp int;",
    "uniform sampler2D uDem;uniform sampler2D uRamp;",
    "uniform vec2 uOrigin;uniform float uStep;uniform vec2 uOut;uniform float uPx;uniform float uSmooth;",
    "uniform vec4 uL[4];uniform int uNL;",
    "uniform float uFlat,uGain,uSlopeK,uEx,uLo,uSpan,uBands,uHaze,uColour,uWarm;",
    "uniform vec3 uNeutral,uShadow,uHigh,uHazeC,uWarmC;",
    "uniform float uCI,uCIndex,uCStr;uniform vec3 uCCol;uniform vec3 uSea;uniform float uSeaA;",
    "out vec4 o;",
    "float dec(ivec2 i){ivec2 s=textureSize(uDem,0);i=clamp(i,ivec2(0),s-1);",
    " vec3 c=texelFetch(uDem,i,0).rgb*255.;return c.r*256.+c.g+c.b/256.-32768.;}",
    "float elev(vec2 t){t-=.5;ivec2 i=ivec2(floor(t));vec2 f=fract(t);",
    " float a=dec(i),b=dec(i+ivec2(1,0)),c=dec(i+ivec2(0,1)),d=dec(i+ivec2(1,1));",
    " return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    "float elevS(vec2 t){float r=uSmooth;",
    " return (elev(t)*2.+elev(t+vec2(r,0.))+elev(t-vec2(r,0.))+elev(t+vec2(0.,r))+elev(t-vec2(0.,r)))/6.;}",
    "void main(){",
    " vec2 px=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y);",
    " vec2 t=uOrigin+px*uStep;",
    " float e=elevS(t);",
    " float v=e/uCI;float fw=fwidth(v);", // derivatives before any branch
    " if(e<=0.){float sa=e>-12000.?uSeaA:0.;o=vec4(uSea*sa,sa);return;}",
    " float d=max(uStep,1.);float dm=d/uStep*uPx;",
    " float dzdx=(elevS(t+vec2(d,0.))-elevS(t-vec2(d,0.)))/(2.*dm);",
    " float dzdy=(elevS(t+vec2(0.,d))-elevS(t-vec2(0.,d)))/(2.*dm);",
    " vec3 n=normalize(vec3(-dzdx*uEx,-dzdy*uEx,1.));",
    " float S=0.;for(int l=0;l<4;l++){if(l>=uNL)break;S+=max(dot(n,uL[l].xyz),0.)*uL[l].w;}",
    " float raw=(S-uFlat)*uGain-(1.-n.z)*uSlopeK;float k=raw/(1.+abs(raw));",
    " float tt=clamp((e-uLo)/uSpan,0.,1.);",
    " if(uBands>=2.)tt=min(uBands-1.,floor(tt*uBands))/(uBands-1.);",
    " float hz=uHaze*pow(1.-tt,1.6);k*=1.-.65*hz;",
    " vec3 c=mix(uNeutral,texture(uRamp,vec2(tt*(255./256.)+.5/256.,.5)).rgb,uColour);",
    " if(uWarm>0.)c=mix(c,uWarmC,uWarm*.35);",
    " if(k<0.)c*=mix(vec3(1.),uShadow,-k*.85);else c=mix(c,uHigh,k*.7);",
    " c=mix(c,uHazeC,hz*.55);",
    " if(uCStr>0.){float dist=abs(fract(v+.5)-.5)/max(fw,1e-5);",
    "  bool idx=mod(floor(v+.5),uCIndex)<.5;float lw=idx?1.4:.8;",
    "  float line=1.-smoothstep(lw*.5,lw*.5+1.,dist);",
    "  c=mix(c,uCCol,line*uCStr*(idx?1.:.6));}",
    " float a=clamp(e/20.,0.,1.);",
    " if(uSeaA>0.&&a<1.){c=mix(uSea,c,a);a=mix(uSeaA,1.,a);}",
    " o=vec4(c*a,a);}"
  ].join("\n");

  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

  function create(canvas) {
    var gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn("Relief Studio: WebGL shader failed, using CPU", e); return null; }
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ["uDem", "uRamp", "uOrigin", "uStep", "uOut", "uPx", "uSmooth", "uL", "uNL", "uFlat", "uGain", "uSlopeK", "uEx", "uLo",
     "uSpan", "uBands", "uHaze", "uColour", "uWarm", "uNeutral", "uShadow", "uHigh", "uHazeC", "uWarmC", "uCI", "uCIndex",
     "uCStr", "uCCol", "uSea", "uSeaA"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var dem = gl.createTexture(), ramp = gl.createTexture();
    function texParams(filter) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    var demSize = [0, 0];

    // plan: from RSTerrain.plan; bitmaps: map "x,y" -> ImageBitmap; o: render options (see terrain.js) + contours
    function render(plan, bitmaps, o) {
      var w = plan.gw - 2, h = plan.gh - 2;
      var tx0 = Infinity, ty0 = Infinity, tx1 = -Infinity, ty1 = -Infinity;
      plan.tiles.forEach(function (t) { tx0 = Math.min(tx0, t.x); ty0 = Math.min(ty0, t.y); tx1 = Math.max(tx1, t.x); ty1 = Math.max(ty1, t.y); });
      var mw = (tx1 - tx0 + 1) * 256, mh = (ty1 - ty0 + 1) * 256;
      if (mw > gl.getParameter(gl.MAX_TEXTURE_SIZE) || mh > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false;

      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dem); texParams(gl.NEAREST);
      if (demSize[0] !== mw || demSize[1] !== mh) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        demSize = [mw, mh];
      }
      // clear to "no data" (decodes far below sea level -> transparent)
      var blank = new Uint8Array(256 * 256 * 4);
      plan.tiles.forEach(function (t) {
        var bmp = bitmaps[t.x + "," + t.y], ox = (t.x - tx0) * 256, oy = (t.y - ty0) * 256;
        if (bmp) gl.texSubImage2D(gl.TEXTURE_2D, 0, ox, oy, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
        else gl.texSubImage2D(gl.TEXTURE_2D, 0, ox, oy, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, blank);
      });

      var lut = RSTerrain.rampLut(o.stops), lb = new Uint8Array(256 * 4);
      for (var i = 0; i < 256; i++) { lb[i * 4] = lut[i * 3] * 255; lb[i * 4 + 1] = lut[i * 3 + 1] * 255; lb[i * 4 + 2] = lut[i * 3 + 2] * 255; lb[i * 4 + 3] = 255; }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ramp); texParams(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lb);

      var L = RSTerrain.LIGHTS[o.light] || RSTerrain.LIGHTS.soft;
      var alt = L.alt * Math.PI / 180;
      var dirs = L.multi ? [[-60, 0.15], [-25, 0.3], [0, 0.35], [35, 0.2]] : [[0, 1]];
      var lv = new Float32Array(16);
      dirs.forEach(function (d, k) {
        var az = (o.sun + d[0]) * Math.PI / 180;
        lv[k * 4] = Math.sin(az) * Math.cos(alt); lv[k * 4 + 1] = -Math.cos(az) * Math.cos(alt);
        lv[k * 4 + 2] = Math.sin(alt); lv[k * 4 + 3] = d[1];
      });
      var rel = o.relief * (o.reliefFade == null ? 1 : o.reliefFade);

      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform1i(U.uDem, 0); gl.uniform1i(U.uRamp, 1);
      // texel coords (in the mosaic) of output pixel 0's left edge; the grid has a 1 px border
      gl.uniform2f(U.uOrigin, plan.x0 - tx0 * 256 + plan.step, plan.y0 - ty0 * 256 + plan.step);
      gl.uniform1f(U.uStep, plan.step); gl.uniform2f(U.uOut, w, h); gl.uniform1f(U.uPx, plan.pxSize);
      gl.uniform1f(U.uSmooth, Math.max(0.5, o.smoothTexels || 1));
      gl.uniform4fv(U.uL, lv); gl.uniform1i(U.uNL, dirs.length);
      gl.uniform1f(U.uFlat, Math.sin(alt));
      gl.uniform1f(U.uGain, rel > 0 ? 1.2 + 2 * rel : 0); gl.uniform1f(U.uSlopeK, 0.6 * rel);
      gl.uniform1f(U.uEx, (0.6 + 2.2 * o.relief) * Math.pow(Math.max(plan.pxSize, 4) / 30, 0.3));
      gl.uniform1f(U.uLo, o.lo); gl.uniform1f(U.uSpan, o.hi - o.lo);
      gl.uniform1f(U.uBands, o.bands >= 2 ? o.bands : 0);
      gl.uniform1f(U.uHaze, o.haze); gl.uniform1f(U.uColour, o.colour);
      gl.uniform1f(U.uWarm, L.warm || 0);
      gl.uniform3fv(U.uNeutral, hexRgb(o.neutral)); gl.uniform3fv(U.uShadow, hexRgb(L.shadow || o.shadow));
      gl.uniform3fv(U.uHigh, hexRgb(L.highlight || o.highlight)); gl.uniform3fv(U.uHazeC, hexRgb(o.hazeColor));
      gl.uniform3fv(U.uWarmC, hexRgb(L.highlight || o.highlight));
      gl.uniform1f(U.uCI, o.contourInterval || 1e9); gl.uniform1f(U.uCIndex, o.contourIndex || 5);
      gl.uniform1f(U.uCStr, o.contourStrength || 0); gl.uniform3fv(U.uCCol, hexRgb(o.contourColor || "#8a6f52"));
      gl.uniform3fv(U.uSea, hexRgb(o.seaColor || "#ffffff")); gl.uniform1f(U.uSeaA, o.seaStrength || 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
    return { render: render, gl: gl };
  }
  return { create: create };
})();
