import crypto from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(crypto.scrypt);

// Read signing secret from environment; derive a consistent server-side key from TURSO_AUTH_TOKEN if SESSION_SECRET is omitted (keeps multi-instance serverless sessions valid)
function resolveTokenSecret(): string {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (sessionSecret && sessionSecret.length >= 16) {
    return sessionSecret;
  }
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (tursoToken) {
    return crypto.createHmac('sha256', 'docuflow-session-signing-v1').update(tursoToken).digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const TOKEN_SECRET = resolveTokenSecret();

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface SessionTokenPayload {
  sub: string;
  email: string;
  role: string;
  exp: number;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  if (derivedKey.length !== expectedBuffer.length) return false;

  return crypto.timingSafeEqual(derivedKey, expectedBuffer);
}

function signBase64(data: string): string {
  return crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(data)
    .digest('base64url');
}

export function createSessionToken(user: { id: string; email: string; role: string }): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signBase64(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signBase64(encodedPayload);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
