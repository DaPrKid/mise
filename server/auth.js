import crypto from 'node:crypto';

export const SESSION_COOKIE = 'mise_session';
const SESSION_DAYS = 30;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, hash) {
  try {
    const expected = Buffer.from(String(hash), 'hex');
    const actual = crypto.scryptSync(String(password), String(salt), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/* ------------------------------ Recovery codes ---------------------------- */

export function normalizeRecoveryCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function hashRecoveryCode(code) {
  return crypto.createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex');
}

export function generateRecoveryCode(groups = 5) {
  const part = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return Array.from({ length: groups }, part).join('-');
}

export function generateBackupCodes(count = 8) {
  return Array.from({ length: count }, () => generateRecoveryCode(4));
}

export function codesMatch(code, storedHash) {
  if (!storedHash) return false;
  const actual = Buffer.from(hashRecoveryCode(code), 'hex');
  const expected = Buffer.from(String(storedHash), 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/* ---------------------------------- TOTP ---------------------------------- */

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(text) {
  const clean = String(text || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

export function totpCode(secret, counter) {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  buffer.writeUInt32BE(counter % 2 ** 32, 4);
  const digest = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = digest[digest.length - 1] & 15;
  const code =
    (((digest[offset] & 127) << 24) |
      ((digest[offset + 1] & 255) << 16) |
      ((digest[offset + 2] & 255) << 8) |
      (digest[offset + 3] & 255)) %
    1000000;
  return String(code).padStart(6, '0');
}

export function verifyTotp(secret, codeInput, window = 1) {
  const code = String(codeInput || '').replace(/\D/g, '');
  if (!secret || code.length !== 6) return false;
  const counter = Math.floor(Date.now() / 30000);
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = Buffer.from(totpCode(secret, counter + offset));
    const actual = Buffer.from(code);
    if (expected.length === actual.length && crypto.timingSafeEqual(expected, actual)) return true;
  }
  return false;
}

export function otpauthUrl(secret, email) {
  const label = encodeURIComponent(`mise:${email || 'kitchen'}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=mise&algorithm=SHA1&digits=6&period=30`;
}

/* --------------------------------- Sessions ------------------------------- */

export function parseCookies(req) {
  const header = req.headers?.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(value);
      } catch {
        out[key] = value;
      }
    }
  }
  return out;
}

const tokenKey = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export function pruneSessions(db) {
  const now = Date.now();
  db.sessions = (db.sessions || []).filter((session) => new Date(session.expiresAt).getTime() > now);
}

export function createSession(db, userId, req = null) {
  pruneSessions(db);
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  db.sessions.push({
    id: tokenKey(token),
    userId,
    expiresAt,
    createdAt: now,
    lastSeenAt: now,
    userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 300),
    ip: String(req?.ip || req?.socket?.remoteAddress || '').slice(0, 80)
  });
  return token;
}

export function getSessionToken(req) {
  return parseCookies(req)[SESSION_COOKIE] || '';
}

export function getSessionId(req) {
  const token = getSessionToken(req);
  return token ? tokenKey(token) : '';
}

export function getSessionRecord(req, db) {
  const id = getSessionId(req);
  if (!id) return null;
  return (db.sessions || []).find((item) => item.id === id) || null;
}

export function getUserFromRequest(req, db) {
  const token = getSessionToken(req);
  if (!token) return null;
  const id = tokenKey(token);
  const session = (db.sessions || []).find((item) => item.id === id);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.sessions = db.sessions.filter((item) => item.id !== id);
    return null;
  }
  session.lastSeenAt = new Date().toISOString();
  return (db.users || []).find((user) => user.id === session.userId) || null;
}

export function setSessionCookie(req, res, token) {
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_DAYS * 86400}`
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function deleteSession(db, req) {
  const token = getSessionToken(req);
  if (!token) return '';
  const id = tokenKey(token);
  db.sessions = (db.sessions || []).filter((session) => session.id !== id);
  return id;
}

export function deleteUserSessions(db, userId) {
  db.sessions = (db.sessions || []).filter((session) => session.userId !== userId);
}

export function deleteOtherSessions(db, userId, keepId) {
  const before = (db.sessions || []).length;
  db.sessions = (db.sessions || []).filter((session) => session.userId !== userId || session.id === keepId);
  return before - db.sessions.length;
}
