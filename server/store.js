import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInitialDb } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = process.env.DATA_FILE || path.join(here, 'data', 'db.json');

export const dataDir = path.dirname(dataFile);
export const uploadsDir = path.join(dataDir, 'uploads');

let db = null;

export function getDataFile() {
  return dataFile;
}

export function getUploadsDir() {
  fs.mkdirSync(uploadsDir, { recursive: true });
  return uploadsDir;
}

export function emptyKitchen() {
  return {
    recipes: [],
    cookbooks: [],
    shopping: [],
    mealPlan: [],
    pantry: [],
    planShares: [],
    favoriteSites: [],
    favoriteCookbooks: [],
    settings: {
      units: 'original',
      reader: 'auto',
      readerUrl: '',
      zipCode: '',
      activeStoreId: '',
      stores: []
    }
  };
}

export function normalizeFavoriteSite(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const site = String(entry.site || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0];
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site) || site.length > 120) return null;
  const now = new Date().toISOString();
  const addedAt = typeof entry.addedAt === 'string' && !Number.isNaN(Date.parse(entry.addedAt)) ? entry.addedAt : now;
  const lastVisitAt = typeof entry.lastVisitAt === 'string' && !Number.isNaN(Date.parse(entry.lastVisitAt)) ? entry.lastVisitAt : addedAt;
  const result = { site, addedAt, lastVisitAt };
  // Page links seen at the last "Mark as seen" press. They help spot new recipes on sites without lastmod dates.
  if (Array.isArray(entry.knownUrls)) {
    result.knownUrls = entry.knownUrls
      .filter((url) => typeof url === 'string' && /^https?:\/\//i.test(url))
      .slice(0, 4000);
  }
  return result;
}

export function normalizeFavoriteCookbook(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const id = String(entry.id || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{2,60}$/.test(id)) return null;
  const now = new Date().toISOString();
  const addedAt = typeof entry.addedAt === 'string' && !Number.isNaN(Date.parse(entry.addedAt)) ? entry.addedAt : now;
  const lastVisitAt = typeof entry.lastVisitAt === 'string' && !Number.isNaN(Date.parse(entry.lastVisitAt)) ? entry.lastVisitAt : addedAt;
  const result = { id, addedAt, lastVisitAt };
  // Recipe links seen at the last "Mark as seen" press, so new recipes can be spotted.
  if (Array.isArray(entry.knownUrls)) {
    result.knownUrls = entry.knownUrls
      .filter((url) => typeof url === 'string' && /^https?:\/\//i.test(url))
      .slice(0, 400);
  }
  return result;
}

const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

export function normalizeStoreProduct(product) {
  if (!product || typeof product !== 'object') return null;
  const name = String(product.name || '').trim().slice(0, 140);
  if (!name) return null;
  const id = String(product.id || product.productId || '').trim().slice(0, 80);
  if (!id) return null;
  return {
    id,
    productId: String(product.productId || '').trim().slice(0, 80),
    name,
    brand: String(product.brand || '').trim().slice(0, 60),
    size: String(product.size || '').trim().slice(0, 40),
    price: normalizePrice(product.price),
    source: product.source === 'kroger' ? 'kroger' : 'manual',
    updatedAt: typeof product.updatedAt === 'string' ? product.updatedAt : new Date().toISOString()
  };
}

export function normalizeStore(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const id = String(entry.id || '').trim().slice(0, 90);
  const name = String(entry.name || '').trim().slice(0, 80);
  if (!id || !name) return null;
  const zip = String(entry.zipCode || '').trim().slice(0, 10);
  const now = new Date().toISOString();
  return {
    id,
    name,
    chain: String(entry.chain || '').trim().slice(0, 40),
    zipCode: ZIP_PATTERN.test(zip) ? zip.slice(0, 5) : '',
    locationId: String(entry.locationId || '').trim().slice(0, 40),
    address: String(entry.address || '').trim().slice(0, 160),
    products: (Array.isArray(entry.products) ? entry.products : [])
      .map(normalizeStoreProduct)
      .filter(Boolean)
      .slice(0, 500),
    createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : now,
    updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : now
  };
}

export function normalizeSettings(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const reader = ['auto', 'off', 'custom'].includes(raw.reader) ? raw.reader : 'auto';
  let readerUrl = typeof raw.readerUrl === 'string' ? raw.readerUrl.trim().slice(0, 500) : '';
  let readerUrlOk = false;
  if (readerUrl.includes('{url}')) {
    try {
      const sample = new URL(readerUrl.replace('{url}', encodeURIComponent('https://example.com')));
      readerUrlOk = ['http:', 'https:'].includes(sample.protocol);
    } catch {
      readerUrlOk = false;
    }
  }
  if (!readerUrlOk) readerUrl = '';
  const readerMode = reader === 'custom' && !readerUrl ? 'auto' : reader;
  const zipRaw = String(raw.zipCode || '').trim().slice(0, 10);
  const stores = (Array.isArray(raw.stores) ? raw.stores : [])
    .map(normalizeStore)
    .filter(Boolean)
    .filter((store, index, arr) => arr.findIndex((other) => other.id === store.id) === index);
  const wantedActive = typeof raw.activeStoreId === 'string' ? raw.activeStoreId : '';
  return {
    units: raw.units === 'metric' ? 'metric' : 'original',
    reader: readerMode,
    readerUrl: readerMode === 'custom' ? readerUrl : '',
    zipCode: ZIP_PATTERN.test(zipRaw) ? zipRaw.slice(0, 5) : '',
    activeStoreId: stores.some((store) => store.id === wantedActive) ? wantedActive : stores[0]?.id || '',
    stores
  };
}

function normalizePrice(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export function normalizeRecipe(recipe) {
  if (!recipe || typeof recipe !== 'object') return recipe;
  return {
    ...recipe,
    notes: typeof recipe.notes === 'string' ? recipe.notes : '',
    private: Boolean(recipe.private),
    cookCount: Number.isFinite(Number(recipe.cookCount)) ? Math.max(0, Math.round(Number(recipe.cookCount))) : 0,
    lastCookedAt: typeof recipe.lastCookedAt === 'string' ? recipe.lastCookedAt : null,
    history: Array.isArray(recipe.history) ? recipe.history : []
  };
}

export function normalizeCookbook(cookbook) {
  if (!cookbook || typeof cookbook !== 'object') return cookbook;
  return {
    ...cookbook,
    recipeIds: Array.isArray(cookbook.recipeIds) ? cookbook.recipeIds : [],
    shareToken: typeof cookbook.shareToken === 'string' && cookbook.shareToken ? cookbook.shareToken : null
  };
}

export function normalizeShoppingItem(item) {
  if (!item || typeof item !== 'object') return item;
  return {
    ...item,
    price: normalizePrice(item.price)
  };
}

export function normalizeMealEntry(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  const leftover = Math.round(Number(entry.leftoverServings));
  return {
    ...entry,
    cookedAt: typeof entry.cookedAt === 'string' ? entry.cookedAt : null,
    leftoverServings: Number.isFinite(leftover) ? Math.min(500, Math.max(0, leftover)) : 0
  };
}

export function normalizePlanShare(share) {
  if (!share || typeof share !== 'object') return null;
  if (typeof share.token !== 'string' || !/^[A-Za-z0-9_-]{6,60}$/.test(share.token)) return null;
  if (typeof share.start !== 'string' || typeof share.end !== 'string') return null;
  return {
    id: typeof share.id === 'string' && share.id ? share.id : share.token,
    token: share.token,
    start: share.start,
    end: share.end,
    createdAt: typeof share.createdAt === 'string' ? share.createdAt : new Date().toISOString()
  };
}

export function normalizeKitchen(input) {
  const raw = input && typeof input === 'object' ? input : {};
  return {
    recipes: Array.isArray(raw.recipes) ? raw.recipes.map(normalizeRecipe) : [],
    cookbooks: Array.isArray(raw.cookbooks) ? raw.cookbooks.map(normalizeCookbook) : [],
    shopping: Array.isArray(raw.shopping) ? raw.shopping.map(normalizeShoppingItem) : [],
    mealPlan: Array.isArray(raw.mealPlan) ? raw.mealPlan.map(normalizeMealEntry) : [],
    pantry: Array.isArray(raw.pantry) ? raw.pantry : [],
    planShares: Array.isArray(raw.planShares) ? raw.planShares.map(normalizePlanShare).filter(Boolean) : [],
    favoriteSites: Array.isArray(raw.favoriteSites)
      ? raw.favoriteSites.map(normalizeFavoriteSite).filter(Boolean).filter((item, index, arr) => arr.findIndex((other) => other.site === item.site) === index)
      : [],
    favoriteCookbooks: Array.isArray(raw.favoriteCookbooks)
      ? raw.favoriteCookbooks.map(normalizeFavoriteCookbook).filter(Boolean).filter((item, index, arr) => arr.findIndex((other) => other.id === item.id) === index)
      : [],
    settings: normalizeSettings(raw.settings)
  };
}

export function initialKitchen() {
  return normalizeKitchen(createInitialDb());
}

export function initStore() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  if (fs.existsSync(dataFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      if (parsed && Array.isArray(parsed.users) && parsed.kitchens && typeof parsed.kitchens === 'object') {
        db = { users: parsed.users, sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [], kitchens: {} };
        for (const [userId, kitchen] of Object.entries(parsed.kitchens)) {
          db.kitchens[userId] = normalizeKitchen(kitchen);
        }
        // Older accounts have no role. The first account becomes the admin so one person can manage people.
        let rolesChanged = false;
        for (const user of db.users) {
          if (user.role !== 'admin' && user.role !== 'user') {
            user.role = 'user';
            rolesChanged = true;
          }
        }
        if (db.users.length && !db.users.some((user) => user.role === 'admin')) {
          db.users[0].role = 'admin';
          rolesChanged = true;
        }
        if (rolesChanged) saveStore();
      } else {
        // Older single-kitchen data cannot be assigned to a private account. Start with clean accounts instead.
        db = { users: [], sessions: [], kitchens: {} };
        saveStore();
      }
    } catch (error) {
      console.error('Could not read the saved data file, starting with empty accounts.', error.message);
      db = { users: [], sessions: [], kitchens: {} };
      saveStore();
    }
  } else {
    db = { users: [], sessions: [], kitchens: {} };
    saveStore();
  }
  return db;
}

export function getDb() {
  if (!db) initStore();
  return db;
}

export function saveStore() {
  if (!db) return;
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = `${dataFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, dataFile);
}
