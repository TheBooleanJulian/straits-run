// A stand-in for Google: its own key pair, and tokens signed with it. Nothing here goes near the real one.
import { createSign, generateKeyPairSync } from 'node:crypto';

export const CLIENT = 'test-client', SECRET = 'test-only-session-secret-0123456789abcdef';
const pair = () => generateKeyPairSync('rsa', { modulusLength: 2048 }), ours = pair(), stranger = pair(), part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwk = { ...ours.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' } as JsonWebKey & { kid: string };
export const google = {
  jwks: { keys: [jwk] }, keys: async () => [jwk],
  token(claims: Record<string, unknown>, o: { stranger?: boolean; kid?: string; alg?: string } = {}) {
    const text = `${part({ alg: o.alg ?? 'RS256', kid: o.kid ?? 'k1' })}.${part({ iss: 'https://accounts.google.com', aud: CLIENT, sub: '1001', email: 'someone@example.com', name: 'Real Name', email_verified: true, exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`;
    return o.alg === 'none' ? `${text}.` : `${text}.${createSign('RSA-SHA256').update(text).sign((o.stranger ? stranger : ours).privateKey, 'base64url')}`;
  },
};
