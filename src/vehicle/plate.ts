// The number plate a player types for their own car. Pure (no DOM), so the rules are tested without a browser.
import { DEFAULT_PLATE } from '@thebooleanjulian/world/traffic/plates.ts';

/** How many letters and digits a plate may hold. Spaces do not count, so the default (STR 4175 R) fits. */
export const PLATE_LIMIT = 8;

/**
 * Cleans a plate as it is typed, and keeps a space at the end so the next group can be typed. Upper-cases letters, drops
 * anything other than A-Z, 0-9 and spaces, runs of spaces become one, no space comes first, and letters and digits stop at PLATE_LIMIT.
 */
export function tidyPlate(input: string): string {
  let out = '', count = 0;
  for (const ch of input.toUpperCase()) {
    if (ch === ' ') { if (out && !out.endsWith(' ')) out += ' '; continue; }
    if (!/^[A-Z0-9]$/.test(ch) || count === PLATE_LIMIT) continue;
    out += ch; count++;
  }
  return out;
}

/** The plate a car reads when it is saved: tidied, without a space at either end. Empty, or with no letter or digit, it reads the default. */
export function playerPlate(input: string | null | undefined): string {
  const text = tidyPlate(input ?? '').trim();
  return /[A-Z0-9]/.test(text) ? text : DEFAULT_PLATE;
}
