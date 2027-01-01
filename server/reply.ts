// Answers and bodies, the same for every route. Nothing here is ever cached.
export const no = (status: number, why: string) => Response.json({ error: why }, { status, headers: { 'Cache-Control': 'no-store' } });
export const yes = (body: unknown, cookies: string[] = []) => { const r = Response.json(body, { headers: { 'Cache-Control': 'no-store' } }); for (const c of cookies) r.headers.append('Set-Cookie', c); return r; };
/** The JSON object in a request, or null if it is too long or is not one. */
export async function body(r: Request, most = 1000): Promise<Record<string, unknown> | null> { const text = await r.text(); if (text.length > most) return null; try { const b = JSON.parse(text); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; } }
/** The SHA-256 of a text, as 64 hexadecimal digits. */
export const hash = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(n => n.toString(16).padStart(2, '0')).join('');
