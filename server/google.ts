// Checks the ID token Google gives the page when someone signs in (docs/plans/2027-01-02-google-signin.md).
// https://developers.google.com/identity/openid-connect/openid-connect#validatinganidtoken
type Key = JsonWebKey & { kid?: string };
/** Google's public keys. fresh: fetch them again, as one we don't know has turned up. */
export type Keys = (fresh: boolean) => Promise<Key[]>;
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';

let known: { keys: Key[]; until: number } | null = null;
export const googleKeys: Keys = async fresh => {
  if (known && !fresh && known.until > Date.now()) return known.keys;
  const r = await fetch(CERTS, { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(`Google's keys: ${r.status}`);
  const { keys } = await r.json() as { keys: Key[] }; known = { keys, until: Date.now() + Number(/max-age=(\d+)/.exec(r.headers.get('Cache-Control') ?? '')?.[1] ?? 3600) * 1000 }; return keys;
};

export const unbase = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const part = (s: string) => JSON.parse(new TextDecoder().decode(unbase(s))) as Record<string, unknown>;

/** Google's number for the account the token is about, or null if the token is not good for signing in here, now, in this browser. Everything else in it (email, name, picture) is dropped here. */
export async function googleAccount(token: unknown, client: string, nonce: string, keys: Keys = googleKeys, now = Date.now()): Promise<string | null> {
  if (typeof token !== 'string') return null; const [h, c, s, more] = token.split('.'); if (!h || !c || !s || more !== undefined) return null;
  let head: Record<string, unknown>, claims: Record<string, unknown>, mark: Uint8Array<ArrayBuffer>; try { head = part(h); claims = part(c); mark = unbase(s); } catch { return null; }
  if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null;
  const named = (l: Key[]) => l.find(k => k.kid === head.kid && k.kty === 'RSA'), jwk = named(await keys(false)) ?? named(await keys(true)); if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, mark, new TextEncoder().encode(`${h}.${c}`)))) return null;
  const good = (claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com') && claims.aud === client && typeof claims.exp === 'number' && claims.exp * 1000 > now && claims.email_verified === true && claims.nonce === nonce;
  return good && typeof claims.sub === 'string' && /^\d{1,255}$/.test(claims.sub) ? claims.sub : null;
}
