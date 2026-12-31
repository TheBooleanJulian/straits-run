// Checks the lorries, buses and motorcycles, which check.ts (cars only) does not cover. Needs nothing installed:
//   node models/check_heavy.mjs [name...]
// Sizes are the reference sheets', in metres: length, width without mirrors, height, and how many wheels. The scooter's sheet gives none, so its row is an estimate;
// fireeng has no sheet, and its row is the size the game gives it.
import { existsSync, readFileSync, statSync } from 'node:fs'

const WANT = {
  f55_ambulance: [6.5, 2.4, 3, 4], fivetonner: [7.6, 2.5, 3.25, 4], redrhyno: [5.45, 1.96, 2.3, 4], pump_ladder: [8.8, 2.5, 3.3, 4], fireeng: [8.2, 2.49, 3.25, 4], cpl60: [8, 2.5, 3.7, 6],
  byt_bc12: [11.995, 2.55, 3.25, 4], byt_c6: [8.61, 2.55, 3.35, 4], lynkker_lm312: [10.2, 2.55, 3.35, 4], byt_k9: [12, 2.55, 3.35, 4],
  r1250_police: [2.23, 0.98, 1.43, 2], f800_police: [2.31, 0.95, 1.4, 2], redscorpyon: [2.2, 0.87, 1.44, 3],
}
const SLACK = [0.06, 0.04, 0.12], TRIANGLES = 1650, BYTES = 260_000
const NEED = ['Body', 'Trim', 'Glass', 'Lights_Front', 'Lights_Rear', 'Plate_Rear']

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(WANT)
let bad = 0
for (const name of names) {
  const file = new URL(`./${name}/${name}.glb`, import.meta.url), wrong = []
  if (!WANT[name] || !existsSync(file)) { console.log(`${name}: no such model`); bad++; continue }
  const data = readFileSync(file), g = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString())
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], seen = new Map()
  let triangles = 0
  const visit = (i, at) => {
    const n = g.nodes[i], here = at.map((v, k) => v + (n.translation?.[k] ?? 0))
    if (n.rotation || n.scale || n.matrix) wrong.push(`${n.name} is turned or scaled`)
    if (n.mesh !== undefined) {
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
      for (const p of g.meshes[n.mesh].primitives) {
        const a = g.accessors[p.attributes.POSITION]
        triangles += g.accessors[p.indices].count / 3
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min[k] + here[k]); hi[k] = Math.max(hi[k], a.max[k] + here[k]) }
      }
      seen.set(n.name, { lo, hi })
      if (!n.name.startsWith('Mirror')) for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], lo[k]); high[k] = Math.max(high[k], hi[k]) }
    }
    for (const c of n.children ?? []) visit(c, here)
  }
  for (const i of g.scenes[0].nodes) visit(i, [0, 0, 0])

  const [length, width, height, wheels] = WANT[name], size = [high[2] - low[2], high[0] - low[0], high[1] - low[1]]
  ;[length, width, height].forEach((w, k) => { if (Math.abs(size[k] - w) > SLACK[k]) wrong.push(`${['length', 'width', 'height'][k]} ${size[k].toFixed(3)}, should be ${w}`) })
  const round = [...seen].filter(([n]) => n.startsWith('Wheel_'))
  if (round.length !== wheels) wrong.push(`${round.length} wheels, should be ${wheels}`)
  for (const [n, b] of round) if (Math.abs(b.lo[1]) > 0.02) wrong.push(`${n} is ${b.lo[1].toFixed(3)} off the road`)
  for (const [n, b] of seen) if (b.lo[1] < -0.01) wrong.push(`${n} goes under the road`)
  for (const n of NEED) if (!seen.has(n)) wrong.push(`no ${n}`)
  if (triangles > TRIANGLES) wrong.push(`${triangles} triangles, more than ${TRIANGLES}`)
  if (g.images?.length !== 2) wrong.push(`${g.images?.length} pictures, should be 2`)
  if (statSync(file).size > BYTES) wrong.push('the file is too large')
  // The nose points down -Z, so the front lamps lie ahead of the back ones.
  if (seen.has('Lights_Front') && seen.has('Lights_Rear') && seen.get('Lights_Front').lo[2] > seen.get('Lights_Rear').lo[2]) wrong.push('it faces backwards')
  console.log(`${name}: ${triangles} triangles, ${size.map((v) => v.toFixed(2)).join(' x ')} m, ${Math.round(statSync(file).size / 1000)} kB: ${wrong.length ? 'WRONG\n  - ' + wrong.join('\n  - ') : 'fits'}`)
  bad += wrong.length ? 1 : 0
}
process.exitCode = bad ? 1 : 0
