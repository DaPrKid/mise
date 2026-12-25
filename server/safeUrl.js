// Checks that a link points to a public website, then fetches it while checking every redirect.
// This stops shared servers from reading their own network (router, NAS, localhost and so on).
import dns from 'node:dns/promises';
import net from 'node:net';

export class PublicUrlError extends Error {
  constructor(message, reason = 'private') {
    super(message);
    this.reason = reason;
  }
}

const INVALID_MESSAGE = 'Enter a full link starting with http:// or https://.';
const PRIVATE_MESSAGE = 'Please use a public website link.';
const DNS_MESSAGE = 'We could not find that website. Check the address and try again.';
const PROTOCOL_MESSAGE = 'Only http and https links can be imported.';

const LOCAL_NAMES = ['localhost', 'localdomain', 'internal', 'local', 'home.arpa', 'lan', 'home', 'intranet', 'corp', 'private'];
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const DNS_CACHE_MS = 30 * 1000;
const dnsCache = new Map();

function isPrivateIpv4(a, b, c) {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
  if (a === 169 && b === 254) return true; // link-local
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF and documentation ranges
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark network
  if (a === 198 && b === 51 && c === 100) return true; // documentation
  if (a === 203 && b === 0 && c === 113) return true; // documentation
  return a >= 224; // multicast and reserved
}

function ipv4FromPair(high, low) {
  return [high >> 8, high & 255, low >> 8, low & 255];
}

function ipv6Hextets(raw) {
  let text = String(raw || '').toLowerCase().split('%')[0];
  if (!text) return null;
  const tailV4 = text.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (tailV4) {
    const parts = tailV4[1].split('.').map(Number);
    if (parts.some((part) => part > 255)) return null;
    text = `${text.slice(0, -tailV4[1].length)}${Math.floor(parts[0] * 256 + parts[1]).toString(16)}:${Math.floor(parts[2] * 256 + parts[3]).toString(16)}`;
  }
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').filter((part) => part !== '') : [];
  const right = halves.length === 2 ? (halves[1] ? halves[1].split(':').filter((part) => part !== '') : []) : [];
  let parts = left.concat(right);
  if (halves.length === 2) {
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    parts = [...left, ...Array(missing).fill('0'), ...right];
  }
  if (parts.length !== 8) return null;
  const values = parts.map((part) => Number.parseInt(part, 16));
  if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 0xffff)) return null;
  return values;
}

function isPrivateIpv6(raw) {
  const h = ipv6Hextets(raw);
  if (!h) return true;
  const zeroPrefix = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0;
  if (zeroPrefix && h[5] === 0 && h[6] === 0 && (h[7] === 0 || h[7] === 1)) return true; // :: and ::1
  if (h[0] === 0) return true; // reserved and IPv4-compatible forms
  if (zeroPrefix && h[5] === 0xffff) return isPrivateIpv4(...ipv4FromPair(h[6], h[7])); // IPv4-mapped
  if (h[0] === 0x64 && h[1] === 0xff9b && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0) {
    return isPrivateIpv4(...ipv4FromPair(h[6], h[7])); // NAT64
  }
  if (h[0] === 0x2002) return isPrivateIpv4(...ipv4FromPair(h[1], h[2])); // 6to4
  if ((h[0] & 0xfe00) === 0xfc00) return true; // unique local (fc00::/7)
  if ((h[0] & 0xffc0) === 0xfe80) return true; // link-local (fe80::/10)
  if ((h[0] & 0xffc0) === 0xfec0) return true; // site-local
  if ((h[0] & 0xff00) === 0xff00) return true; // multicast
  if (h[0] === 0x2001 && h[1] === 0x0db8) return true; // documentation
  if (h[0] === 0x2001 && h[1] === 0) return true; // Teredo
  if (h[0] === 0x100 && h[1] === 0 && h[2] === 0 && h[3] === 0) return true; // discard
  return false;
}

export function isPrivateAddress(address) {
  const raw = String(address || '').replace(/^\[|\]$/g, '');
  const family = net.isIP(raw);
  if (family === 4) {
    const parts = raw.split('.').map(Number);
    return isPrivateIpv4(parts[0], parts[1], parts[2]);
  }
  if (family === 6) return isPrivateIpv6(raw);
  return false;
}

function isLocalName(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  if (LOCAL_NAMES.includes(host)) return true;
  if (LOCAL_NAMES.some((name) => host.endsWith(`.${name}`))) return true;
  // A public website name almost always has a dot. Bare names like "nas" stay on the local network.
  return !host.includes('.');
}

async function resolveHost(hostname) {
  const key = hostname.toLowerCase();
  const now = Date.now();
  const cached = dnsCache.get(key);
  if (cached && now - cached.time < DNS_CACHE_MS) {
    if (cached.error) throw cached.error;
    return cached.addresses;
  }
  try {
    const addresses = await dns.lookup(key, { all: true, verbatim: true });
    if (dnsCache.size > 500) dnsCache.clear();
    dnsCache.set(key, { time: now, addresses });
    return addresses;
  } catch (error) {
    if (dnsCache.size > 500) dnsCache.clear();
    dnsCache.set(key, { time: now, error });
    throw error;
  }
}

// Returns a safe URL object, or throws PublicUrlError with a friendly message.
export async function validatePublicUrl(input) {
  let url;
  try {
    url = input instanceof URL ? input : new URL(String(input || '').trim());
  } catch {
    throw new PublicUrlError(INVALID_MESSAGE, 'invalid');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new PublicUrlError(PROTOCOL_MESSAGE, 'invalid');
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (!hostname) throw new PublicUrlError(INVALID_MESSAGE, 'invalid');
  if (net.isIP(hostname)) {
    if (isPrivateAddress(hostname)) throw new PublicUrlError(PRIVATE_MESSAGE, 'private');
    return url;
  }
  if (isLocalName(hostname)) throw new PublicUrlError(PRIVATE_MESSAGE, 'private');
  let addresses;
  try {
    addresses = await resolveHost(hostname);
  } catch {
    throw new PublicUrlError(DNS_MESSAGE, 'dns');
  }
  if (!addresses.length) throw new PublicUrlError(DNS_MESSAGE, 'dns');
  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new PublicUrlError(PRIVATE_MESSAGE, 'private');
  }
  return url;
}

// Fetches a link and checks every redirect target before it is followed.
export async function safeFetch(input, options = {}, timeoutMs = 15000) {
  let current = await validatePublicUrl(input);
  let settings = { ...options, redirect: 'manual' };
  for (let hop = 0; hop < 6; hop += 1) {
    const res = await fetch(current.href, { ...settings, signal: AbortSignal.timeout(timeoutMs) });
    Object.defineProperty(res, 'miseUrl', { value: current.href, configurable: true });
    if (!REDIRECT_STATUSES.has(res.status)) return res;
    const location = res.headers.get('location');
    if (!location) return res;
    try {
      if (res.body) await res.body.cancel();
    } catch {
      // The redirect body is not needed.
    }
    let next;
    try {
      next = new URL(location, current);
    } catch {
      throw new PublicUrlError(INVALID_MESSAGE, 'invalid');
    }
    current = await validatePublicUrl(next);
    if (res.status === 303) {
      const { body, ...rest } = settings;
      settings = { ...rest, method: 'GET' };
    }
  }
  throw new PublicUrlError('That link redirects too many times. Try another link.', 'private');
}
