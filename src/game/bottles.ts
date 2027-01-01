// Race earnings in plastic bottles. Kept apart from the ERP tolls (erp.ts): tolls stay in dollars and are not spent here.
// For balancing, 10 bottles = $1.
export const BOTTLES_PER_DOLLAR = 10;
/** For finishing, and for each rival beaten. */
export const FINISH = 100, PER_RIVAL = 40;
const KEY = 'straits-run.bottles';

export interface Payout { bottles: number; dollars: number; parts: [string, number][] }

/** What a race pays: place out of the field of cars (you included). */
export function payout(place: number, field: number): Payout {
  const beaten = Math.max(0, field - place), parts: [string, number][] = [['Finished', FINISH]];
  if (beaten) parts.push([`Beat ${beaten} ${beaten === 1 ? 'rival' : 'rivals'}`, beaten * PER_RIVAL]);
  const bottles = parts.reduce((sum, [, n]) => sum + n, 0);
  return { bottles, dollars: bottles / BOTTLES_PER_DOLLAR, parts };
}

export const bottlesText = (n: number) => `${n.toLocaleString('en-SG')} bottle${n === 1 ? '' : 's'}`;

/** The bottles in this browser. */
export function bottles(): number {
  try { return Math.max(0, Math.floor(Number(localStorage.getItem(KEY)) || 0)); } catch { return 0; }
}

/** Adds to the balance and returns the new one. */
export function earn(n: number): number {
  const total = bottles() + Math.max(0, Math.floor(n)); putBottles(total);
  return total;
}

/** Sets the balance, for a player whose account has another. */
export function putBottles(n: number) { try { localStorage.setItem(KEY, String(n)); } catch { /* not essential */ } }
