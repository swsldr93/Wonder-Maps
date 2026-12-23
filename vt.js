// Hiking trails from OpenStreetMap, via OpenFreeMap's vector tiles (OpenMapTiles schema).
// A small Mapbox Vector Tile reader: it decodes only the "transportation" layer and keeps
// only foot trails, steps, bridleways and tracks, as lines in tile units (0..extent).
// Map data © OpenStreetMap contributors · © OpenMapTiles · tiles by OpenFreeMap.
var RSVT = (function () {
  function Reader(buf) { this.b = buf; this.p = 0; }
  Reader.prototype.varint = function () {
    var b = this.b, v = 0, s = 0, c;
    do { c = b[this.p++]; v += (c & 0x7f) * Math.pow(2, s); s += 7; } while (c & 0x80);
    return v;
  };
  Reader.prototype.skip = function (wt) {
    if (wt === 0) this.varint();
    else if (wt === 1) this.p += 8;
    else if (wt === 2) { var n = this.varint(); this.p += n; }
    else if (wt === 5) this.p += 4;
    else throw new Error("wire type " + wt);
  };
  Reader.prototype.bytes = function () { var n = this.varint(), s = this.p; this.p += n; return this.b.subarray(s, s + n); };
  var dec = new TextDecoder();

  function readValue(buf) {
    var r = new Reader(buf), v = null;
    while (r.p < buf.length) {
      var t = r.varint(), f = t >> 3, wt = t & 7;
      if (f === 1) v = dec.decode(r.bytes());
      else if (f === 7) v = !!r.varint();
      else if (f === 4 || f === 5) v = r.varint();
      else if (f === 6) { var z = r.varint(); v = (z % 2) ? -(z + 1) / 2 : z / 2; }
      else if (f === 2) { var dv = new DataView(buf.buffer, buf.byteOffset + r.p, 4); v = dv.getFloat32(0, true); r.p += 4; }
      else if (f === 3) { var dv2 = new DataView(buf.buffer, buf.byteOffset + r.p, 8); v = dv2.getFloat64(0, true); r.p += 8; }
      else r.skip(wt);
    }
    return v;
  }

  // which trails we draw, and how: 1 trail, 2 steps, 3 track (4WD / fire trail)
  function kindOf(p) {
    if (p.class === "track") return 3;
    if (p.class !== "path") return 0;
    var sc = p.subclass;
    if (sc === "path" || sc === "bridleway") return 1;
    if (sc === "steps") return 2;
    // footways are mostly city footpaths: keep only unpaved ones, and ones marked for hiking
    if (sc === "footway" && (p.surface === "unpaved" || p.foot === "designated" && p.surface !== "paved")) return 1;
    return 0;
  }

  function nm(p) { return p["name:en"] || p["name_en"] || p["name:latin"] || p.name || ""; }
  function nmDe(p) { return p["name:de"] || ""; }
  // geometry -> rings/lines of [x,y,...] in tile units, thinned (drop points closer than 6 units)
  function geomParts(geom) {
    var parts = [], x = 0, y = 0, j = 0, cur = null, lx = 0, ly = 0;
    while (j < geom.length) {
      var cmd = geom[j] & 7, cnt = geom[j] >> 3; j++;
      if (cmd === 1 || cmd === 2) {
        for (var c = 0; c < cnt; c++) {
          var dx = geom[j++], dy = geom[j++];
          x += (dx >> 1) ^ -(dx & 1); y += (dy >> 1) ^ -(dy & 1);
          if (cmd === 1) { if (cur && cur.length > 2) parts.push(cur); cur = [x, y]; lx = x; ly = y; }
          else if (Math.abs(x - lx) + Math.abs(y - ly) >= 6) { cur.push(x, y); lx = x; ly = y; }
        }
      } else if (cmd !== 7) break;
    }
    if (cur && cur.length >= 2) parts.push(cur);
    return parts;
  }
  var LAYERS = { building: 1, transportation_name: 1, water: 1,  transportation: 1, place: 1, mountain_peak: 1, water_name: 1, waterway: 1, park: 1, landcover: 1, boundary: 1 };
  // roads for the engraved styles: 1 motorway/trunk, 2 primary, 3 secondary, 4 tertiary, 5 minor, 6 railway
  var ROAD = { motorway: 1, trunk: 1, primary: 2, secondary: 3, tertiary: 4, minor: 5 };

  function decode(u8, z) {
    var r = new Reader(u8), out = { ext: 4096, lines: [], roads: [], borders: [], places: [], peaks: [], ridges: [], cliffs: [], waters: [], rivers: [], parks: [], woods: [], buildings: [], streets: [], lakes: [], de: {}, loc: {} };
    while (r.p < u8.length) {
      var t = r.varint();
      if ((t >> 3) !== 3 || (t & 7) !== 2) { r.skip(t & 7); continue; }
      var lb = r.bytes(), lr = new Reader(lb), name = "", feats = [], keys = [], vals = [], ext = 4096;
      while (lr.p < lb.length) {
        var lt = lr.varint(), lf = lt >> 3;
        if (lf === 1) { name = dec.decode(lr.bytes()); if (!LAYERS[name]) break; }
        else if (lf === 2) feats.push(lr.bytes());
        else if (lf === 3) keys.push(dec.decode(lr.bytes()));
        else if (lf === 4) vals.push(readValue(lr.bytes()));
        else if (lf === 5) ext = lr.varint();
        else lr.skip(lt & 7);
      }
      if (!LAYERS[name]) continue;
      out.ext = ext;
      for (var i = 0; i < feats.length; i++) {
        var fb = feats[i], fr = new Reader(fb), tags = null, geom = null, type = 0;
        while (fr.p < fb.length) {
          var ft = fr.varint(), ff = ft >> 3;
          if (ff === 2) { var tb = fr.bytes(), trd = new Reader(tb); tags = []; while (trd.p < tb.length) tags.push(trd.varint()); }
          else if (ff === 3) type = fr.varint();
          else if (ff === 4) { var gb = fr.bytes(), grd = new Reader(gb); geom = []; while (grd.p < gb.length) geom.push(grd.varint()); }
          else fr.skip(ft & 7);
        }
        if (!tags || !geom) continue;
        var p = {};
        for (var k = 0; k + 1 < tags.length; k += 2) p[keys[tags[k]]] = vals[tags[k + 1]];
        var parts, q;
        if (name === "boundary") {
          if (type !== 2 || p.maritime || (p.admin_level !== 2 && p.admin_level !== 4)) continue;
          parts = geomParts(geom);
          for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.borders.push([p.admin_level].concat(parts[q]));
          continue;
        }
        if (name === "transportation") {
          if (type !== 2) continue;
          var rk = ROAD[p.class] || (p.class === "rail" && p.subclass === "rail" ? 6 : 0);
          if (rk && p.brunnel !== "tunnel" && (rk < 5 || z == null || z >= 12) && p.service !== "yard" && p.service !== "siding") {
            parts = geomParts(geom);
            for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.roads.push([rk].concat(parts[q]));
            continue;
          }
          var kind = kindOf(p);
          if (!kind) continue;
          parts = geomParts(geom);
          for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.lines.push([kind].concat(parts[q]));
          continue;
        }
        var label = nm(p);
        if (name === "mountain_peak" && type === 2 && p.class === "cliff") {
          parts = geomParts(geom);
          for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.cliffs.push(parts[q]);
          continue;
        }
        if (name === "building") {   // footprints with their height in metres (OpenMapTiles render_height)
          if (type !== 3) continue;
          parts = geomParts(geom);
          var bh = +p.render_height || 0;
          for (q = 0; q < parts.length; q++) if (parts[q].length >= 6) out.buildings.push([bh].concat(parts[q]));
          continue;
        }
        if (name === "water") {   // lakes, reservoirs and wide rivers (the sea comes from the heights)
          if (type !== 3 || p.class === "ocean" || (z != null && z < 6)) continue;
          parts = geomParts(geom);
          for (q = 0; q < parts.length; q++) if (parts[q].length >= 6) out.lakes.push(parts[q]);
          continue;
        }
        if (name === "landcover") {
          if (z != null && z < 9) continue;
          if (type !== 3 || (p.class !== "wood" && p.subclass !== "forest" && p.subclass !== "wood")) continue;
          parts = geomParts(geom);
          for (q = 0; q < parts.length; q++) if (parts[q].length >= 6) out.woods.push(parts[q]);
          continue;
        }
        if (!label) continue;
        var de = nmDe(p);
        if (de && de !== label) out.de[label] = de;
        if (p.name && p.name !== label) out.loc[label] = p.name;
        parts = geomParts(geom);
        if (!parts.length) continue;
        var g0 = parts[0];
        if (type === 1 && (g0[0] < 0 || g0[1] < 0 || g0[0] >= ext || g0[1] >= ext)) continue;
        if (name === "place" && type === 1) out.places.push([g0[0], g0[1], p.class || "", p.rank || 0, label, p.capital || 0]);
        else if (name === "mountain_peak") {
          if (type === 1) out.peaks.push([g0[0], g0[1], label, p.ele || 0, p.rank || 0]);
          else if (type === 2) for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.ridges.push([label].concat(parts[q]));
        }
        else if (name === "water_name") out.waters.push([p.class || "", label].concat(type === 1 ? g0.slice(0, 2) : g0));
        else if (name === "waterway" && type === 2 && (p.class === "river" || p.class === "canal" || p.class === "stream")) {
          for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.rivers.push([p.class, label].concat(parts[q]));
        }
        else if (name === "transportation_name" && type === 2) {   // street names, laid along the street
          var srk = ROAD[p.class] || 0;
          if (srk) for (q = 0; q < parts.length; q++) if (parts[q].length > 3) out.streets.push([srk, label].concat(parts[q]));
        }
        else if (name === "park" && type === 1) out.parks.push([g0[0], g0[1], p.class || "", label, p.rank || 0]);
      }
    }
    return out;
  }
  return { decode: decode };
})();
