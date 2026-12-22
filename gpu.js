// Wonder Maps GPU renderer (WebGL2).
// Same look as terrain.js, but runs on the graphics card: elevation tiles are
// uploaded as textures and decoded, smoothed, shaded and coloured per pixel.
// Also draws contour lines.
var RSGpu = (function () {
  var VS = "#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var HEAD = [
    "#version 300 es",
    "precision highp float;precision highp int;",
    "uniform sampler2D uDem;uniform sampler2D uInd;",
    "uniform vec2 uOrigin;uniform float uStep;uniform vec2 uOut;uniform float uSmooth;uniform float uB;uniform float uFr;",
    "float hgt(ivec2 a){vec3 c=texelFetch(uDem,a,0).rgb*255.;return c.r*256.+c.g+c.b/256.-32768.;}",
    "float dec(ivec2 i){ivec2 n=textureSize(uInd,0);",
    " if(i.y<0||i.y>=n.y*256)return -32768.;",
    " i=clamp(i,ivec2(0),n*256-1);",
    " vec4 ind=texelFetch(uInd,i>>8,0);if(ind.b<.5)return -32768.;",
    // alpha holds a stand-in from a coarser zoom: dz levels up, sub-tile (sx,sy)
    " int q=int(ind.a*255.+.5);int dz=q>>6;ivec2 loc=i&255;ivec2 base=ivec2(ind.rg*255.+.5)*256;",
    // stand-in: blend smoothly between the coarser tile's heights (not blocky copies of them)
    " if(dz>0){float s=float(1<<dz);vec2 p=(vec2(loc)+.5)/s-.5+vec2((q>>3)&7,q&7)*float(256>>dz);",
    "  vec2 fl=floor(p),f=p-fl;ivec2 p0=clamp(ivec2(fl),ivec2(0),ivec2(255)),p1=clamp(ivec2(fl)+1,ivec2(0),ivec2(255));",
    "  float a=hgt(base+p0),b=hgt(base+ivec2(p1.x,p0.y)),c=hgt(base+ivec2(p0.x,p1.y)),d=hgt(base+p1);",
    "  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    " return hgt(base+loc);}",
    "float elev(vec2 t){t-=.5;ivec2 i=ivec2(floor(t));vec2 f=fract(t);",
    " float a=dec(i),b=dec(i+ivec2(1,0)),c=dec(i+ivec2(0,1)),d=dec(i+ivec2(1,1));",
    " return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    "float elevS(vec2 t){float r=uSmooth;",
    " float c=elev(t)*4.;",
    " c+=2.*(elev(t+vec2(r,0.))+elev(t-vec2(r,0.))+elev(t+vec2(0.,r))+elev(t-vec2(0.,r)));",
    " c+=elev(t+vec2(r,r))+elev(t+vec2(-r,r))+elev(t+vec2(r,-r))+elev(t+vec2(-r,-r));",
    " return c/16.;}"
  ].join("\n");
  // Pass 1 (two-pass mode): decode + smooth elevation once per pixel into a float texture.
  var FS1 = HEAD + "\nout vec4 o;void main(){vec2 q=gl_FragCoord.xy;" +
    "vec2 px=vec2(q.x-uB,(uOut.y+2.*uB-q.y)-uB);vec2 t=uOrigin+px*uStep;" +
    // lakes and reservoirs are stored dead flat in the elevation data; real ground never is
    // test flatness over ~100 m of ground (two rings), not one data cell: overzoomed data has flat steps
    "float r=max(max(uStep,1.),uFr);float rng=0.;float a=elev(t);" +
    "for(int k=0;k<8;k++){float an=float(k)*.7854;vec2 dv=vec2(cos(an),sin(an));" +
    " rng=max(rng,abs(elev(t+dv*r)-a));rng=max(rng,abs(elev(t+dv*r*.5)-a));}" +
    "o=vec4(elevS(t),rng,0.,1.);}";
  // Pass 2 (two-pass mode): shade from the elevation texture (5 reads per pixel).
  var SHADE = [
    "uniform sampler2D uRamp;uniform float uPx;",
    "uniform vec4 uL[4];uniform int uNL;",
    "uniform float uFlat,uGain,uSlopeK,uEx,uLo,uSpan,uBands,uHaze,uColour,uWarm;",
    "uniform vec3 uNeutral,uShadow,uHigh,uHazeC,uWarmC;",
    "uniform float uCI,uCIndex,uCStr,uTan;uniform vec3 uCCol;uniform vec3 uSea;uniform float uSeaA;",
    "out vec4 o;",
    "uniform float uWaterFlat;",
    "vec4 shade(float e,float dzdx,float dzdy,float wflat){",
    " float v=e/uCI;float fw=fwidth(v);",
    " if(e<=0.){float sa=e>-12000.?uSeaA:0.;return vec4(uSea*sa,sa);}",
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
    " if(wflat>0.){c=mix(c,vec3(1.),wflat);}",  // leave lakes unpainted so the map's water shows
    " if(uCStr>0.){float dist=abs(fract(v+.5)-.5)/max(fw,1e-5);",
    "  bool idx=mod(floor(v+.5),uCIndex)<.5;float lw=idx?1.4:.8;",
    "  if(uTan>0.){vec2 hn=n.xy;float hl=length(hn);float tl=hl>1e-4?dot(hn/hl,normalize(uL[0].xy+vec2(1e-6))):0.;",
    // Tanaka: lit side white, shaded side black, width by how squarely the slope faces the light
    "   float lw2=(.5+1.0*abs(tl))*uTan;float ln=1.-smoothstep(lw2*.5,lw2*.5+.8,dist);",
    "   c=mix(c,tl>0.?vec3(.97):vec3(.06),ln*uCStr*mix(.45,1.,smoothstep(.05,.45,abs(tl))));}",
    "  else{float line=1.-smoothstep(lw*.5,lw*.5+1.,dist);",
    "  c=mix(c,uCCol,line*uCStr*(idx?1.:.6));}}",
    " float a=clamp(e/20.,0.,1.);",
    " if(uSeaA>0.&&a<1.){c=mix(uSea,c,a);a=mix(uSeaA,1.,a);}",
    " return vec4(c*a,a);}"
  ].join("\n");
  var FS2 = "#version 300 es\nprecision highp float;precision highp int;\nuniform sampler2D uE;uniform float uB;uniform float uDm;\n" + SHADE +
    "\nvoid main(){ivec2 q=ivec2(gl_FragCoord.xy)+int(uB);int b=int(uB);" +
    "vec2 er=texelFetch(uE,q,0).rg;float e=er.x;" +
    "float fl=uWaterFlat*(1.-smoothstep(.05,.3,er.y))*(1.-smoothstep(-.5,.5,-e));" +
    "float dzdx=(texelFetch(uE,q+ivec2(b,0),0).r-texelFetch(uE,q-ivec2(b,0),0).r)/(2.*uDm);" +
    "float dzdy=(texelFetch(uE,q-ivec2(0,b),0).r-texelFetch(uE,q+ivec2(0,b),0).r)/(2.*uDm);" +
    "o=shade(e,dzdx,dzdy,fl);}";

  var FS = [
    "#version 300 es",
    "precision highp float;precision highp int;",
    "uniform sampler2D uDem;uniform sampler2D uRamp;uniform sampler2D uInd;",
    "uniform vec2 uOrigin;uniform float uStep;uniform vec2 uOut;uniform float uPx;uniform float uSmooth;",
    "uniform vec4 uL[4];uniform int uNL;",
    "uniform float uFlat,uGain,uSlopeK,uEx,uLo,uSpan,uBands,uHaze,uColour,uWarm;",
    "uniform vec3 uNeutral,uShadow,uHigh,uHazeC,uWarmC;",
    "uniform float uCI,uCIndex,uCStr,uTan;uniform vec3 uCCol;uniform vec3 uSea;uniform float uSeaA;",
    "out vec4 o;",
    // tiles live in a persistent atlas; uInd maps this view's tile grid to atlas slots
    "float hgt(ivec2 a){vec3 c=texelFetch(uDem,a,0).rgb*255.;return c.r*256.+c.g+c.b/256.-32768.;}",
    "float dec(ivec2 i){ivec2 n=textureSize(uInd,0);",
    " if(i.y<0||i.y>=n.y*256)return -32768.;",
    " i=clamp(i,ivec2(0),n*256-1);",
    " vec4 ind=texelFetch(uInd,i>>8,0);if(ind.b<.5)return -32768.;",
    // alpha holds a stand-in from a coarser zoom: dz levels up, sub-tile (sx,sy)
    " int q=int(ind.a*255.+.5);int dz=q>>6;ivec2 loc=i&255;ivec2 base=ivec2(ind.rg*255.+.5)*256;",
    // stand-in: blend smoothly between the coarser tile's heights (not blocky copies of them)
    " if(dz>0){float s=float(1<<dz);vec2 p=(vec2(loc)+.5)/s-.5+vec2((q>>3)&7,q&7)*float(256>>dz);",
    "  vec2 fl=floor(p),f=p-fl;ivec2 p0=clamp(ivec2(fl),ivec2(0),ivec2(255)),p1=clamp(ivec2(fl)+1,ivec2(0),ivec2(255));",
    "  float a=hgt(base+p0),b=hgt(base+ivec2(p1.x,p0.y)),c=hgt(base+ivec2(p0.x,p1.y)),d=hgt(base+p1);",
    "  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    " return hgt(base+loc);}",
    "float elev(vec2 t){t-=.5;ivec2 i=ivec2(floor(t));vec2 f=fract(t);",
    " float a=dec(i),b=dec(i+ivec2(1,0)),c=dec(i+ivec2(0,1)),d=dec(i+ivec2(1,1));",
    " return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    "float elevS(vec2 t){float r=uSmooth;float c=elev(t)*4.;",
    " c+=2.*(elev(t+vec2(r,0.))+elev(t-vec2(r,0.))+elev(t+vec2(0.,r))+elev(t-vec2(0.,r)));",
    " c+=elev(t+vec2(r,r))+elev(t+vec2(-r,r))+elev(t+vec2(r,-r))+elev(t+vec2(-r,-r));",
    " return c/16.;}",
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
    "  if(uTan>0.){vec2 hn=n.xy;float hl=length(hn);float tl=hl>1e-4?dot(hn/hl,normalize(uL[0].xy+vec2(1e-6))):0.;",
    // Tanaka: lit side white, shaded side black, width by how squarely the slope faces the light
    "   float lw2=(.5+1.0*abs(tl))*uTan;float ln=1.-smoothstep(lw2*.5,lw2*.5+.8,dist);",
    "   c=mix(c,tl>0.?vec3(.97):vec3(.06),ln*uCStr*mix(.45,1.,smoothstep(.05,.45,abs(tl))));}",
    "  else{float line=1.-smoothstep(lw*.5,lw*.5+1.,dist);",
    "  c=mix(c,uCCol,line*uCStr*(idx?1.:.6));}}",
    " float a=clamp(e/20.,0.,1.);",
    " if(uSeaA>0.&&a<1.){c=mix(uSea,c,a);a=mix(uSeaA,1.,a);}",
    " o=vec4(c*a,a);}"
  ].join("\n");

  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

  function create(canvas) {
    var gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    function sh(type, src) {
      var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
      return x;
    }
    function makeProg(fs) {
      var pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(pr, 0, "p");
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      var locs = {};
      return { prog: pr, u: function (n) { if (!(n in locs)) locs[n] = gl.getUniformLocation(pr, n); return locs[n]; } };
    }
    var single, p1 = null, p2 = null;
    try { single = makeProg(FS); } catch (e) { console.warn("Wonder Maps: WebGL shader failed, using CPU", e); return null; }
    // Two-pass mode needs float render targets (nearly all desktop GPUs).
    if (gl.getExtension("EXT_color_buffer_float")) {
      try { p1 = makeProg(FS1); p2 = makeProg(FS2); } catch (e) { p1 = p2 = null; console.warn("Wonder Maps: two-pass shaders failed", e); }
    }
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    var dem = gl.createTexture(), ramp = gl.createTexture(), ind = gl.createTexture(), eTex = gl.createTexture();
    var fb = gl.createFramebuffer(), eSize = [0, 0];
    function texParams(filter) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

    // Persistent atlas: each elevation tile is uploaded to the GPU once and reused.
    var SLOTS = Math.min(16, Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE) / 256)); // per side
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dem); texParams(gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SLOTS * 256, SLOTS * 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    var rampKey = null;
    var slotOf = new Map(), lastUse = new Array(SLOTS * SLOTS).fill(-1), slotKey = new Array(SLOTS * SLOTS).fill(null), frame = 0;
    function slotFor(key, bmp) {
      if (slotOf.has(key)) { var s0 = slotOf.get(key); lastUse[s0] = frame; return s0; }
      var best = 0;
      for (var i = 0; i < lastUse.length; i++) if (lastUse[i] < lastUse[best]) best = i;
      if (lastUse[best] === frame) return -1; // atlas full for this view
      if (slotKey[best]) slotOf.delete(slotKey[best]);
      slotKey[best] = key; slotOf.set(key, best); lastUse[best] = frame;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dem);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, (best % SLOTS) * 256, Math.floor(best / SLOTS) * 256, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      return best;
    }

    // plan: from RSTerrain.plan; tiles: [{x, y, key, bmp}] (x,y are plan tile coords); o: render options
    function render(plan, tiles, o) {
      frame++;
      var w = plan.gw - 2, h = plan.gh - 2;
      var tx0 = Infinity, ty0 = Infinity, tx1 = -Infinity, ty1 = -Infinity;
      plan.tiles.forEach(function (t) { tx0 = Math.min(tx0, t.x); ty0 = Math.min(ty0, t.y); tx1 = Math.max(tx1, t.x); ty1 = Math.max(ty1, t.y); });
      var nx = tx1 - tx0 + 1, ny = ty1 - ty0 + 1;
      if (nx * ny > SLOTS * SLOTS) return false;
      var indData = new Uint8Array(nx * ny * 4);
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i]; if (!t.bmp) continue;
        var sl = slotFor(t.key, t.bmp); if (sl < 0) return false;
        var j = ((t.y - ty0) * nx + (t.x - tx0)) * 4;
        indData[j] = sl % SLOTS; indData[j + 1] = Math.floor(sl / SLOTS); indData[j + 2] = 255;
        indData[j + 3] = t.dz ? (t.dz << 6) | (t.sx << 3) | t.sy : 0;
      }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ind); texParams(gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, nx, ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, indData);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dem);

      var rk = o.stops.join(",");
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ramp);
      if (rk !== rampKey) {
        var lut = RSTerrain.rampLut(o.stops), lb = new Uint8Array(256 * 4);
        for (var q = 0; q < 256; q++) { lb[q * 4] = lut[q * 3] * 255; lb[q * 4 + 1] = lut[q * 3 + 1] * 255; lb[q * 4 + 2] = lut[q * 3 + 2] * 255; lb[q * 4 + 3] = 255; }
        texParams(gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lb);
        rampKey = rk;
      }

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
      var smooth = Math.max(0.5, o.smoothTexels || 1);
      var ox = plan.x0 - tx0 * 256 + plan.step, oy = plan.y0 - ty0 * 256 + plan.step;

      function shadeUniforms(P) {
        gl.uniform1i(P.u("uRamp"), 1);
        gl.uniform1f(P.u("uPx"), plan.pxSize);
        gl.uniform4fv(P.u("uL"), lv); gl.uniform1i(P.u("uNL"), dirs.length);
        gl.uniform1f(P.u("uFlat"), Math.sin(alt));
        gl.uniform1f(P.u("uGain"), rel > 0 ? 1.2 + 2 * rel : 0); gl.uniform1f(P.u("uSlopeK"), 0.6 * rel);
        gl.uniform1f(P.u("uEx"), (0.6 + 2.2 * o.relief) * Math.pow(Math.max(plan.pxSize, 4) / 30, 0.3) * (o.depth || 1));
        gl.uniform1f(P.u("uLo"), o.lo); gl.uniform1f(P.u("uSpan"), o.hi - o.lo);
        gl.uniform1f(P.u("uBands"), o.bands >= 2 ? o.bands : 0);
        gl.uniform1f(P.u("uHaze"), o.haze); gl.uniform1f(P.u("uColour"), o.colour);
        gl.uniform1f(P.u("uWarm"), L.warm || 0);
        gl.uniform3fv(P.u("uNeutral"), hexRgb(o.neutral)); gl.uniform3fv(P.u("uShadow"), hexRgb(L.shadow || o.shadow));
        gl.uniform3fv(P.u("uHigh"), hexRgb(L.highlight || o.highlight)); gl.uniform3fv(P.u("uHazeC"), hexRgb(o.hazeColor));
        gl.uniform3fv(P.u("uWarmC"), hexRgb(L.highlight || o.highlight));
        gl.uniform1f(P.u("uCI"), o.contourInterval || 1e9); gl.uniform1f(P.u("uCIndex"), o.contourIndex || 5);
        gl.uniform1f(P.u("uCStr"), o.contourStrength || 0); gl.uniform3fv(P.u("uCCol"), hexRgb(o.contourColor || "#8a6f52"));
        gl.uniform1f(P.u("uTan"), o.tanaka ? 1.2 : 0);
        gl.uniform3fv(P.u("uSea"), hexRgb(o.seaColor || "#ffffff")); gl.uniform1f(P.u("uSeaA"), o.seaStrength || 0);
      }

      canvas.width = w; canvas.height = h;
      if (p1 && p2) {
        // pass 1: elevation, decoded and smoothed once, with a border for slopes
        var B = Math.max(1, Math.ceil(1 / plan.step)), ew = w + 2 * B, eh = h + 2 * B;
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, eTex);
        if (eSize[0] !== ew || eSize[1] !== eh) {
          texParams(gl.NEAREST);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, ew, eh, 0, gl.RG, gl.FLOAT, null);
          eSize = [ew, eh];
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, eTex, 0);
        gl.useProgram(p1.prog);
        gl.uniform1i(p1.u("uDem"), 0); gl.uniform1i(p1.u("uInd"), 2);
        gl.uniform2f(p1.u("uOrigin"), ox, oy); gl.uniform1f(p1.u("uStep"), plan.step); gl.uniform1f(p1.u("uFr"), 100 * plan.step / Math.max(plan.pxSize, 0.01));
        gl.uniform2f(p1.u("uOut"), w, h); gl.uniform1f(p1.u("uSmooth"), smooth); gl.uniform1f(p1.u("uB"), B);
        gl.viewport(0, 0, ew, eh);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // pass 2: shading
        gl.useProgram(p2.prog);
        gl.uniform1i(p2.u("uE"), 3); gl.uniform1f(p2.u("uB"), B); gl.uniform1f(p2.u("uDm"), B * plan.pxSize);
        gl.uniform1f(p2.u("uWaterFlat"), o.waterFlat || 0);
        shadeUniforms(p2);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      }
      // single pass (older GPUs)
      var P = single;
      gl.useProgram(P.prog);
      gl.uniform1i(P.u("uDem"), 0); gl.uniform1i(P.u("uInd"), 2);
      gl.uniform2f(P.u("uOrigin"), ox, oy); gl.uniform1f(P.u("uStep"), plan.step); gl.uniform2f(P.u("uOut"), w, h);
      gl.uniform1f(P.u("uSmooth"), smooth);
      shadeUniforms(P);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
    return { render: render, gl: gl, twoPass: !!(p1 && p2) };
  }
  return { create: create };
})();
