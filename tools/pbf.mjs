// Reads an OpenStreetMap .osm.pbf file (blocks of zlib-packed protocol buffers) with nothing but Node. Only what the road build needs:
// where every node is, and the tagged nodes, ways and relations.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

/** One message: calls on(field, wire type, value) where value is a number, or [start, end] for bytes. */
function walk(b, at, end, on) {
  const varint = () => { let r = 0, k = 1, c; do { c = b[at++]; r += (c & 127) * k; k *= 128; } while (c > 127); return r; };
  while (at < end) { const key = varint(), wire = key & 7, f = Math.floor(key / 8); if (wire === 0) on(f, varint()); else if (wire === 2) { const n = varint(); on(f, [at, at + n]); at += n; } else if (wire === 1) at += 8; else if (wire === 5) at += 4; else throw new Error(`Unknown wire type ${wire}`); }
}
/** A packed list of whole numbers. signed: zigzag. delta: each is the difference from the one before. */
function list(b, [at, end], signed, delta) { const out = []; let sum = 0; while (at < end) { let r = 0, k = 1, c; do { c = b[at++]; r += (c & 127) * k; k *= 128; } while (c > 127); if (signed) r = r % 2 ? -(r + 1) / 2 : r / 2; if (delta) { sum += r; out.push(sum); } else out.push(r); } return out; }

/** on: { node(id, lat, lon, tags or null), way(id, refs, tags), relation(id, members, tags) }. Members are { type: 0 node, 1 way, 2 relation, ref, role }. */
export function readPbf(file, on) {
  const buf = readFileSync(file); let at = 0; const text = new TextDecoder();
  while (at < buf.length) {
    const head = buf.readUInt32BE(at); at += 4; let kind = '', size = 0; walk(buf, at, at + head, (f, v) => { if (f === 1) kind = text.decode(buf.subarray(...v)); else if (f === 3) size = v; }); at += head;
    let raw = null; walk(buf, at, at + size, (f, v) => { if (f === 1) raw = buf.subarray(...v); else if (f === 3) raw = inflateSync(buf.subarray(...v)); }); at += size; if (kind !== 'OSMData') continue;
    const strings = [], groups = []; let grain = 100, latOff = 0, lonOff = 0;
    walk(raw, 0, raw.length, (f, v) => { if (f === 1) walk(raw, ...v, (g, s) => { if (g === 1) strings.push(text.decode(raw.subarray(...s))); }); else if (f === 2) groups.push(v); else if (f === 17) grain = v; else if (f === 19) latOff = v; else if (f === 20) lonOff = v; });
    const deg = (v, off) => 1e-9 * (off + grain * v), tagsOf = (k, v) => { const t = {}; k.forEach((q, i) => { t[strings[q]] = strings[v[i]]; }); return t; };
    for (const g of groups) walk(raw, ...g, (f, v) => {
      if (f === 2 && on.node) { let ids, lat, lon, kv = []; walk(raw, ...v, (q, s) => { if (q === 1) ids = list(raw, s, true, true); else if (q === 8) lat = list(raw, s, true, true); else if (q === 9) lon = list(raw, s, true, true); else if (q === 10) kv = list(raw, s); }); let j = 0; for (let i = 0; i < ids.length; i++) { let tags = null; if (kv.length) { while (kv[j]) { (tags ??= {})[strings[kv[j]]] = strings[kv[j + 1]]; j += 2; } j++; } on.node(ids[i], deg(lat[i], latOff), deg(lon[i], lonOff), tags); } }
      else if ((f === 3 && on.way) || (f === 4 && on.relation)) { let id = 0, k = [], val = [], refs = [], roles = [], types = []; walk(raw, ...v, (q, s) => { if (q === 1) id = s; else if (q === 2) k = list(raw, s); else if (q === 3) val = list(raw, s); else if (q === 8) { if (f === 3) refs = list(raw, s, true, true); else roles = list(raw, s); } else if (q === 9 && f === 4) refs = list(raw, s, true, true); else if (q === 10) types = list(raw, s); });
        if (f === 3) on.way(id, refs, tagsOf(k, val)); else on.relation(id, refs.map((ref, i) => ({ type: types[i], ref, role: strings[roles[i]] })), tagsOf(k, val)); }
    });
  }
}
