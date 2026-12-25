// Reading the two sources of roadside parking, apart from the tool that uses them so that they can be tested.
/** Parking at the left and right of a road, as it is drawn: 0 along the kerb, 1 nose in, null for none. */
export interface Kerb { left: 0 | 1 | null; right: 0 | 1 | null }
type Tags = Record<string, string>;
/** What OpenStreetMap's tags say, old style (parking:lane:left=parallel) and new (parking:left=lane, parking:left:orientation=parallel). Lots kept for lorries, motorcycles or nobody don't count. */
export function asTagged(t: Tags): Kerb {
  const side = (s: 'left' | 'right'): 0 | 1 | null => {
    const now = t[`parking:${s}`] ?? t['parking:both'], old = t[`parking:lane:${s}`] ?? t['parking:lane:both'], lay = now !== undefined ? (/^(lane|street_side|yes|half_on_kerb|on_kerb)$/.test(now) ? t[`parking:${s}:orientation`] ?? t['parking:both:orientation'] ?? 'parallel' : null) : old ?? null; if (!lay) return null;
    const rule = [`parking:condition:${s}`, 'parking:condition:both', `parking:${s}:access`, 'parking:both:access', `parking:${s}:restriction`, 'parking:both:restriction', `parking:condition:${s}:vehicles`, 'parking:condition:both:vehicles'].map(k => t[k] ?? '').join(' '); if (/no_parking|no_stopping|\bno\b|hgv|motorcycle|bus/.test(rule)) return null;
    return lay === 'parallel' ? 0 : lay === 'perpendicular' || lay === 'diagonal' ? 1 : null; };
  return { left: side('left'), right: side('right') };
}
/** A car lot from URA's file: its middle and the way its long side runs, on the game's map. Null for lots of other vehicles, for those in off-street carparks and for anything that isn't a lot. */
export function lotOf(f: unknown, plan: (lat: number, lon: number) => [number, number]): { x: number; z: number; tx: number; tz: number } | null {
  const { properties: p, geometry: g } = f as { properties?: Record<string, unknown>; geometry?: { type: string; coordinates: unknown } }; if (!g) return null;
  // Some files from data.gov.sg keep the fields in a table inside Description.
  const kind = String(p?.TYPE ?? /<th>TYPE<\/th>\s*<td>([^<]*)/i.exec(String(p?.Description ?? ''))?.[1] ?? ''); if (kind && !/car/i.test(kind)) return null; if (/off[ -]?street/i.test(String(p?.PARKING_PL ?? ''))) return null; // a carpark of its own, not the roadside
  const ring = (g.type === 'Polygon' ? (g.coordinates as number[][][])[0] : g.type === 'MultiPolygon' ? (g.coordinates as number[][][][])[0]?.[0] : null)?.map(([lon, lat]) => plan(lat, lon)); if (!ring || ring.length < 4) return null;
  const q = ring.slice(0, -1); let best = 0, tx = 0, tz = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; tx = (b[0] - a[0]) / l; tz = (b[1] - a[1]) / l; } } if (best < 2 || best > 14) return null;
  return { x: q.reduce((s, v) => s + v[0], 0) / q.length, z: q.reduce((s, v) => s + v[1], 0) / q.length, tx, tz };
}
