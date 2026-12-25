/* Store prices: live Kroger lookups (when keys are set) and catalog matching. */

const KROGER_API = 'https://api.kroger.com/v1';
const KROGER_TOKEN_URL = `${KROGER_API}/connect/oauth2/token`;

const STOP_WORDS = new Set([
  'the',
  'of',
  'and',
  'a',
  'an',
  'fresh',
  'organic',
  'large',
  'small',
  'medium',
  'regular',
  'bag',
  'pack',
  'bottle',
  'jar',
  'can',
  'box'
]);

export function krogerConfigured() {
  return Boolean(process.env.KROGER_CLIENT_ID && process.env.KROGER_CLIENT_SECRET);
}

let tokenCache = { value: '', expiresAt: 0 };

async function getKrogerToken() {
  if (tokenCache.value && Date.now() < tokenCache.expiresAt - 60000) return tokenCache.value;
  const id = process.env.KROGER_CLIENT_ID;
  const secret = process.env.KROGER_CLIENT_SECRET;
  const basic = Buffer.from(`${id}:${secret}`).toString('base64');
  let response;
  try {
    response = await fetch(KROGER_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json'
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        scope: process.env.KROGER_SCOPE || 'product.compact'
      }).toString(),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error('Could not reach Kroger. Check the server connection and try again.');
  }
  if (!response.ok) {
    throw new Error('Kroger did not give an access token. Check the Kroger keys on the server.');
  }
  const data = await response.json().catch(() => ({}));
  if (!data.access_token) throw new Error('Kroger did not give an access token. Check the Kroger keys on the server.');
  const expires = (Number(data.expires_in) || 1800) * 1000;
  tokenCache = { value: data.access_token, expiresAt: Date.now() + expires };
  return tokenCache.value;
}

async function krogerGet(path) {
  const token = await getKrogerToken();
  let response;
  try {
    response = await fetch(`${KROGER_API}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error('Could not reach Kroger. Check the server connection and try again.');
  }
  if (response.status === 401) {
    tokenCache = { value: '', expiresAt: 0 };
    throw new Error('Kroger refused the request. Check the Kroger keys on the server.');
  }
  if (!response.ok) throw new Error('Kroger could not answer the request. Try again later.');
  return response.json().catch(() => ({}));
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function mapKrogerLocation(raw, fallbackZip = '') {
  const locationId = String(raw?.locationId || '').trim();
  if (!locationId) return null;
  const name = String(raw?.name || raw?.chain || 'Store').trim();
  const address = raw?.address || {};
  return {
    locationId,
    name,
    chain: String(raw?.chain || '').trim(),
    address: [address.addressLine1, address.city, address.state].filter(Boolean).join(', '),
    zipCode: String(address.zipCode || fallbackZip || '').slice(0, 5)
  };
}

export async function searchKrogerLocations(zipCode) {
  const data = await krogerGet(`/locations?filter.zipCode.near=${encodeURIComponent(zipCode)}&filter.limit=12`);
  return (Array.isArray(data.data) ? data.data : [])
    .map((item) => mapKrogerLocation(item, zipCode))
    .filter(Boolean);
}

export function mapKrogerProduct(raw) {
  const item = Array.isArray(raw?.items) ? raw.items[0] : null;
  const name = String(raw?.description || raw?.brand || '').trim().slice(0, 140);
  if (!name) return null;
  const productId = String(raw?.productId || raw?.upc || '').trim().slice(0, 80);
  if (!productId) return null;
  const price = item?.price || null;
  const regular = numberOrNull(price?.regular);
  const promo = numberOrNull(price?.promo);
  const value = promo !== null && promo > 0 ? promo : regular;
  return {
    id: productId,
    productId,
    name,
    brand: String(raw?.brand || '').trim().slice(0, 60),
    size: String(item?.size || '').trim().slice(0, 40),
    price: value,
    source: 'kroger',
    updatedAt: new Date().toISOString()
  };
}

export async function searchKrogerProducts(locationId, term = '') {
  const query = new URLSearchParams({ 'filter.locationId': locationId, 'filter.limit': '15' });
  if (term) query.set('filter.term', term);
  const data = await krogerGet(`/products?${query.toString()}`);
  return (Array.isArray(data.data) ? data.data : []).map(mapKrogerProduct).filter(Boolean);
}

/* ------------------------------ Catalog match ----------------------------- */

export function productWords(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word && !STOP_WORDS.has(word))
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));
}

// Picks the store product that best fits an ingredient name. Returns null when nothing fits.
export function matchCatalogProduct(name, products = []) {
  const wanted = productWords(name);
  if (!wanted.length) return null;
  let best = null;
  for (const product of products) {
    const words = productWords(product.name);
    if (!words.length) continue;
    const hasAll = wanted.every((word) => words.some((other) => other === word || other.startsWith(word) || word.startsWith(other)));
    if (!hasAll) continue;
    const exact = words.length === wanted.length;
    const priced = Number.isFinite(Number(product.price)) && Number(product.price) >= 0;
    const score = (exact ? 1000 : 0) - words.length * 10 - (priced ? 0 : 50);
    if (!best || score > best.score) best = { product, score };
  }
  return best?.product || null;
}
