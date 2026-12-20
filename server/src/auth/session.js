import crypto from 'node:crypto';
import { SESSION_MAX_AGE_SECONDS } from '../constants.js';

const COOKIE_NAME = 'sweety_session';

export function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is required in production.');
  return 'local-development-only-change-before-deploying';
}

export function signSessionToken(user, secret = sessionSecret(), now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id,
    email: user.email,
    name: user.name,
    exp: now + SESSION_MAX_AGE_SECONDS * 1000,
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifySessionToken(token, secret = sessionSecret(), now = Date.now()) {
  if (typeof token !== 'string') return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest();
  let actual;
  try { actual = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!Number.isInteger(data.id) || data.id < 1 || typeof data.email !== 'string' || data.exp <= now) return null;
    return { id: data.id, email: data.email, name: typeof data.name === 'string' ? data.name : '' };
  } catch {
    return null;
  }
}

function cookieValue(header, name) {
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return null;
}

export function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${SESSION_MAX_AGE_SECONDS}${secure}`);
}

export function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secure}`);
}

export function requireAuth(req, res, next) {
  const token = cookieValue(req.headers.cookie, COOKIE_NAME);
  const user = verifySessionToken(token);
  if (!user) return res.status(401).json({ error: { message: 'Sign in to continue.' } });
  req.user = user;
  next();
}
