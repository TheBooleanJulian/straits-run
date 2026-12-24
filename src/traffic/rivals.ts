import type { CarBody, RaceKit } from './bodies.ts';
import { DESIGNS, type Design } from './designs.ts';

/** Race rivals, quickest first: ordinary saloons with a body kit and a livery of our own. top: metres per second on a clear road. nerve: 0 to 1,
 * how late they brake, how small a gap they take and how hard they defend. */
export interface Rival { name: string; paint: number; top: number; nerve: number; design: Design }
const rival = (name: string, base: string, paint: number, top: number, nerve: number, race: RaceKit): Rival => { const d = DESIGNS.find(o => o.id === base)!; return { name, paint, top, nerve, design: { ...d, id: `race-${name.toLowerCase().replace(' ', '-')}`, weight: 0, body: { ...(d.body as CarBody), rim: race.rim, spokes: 7, race } } }; };
export const RIVALS: Rival[] = [
  rival('Farah', 'dreier', 0xd8232a, 57, 1, { number: '08', wing: 'gt', stripe: 'twin', ink: 0xf4f4f0, trim: 0xffc21a, glow: 0xff2030, rim: 'orange', scoop: true }),
  rival('Wei Jie', 'cyvic', 0xf2b705, 55, 0.9, { number: '28', wing: 'tall', stripe: 'offset', ink: 0x101114, trim: 0x101114, glow: 0xffb000, rim: 'black', scoop: true }),
  rival('Arjun', 'avanti', 0x18a05a, 53, 0.75, { number: '15', wing: 'gt', stripe: 'wide', ink: 0xf4f4f0, trim: 0xf4f4f0, glow: 0x20ff80, rim: 'white', scoop: false }),
  rival('Mei', 'mazta3', 0xe85fb0, 51, 0.85, { number: '39', wing: 'duck', stripe: 'twin', ink: 0x12344a, trim: 0x39d5cf, glow: 0x20f0e8, rim: 'white', scoop: false }),
  rival('Daniel', 'cklass', 0xf26a1b, 48.5, 0.6, { number: '72', wing: 'tall', stripe: 'offset', ink: 0x14285a, trim: 0x14285a, glow: 0x5060ff, rim: 'silver', scoop: true }),
];
