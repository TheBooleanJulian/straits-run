// Arrows at the bottom edge of the screen for other players coming up from behind in a versus race.
/** me and the others, seen from above: where, and how fast which way (m/s). yaw 0 faces -z. */
export interface Mover { x: number; z: number; vx: number; vz: number }
export interface Arrow { id: number; name: string; /** Where along the edge: -1 left, 0 straight behind, 1 right. */ side: number; /** How far (m). */ off: number }
/** No further back than this; CLOSE: shown even when not gaining; PAST: further back than this, or they are in view already (m). */
const REACH = 150, CLOSE = 30, PAST = 5, WIDE = Math.PI / 3;
/** Who is behind and gaining, or right behind, nearest first. was: those with an arrow already, who keep it until they clearly fall back, so that it does not flicker. */
export function behind(me: Mover & { yaw: number }, others: Iterable<Mover & { id: number; name: string }>, was: ReadonlySet<number> = new Set()): Arrow[] {
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), out: Arrow[] = [];
  for (const o of others) {
    const dx = o.x - me.x, dz = o.z - me.z, off = Math.hypot(dx, dz), back = -(dx * fx + dz * fz), right = dz * fx - dx * fz; if (!(off < REACH) || back < PAST) continue;
    const gaining = -((o.vx - me.vx) * dx + (o.vz - me.vz) * dz) / off; if (off > CLOSE && gaining < (was.has(o.id) ? -1.5 : 0.5)) continue;
    out.push({ id: o.id, name: o.name, side: Math.max(-1, Math.min(1, Math.atan2(right, back) / WIDE)), off });
  }
  return out.sort((a, b) => a.off - b.off);
}
/** Draws them. */
export class Behind {
  private box = document.getElementById('behind')!; private tags = new Map<number, { e: HTMLElement; far: HTMLElement; text: string }>(); private ids = new Set<number>();
  update(me: Mover & { yaw: number }, others: Iterable<Mover & { id: number; name: string }>) {
    const now = behind(me, others, this.ids); this.ids = new Set(now.map(a => a.id)); for (const [id, t] of this.tags) if (!this.ids.has(id)) { t.e.remove(); this.tags.delete(id); }
    for (const a of now) {
      let t = this.tags.get(a.id); if (!t) { const e = document.createElement('div'), name = document.createElement('b'), far = document.createElement('small'), mark = document.createElement('i'); name.textContent = a.name; e.append(name, far, mark); this.box.append(e); this.tags.set(a.id, (t = { e, far, text: '' })); }
      const text = `${Math.round(a.off)} m`; if (text !== t.text) t.far.textContent = t.text = text; t.e.style.left = `${/* between the map and the dials */ (50 + a.side * 28).toFixed(1)}%`; t.e.classList.toggle('close', a.off < CLOSE);
    }
  }
  clear() { if (!this.ids.size) return; this.ids.clear(); this.tags.clear(); this.box.replaceChildren(); }
}
