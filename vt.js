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

  function decode(u8) {
    var r = new Reader(u8), out = { ext: 4096, lines: [] };
    while (r.p < u8.length) {
      var t = r.varint();
      if ((t >> 3) !== 3 || (t & 7) !== 2) { r.skip(t & 7); continue; }
      var lb = r.bytes(), lr = new Reader(lb), name = "", feats = [], keys = [], vals = [], ext = 4096;
      while (lr.p < lb.length) {
        var lt = lr.varint(), lf = lt >> 3;
        if (lf === 1) name = dec.decode(lr.bytes());
        else if (lf === 2) feats.push(lr.bytes());
        else if (lf === 3) keys.push(dec.decode(lr.bytes()));
        else if (lf === 4) vals.push(readValue(lr.bytes()));
        else if (lf === 5) ext = lr.varint();
        else lr.skip(lt & 7);
      }
      if (name !== "transportation") continue;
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
        if (type !== 2 || !tags || !geom) continue;
        var props = {};
        for (var k = 0; k + 1 < tags.length; k += 2) props[keys[tags[k]]] = vals[tags[k + 1]];
        var kind = kindOf(props);
        if (!kind) continue;
        var x = 0, y = 0, j = 0, cur = null;
        while (j < geom.length) {
          var cmd = geom[j] & 7, cnt = geom[j] >> 3; j++;
          if (cmd === 1 || cmd === 2) {
            for (var c = 0; c < cnt; c++) {
              var dx = geom[j++], dy = geom[j++];
              x += (dx >> 1) ^ -(dx & 1); y += (dy >> 1) ^ -(dy & 1);
              if (cmd === 1) { if (cur && cur.length > 3) out.lines.push(cur); cur = [kind, x, y]; }
              else cur.push(x, y);
            }
          } else if (cmd !== 7) break;
        }
        if (cur && cur.length > 3) out.lines.push(cur);
      }
    }
    return out;
  }
  return { decode: decode };
})();
