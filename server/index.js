import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  getDb,
  initStore,
  saveStore,
  getDataFile,
  getUploadsDir,
  uploadsDir,
  normalizeKitchen,
  normalizeFavoriteSite,
  normalizeFavoriteCookbook,
  normalizeSettings,
  normalizeStoreProduct,
  initialKitchen
} from './store.js';
import { catalogRecipes, catalogCollections, cloneCatalogRecipe, DEFAULT_IMAGES } from './seed.js';
import { canonicalUnit, classifyCategory, convertUnitAmount, unitScale } from './parsers.js';
import {
  krogerConfigured,
  searchKrogerLocations,
  searchKrogerProducts,
  matchCatalogProduct,
  productWords
} from './storePrices.js';
import {
  RECIPE_CATEGORIES,
  CATEGORY_LABELS,
  DIFFICULTIES,
  MAX_TIME_OPTIONS,
  searchRecipes,
  matchedIngredients,
  suggestionsFor,
  normalizeText,
  singularize
} from '../shared/recipeSearch.js';
import { importFromUrl, importFromVideo, importFromPaste, importFromPhoto, importFromPdf, ImportError } from './importer.js';
import { findWebRecipes, siteSitemap, WebSearchError } from './websearch.js';
import {
  listPublishedCookbooks,
  getPublishedCookbook,
  getPublishedCookbookPool,
  refreshPublishedCookbook,
  getPublishedRecipe,
  publishedPoolFor,
  pickPublishedRecipe,
  publishedHealthSnapshot,
  summarizeFollows,
  searchPublishedCookbooks,
  checkPublishedHealth,
  publishedUrlKey,
  PUBLISHED_TAGS,
  PublishedError
} from './publishedCookbooks.js';
import { transcribeSamples } from './transcribe.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  getUserFromRequest,
  getSessionId,
  setSessionCookie,
  clearSessionCookie,
  deleteSession,
  deleteOtherSessions,
  deleteUserSessions,
  pruneSessions,
  hashRecoveryCode,
  generateRecoveryCode,
  generateBackupCodes,
  codesMatch,
  generateTotpSecret,
  verifyTotp,
  otpauthUrl
} from './auth.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const distDir = path.join(root, 'dist');
const port = Number(process.env.PORT || 3000);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const roundAmount = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

initStore();
const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');
app.use(express.json({ limit: '25mb' }));

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function cleanString(value, max = 200) {
  return String(value ?? '').replace(/\u0000/g, '').trim().slice(0, max);
}

const MEALS = ['breakfast', 'lunch', 'dinner'];
const SAFE_ID = /^[A-Za-z0-9_-]{3,90}$/;
const UPLOAD_NAME = /^[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i;

function isValidDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isIsoDateString(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 40) return false;
  return !Number.isNaN(Date.parse(value));
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role === 'admin' ? 'admin' : 'user', twoFactorEnabled: Boolean(user.twoFactorEnabled) };
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return next(new ApiError(403, 'Only an admin can manage people.'));
  }
  return next();
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanEmail(raw) {
  const email = cleanString(raw, 200).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new ApiError(400, 'Enter a valid email address.');
  return email;
}

function checkPassword(password) {
  if (password.length < 8) throw new ApiError(400, 'Use a password with at least 8 characters.');
  if (password.length > 200) throw new ApiError(400, 'That password is too long.');
}

function publicRecipe(recipe) {
  const { userRating, shareToken, catalogId, notes, history, cookCount, lastCookedAt, ...rest } = recipe;
  return { ...rest, ingredients: withoutIngredientProducts(rest.ingredients) };
}

// Store picks and their prices stay with the owner, so shared links leave them out.
function withoutIngredientProducts(ingredients) {
  if (!Array.isArray(ingredients)) return ingredients;
  return ingredients.map((ingredient) => {
    if (!ingredient || typeof ingredient !== 'object') return ingredient;
    const { product, ...rest } = ingredient;
    return rest;
  });
}

function collectShareTokens(db, excludeUserId = null) {
  const tokens = new Set();
  for (const [userId, kitchen] of Object.entries(db.kitchens)) {
    if (userId === excludeUserId) continue;
    for (const recipe of kitchen.recipes) if (recipe.shareToken) tokens.add(recipe.shareToken);
    for (const cookbook of kitchen.cookbooks) if (cookbook.shareToken) tokens.add(cookbook.shareToken);
    for (const share of kitchen.planShares || []) if (share.token) tokens.add(share.token);
  }
  return tokens;
}

function parsePrice(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new ApiError(400, 'Enter a price of zero or more, or leave it empty.');
  if (n > 1000000) throw new ApiError(400, 'That price is too high. Use a smaller amount.');
  return roundAmount(n, 2);
}

function parseLeftoverServings(value, fallback = 0) {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 0 || n > 500) throw new ApiError(400, 'Choose between 0 and 500 leftover servings.');
  return n;
}

function addCookedHistory(recipe, note) {
  const now = new Date().toISOString();
  const entry = { id: newId('ck'), cookedAt: now, note: cleanString(note, 500) };
  recipe.history = [entry, ...(Array.isArray(recipe.history) ? recipe.history : [])].slice(0, 100);
  recipe.cookCount = (Number(recipe.cookCount) || 0) + 1;
  recipe.lastCookedAt = now;
  return entry;
}

function getKitchen(db, userId) {
  if (!db.kitchens[userId]) {
    db.kitchens[userId] = normalizeKitchen(initialKitchen());
  }
  return db.kitchens[userId];
}

function findRecipeOr404(kitchen, id) {
  const recipe = kitchen.recipes.find((r) => r.id === id);
  if (!recipe) throw new ApiError(404, 'Recipe not found.');
  return recipe;
}

function findCookbookOr404(kitchen, id) {
  const cookbook = kitchen.cookbooks.find((c) => c.id === id);
  if (!cookbook) throw new ApiError(404, 'Cookbook not found.');
  return cookbook;
}

// Recipes from other people's kitchens that are not marked private.
function sharedRecipesForViewer(db, viewerId, kitchen) {
  const out = [];
  for (const [ownerId, other] of Object.entries(db.kitchens)) {
    if (ownerId === viewerId) continue;
    const owner = db.users.find((user) => user.id === ownerId);
    for (const recipe of other.recipes) {
      if (recipe.private) continue;
      out.push({ recipe, ownerName: owner?.name || 'Another user' });
    }
  }
  return out;
}

function visibleRecipesMap(db, viewerId, kitchen) {
  const map = new Map();
  for (const recipe of kitchen.recipes) map.set(recipe.id, recipe);
  for (const { recipe } of sharedRecipesForViewer(db, viewerId, kitchen)) {
    if (!map.has(recipe.id)) map.set(recipe.id, recipe);
  }
  return map;
}

function visibleRecipeList(db, viewerId, kitchen) {
  return [...kitchen.recipes, ...sharedRecipesForViewer(db, viewerId, kitchen).map(({ recipe }) => recipe)];
}

// A recipe the viewer can read: their own, or a shared recipe from someone else.
function findVisibleRecipeOr404(db, viewerId, kitchen, id) {
  const own = kitchen.recipes.find((recipe) => recipe.id === id);
  if (own) return { recipe: own, owned: true };
  const shared = sharedRecipesForViewer(db, viewerId, kitchen).find(({ recipe }) => recipe.id === id);
  if (shared) return { recipe: shared.recipe, owned: false };
  throw new ApiError(404, 'Recipe not found.');
}

// A recipe the viewer owns. Shared recipes stay read-only for everyone else.
function findOwnRecipeOr404(db, req, id) {
  const recipe = req.kitchen.recipes.find((item) => item.id === id);
  if (recipe) return recipe;
  const shared = sharedRecipesForViewer(db, req.user.id, req.kitchen).some(({ recipe: item }) => item.id === id);
  if (shared) throw new ApiError(403, 'This recipe belongs to someone else. Only the owner can change it.');
  throw new ApiError(404, 'Recipe not found.');
}

function cleanupRecipeReferences(db, recipeId) {
  for (const kitchen of Object.values(db.kitchens)) {
    for (const cookbook of kitchen.cookbooks) {
      if (cookbook.recipeIds.includes(recipeId)) {
        cookbook.recipeIds = cookbook.recipeIds.filter((id) => id !== recipeId);
      }
    }
    kitchen.mealPlan = kitchen.mealPlan.filter((entry) => entry.recipeId !== recipeId);
  }
}

function sharedRecipeForViewer(recipe, ownerName) {
  const { shareToken, notes, history, userRating, cookCount, lastCookedAt, ...rest } = recipe;
  return {
    ...rest,
    ingredients: withoutIngredientProducts(rest.ingredients),
    readOnly: true,
    sharedBy: ownerName
  };
}

// Rough cost estimate in US dollars from a built-in recipe draft. Optional on other recipes.
function cleanEstimatedCost(value) {
  if (!value || typeof value !== 'object') return null;
  const total = Number(value.total);
  const perServing = Number(value.perServing);
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(perServing) || perServing < 0) return null;
  return { currency: 'USD', total: roundAmount(total, 2), perServing: roundAmount(perServing, 2) };
}

const ZIP_CODE_PATTERN = /^\d{5}(-\d{4})?$/;

function cleanZip(value) {
  const zip = cleanString(value, 10);
  if (!zip) return '';
  if (!ZIP_CODE_PATTERN.test(zip)) throw new ApiError(400, 'Enter a 5-digit ZIP code, like 45140.');
  return zip.slice(0, 5);
}

// The store product an ingredient points to. It tells the shopper exactly what to buy.
function cleanIngredientProduct(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const storeId = cleanString(raw.storeId, 90);
  const name = cleanString(raw.name, 140);
  if (!storeId || !name) return null;
  let price = null;
  if (raw.price !== '' && raw.price !== null && raw.price !== undefined) {
    const n = Number(raw.price);
    if (Number.isFinite(n) && n >= 0) price = roundAmount(n, 2);
  }
  return {
    storeId,
    storeName: cleanString(raw.storeName, 80),
    productId: cleanString(raw.productId, 90),
    name,
    brand: cleanString(raw.brand, 60),
    size: cleanString(raw.size, 40),
    price
  };
}

function publicStore(store) {
  return {
    id: store.id,
    name: store.name,
    chain: store.chain || '',
    zipCode: store.zipCode || '',
    locationId: store.locationId || '',
    address: store.address || '',
    productCount: Array.isArray(store.products) ? store.products.length : 0
  };
}

// Settings as the browser sees them: store catalogs stay on the server.
function clientSettings(settings) {
  const current = normalizeSettings(settings);
  return { ...current, stores: current.stores.map(publicStore) };
}

function productPrice(product) {
  if (!product) return null;
  const n = Number(product.price);
  return Number.isFinite(n) && n >= 0 ? roundAmount(n, 2) : null;
}

function storeProductRef(store, product) {
  if (!store || !product) return null;
  return {
    storeId: store.id,
    storeName: store.name,
    productId: String(product.productId || product.id || ''),
    name: product.name,
    brand: product.brand || '',
    size: product.size || '',
    price: productPrice(product)
  };
}

function activeStoreFor(kitchen) {
  const settings = kitchen.settings || {};
  return (settings.stores || []).find((store) => store.id === settings.activeStoreId) || null;
}

function findProductFor(kitchen, name) {
  const store = activeStoreFor(kitchen);
  if (!store) return null;
  const product = matchCatalogProduct(name, store.products || []);
  return product ? { store, product } : null;
}

// The linked store product first. Otherwise the best name match in the active store.
function refForIngredient(kitchen, ingredient) {
  const linked = cleanIngredientProduct(ingredient.product);
  if (linked) {
    const store = (kitchen.settings?.stores || []).find((entry) => entry.id === linked.storeId) || {
      id: linked.storeId,
      name: linked.storeName || 'Store',
      products: []
    };
    const product = (store.products || []).find(
      (entry) => entry.id === linked.productId || (entry.productId && entry.productId === linked.productId)
    );
    if (product) return { store, product };
    // The product left the store catalog. Keep the link the recipe saved.
    return {
      store,
      product: { id: linked.productId, productId: linked.productId, name: linked.name, brand: linked.brand, size: linked.size, price: linked.price }
    };
  }
  return findProductFor(kitchen, ingredient.name);
}

function mergeCatalogProducts(store, products) {
  store.products = Array.isArray(store.products) ? store.products : [];
  let added = 0;
  for (const raw of products) {
    const incoming = normalizeStoreProduct(raw);
    if (!incoming) continue;
    const index = store.products.findIndex(
      (entry) => entry.id === incoming.id || (incoming.productId && entry.productId === incoming.productId)
    );
    if (index >= 0) store.products[index] = { ...store.products[index], ...incoming };
    else {
      store.products.unshift(incoming);
      added += 1;
    }
  }
  if (store.products.length > 500) {
    store.products = [...store.products]
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .slice(0, 500);
  }
  return added;
}

function filterCatalogProducts(products, query) {
  const words = productWords(query);
  if (!words.length) return products.slice(0, 40);
  return products
    .filter((product) => {
      const have = productWords(product.name);
      return words.every((word) => have.some((other) => other === word || other.startsWith(word)));
    })
    .slice(0, 40);
}

function sanitizeRecipePayload(body, existing = null) {
  const title = cleanString(body.title, 160);
  if (!title) throw new ApiError(400, 'Give the recipe a title.');

  const category = RECIPE_CATEGORIES.includes(body.category)
    ? body.category
    : classifyCategory(`${title} ${body.description || ''}`);

  const rawIngredients = Array.isArray(body.ingredients) ? body.ingredients : [];
  const ingredients = rawIngredients
    .map((item) => {
      const name = cleanString(item?.name, 120).toLowerCase();
      let amount = item?.amount;
      if (amount === '' || amount === null || amount === undefined) amount = null;
      else {
        amount = Number(amount);
        if (!Number.isFinite(amount) || amount <= 0) amount = null;
        else amount = roundAmount(amount, 3);
      }
      const cleaned = {
        amount,
        unit: cleanString(item?.unit, 24).toLowerCase(),
        name,
        note: cleanString(item?.note, 160)
      };
      const product = cleanIngredientProduct(item?.product);
      if (product) cleaned.product = product;
      return cleaned;
    })
    .filter((item) => item.name);
  if (!ingredients.length) throw new ApiError(400, 'Add at least one ingredient.');
  if (ingredients.length > 120) throw new ApiError(400, 'Too many ingredients. Keep it under 120 lines.');

  const steps = (Array.isArray(body.steps) ? body.steps : [])
    .map((step) => cleanString(typeof step === 'string' ? step : step?.text, 2500))
    .filter(Boolean);
  if (!steps.length) throw new ApiError(400, 'Add at least one method step.');
  if (steps.length > 80) throw new ApiError(400, 'Too many steps. Keep it under 80 steps.');

  const equipment = (Array.isArray(body.equipment) ? body.equipment : String(body.equipment || '').split('\n'))
    .map((item) => cleanString(item, 80))
    .filter(Boolean)
    .filter((item, index, arr) => arr.findIndex((x) => x.toLowerCase() === item.toLowerCase()) === index)
    .slice(0, 30);

  const tags = (Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(','))
    .map((tag) => cleanString(tag, 28).toLowerCase())
    .filter(Boolean)
    .filter((tag, index, arr) => arr.indexOf(tag) === index)
    .slice(0, 8);

  const intInRange = (value, fallback, min, max) => {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  let image = cleanString(body.image, 2000);
  if (image && !/^(https?:\/\/|\/)/i.test(image)) image = '';
  if (!image) image = DEFAULT_IMAGES[category];

  const difficulty = ['Easy', 'Medium', 'Advanced'].includes(body.difficulty) ? body.difficulty : 'Easy';
  const now = new Date().toISOString();

  return {
    id: existing?.id || newId('r'),
    catalogId: existing?.catalogId || null,
    title,
    description: cleanString(body.description, 900) || 'A recipe from your kitchen.',
    category,
    image,
    prepTime: intInRange(body.prepTime, 10, 0, 1440),
    cookTime: intInRange(body.cookTime, 20, 0, 1440),
    baseServings: intInRange(body.baseServings, 4, 1, 100),
    difficulty,
    ingredients,
    steps,
    equipment,
    tags,
    estimatedCost: cleanEstimatedCost(body.estimatedCost !== undefined ? body.estimatedCost : existing?.estimatedCost),
    sourceType: cleanString(body.sourceType, 20) || existing?.sourceType || 'manual',
    sourceName: cleanString(body.sourceName, 120) || existing?.sourceName || 'Your kitchen',
    sourceUrl: cleanString(body.sourceUrl, 2000) || existing?.sourceUrl || '',
    ratingSum: existing?.ratingSum ?? 0,
    ratingCount: existing?.ratingCount ?? 0,
    userRating: existing?.userRating ?? 0,
    shareToken: existing?.shareToken ?? null,
    notes: existing?.notes || '',
    private: body.private === undefined ? Boolean(existing?.private) : Boolean(body.private),
    cookCount: existing?.cookCount || 0,
    lastCookedAt: existing?.lastCookedAt || null,
    history: existing?.history || [],
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function sanitizeCookbookPayload(body, existing = null, validRecipeIds = null) {
  const title = cleanString(body.title, 80);
  if (!title) throw new ApiError(400, 'Give the cookbook a name.');
  let accent = cleanString(body.accent, 20).toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(accent)) accent = existing?.accent || '#c65f3c';
  const current = Array.isArray(existing?.recipeIds) ? existing.recipeIds : [];
  const recipeIds = Array.isArray(body.recipeIds)
    ? [...new Set(body.recipeIds.filter((id) => !validRecipeIds || validRecipeIds.has(id)))]
    : current.filter((id) => !validRecipeIds || validRecipeIds.has(id));
  return {
    id: existing?.id || newId('cb'),
    title,
    description: cleanString(body.description, 400) || 'A collection of recipes worth cooking again.',
    accent,
    recipeIds,
    shareToken: existing?.shareToken ?? null,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/* --------------------------------- Public -------------------------------- */

app.get('/api/health', (req, res) => {
  const db = getDb();
  res.json({ ok: true, dataFile: path.basename(getDataFile()), accounts: db.users.length });
});

/* ---------------------------------- Auth ---------------------------------- */

app.get('/api/auth/me', (req, res) => {
  const db = getDb();
  const user = getUserFromRequest(req, db);
  res.json({ user: user ? publicUser(user) : null });
});

app.post('/api/auth/signup', (req, res) => {
  const name = cleanString(req.body?.name, 60);
  const email = cleanEmail(req.body?.email);
  const password = String(req.body?.password || '');
  const confirmEmail = cleanString(req.body?.confirmEmail, 200).toLowerCase();

  if (name.length < 2) throw new ApiError(400, 'Tell us your name so we can greet you.');
  if (confirmEmail && confirmEmail !== email) {
    throw new ApiError(400, 'The two email addresses do not match.');
  }
  checkPassword(password);

  const db = getDb();
  if (db.users.length > 0) {
    throw new ApiError(403, 'Ask an admin to create your account.');
  }
  if (db.users.some((user) => user.email === email)) {
    throw new ApiError(409, 'An account already uses this email. Log in instead.');
  }

  const { salt, hash } = hashPassword(password);
  const recoveryCode = generateRecoveryCode();
  const user = {
    id: newId('u'),
    name,
    email,
    role: 'admin',
    passwordSalt: salt,
    passwordHash: hash,
    recoveryHash: hashRecoveryCode(recoveryCode),
    twoFactorEnabled: false,
    twoFactorSecret: null,
    twoFactorPending: null,
    backupCodes: [],
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  db.kitchens[user.id] = initialKitchen();
  const token = createSession(db, user.id, req);
  saveStore();
  setSessionCookie(req, res, token);
  res.status(201).json({ user: publicUser(user), recoveryCode });
});

app.post('/api/auth/reset', (req, res) => {
  const email = cleanString(req.body?.email, 200).toLowerCase();
  const recoveryCode = String(req.body?.recoveryCode || '');
  const newPassword = String(req.body?.newPassword || '');
  const db = getDb();
  const user = db.users.find((item) => item.email === email);
  if (!user || !recoveryCode.trim() || !codesMatch(recoveryCode, user.recoveryHash)) {
    throw new ApiError(401, 'That email and recovery code do not match.');
  }
  checkPassword(newPassword);
  const { salt, hash } = hashPassword(newPassword);
  const nextRecoveryCode = generateRecoveryCode();
  user.passwordSalt = salt;
  user.passwordHash = hash;
  user.recoveryHash = hashRecoveryCode(nextRecoveryCode);
  deleteUserSessions(db, user.id);
  saveStore();
  res.json({ ok: true, recoveryCode: nextRecoveryCode });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanString(req.body?.email, 200).toLowerCase();
  const password = String(req.body?.password || '');
  const db = getDb();
  const user = db.users.find((item) => item.email === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    throw new ApiError(401, 'Email or password is not correct.');
  }
  if (user.twoFactorEnabled) {
    const code = cleanString(req.body?.code, 30);
    if (!code) {
      return res.json({ twoFactorRequired: true });
    }
    let ok = verifyTotp(user.twoFactorSecret, code);
    if (!ok) {
      const backupCodes = Array.isArray(user.backupCodes) ? user.backupCodes : [];
      const index = backupCodes.findIndex((item) => codesMatch(code, item));
      if (index >= 0) {
        backupCodes.splice(index, 1);
        user.backupCodes = backupCodes;
        ok = true;
      }
    }
    if (!ok) {
      throw new ApiError(401, 'That sign-in code is not correct. Try the next code from your app.');
    }
  }
  pruneSessions(db);
  const token = createSession(db, user.id, req);
  saveStore();
  setSessionCookie(req, res, token);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const db = getDb();
  deleteSession(db, req);
  saveStore();
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

/* ------------------------------ Public share ------------------------------ */

app.get('/api/share/:token', (req, res) => {
  const db = getDb();
  for (const kitchen of Object.values(db.kitchens)) {
    const recipe = kitchen.recipes.find((r) => r.shareToken && r.shareToken === req.params.token);
    if (!recipe) continue;
    const cookbooks = kitchen.cookbooks.filter((c) => c.recipeIds.includes(recipe.id)).map((c) => c.title);
    return res.json({ recipe: publicRecipe(recipe), cookbooks });
  }
  throw new ApiError(404, 'This shared recipe link is no longer available.');
});

app.get('/api/share/cookbook/:token', (req, res) => {
  const db = getDb();
  for (const [ownerId, kitchen] of Object.entries(db.kitchens)) {
    const cookbook = kitchen.cookbooks.find((c) => c.shareToken && c.shareToken === req.params.token);
    if (!cookbook) continue;
    const visible = visibleRecipesMap(db, ownerId, kitchen);
    const recipes = cookbook.recipeIds
      .map((id) => visible.get(id))
      .filter(Boolean)
      .map(publicRecipe);
    return res.json({
      cookbook: {
        title: cookbook.title,
        description: cookbook.description,
        accent: cookbook.accent,
        createdAt: cookbook.createdAt,
        recipeCount: recipes.length
      },
      recipes
    });
  }
  throw new ApiError(404, 'This shared cookbook link is no longer available.');
});

app.get('/api/share/plan/:token', (req, res) => {
  const db = getDb();
  for (const [ownerId, kitchen] of Object.entries(db.kitchens)) {
    const share = (kitchen.planShares || []).find((s) => s.token === req.params.token);
    if (!share) continue;
    const visible = visibleRecipesMap(db, ownerId, kitchen);
    const entries = kitchen.mealPlan
      .filter((entry) => entry.date >= share.start && entry.date <= share.end)
      .sort((a, b) => a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal))
      .map((entry) => {
        const recipe = visible.get(entry.recipeId);
        if (!recipe) return null;
        return { date: entry.date, meal: entry.meal, servings: entry.servings, recipe: publicRecipe(recipe) };
      })
      .filter(Boolean);
    return res.json({ plan: { start: share.start, end: share.end, createdAt: share.createdAt }, entries });
  }
  throw new ApiError(404, 'This shared meal plan link is no longer available.');
});

/* ------------------------------- Auth guard ------------------------------- */

app.use('/api', (req, res, next) => {
  try {
    const db = getDb();
    const user = getUserFromRequest(req, db);
    if (!user) throw new ApiError(401, 'Please log in to open your kitchen.');
    req.user = user;
    req.kitchen = getKitchen(db, user.id);
    req.sessionId = getSessionId(req);
    next();
  } catch (error) {
    next(error);
  }
});

/* ---------------------------------- State --------------------------------- */

function stateFor(req) {
  const kitchen = req.kitchen;
  const db = getDb();
  const own = kitchen.recipes.map((recipe) => ({ ...recipe, readOnly: false, sharedBy: null }));
  const shared = sharedRecipesForViewer(db, req.user.id, kitchen).map(({ recipe, ownerName }) =>
    sharedRecipeForViewer(recipe, ownerName)
  );
  return {
    user: publicUser(req.user),
    recipes: [...own, ...shared],
    cookbooks: kitchen.cookbooks,
    shopping: kitchen.shopping,
    mealPlan: kitchen.mealPlan,
    pantry: kitchen.pantry,
    planShares: kitchen.planShares || [],
    // Seen page lists stay on the server; the browser only needs the site name and visit dates.
    favoriteSites: (kitchen.favoriteSites || []).map(({ site, addedAt, lastVisitAt }) => ({ site, addedAt, lastVisitAt })),
    favoriteCookbooks: (kitchen.favoriteCookbooks || []).map(({ id, addedAt, lastVisitAt }) => ({ id, addedAt, lastVisitAt })),
    settings: clientSettings(kitchen.settings),
    storeProvider: { configured: krogerConfigured(), name: 'Kroger' }
  };
}

/* --------------------------------- People --------------------------------- */

function cleanRole(raw, fallback = 'user') {
  return raw === 'admin' || raw === 'user' ? raw : fallback;
}

app.get('/api/users', requireAdmin, (req, res) => {
  const db = getDb();
  const users = db.users
    .map((user) => ({ ...publicUser(user), createdAt: user.createdAt || null, isSelf: user.id === req.user.id }))
    .sort((a, b) => Number(b.isSelf) - Number(a.isSelf) || String(a.createdAt).localeCompare(String(b.createdAt)));
  res.json({ users });
});

app.post('/api/users', requireAdmin, (req, res) => {
  const name = cleanString(req.body?.name, 60);
  const email = cleanEmail(req.body?.email);
  const password = String(req.body?.password || '');
  const role = cleanRole(req.body?.role);
  if (name.length < 2) throw new ApiError(400, 'Enter the person\u2019s name (at least 2 characters).');
  checkPassword(password);

  const db = getDb();
  if (db.users.some((user) => user.email === email)) {
    throw new ApiError(409, 'An account already uses this email.');
  }

  const { salt, hash } = hashPassword(password);
  const recoveryCode = generateRecoveryCode();
  const user = {
    id: newId('u'),
    name,
    email,
    role,
    passwordSalt: salt,
    passwordHash: hash,
    recoveryHash: hashRecoveryCode(recoveryCode),
    twoFactorEnabled: false,
    twoFactorSecret: null,
    twoFactorPending: null,
    backupCodes: [],
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  db.kitchens[user.id] = initialKitchen();
  saveStore();
  res.status(201).json({ user: publicUser(user), recoveryCode });
});

app.delete('/api/users/:id', requireAdmin, (req, res) => {
  const db = getDb();
  if (req.params.id === req.user.id) {
    throw new ApiError(400, 'You cannot remove your own account.');
  }
  const target = db.users.find((user) => user.id === req.params.id);
  if (!target) throw new ApiError(404, 'That person no longer has an account.');
  db.users = db.users.filter((user) => user.id !== target.id);
  for (const recipe of db.kitchens[target.id]?.recipes || []) cleanupRecipeReferences(db, recipe.id);
  delete db.kitchens[target.id];
  deleteUserSessions(db, target.id);
  saveStore();
  res.json({ ok: true });
});

/* ------------------------------ Account security -------------------------- */

app.get('/api/auth/sessions', (req, res) => {
  const db = getDb();
  pruneSessions(db);
  const sessions = (db.sessions || [])
    .filter((session) => session.userId === req.user.id)
    .map((session) => ({
      id: session.id,
      current: session.id === req.sessionId,
      createdAt: session.createdAt || null,
      lastSeenAt: session.lastSeenAt || session.createdAt || null,
      expiresAt: session.expiresAt,
      userAgent: session.userAgent || '',
      ip: session.ip || ''
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || String(b.lastSeenAt).localeCompare(String(a.lastSeenAt)));
  res.json({ sessions });
});

app.delete('/api/auth/sessions/:id', (req, res) => {
  const db = getDb();
  const session = (db.sessions || []).find((item) => item.id === req.params.id && item.userId === req.user.id);
  if (!session) throw new ApiError(404, 'That session is not active.');
  db.sessions = db.sessions.filter((item) => item.id !== session.id);
  const currentSignedOut = session.id === req.sessionId;
  if (currentSignedOut) clearSessionCookie(req, res);
  saveStore();
  res.json({ ok: true, currentSignedOut });
});

app.post('/api/auth/sessions/sign-out-others', (req, res) => {
  const db = getDb();
  const removed = deleteOtherSessions(db, req.user.id, req.sessionId);
  saveStore();
  res.json({ ok: true, removed });
});

app.post('/api/auth/recovery-code', (req, res) => {
  const password = String(req.body?.password || '');
  if (!verifyPassword(password, req.user.passwordSalt, req.user.passwordHash)) {
    throw new ApiError(401, 'That password is not correct.');
  }
  const recoveryCode = generateRecoveryCode();
  req.user.recoveryHash = hashRecoveryCode(recoveryCode);
  saveStore();
  res.json({ recoveryCode });
});

app.post('/api/auth/email', (req, res) => {
  const email = cleanEmail(req.body?.email);
  const password = String(req.body?.password || '');
  if (!verifyPassword(password, req.user.passwordSalt, req.user.passwordHash)) {
    throw new ApiError(401, 'That password is not correct.');
  }
  const db = getDb();
  if (db.users.some((user) => user.email === email && user.id !== req.user.id)) {
    throw new ApiError(409, 'An account already uses this email.');
  }
  req.user.email = email;
  saveStore();
  res.json({ user: publicUser(req.user) });
});

app.post('/api/auth/2fa/setup', (req, res) => {
  const secret = generateTotpSecret();
  req.user.twoFactorPending = secret;
  saveStore();
  res.json({ secret, otpauthUrl: otpauthUrl(secret, req.user.email) });
});

app.post('/api/auth/2fa/enable', (req, res) => {
  const code = cleanString(req.body?.code, 20);
  if (!req.user.twoFactorPending) throw new ApiError(400, 'Start the two-factor setup first.');
  if (!verifyTotp(req.user.twoFactorPending, code)) {
    throw new ApiError(400, 'That code is not correct. Check your authenticator app and try again.');
  }
  const backupCodes = generateBackupCodes();
  req.user.twoFactorSecret = req.user.twoFactorPending;
  req.user.twoFactorPending = null;
  req.user.twoFactorEnabled = true;
  req.user.backupCodes = backupCodes.map((item) => hashRecoveryCode(item));
  saveStore();
  res.json({ enabled: true, backupCodes });
});

app.post('/api/auth/2fa/disable', (req, res) => {
  const password = String(req.body?.password || '');
  const code = cleanString(req.body?.code, 30);
  if (!verifyPassword(password, req.user.passwordSalt, req.user.passwordHash)) {
    throw new ApiError(401, 'That password is not correct.');
  }
  let ok = verifyTotp(req.user.twoFactorSecret, code);
  if (!ok) {
    const backupCodes = Array.isArray(req.user.backupCodes) ? req.user.backupCodes : [];
    const index = backupCodes.findIndex((item) => codesMatch(code, item));
    if (index >= 0) {
      backupCodes.splice(index, 1);
      req.user.backupCodes = backupCodes;
      ok = true;
    }
  }
  if (!ok) throw new ApiError(401, 'That sign-in code is not correct.');
  req.user.twoFactorEnabled = false;
  req.user.twoFactorSecret = null;
  req.user.twoFactorPending = null;
  req.user.backupCodes = [];
  saveStore();
  res.json({ enabled: false });
});

app.get('/api/state', (req, res) => {
  res.json(stateFor(req));
});

/* --------------------------------- Recipes -------------------------------- */

app.post('/api/recipes', (req, res) => {
  const kitchen = req.kitchen;
  const recipe = sanitizeRecipePayload(req.body || {});
  kitchen.recipes.unshift(recipe);
  saveStore();
  res.status(201).json({ recipe });
});

app.put('/api/recipes/:id', (req, res) => {
  const kitchen = req.kitchen;
  const existing = findOwnRecipeOr404(getDb(), req, req.params.id);
  const recipe = sanitizeRecipePayload(req.body || {}, existing);
  recipe.shareToken = existing.shareToken;
  recipe.userRating = existing.userRating;
  recipe.ratingSum = existing.ratingSum;
  recipe.ratingCount = existing.ratingCount;
  recipe.notes = existing.notes || '';
  recipe.cookCount = existing.cookCount || 0;
  recipe.lastCookedAt = existing.lastCookedAt || null;
  recipe.history = existing.history || [];
  kitchen.recipes[kitchen.recipes.findIndex((r) => r.id === existing.id)] = recipe;
  saveStore();
  res.json({ recipe });
});

app.delete('/api/recipes/:id', (req, res) => {
  const kitchen = req.kitchen;
  const db = getDb();
  const existing = findOwnRecipeOr404(db, req, req.params.id);
  kitchen.recipes = kitchen.recipes.filter((r) => r.id !== existing.id);
  cleanupRecipeReferences(db, existing.id);
  saveStore();
  res.json({ ok: true });
});

app.patch('/api/recipes/:id/visibility', (req, res) => {
  const recipe = findOwnRecipeOr404(getDb(), req, req.params.id);
  if (typeof req.body?.private !== 'boolean') {
    throw new ApiError(400, 'Choose whether the recipe is private or shared.');
  }
  recipe.private = req.body.private;
  recipe.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ recipe });
});

app.post('/api/recipes/:id/rate', (req, res) => {
  const recipe = findOwnRecipeOr404(getDb(), req, req.params.id);
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(400, 'Choose a rating from 1 to 5 stars.');
  }
  if (recipe.userRating) {
    recipe.ratingSum = roundAmount(recipe.ratingSum + (rating - recipe.userRating), 2);
  } else {
    recipe.ratingCount += 1;
    recipe.ratingSum = roundAmount(recipe.ratingSum + rating, 2);
  }
  recipe.userRating = rating;
  recipe.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ recipe });
});

app.post('/api/recipes/:id/share', (req, res) => {
  const recipe = findOwnRecipeOr404(getDb(), req, req.params.id);
  if (!recipe.shareToken) {
    recipe.shareToken = crypto.randomBytes(9).toString('base64url');
    saveStore();
  }
  res.json({ token: recipe.shareToken, path: `/share/${recipe.shareToken}` });
});

app.put('/api/recipes/:id/notes', (req, res) => {
  const recipe = findOwnRecipeOr404(getDb(), req, req.params.id);
  recipe.notes = cleanString(req.body?.notes, 4000);
  saveStore();
  res.json({ recipe });
});

app.post('/api/recipes/:id/cooked', (req, res) => {
  const recipe = findOwnRecipeOr404(getDb(), req, req.params.id);
  let cookedAt = new Date().toISOString();
  if (req.body?.date && isValidDateKey(req.body.date)) {
    cookedAt = new Date(`${req.body.date}T12:00:00`).toISOString();
  }
  const entry = {
    id: newId('ck'),
    cookedAt,
    note: cleanString(req.body?.note, 500)
  };
  recipe.history = [entry, ...(Array.isArray(recipe.history) ? recipe.history : [])].slice(0, 100);
  recipe.cookCount = (Number(recipe.cookCount) || 0) + 1;
  recipe.lastCookedAt = new Date().toISOString();
  saveStore();
  res.status(201).json({ recipe, entry });
});

app.delete('/api/recipes/:id/history/:entryId', (req, res) => {
  const recipe = findOwnRecipeOr404(getDb(), req, req.params.id);
  recipe.history = (recipe.history || []).filter((entry) => entry.id !== req.params.entryId);
  saveStore();
  res.json({ recipe });
});

/* -------------------------------- Cookbooks ------------------------------- */

app.post('/api/cookbooks', (req, res) => {
  const kitchen = req.kitchen;
  const cookbook = sanitizeCookbookPayload(req.body || {}, null, new Set(visibleRecipesMap(getDb(), req.user.id, kitchen).keys()));
  kitchen.cookbooks.unshift(cookbook);
  saveStore();
  res.status(201).json({ cookbook });
});

app.put('/api/cookbooks/:id', (req, res) => {
  const kitchen = req.kitchen;
  const existing = findCookbookOr404(kitchen, req.params.id);
  const updated = sanitizeCookbookPayload(
    { ...req.body, recipeIds: req.body?.recipeIds ?? existing.recipeIds },
    existing,
    new Set(visibleRecipesMap(getDb(), req.user.id, kitchen).keys())
  );
  if (existing.copiedFrom) updated.copiedFrom = existing.copiedFrom;
  if (existing.publishedSource) updated.publishedSource = existing.publishedSource;
  kitchen.cookbooks[kitchen.cookbooks.findIndex((c) => c.id === existing.id)] = updated;
  saveStore();
  res.json({ cookbook: updated });
});

app.delete('/api/cookbooks/:id', (req, res) => {
  const kitchen = req.kitchen;
  const index = kitchen.cookbooks.findIndex((c) => c.id === req.params.id);
  if (index === -1) throw new ApiError(404, 'Cookbook not found.');
  kitchen.cookbooks.splice(index, 1);
  saveStore();
  res.json({ ok: true });
});

app.post('/api/cookbooks/:id/recipes', (req, res) => {
  const kitchen = req.kitchen;
  const cookbook = findCookbookOr404(kitchen, req.params.id);
  const { recipe } = findVisibleRecipeOr404(getDb(), req.user.id, kitchen, req.body?.recipeId);
  if (!cookbook.recipeIds.includes(recipe.id)) cookbook.recipeIds.push(recipe.id);
  cookbook.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ cookbook });
});

app.delete('/api/cookbooks/:id/recipes/:recipeId', (req, res) => {
  const kitchen = req.kitchen;
  const cookbook = findCookbookOr404(kitchen, req.params.id);
  cookbook.recipeIds = cookbook.recipeIds.filter((id) => id !== req.params.recipeId);
  cookbook.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ cookbook });
});

app.post('/api/cookbooks/:id/share', (req, res) => {
  const cookbook = findCookbookOr404(req.kitchen, req.params.id);
  if (!cookbook.shareToken) {
    const used = collectShareTokens(getDb(), req.user.id);
    let token = '';
    do {
      token = crypto.randomBytes(9).toString('base64url');
    } while (used.has(token));
    cookbook.shareToken = token;
    cookbook.updatedAt = new Date().toISOString();
    saveStore();
  }
  res.json({ token: cookbook.shareToken, path: `/share/cookbook/${cookbook.shareToken}` });
});

/* --------------------------- Cookbooks from others ------------------------ */

const STARTER_COOKBOOK_IDS = new Set(['cb-weeknight', 'cb-brunch', 'cb-lunch']);

// Other people's cookbooks that hold recipes everyone on this server can read.
function communityCookbooksForViewer(db, viewerId) {
  const out = [];
  for (const [ownerId, kitchen] of Object.entries(db.kitchens)) {
    if (ownerId === viewerId) continue;
    const owner = db.users.find((user) => user.id === ownerId);
    const visible = new Map(kitchen.recipes.filter((recipe) => !recipe.private).map((recipe) => [recipe.id, recipe]));
    for (const cookbook of kitchen.cookbooks) {
      // Starter shelves every new kitchen gets are skipped until that person changes them.
      if (STARTER_COOKBOOK_IDS.has(cookbook.id) && !cookbook.updatedAt) continue;
      const recipeIds = (cookbook.recipeIds || []).filter((id) => visible.has(id));
      if (!recipeIds.length) continue;
      out.push({
        id: cookbook.id,
        title: cookbook.title,
        description: cookbook.description,
        accent: cookbook.accent,
        recipeIds,
        recipeCount: recipeIds.length,
        ownerName: owner?.name || 'Another cook',
        updatedAt: cookbook.updatedAt || cookbook.createdAt || null
      });
    }
  }
  return out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

app.get('/api/community/cookbooks', (req, res) => {
  res.json({ cookbooks: communityCookbooksForViewer(getDb(), req.user.id) });
});

app.post('/api/community/cookbooks/:id/add', (req, res) => {
  const db = getDb();
  const kitchen = req.kitchen;
  const source = communityCookbooksForViewer(db, req.user.id).find((item) => item.id === req.params.id);
  if (!source) throw new ApiError(404, 'That cookbook is no longer shared. Refresh the page to see the current list.');
  const cookbook = sanitizeCookbookPayload(
    {
      title: source.title,
      description: source.description,
      accent: source.accent,
      recipeIds: source.recipeIds
    },
    null,
    new Set(visibleRecipesMap(db, req.user.id, kitchen).keys())
  );
  cookbook.copiedFrom = { ownerName: source.ownerName, cookbookId: source.id, addedAt: new Date().toISOString() };
  kitchen.cookbooks.unshift(cookbook);
  saveStore();
  res.status(201).json({ cookbook });
});

// Saves a shared recipe as your own copy. The copy can be edited, planned and cooked like any recipe.
app.post('/api/recipes/:id/save', (req, res) => {
  const db = getDb();
  const kitchen = req.kitchen;
  const { recipe: source, owned } = findVisibleRecipeOr404(db, req.user.id, kitchen, req.params.id);
  const cookbookId = cleanString(req.body?.cookbookId, 90);
  const swapInCookbook = (newRecipeId) => {
    if (!cookbookId) return;
    const cookbook = kitchen.cookbooks.find((item) => item.id === cookbookId);
    if (!cookbook) return;
    if (cookbook.recipeIds.includes(source.id)) {
      cookbook.recipeIds = cookbook.recipeIds.map((recipeId) => (recipeId === source.id ? newRecipeId : recipeId));
    } else if (!cookbook.recipeIds.includes(newRecipeId)) {
      cookbook.recipeIds.push(newRecipeId);
    }
    cookbook.updatedAt = new Date().toISOString();
  };
  if (owned) return res.json({ recipe: source, existing: true });
  const titleKey = String(source.title || '').trim().toLowerCase();
  const savedCopy = kitchen.recipes.find(
    (item) =>
      String(item.title || '').trim().toLowerCase() === titleKey &&
      String(item.sourceUrl || '') === String(source.sourceUrl || '')
  );
  if (savedCopy) {
    swapInCookbook(savedCopy.id);
    saveStore();
    return res.json({ recipe: savedCopy, existing: true });
  }
  const copy = sanitizeRecipePayload({ ...source, private: false }, { id: newId('r'), createdAt: new Date().toISOString() });
  kitchen.recipes.unshift(copy);
  swapInCookbook(copy.id);
  saveStore();
  res.status(201).json({ recipe: copy, existing: false });
});

/* ---------------------------- Published cookbooks ------------------------- */

app.get('/api/published/cookbooks', (req, res) => {
  const followed = new Set((req.kitchen.favoriteCookbooks || []).map((item) => item.id));
  res.json({
    cookbooks: listPublishedCookbooks().map((item) => ({ ...item, followed: followed.has(item.id) })),
    tags: PUBLISHED_TAGS,
    healthSnapshot: publishedHealthSnapshot()
  });
});

app.get(
  '/api/published/follows',
  asyncRoute(async (req, res) => {
    res.json({ follows: await summarizeFollows(req.kitchen.favoriteCookbooks || []) });
  })
);

async function publishedDetailFor(
  req,
  id,
  { page = 0, type = '', q = '', hideSaved = false, refresh = false, maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}
) {
  const kitchen = req.kitchen;
  const favorite = (kitchen.favoriteCookbooks || []).find((item) => item.id === String(id || '').trim()) || null;
  const seenUrls = favorite?.knownUrls || null;
  const savedKeys = new Set(
    kitchen.recipes.map((recipe) => publishedUrlKey(recipe.sourceUrl)).filter(Boolean)
  );
  const options = { page, type, q, hideSaved, seenUrls, savedKeys, maxTime, maxCost, diet, onePan, sort };
  const cookbook = refresh
    ? await refreshPublishedCookbook(id, options)
    : await getPublishedCookbook(id, options);
  const ownCopy = kitchen.cookbooks.find((item) => item.publishedSource?.cookbookId === cookbook.id) || null;
  return {
    ...cookbook,
    followed: Boolean(favorite),
    lastVisitAt: favorite?.lastVisitAt || null,
    ownCookbookId: ownCopy?.id || null
  };
}

app.get(
  '/api/published/cookbooks/:id',
  asyncRoute(async (req, res) => {
    const cookbook = await publishedDetailFor(req, req.params.id, {
      page: req.query.page,
      type: req.query.type,
      q: cleanString(req.query.q, 120),
      hideSaved: req.query.hideSaved === '1' || req.query.hideSaved === 'true',
      maxTime: Number(req.query.maxTime) || 0,
      maxCost: Number(req.query.maxCost) || 0,
      diet: cleanString(req.query.diet, 40).toLowerCase(),
      onePan: req.query.onePan === '1' || req.query.onePan === 'true',
      sort: cleanString(req.query.sort, 20)
    });
    res.json({ cookbook });
  })
);

// Reads the source again and returns the next page. The page number and type filter are optional.
app.post(
  '/api/published/cookbooks/:id/refresh',
  asyncRoute(async (req, res) => {
    const cookbook = await publishedDetailFor(req, req.params.id, {
      page: req.body?.page,
      type: req.body?.type || '',
      q: cleanString(req.body?.q, 120),
      hideSaved: req.body?.hideSaved === true || req.body?.hideSaved === '1' || req.body?.hideSaved === 'true',
      maxTime: Number(req.body?.maxTime) || 0,
      maxCost: Number(req.body?.maxCost) || 0,
      diet: cleanString(req.body?.diet, 40).toLowerCase(),
      onePan: req.body?.onePan === true || req.body?.onePan === '1' || req.body?.onePan === 'true',
      sort: cleanString(req.body?.sort, 20),
      refresh: true
    });
    res.json({ cookbook });
  })
);

app.post(
  '/api/published/cookbooks/:id/follow',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const meta = listPublishedCookbooks().find((item) => item.id === String(req.params.id || '').trim());
    if (!meta) throw new PublishedError('Cookbook not found.', 404);
    kitchen.favoriteCookbooks = Array.isArray(kitchen.favoriteCookbooks) ? kitchen.favoriteCookbooks : [];
    let knownUrls = [];
    try {
      const cookbook = await getPublishedCookbookPool(meta.id);
      knownUrls = cookbook.recipes.map((recipe) => recipe.url).slice(0, 400);
    } catch {
      knownUrls = [];
    }
    if (!kitchen.favoriteCookbooks.some((item) => item.id === meta.id)) {
      if (kitchen.favoriteCookbooks.length >= 60) throw new ApiError(400, 'You can follow up to 60 cookbooks.');
      const now = new Date().toISOString();
      const entry = normalizeFavoriteCookbook({ id: meta.id, addedAt: now, lastVisitAt: now, knownUrls });
      if (!entry) throw new ApiError(400, 'That cookbook cannot be followed.');
      kitchen.favoriteCookbooks.push(entry);
      saveStore();
    }
    res.status(201).json({ follows: await summarizeFollows(kitchen.favoriteCookbooks) });
  })
);

app.delete(
  '/api/published/cookbooks/:id/follow',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const id = String(req.params.id || '').trim();
    kitchen.favoriteCookbooks = (kitchen.favoriteCookbooks || []).filter((item) => item.id !== id);
    saveStore();
    res.json({ follows: await summarizeFollows(kitchen.favoriteCookbooks) });
  })
);

app.post(
  '/api/published/cookbooks/:id/seen',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const entry = (kitchen.favoriteCookbooks || []).find((item) => item.id === String(req.params.id || '').trim());
    if (!entry) throw new ApiError(404, 'Follow this cookbook first, then mark it as seen.');
    let knownUrls = entry.knownUrls || [];
    try {
      const cookbook = await getPublishedCookbookPool(entry.id);
      knownUrls = cookbook.recipes.map((recipe) => recipe.url).slice(0, 400);
    } catch {
      // Keep the old list when the source cannot be read right now.
    }
    entry.lastVisitAt = new Date().toISOString();
    entry.knownUrls = knownUrls;
    saveStore();
    res.json({ follows: await summarizeFollows(kitchen.favoriteCookbooks) });
  })
);

// Adds a copy of a published cookbook to your shelf. Recipes you already saved appear in it, and you can save more from inside it.
app.post(
  '/api/published/cookbooks/:id/add',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const meta = listPublishedCookbooks().find((item) => item.id === String(req.params.id || '').trim());
    if (!meta) throw new PublishedError('Cookbook not found.', 404);
    const existing = kitchen.cookbooks.find((item) => item.publishedSource?.cookbookId === meta.id);
    if (existing) return res.json({ cookbook: existing, existing: true });
    let recipes = [];
    try {
      recipes = (await getPublishedCookbookPool(meta.id)).recipes;
    } catch {
      recipes = [];
    }
    const keys = new Set(recipes.map((recipe) => publishedUrlKey(recipe.url)));
    const savedIds = kitchen.recipes
      .filter((recipe) => recipe.sourceUrl && keys.has(publishedUrlKey(recipe.sourceUrl)))
      .map((recipe) => recipe.id);
    const cookbook = sanitizeCookbookPayload(
      {
        title: meta.title,
        description: meta.description,
        accent: meta.accent,
        recipeIds: savedIds
      },
      null,
      new Set(kitchen.recipes.map((recipe) => recipe.id))
    );
    cookbook.publishedSource = {
      cookbookId: meta.id,
      title: meta.title,
      author: meta.author,
      sourceName: meta.sourceName,
      sourceUrl: meta.sourceUrl,
      accent: meta.accent,
      tags: meta.tags || [],
      addedAt: new Date().toISOString()
    };
    kitchen.cookbooks.unshift(cookbook);
    saveStore();
    res.status(201).json({ cookbook, existing: false });
  })
);

app.get(
  '/api/published/search',
  asyncRoute(async (req, res) => {
    const q = cleanString(req.query.q, 120);
    const tag = cleanString(req.query.tag, 60);
    const hideSaved = req.query.hideSaved === '1' || req.query.hideSaved === 'true';
    const savedKeys = new Set(
      req.kitchen.recipes.map((recipe) => publishedUrlKey(recipe.sourceUrl)).filter(Boolean)
    );
    const found = await searchPublishedCookbooks({ q, tag, hideSaved, savedKeys });
    const results = found.results;
    res.json({
      query: q,
      tag,
      results,
      total: found.total,
      shown: results.length,
      scanned: found.scanned,
      totalCookbooks: found.totalCookbooks,
      failed: found.failed
    });
  })
);

app.post(
  '/api/published/health',
  requireAdmin,
  asyncRoute(async (req, res) => {
    res.json(await checkPublishedHealth());
  })
);

app.post('/api/published/cookbooks/:id/recipe', asyncRoute(async (req, res) => {
  const reader = { mode: req.kitchen.settings?.reader || 'auto', url: req.kitchen.settings?.readerUrl || '' };
  res.json(await getPublishedRecipe(req.params.id, req.body?.url, { reader }));
}));

// Gives one random Simple recipe for tonight. Dinner and Main dishes come first.
app.get(
  '/api/published/cookbooks/:id/pick',
  asyncRoute(async (req, res) => {
    res.json(
      await pickPublishedRecipe(req.params.id, {
        type: cleanString(req.query.type, 60),
        q: cleanString(req.query.q, 120)
      })
    );
  })
);

// Saves a published web recipe as your own copy. The copy can be edited, planned and cooked like any recipe.
// A pasted recipe text can stand in when the source page blocks automatic reading.
app.post('/api/published/cookbooks/:id/save', asyncRoute(async (req, res) => {
  const kitchen = req.kitchen;
  const reader = { mode: req.kitchen.settings?.reader || 'auto', url: req.kitchen.settings?.readerUrl || '' };
  const cookbookMeta = listPublishedCookbooks().find((item) => item.id === String(req.params.id || '').trim());
  if (!cookbookMeta) throw new PublishedError('Cookbook not found.', 404);
  const requestedUrl = cleanString(req.body?.url, 2000);
  const pastedText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  let listedUrl = requestedUrl;
  let draft;
  if (pastedText) {
    const list = await getPublishedCookbook(cookbookMeta.id);
    const targetKey = publishedUrlKey(requestedUrl);
    const listed = list.recipes.find((recipe) => publishedUrlKey(recipe.url) === targetKey);
    if (!listed) throw new PublishedError('Choose a recipe from this cookbook.', 400);
    listedUrl = listed.url;
    const parsed = importFromPaste(pastedText, listed.url);
    draft = { ...parsed.draft, title: listed.title || cleanString(parsed.draft.title, 160) };
    if (!Array.isArray(draft.ingredients) || !draft.ingredients.length || !Array.isArray(draft.steps) || !draft.steps.length) {
      throw new ApiError(422, 'We could not find ingredients and steps in that text. Add headings like “Ingredients” and “Instructions”, then try again.');
    }
  } else {
    const found = await getPublishedRecipe(cookbookMeta.id, requestedUrl, { reader });
    listedUrl = found.url;
    draft = found.recipe || {};
    if (!Array.isArray(draft.ingredients) || !draft.ingredients.length || !Array.isArray(draft.steps) || !draft.steps.length) {
      throw new ApiError(422, 'We could not read the full recipe from that page. Open the original page and paste the recipe text into the preview box.');
    }
  }
  const targetKey = publishedUrlKey(listedUrl);
  const attachToCookbook = (recipeId) => {
    const cookbookId = cleanString(req.body?.cookbookId, 90);
    if (!cookbookId) return;
    const cookbook = kitchen.cookbooks.find((item) => item.id === cookbookId);
    if (!cookbook) return;
    if (!cookbook.recipeIds.includes(recipeId)) cookbook.recipeIds.push(recipeId);
    cookbook.updatedAt = new Date().toISOString();
  };
  const existing = kitchen.recipes.find((recipe) => publishedUrlKey(recipe.sourceUrl) === targetKey);
  if (existing) {
    attachToCookbook(existing.id);
    saveStore();
    return res.json({ recipe: existing, existing: true });
  }
  const recipe = sanitizeRecipePayload({ ...draft, private: false });
  kitchen.recipes.unshift(recipe);
  attachToCookbook(recipe.id);
  saveStore();
  res.status(201).json({ recipe, existing: false });
}));

/* --------------------- Plan and shop from a cookbook --------------------- */

// Saves a recipe from a published cookbook to the kitchen, or returns the copy that is already saved.
async function savePublishedCopy(kitchen, cookbookId, rawUrl, reader) {
  const found = await getPublishedRecipe(cookbookId, rawUrl, { reader });
  const targetKey = publishedUrlKey(found.url);
  const existing = kitchen.recipes.find((recipe) => publishedUrlKey(recipe.sourceUrl) === targetKey);
  if (existing) return { recipe: existing, existing: true, url: found.url };
  const draft = found.recipe || {};
  if (!Array.isArray(draft.ingredients) || !draft.ingredients.length || !Array.isArray(draft.steps) || !draft.steps.length) {
    throw new ApiError(422, 'We could not read the full recipe from that page. Open the original page and paste the recipe text into the preview box.');
  }
  const recipe = sanitizeRecipePayload({ ...draft, private: false });
  kitchen.recipes.unshift(recipe);
  return { recipe, existing: false, url: found.url };
}

function safeServings(value, fallback) {
  const n = Math.round(Number(value) || Number(fallback) || 4);
  return Math.min(500, Math.max(1, n));
}

function newMealEntry(recipe, date, meal, servings) {
  return {
    id: newId('mp'),
    date,
    meal,
    recipeId: recipe.id,
    servings: safeServings(servings, recipe.baseServings),
    cookedAt: null,
    leftoverServings: 0,
    createdAt: new Date().toISOString()
  };
}

function shiftDateKey(dateKeyValue, offset) {
  const date = new Date(`${dateKeyValue}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

// Adds one cookbook recipe to the meal plan. The recipe is saved to the kitchen first if needed.
app.post(
  '/api/published/cookbooks/:id/plan',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const date = String(req.body?.date || '');
    const meal = String(req.body?.meal || '');
    if (!isValidDateKey(date)) throw new ApiError(400, 'Choose a valid day for this meal.');
    if (!MEALS.includes(meal)) throw new ApiError(400, 'Choose breakfast, lunch or dinner.');
    const reader = { mode: kitchen.settings?.reader || 'auto', url: kitchen.settings?.readerUrl || '' };
    const { recipe, existing: alreadySaved } = await savePublishedCopy(kitchen, String(req.params.id || '').trim(), req.body?.url, reader);
    const duplicate = kitchen.mealPlan.find(
      (entry) => entry.date === date && entry.meal === meal && entry.recipeId === recipe.id
    );
    if (duplicate) {
      saveStore();
      return res.json({ entry: duplicate, recipe, existing: alreadySaved, duplicate: true, mealPlan: kitchen.mealPlan });
    }
    const entry = newMealEntry(recipe, date, meal, req.body?.servings);
    kitchen.mealPlan.push(entry);
    saveStore();
    res.status(201).json({ entry, recipe, existing: alreadySaved, duplicate: false, mealPlan: kitchen.mealPlan });
  })
);

// Adds the ingredients of one cookbook recipe to the shopping list. The recipe is saved to the kitchen first if needed.
app.post(
  '/api/published/cookbooks/:id/shopping',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const servings = Number(req.body?.servings);
    if (!Number.isFinite(servings) || servings <= 0 || servings > 500) {
      throw new ApiError(400, 'Choose a valid number of servings.');
    }
    const reader = { mode: kitchen.settings?.reader || 'auto', url: kitchen.settings?.readerUrl || '' };
    const { recipe, existing } = await savePublishedCopy(kitchen, String(req.params.id || '').trim(), req.body?.url, reader);
    const { addedLines, newItems } = addRecipeToShopping(kitchen, recipe, servings);
    saveStore();
    res.json({ recipe, existing, shopping: kitchen.shopping, addedLines, newItems, servings, recipeId: recipe.id });
  })
);

// Plans several days from one cookbook. It uses the active food-type filter and search words when given.
// Recipes that suit the meal type come first, then the rest of the filtered list.
app.post(
  '/api/published/cookbooks/:id/plan-week',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const id = String(req.params.id || '').trim();
    const meal = MEALS.includes(String(req.body?.meal || '')) ? String(req.body.meal) : 'dinner';
    const wantedDays = Math.min(7, Math.max(1, Math.round(Number(req.body?.days) || 5)));
    const startRaw = String(req.body?.start || '');
    const start = isValidDateKey(startRaw) ? startRaw : new Date().toISOString().slice(0, 10);
    const type = cleanString(req.body?.type, 60);
    const q = cleanString(req.body?.q, 120);
    const shuffle = req.body?.shuffle === true || req.body?.shuffle === '1' || req.body?.shuffle === 'true';
    const addToShopping = req.body?.addToShopping === true || req.body?.addToShopping === '1' || req.body?.addToShopping === 'true';
    const pool = await publishedPoolFor(id, {
      type,
      q,
      maxTime: Number(req.body?.maxTime) || 0,
      maxCost: Number(req.body?.maxCost) || 0,
      diet: cleanString(req.body?.diet, 40).toLowerCase(),
      onePan: req.body?.onePan === true || req.body?.onePan === '1' || req.body?.onePan === 'true',
      sort: cleanString(req.body?.sort, 20)
    });
    if (!pool.length) {
      throw new ApiError(422, 'No recipes match that filter. Clear the filter and try again.');
    }
    const suitable = pool.filter((recipe) => recipe.draft?.category === meal);
    const ordered = [...suitable, ...pool.filter((recipe) => !suitable.includes(recipe))];
    const days = Math.min(wantedDays, ordered.length);
    const startIndex = shuffle
      ? Math.floor(Math.random() * ordered.length)
      : Math.floor(Date.now() / 86400000) % ordered.length;
    const reader = { mode: kitchen.settings?.reader || 'auto', url: kitchen.settings?.readerUrl || '' };
    const planned = [];
    let skipped = 0;
    let savedCount = 0;
    let estimatedCost = 0;
    let costKnown = 0;
    for (let i = 0; i < days; i += 1) {
      const date = shiftDateKey(start, i);
      const pick = ordered[(startIndex + i) % ordered.length];
      const { recipe, existing } = await savePublishedCopy(kitchen, id, pick.url, reader);
      if (!existing) savedCount += 1;
      const duplicate = kitchen.mealPlan.find(
        (entry) => entry.date === date && entry.meal === meal && entry.recipeId === recipe.id
      );
      if (duplicate) {
        skipped += 1;
        continue;
      }
      const entry = newMealEntry(recipe, date, meal, req.body?.servings);
      kitchen.mealPlan.push(entry);
      const perServing = Number(recipe.estimatedCost?.perServing) || 0;
      if (perServing > 0) {
        estimatedCost = roundAmount(estimatedCost + perServing * entry.servings, 2);
        costKnown += 1;
      }
      planned.push({ date, title: recipe.title, recipeId: recipe.id, entryId: entry.id });
    }
    let shoppingAddedLines = 0;
    let shoppingNewItems = 0;
    if (addToShopping) {
      for (const item of planned) {
        const recipe = kitchen.recipes.find((entry) => entry.id === item.recipeId);
        const planEntry = kitchen.mealPlan.find((entry) => entry.id === item.entryId);
        if (!recipe || !planEntry || !Array.isArray(recipe.ingredients)) continue;
        const result = addRecipeToShopping(kitchen, recipe, planEntry.servings);
        shoppingAddedLines += result.addedLines;
        shoppingNewItems += result.newItems;
      }
    }
    saveStore();
    res.status(201).json({
      meal,
      start,
      end: shiftDateKey(start, days - 1),
      days,
      planned,
      skipped,
      savedCount,
      estimatedCost: costKnown ? roundAmount(estimatedCost, 2) : null,
      costKnown,
      shoppingAddedLines,
      shoppingNewItems,
      mealPlan: kitchen.mealPlan
    });
  })
);

// "What can I make?" uses the kitchen pantry and the full ingredients of the built-in cookbook.
function pantryTokens(value) {
  return normalizeText(value)
    .split(' ')
    .filter(Boolean)
    .map((word) => singularize(word));
}

function ingredientInPantry(ingredientName, pantryItems) {
  const ingTokens = pantryTokens(ingredientName);
  if (!ingTokens.length) return false;
  const ingText = ` ${ingTokens.join(' ')} `;
  return pantryItems.some((item) => {
    const tokens = item.tokens;
    if (!tokens.length) return false;
    if (tokens.length === 1) return ingTokens.includes(tokens[0]);
    if (ingText.includes(` ${tokens.join(' ')} `)) return true;
    return tokens.every((token) => ingTokens.includes(token));
  });
}

// Matches one list of full recipes against the pantry. Each entry needs a full draft with ingredients.
function pantryMatchResults(entries, pantry) {
  const results = [];
  for (const item of entries) {
    const draft = item.draft;
    if (!draft) continue;
    const ingredients = draft.ingredients || [];
    const missing = [];
    let have = 0;
    for (const ingredient of ingredients) {
      if (ingredientInPantry(ingredient.name, pantry)) have += 1;
      else missing.push(ingredient.name + (ingredient.note ? ` (${ingredient.note})` : ''));
    }
    results.push({
      title: item.title,
      url: item.url || '',
      recipeId: item.recipeId || null,
      image: item.image || draft.image || '',
      category: item.category || '',
      description: item.description || '',
      types: item.types || [],
      builtin: Boolean(item.builtin),
      costPerServing: item.costPerServing ?? draft.estimatedCost?.perServing ?? null,
      total: ingredients.length,
      have,
      missingCount: missing.length,
      missing: missing.slice(0, 8),
      canMake: missing.length === 0,
      draft
    });
  }
  results.sort((a, b) => a.missingCount - b.missingCount || b.have - a.have || a.title.localeCompare(b.title));
  return results;
}

function kitchenPantry(kitchen) {
  return (kitchen.pantry || [])
    .filter((item) => item && item.name)
    .map((item) => ({ id: item.id, name: item.name, tokens: pantryTokens(item.name) }));
}

// "Cook with my pantry" for one published cookbook.
// Simple Recipes use their full ingredients from the cookbook.
// Other cookbooks check the recipes from it that are already saved in your kitchen.
app.get(
  '/api/published/cookbooks/:id/make',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const id = String(req.params.id || '').trim();
    const pool = await publishedPoolFor(id, {
      type: cleanString(req.query.type, 60),
      q: cleanString(req.query.q, 120),
      maxTime: Number(req.query.maxTime) || 0,
      maxCost: Number(req.query.maxCost) || 0,
      diet: cleanString(req.query.diet, 40).toLowerCase(),
      onePan: req.query.onePan === '1' || req.query.onePan === 'true',
      sort: cleanString(req.query.sort, 20)
    });
    const pantry = kitchenPantry(kitchen);
    const meta = listPublishedCookbooks().find((item) => item.id === id);
    const builtin = Boolean(meta?.builtin);
    if (builtin) {
      const results = pantryMatchResults(pool.filter((item) => item.draft), pantry);
      return res.json({
        pantryCount: pantry.length,
        total: results.length,
        canMake: results.filter((item) => item.canMake).length,
        results
      });
    }
    const keys = new Set(pool.map((item) => publishedUrlKey(item.url)));
    const saved = kitchen.recipes.filter((recipe) => recipe.sourceUrl && keys.has(publishedUrlKey(recipe.sourceUrl)));
    const entries = saved.map((recipe) => ({
      title: recipe.title,
      url: recipe.sourceUrl,
      recipeId: recipe.id,
      image: recipe.image || '',
      category: recipe.category || '',
      description: recipe.description || '',
      types: [],
      builtin: false,
      costPerServing: recipe.estimatedCost?.perServing ?? null,
      draft: recipe
    }));
    const results = pantryMatchResults(entries, pantry);
    res.json({
      pantryCount: pantry.length,
      savedOnly: true,
      savedCount: saved.length,
      total: results.length,
      canMake: results.filter((item) => item.canMake).length,
      results
    });
  })
);

// "Cook with my pantry" for every recipe in your own kitchen, cooked or saved from any cookbook.
app.get('/api/pantry/make', (req, res) => {
  const kitchen = req.kitchen;
  const pantry = kitchenPantry(kitchen);
  const visible = visibleRecipesMap(getDb(), req.user.id, kitchen);
  const entries = [...visible.values()]
    .filter((recipe) => Array.isArray(recipe.ingredients) && recipe.ingredients.length)
    .map((recipe) => ({
      title: recipe.title,
      url: `/recipes/${recipe.id}`,
      recipeId: recipe.id,
      image: recipe.image || '',
      category: recipe.category || '',
      description: recipe.description || '',
      costPerServing: recipe.estimatedCost?.perServing ?? null,
      draft: recipe
    }));
  const results = pantryMatchResults(entries, pantry);
  res.json({
    pantryCount: pantry.length,
    total: results.length,
    canMake: results.filter((item) => item.canMake).length,
    results: results.map((item) => {
      const { draft, ...rest } = item;
      return rest;
    })
  });
});

/* -------------------------------- Discover -------------------------------- */

function catalogItemForKitchen(item, addedByCatalogId) {
  return {
    ...item,
    totalTime: (Number(item.prepTime) || 0) + (Number(item.cookTime) || 0),
    added: addedByCatalogId.has(item.id),
    addedRecipeId: addedByCatalogId.get(item.id) || null
  };
}

app.get('/api/discover', (req, res) => {
  const kitchen = req.kitchen;
  const q = cleanString(req.query.q, 120);
  const category = cleanString(req.query.category, 20).toLowerCase();
  const tag = cleanString(req.query.tag, 28).toLowerCase();
  const difficulty = cleanString(req.query.difficulty, 12);
  const rawTime = Number(req.query.time);
  const maxTime = MAX_TIME_OPTIONS.includes(rawTime) ? rawTime : 0;
  const hideAdded = req.query.hideAdded === '1' || req.query.hideAdded === 'true';
  const collectionId = cleanString(req.query.collection, 60);
  const useShopping = req.query.shopping === '1' || req.query.shopping === 'true';
  const haveRaw = cleanString(req.query.have, 300);
  const addedByCatalogId = new Map(kitchen.recipes.filter((r) => r.catalogId).map((r) => [r.catalogId, r.id]));

  const collection = catalogCollections.find((item) => item.id === collectionId) || null;
  const collectionIds = collection ? new Set(collection.recipeIds) : null;
  const filters = {
    category: RECIPE_CATEGORIES.includes(category) ? category : '',
    tag,
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : '',
    maxTime,
    hideAdded,
    collection: collection ? collection.id : ''
  };

  const haveItems = [];
  if (useShopping) {
    for (const item of kitchen.shopping || []) {
      if (!item.checked && item.name) haveItems.push(item.name);
    }
  }
  for (const part of haveRaw.split(/[,\n]+/)) {
    const value = part.trim();
    if (value) haveItems.push(value);
  }
  const ingredientMode = useShopping || Boolean(haveRaw.trim());

  const baseItems = catalogRecipes.map((item) => catalogItemForKitchen(item, addedByCatalogId));

  function runPipeline(skip = '') {
    let rows;
    if (q.trim() && skip !== 'q') {
      rows = searchRecipes(baseItems, q).map(({ item, score, index }) => ({ ...item, _score: score, _index: index }));
    } else {
      rows = baseItems.map((item, index) => ({ ...item, _score: 0, _index: index }));
    }
    rows = rows.filter((item) => {
      if (skip !== 'category' && filters.category && item.category !== filters.category) return false;
      if (skip !== 'tag' && filters.tag && !(item.tags || []).includes(filters.tag)) return false;
      if (skip !== 'difficulty' && filters.difficulty && item.difficulty !== filters.difficulty) return false;
      if (skip !== 'time' && filters.maxTime && item.totalTime > filters.maxTime) return false;
      if (skip !== 'hideAdded' && filters.hideAdded && item.added) return false;
      if (skip !== 'collection' && collectionIds && !collectionIds.has(item.id)) return false;
      return true;
    });
    if (ingredientMode && skip !== 'ingredients') {
      if (haveItems.length === 0) return [];
      rows = rows
        .map((item) => ({ ...item, matched: matchedIngredients(item, haveItems) }))
        .filter((item) => item.matched.length > 0);
      rows.sort((a, b) => b.matched.length - a.matched.length || b._score - a._score || a._index - b._index);
    }
    return rows;
  }

  const rows = runPipeline();
  const results = rows.map(({ _score, _index, ...item }) => item);

  const tagCounts = new Map();
  for (const item of catalogRecipes) {
    for (const itemTag of item.tags || []) tagCounts.set(itemTag, (tagCounts.get(itemTag) || 0) + 1);
  }
  const tags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
  const collections = catalogCollections.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    count: item.recipeIds.length,
    image: catalogRecipes.find((recipe) => recipe.id === item.recipeIds[0])?.image || null
  }));

  const dayNumber = Math.floor(Date.now() / 86400000);
  const featured = baseItems[((dayNumber % baseItems.length) + baseItems.length) % baseItems.length] || null;

  const activeFilters = [];
  if (q.trim()) activeFilters.push({ key: 'q', label: `search “${q.trim()}”` });
  if (filters.category) activeFilters.push({ key: 'category', label: `${CATEGORY_LABELS[filters.category]} filter` });
  if (filters.tag) activeFilters.push({ key: 'tag', label: `tag “${filters.tag}”` });
  if (filters.difficulty) activeFilters.push({ key: 'difficulty', label: `${filters.difficulty} difficulty` });
  if (filters.maxTime) activeFilters.push({ key: 'time', label: `${filters.maxTime}-minute limit` });
  if (filters.hideAdded) activeFilters.push({ key: 'hideAdded', label: '“Hide added” filter' });
  if (filters.collection) activeFilters.push({ key: 'collection', label: `collection “${collection.title}”` });
  if (ingredientMode) activeFilters.push({ key: 'ingredients', label: 'cook from what you have' });

  let loosen = [];
  let suggestions = { words: [], tags: [] };
  if (results.length === 0) {
    loosen = activeFilters
      .map((filter) => ({ ...filter, count: runPipeline(filter.key).length }))
      .filter((filter) => filter.count > 0)
      .sort((a, b) => b.count - a.count);
    suggestions = suggestionsFor(catalogRecipes, q);
  }

  res.json({
    results,
    total: results.length,
    catalogTotal: catalogRecipes.length,
    facets: { tags, difficulties: DIFFICULTIES, categories: RECIPE_CATEGORIES },
    collections,
    featured,
    activeFilters,
    loosen,
    suggestions
  });
});

app.post('/api/discover/:catalogId/add', (req, res) => {
  const kitchen = req.kitchen;
  const item = catalogRecipes.find((r) => r.id === req.params.catalogId);
  if (!item) throw new ApiError(404, 'That recipe is not in the discover library.');
  const existing = kitchen.recipes.find((r) => r.catalogId === item.id);
  if (existing) throw new ApiError(409, 'This recipe is already in your kitchen.');
  const recipe = cloneCatalogRecipe(item, newId('r'));
  kitchen.recipes.unshift(recipe);
  const cookbookIds = Array.isArray(req.body?.cookbookIds) ? req.body.cookbookIds : [];
  for (const cookbook of kitchen.cookbooks) {
    if (cookbookIds.includes(cookbook.id) && !cookbook.recipeIds.includes(recipe.id)) {
      cookbook.recipeIds.push(recipe.id);
      cookbook.updatedAt = new Date().toISOString();
    }
  }
  saveStore();
  res.status(201).json({ recipe });
});

/* -------------------------------- Shopping -------------------------------- */

const normalizeItemName = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function findShoppingMatch(kitchen, name, canonical) {
  return kitchen.shopping.find(
    (item) => normalizeItemName(item.name) === normalizeItemName(name) && canonicalUnit(item.unit) === canonical
  );
}

function addRecipeToShopping(kitchen, recipe, servings) {
  const factor = roundAmount(servings / recipe.baseServings, 4);
  let addedLines = 0;
  let newItems = 0;

  for (const ingredient of recipe.ingredients) {
    const normalized = normalizeItemName(ingredient.name);
    if (!normalized) continue;
    const canonical = canonicalUnit(ingredient.unit);
    const scaled = ingredient.amount === null ? null : roundAmount(ingredient.amount * factor, 2);
    const match = refForIngredient(kitchen, ingredient);
    const product = match ? storeProductRef(match.store, match.product) : null;
    const price = productPrice(match?.product);
    let item = findShoppingMatch(kitchen, ingredient.name, canonical);
    if (!item) {
      item = {
        id: newId('sh'),
        name: ingredient.name,
        amount: scaled,
        unit: canonical,
        price,
        checked: false,
        sources: [{ recipeId: recipe.id, title: recipe.title, multiplier: factor }],
        createdAt: new Date().toISOString()
      };
      if (product) item.product = product;
      kitchen.shopping.push(item);
      newItems += 1;
    } else {
      if (item.amount !== null && scaled !== null) item.amount = roundAmount(item.amount + scaled, 2);
      else if (item.amount === null && scaled !== null) item.amount = scaled;
      const source = item.sources.find((s) => s.recipeId === recipe.id);
      if (source) source.multiplier = roundAmount(source.multiplier + factor, 4);
      else item.sources.push({ recipeId: recipe.id, title: recipe.title, multiplier: factor });
      item.checked = false;
      if (product && !item.product) {
        item.product = product;
        if (item.price === null || item.price === undefined) item.price = price;
      } else if (!item.product && price !== null && (item.price === null || item.price === undefined)) {
        item.price = price;
      }
    }
    addedLines += 1;
  }
  return { addedLines, newItems };
}

app.post('/api/shopping/from-recipe', (req, res) => {
  const kitchen = req.kitchen;
  const { recipe } = findVisibleRecipeOr404(getDb(), req.user.id, kitchen, req.body?.recipeId);
  const servings = Number(req.body?.servings);
  if (!Number.isFinite(servings) || servings <= 0 || servings > 500) {
    throw new ApiError(400, 'Choose a valid number of servings.');
  }
  const { addedLines, newItems } = addRecipeToShopping(kitchen, recipe, servings);
  saveStore();
  res.json({ shopping: kitchen.shopping, addedLines, newItems, servings, recipeId: recipe.id });
});

app.post('/api/shopping/manual', (req, res) => {
  const kitchen = req.kitchen;
  const name = cleanString(req.body?.name, 100);
  if (!name) throw new ApiError(400, 'Type an item to add.');
  let amount = req.body?.amount;
  if (amount === '' || amount === null || amount === undefined) amount = null;
  else {
    amount = Number(amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, 'Enter a quantity above zero, or leave it empty.');
    amount = roundAmount(amount, 2);
  }
  const unit = canonicalUnit(cleanString(req.body?.unit, 24));
  const price = parsePrice(req.body?.price);
  const match = price === null ? findProductFor(kitchen, name) : null;
  const product = match ? storeProductRef(match.store, match.product) : null;
  const autoPrice = productPrice(match?.product);
  let item = findShoppingMatch(kitchen, name, unit);
  if (item) {
    if (amount !== null) item.amount = roundAmount((item.amount || 0) + amount, 2);
    if (price !== null) item.price = roundAmount((Number(item.price) || 0) + price, 2);
    else if (autoPrice !== null && (item.price === null || item.price === undefined)) item.price = autoPrice;
    if (product && !item.product) item.product = product;
    if (!item.sources.some((s) => s.recipeId === null)) {
      item.sources.push({ recipeId: null, title: 'Added manually', multiplier: 1 });
    }
    item.checked = false;
  } else {
    item = {
      id: newId('sh'),
      name,
      amount,
      unit,
      price: price !== null ? price : autoPrice,
      checked: false,
      sources: [{ recipeId: null, title: 'Added manually', multiplier: 1 }],
      createdAt: new Date().toISOString()
    };
    if (product) item.product = product;
    kitchen.shopping.push(item);
  }
  saveStore();
  res.status(201).json({ item, shopping: kitchen.shopping });
});

app.patch('/api/shopping/:id', (req, res) => {
  const kitchen = req.kitchen;
  const item = kitchen.shopping.find((i) => i.id === req.params.id);
  if (!item) throw new ApiError(404, 'Shopping list item not found.');
  if (req.body?.checked !== undefined) item.checked = Boolean(req.body.checked);
  if (req.body?.price !== undefined) item.price = parsePrice(req.body.price);
  saveStore();
  res.json({ item });
});

app.delete('/api/shopping/:id', (req, res) => {
  const kitchen = req.kitchen;
  const index = kitchen.shopping.findIndex((i) => i.id === req.params.id);
  if (index === -1) throw new ApiError(404, 'Shopping list item not found.');
  kitchen.shopping.splice(index, 1);
  saveStore();
  res.json({ ok: true });
});

app.post('/api/shopping/clear-checked', (req, res) => {
  const kitchen = req.kitchen;
  kitchen.shopping = kitchen.shopping.filter((item) => !item.checked);
  saveStore();
  res.json({ shopping: kitchen.shopping });
});

// Adds up rows that name the same item, converting amounts to one unit.
app.post('/api/shopping/combine', (req, res) => {
  const kitchen = req.kitchen;
  const groups = new Map();
  for (const item of kitchen.shopping) {
    const nameKey = normalizeItemName(item.name);
    if (!nameKey) continue;
    const unit = canonicalUnit(item.unit);
    const scale = unitScale(unit);
    const key = `${nameKey}|${scale ? `family:${scale.family}` : `unit:${unit}`}|${item.checked ? 'checked' : 'open'}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const mergedItems = new Map();
  const removedIds = new Set();
  for (const items of groups.values()) {
    if (items.length < 2) continue;
    // Use the biggest unit in the group so the total reads well (cups over spoons, pounds over ounces).
    const target = items
      .map((item) => ({ unit: canonicalUnit(item.unit), scale: unitScale(item.unit) }))
      .sort((a, b) => (b.scale?.factor || 0) - (a.scale?.factor || 0))[0];
    const unit = target.unit;
    let amount = null;
    let summedPrice = null;
    let product = null;
    let createdAt = items[0].createdAt || new Date().toISOString();
    const sources = [];
    for (const item of items) {
      if (item.amount !== null && item.amount !== undefined) {
        const converted = convertUnitAmount(Number(item.amount), item.unit, unit);
        const value = converted === null || !Number.isFinite(converted) ? Number(item.amount) : converted;
        amount = roundAmount((amount || 0) + value, 2);
      }
      if (item.price !== null && item.price !== undefined) {
        summedPrice = roundAmount((summedPrice || 0) + Number(item.price), 2);
      }
      if (!product && item.product) product = item.product;
      if (item.createdAt && String(item.createdAt) < String(createdAt)) createdAt = item.createdAt;
      for (const source of item.sources || []) {
        const recipeId = source.recipeId || null;
        const title = source.title || 'Added manually';
        const existing = sources.find((entry) => entry.recipeId === recipeId && entry.title === title);
        if (existing) existing.multiplier = roundAmount((Number(existing.multiplier) || 0) + (Number(source.multiplier) || 1), 4);
        else sources.push({ recipeId, title, multiplier: Number(source.multiplier) || 1 });
      }
      removedIds.add(item.id);
    }
    // A store product sets the price for the whole line. Otherwise the line prices add up.
    let effectiveProduct = product;
    let effectiveStore = null;
    if (effectiveProduct) {
      effectiveStore = (kitchen.settings?.stores || []).find((store) => store.id === effectiveProduct.storeId) || null;
      const catalogProduct = (effectiveStore?.products || []).find(
        (entry) => entry.id === effectiveProduct.productId || (entry.productId && entry.productId === effectiveProduct.productId)
      );
      if (catalogProduct) effectiveProduct = catalogProduct;
    } else {
      const match = findProductFor(kitchen, items[0].name);
      if (match) {
        effectiveStore = match.store;
        effectiveProduct = match.product;
      }
    }
    const catalogPrice = productPrice(effectiveProduct);
    const price = catalogPrice !== null ? catalogPrice : summedPrice;
    const ref = effectiveStore && effectiveProduct ? storeProductRef(effectiveStore, effectiveProduct) : effectiveProduct;
    const merged = { ...items[0], amount, unit, price, sources, createdAt };
    if (ref) merged.product = ref;
    else delete merged.product;
    mergedItems.set(items[0].id, merged);
  }
  const removed = removedIds.size - mergedItems.size;
  if (removed > 0) {
    const next = [];
    for (const item of kitchen.shopping) {
      if (mergedItems.has(item.id)) next.push(mergedItems.get(item.id));
      else if (!removedIds.has(item.id)) next.push(item);
    }
    kitchen.shopping = next;
    saveStore();
  }
  res.json({ mergedGroups: mergedItems.size, removed: Math.max(0, removed), shopping: kitchen.shopping });
});

// Fills in prices for open items from the selected store catalog. Kroger stores also read live prices.
app.post('/api/shopping/prices', asyncRoute(async (req, res) => {
  const kitchen = req.kitchen;
  const store = activeStoreFor(kitchen);
  if (!store) throw new ApiError(400, 'Choose a store in Settings first.');
  const open = kitchen.shopping.filter((item) => !item.checked);
  let matched = 0;
  let updated = 0;
  let searched = 0;
  let live = false;
  let liveError = '';
  for (const item of open) {
    let product = null;
    if (item.product) {
      product =
        (store.products || []).find(
          (entry) => entry.id === item.product.productId || (entry.productId && entry.productId === item.product.productId)
        ) || null;
    }
    if (!product) product = matchCatalogProduct(item.name, store.products || []);
    if (!product && krogerConfigured() && store.locationId && String(item.name || '').length >= 3 && searched < 12) {
      try {
        const found = await searchKrogerProducts(store.locationId, item.name);
        searched += 1;
        if (found.length) {
          mergeCatalogProducts(store, found);
          store.updatedAt = new Date().toISOString();
          live = true;
          product = matchCatalogProduct(item.name, store.products || []);
        }
      } catch (error) {
        if (!liveError) liveError = error.message || 'Kroger did not answer.';
      }
    }
    if (!product) continue;
    matched += 1;
    const price = productPrice(product);
    const ref = storeProductRef(store, product);
    const before = item.price === null || item.price === undefined ? null : Number(item.price);
    const changed = before !== price && price !== null;
    const refChanged = JSON.stringify(item.product || null) !== JSON.stringify(ref);
    if (changed && price !== null) item.price = price;
    if (refChanged) item.product = ref;
    if (changed || refChanged) updated += 1;
  }
  if (updated > 0) saveStore();
  res.json({
    store: { id: store.id, name: store.name, zipCode: store.zipCode || '' },
    checked: open.length,
    matched,
    updated,
    live,
    liveError,
    shopping: kitchen.shopping
  });
}));

/* --------------------------------- Pantry --------------------------------- */

app.post('/api/pantry', (req, res) => {
  const kitchen = req.kitchen;
  const name = cleanString(req.body?.name, 80);
  if (!name) throw new ApiError(400, 'Type a pantry item to add.');
  if (!kitchen.pantry.some((item) => normalizeItemName(item.name) === normalizeItemName(name))) {
    kitchen.pantry.push({ id: newId('pa'), name });
    saveStore();
  }
  res.status(201).json({ pantry: kitchen.pantry });
});

app.delete('/api/pantry/:id', (req, res) => {
  const kitchen = req.kitchen;
  const index = kitchen.pantry.findIndex((item) => item.id === req.params.id);
  if (index === -1) throw new ApiError(404, 'Pantry item not found.');
  kitchen.pantry.splice(index, 1);
  saveStore();
  res.json({ pantry: kitchen.pantry });
});

/* -------------------------------- Meal plan ------------------------------- */

app.post('/api/meal-plan', (req, res) => {
  const kitchen = req.kitchen;
  const date = String(req.body?.date || '');
  const meal = String(req.body?.meal || '');
  if (!isValidDateKey(date)) throw new ApiError(400, 'Choose a valid day for this meal.');
  if (!MEALS.includes(meal)) throw new ApiError(400, 'Choose breakfast, lunch or dinner.');
  const { recipe } = findVisibleRecipeOr404(getDb(), req.user.id, kitchen, req.body?.recipeId);
  let servings = Math.round(Number(req.body?.servings) || recipe.baseServings);
  servings = Math.min(500, Math.max(1, servings));
  const entry = {
    id: newId('mp'),
    date,
    meal,
    recipeId: recipe.id,
    servings,
    cookedAt: null,
    leftoverServings: 0,
    createdAt: new Date().toISOString()
  };
  kitchen.mealPlan.push(entry);
  saveStore();
  res.status(201).json({ entry, mealPlan: kitchen.mealPlan });
});

app.patch('/api/meal-plan/:id', (req, res) => {
  const kitchen = req.kitchen;
  const entry = kitchen.mealPlan.find((item) => item.id === req.params.id);
  if (!entry) throw new ApiError(404, 'Meal plan entry not found.');
  if (req.body?.date !== undefined) {
    if (!isValidDateKey(req.body.date)) throw new ApiError(400, 'Choose a valid day for this meal.');
    entry.date = req.body.date;
  }
  if (req.body?.meal !== undefined) {
    if (!MEALS.includes(req.body.meal)) throw new ApiError(400, 'Choose breakfast, lunch or dinner.');
    entry.meal = req.body.meal;
  }
  if (req.body?.recipeId !== undefined) {
    const { recipe } = findVisibleRecipeOr404(getDb(), req.user.id, kitchen, req.body.recipeId);
    entry.recipeId = recipe.id;
  }
  if (req.body?.servings !== undefined) {
    const servings = Math.round(Number(req.body.servings));
    if (!Number.isFinite(servings) || servings < 1 || servings > 500) throw new ApiError(400, 'Choose between 1 and 500 servings.');
    entry.servings = servings;
  }
  if (req.body?.leftoverServings !== undefined) {
    entry.leftoverServings = parseLeftoverServings(req.body.leftoverServings, 0);
  }
  saveStore();
  res.json({ entry, mealPlan: kitchen.mealPlan });
});

app.post('/api/meal-plan/:id/cooked', (req, res) => {
  const kitchen = req.kitchen;
  const entry = kitchen.mealPlan.find((item) => item.id === req.params.id);
  if (!entry) throw new ApiError(404, 'Meal plan entry not found.');
  const { recipe, owned } = findVisibleRecipeOr404(getDb(), req.user.id, kitchen, entry.recipeId);
  entry.leftoverServings = parseLeftoverServings(req.body?.leftoverServings, entry.leftoverServings || 0);
  let historyEntry = null;
  if (!entry.cookedAt) {
    entry.cookedAt = new Date().toISOString();
    // A shared recipe keeps its cooking history with its owner.
    if (owned) historyEntry = addCookedHistory(recipe, req.body?.note || 'Cooked from meal plan');
  }
  saveStore();
  res.json({ entry, mealPlan: kitchen.mealPlan, recipe, historyEntry });
});

app.delete('/api/meal-plan/:id', (req, res) => {
  const kitchen = req.kitchen;
  const index = kitchen.mealPlan.findIndex((item) => item.id === req.params.id);
  if (index === -1) throw new ApiError(404, 'Meal plan entry not found.');
  kitchen.mealPlan.splice(index, 1);
  saveStore();
  res.json({ mealPlan: kitchen.mealPlan });
});

app.post('/api/meal-plan/to-shopping', (req, res) => {
  const kitchen = req.kitchen;
  const start = req.body?.start;
  const end = req.body?.end;
  const entries = kitchen.mealPlan.filter((entry) => {
    if (start && !isValidDateKey(start)) throw new ApiError(400, 'Start date is not valid.');
    if (end && !isValidDateKey(end)) throw new ApiError(400, 'End date is not valid.');
    if (start && entry.date < start) return false;
    if (end && entry.date > end) return false;
    return true;
  });
  const visible = visibleRecipesMap(getDb(), req.user.id, kitchen);
  let addedLines = 0;
  let newItems = 0;
  let entriesAdded = 0;
  let skippedCooked = 0;
  for (const entry of [...entries].sort((a, b) => a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal))) {
    if (entry.cookedAt) {
      skippedCooked += 1;
      continue;
    }
    const recipe = visible.get(entry.recipeId);
    if (!recipe) continue;
    const result = addRecipeToShopping(kitchen, recipe, entry.servings);
    addedLines += result.addedLines;
    newItems += result.newItems;
    entriesAdded += 1;
  }
  if (entriesAdded > 0) saveStore();
  res.json({ entriesAdded, addedLines, newItems, skippedCooked, shopping: kitchen.shopping });
});

app.post('/api/meal-plan/share', (req, res) => {
  const kitchen = req.kitchen;
  const start = String(req.body?.start || '');
  const end = String(req.body?.end || '');
  if (!isValidDateKey(start) || !isValidDateKey(end)) throw new ApiError(400, 'Choose a valid week to share.');
  if (start > end) throw new ApiError(400, 'The start date must come before the end date.');
  kitchen.planShares = Array.isArray(kitchen.planShares) ? kitchen.planShares : [];
  let share = kitchen.planShares.find((item) => item.start === start && item.end === end);
  if (!share) {
    const used = collectShareTokens(getDb(), req.user.id);
    let token = '';
    do {
      token = crypto.randomBytes(9).toString('base64url');
    } while (used.has(token));
    share = { id: newId('ps'), token, start, end, createdAt: new Date().toISOString() };
    kitchen.planShares.push(share);
    saveStore();
  }
  res.json({ token: share.token, path: `/share/plan/${share.token}` });
});

/* --------------------------------- Stores --------------------------------- */

app.get('/api/stores/search', asyncRoute(async (req, res) => {
  const zip = cleanZip(req.query.zip);
  if (!zip) throw new ApiError(400, 'Enter your ZIP code first.');
  if (!krogerConfigured()) {
    return res.json({
      configured: false,
      zip,
      stores: [],
      notice: 'Live store search needs Kroger keys on the server. Add your store by name instead.'
    });
  }
  const stores = await searchKrogerLocations(zip);
  res.json({
    configured: true,
    zip,
    stores,
    notice: stores.length ? '' : 'No Kroger stores were found near that ZIP. Add your store by name instead.'
  });
}));

app.post('/api/stores', (req, res) => {
  const kitchen = req.kitchen;
  const settings = normalizeSettings(kitchen.settings);
  kitchen.settings = settings;
  const name = cleanString(req.body?.name, 80);
  if (!name) throw new ApiError(400, 'Type the store name.');
  const zipCode = cleanZip(req.body?.zipCode) || settings.zipCode;
  if (!zipCode) throw new ApiError(400, 'Enter the ZIP code for this store.');
  const locationId = cleanString(req.body?.locationId, 40);
  const chain = cleanString(req.body?.chain, 40);
  const address = cleanString(req.body?.address, 160);
  const duplicate = settings.stores.some(
    (store) =>
      (locationId && store.locationId === locationId) ||
      (!locationId && !store.locationId && normalizeItemName(store.name) === normalizeItemName(name) && store.zipCode === zipCode)
  );
  if (duplicate) throw new ApiError(409, 'That store is already on your list.');
  const now = new Date().toISOString();
  const store = { id: newId('st'), name, chain, zipCode, locationId, address, products: [], createdAt: now, updatedAt: now };
  settings.stores.push(store);
  if (!settings.activeStoreId) settings.activeStoreId = store.id;
  saveStore();
  res.status(201).json({ store: publicStore(store), settings: clientSettings(settings) });
});

app.delete('/api/stores/:id', (req, res) => {
  const kitchen = req.kitchen;
  const settings = normalizeSettings(kitchen.settings);
  kitchen.settings = settings;
  const index = settings.stores.findIndex((store) => store.id === req.params.id);
  if (index === -1) throw new ApiError(404, 'Store not found.');
  settings.stores.splice(index, 1);
  if (settings.activeStoreId === req.params.id) settings.activeStoreId = settings.stores[0]?.id || '';
  saveStore();
  res.json({ settings: clientSettings(settings) });
});

app.get('/api/stores/:id/products', asyncRoute(async (req, res) => {
  const kitchen = req.kitchen;
  const store = (kitchen.settings.stores || []).find((entry) => entry.id === req.params.id);
  if (!store) throw new ApiError(404, 'Store not found.');
  const q = cleanString(req.query.q, 80);
  let live = false;
  let liveError = '';
  if (krogerConfigured() && store.locationId && q.length >= 3) {
    try {
      const found = await searchKrogerProducts(store.locationId, q);
      if (found.length) {
        mergeCatalogProducts(store, found);
        store.updatedAt = new Date().toISOString();
        saveStore();
        live = true;
      }
    } catch (error) {
      liveError = error.message || 'Kroger did not answer.';
    }
  }
  const products = filterCatalogProducts(store.products || [], q);
  res.json({ products, live, liveError, productCount: (store.products || []).length, store: publicStore(store) });
}));

app.post('/api/stores/:id/products', (req, res) => {
  const kitchen = req.kitchen;
  const store = (kitchen.settings.stores || []).find((entry) => entry.id === req.params.id);
  if (!store) throw new ApiError(404, 'Store not found.');
  const name = cleanString(req.body?.name, 140);
  if (!name) throw new ApiError(400, 'Type the product name.');
  const price = parsePrice(req.body?.price);
  if (price === null) throw new ApiError(400, 'Enter the product price.');
  const brand = cleanString(req.body?.brand, 60);
  const size = cleanString(req.body?.size, 40);
  const productId = cleanString(req.body?.productId, 80);
  const now = new Date().toISOString();
  store.products = Array.isArray(store.products) ? store.products : [];
  const existing = store.products.find(
    (product) =>
      (productId && (product.productId === productId || product.id === productId)) ||
      (!productId &&
        !product.productId &&
        normalizeItemName(product.name) === normalizeItemName(name) &&
        String(product.size || '').toLowerCase() === size.toLowerCase())
  );
  let product;
  if (existing) {
    existing.name = name;
    existing.brand = brand;
    existing.size = size;
    existing.price = price;
    existing.updatedAt = now;
    product = existing;
  } else {
    product = { id: productId || newId('pr'), productId, name, brand, size, price, source: productId ? 'kroger' : 'manual', updatedAt: now };
    store.products.unshift(product);
  }
  store.updatedAt = now;
  saveStore();
  res.status(201).json({ product, productCount: store.products.length, store: publicStore(store) });
});

/* --------------------------------- Settings ------------------------------- */

app.patch('/api/settings', (req, res) => {
  const kitchen = req.kitchen;
  const current = normalizeSettings(kitchen.settings);
  if (req.body?.units !== undefined) {
    if (!['original', 'metric'].includes(req.body.units)) throw new ApiError(400, 'Choose original units or metric.');
    current.units = req.body.units;
  }
  if (req.body?.reader !== undefined) {
    if (!['auto', 'off', 'custom'].includes(req.body.reader)) {
      throw new ApiError(400, 'Choose Reader, Off or your own reader for blocked sites.');
    }
    current.reader = req.body.reader;
  }
  if (req.body?.readerUrl !== undefined) current.readerUrl = cleanString(req.body.readerUrl, 500);
  if (req.body?.zipCode !== undefined) current.zipCode = cleanZip(req.body.zipCode);
  if (req.body?.activeStoreId !== undefined) {
    const id = cleanString(req.body.activeStoreId, 90);
    if (id && !current.stores.some((store) => store.id === id)) {
      throw new ApiError(400, 'That store is not on your list.');
    }
    if (id) current.activeStoreId = id;
  }
  if (current.reader === 'custom') {
    if (!current.readerUrl.includes('{url}')) {
      throw new ApiError(400, 'Enter a reader address with {url} where the page link goes, like https://reader.example/?url={url}.');
    }
    let ok = false;
    try {
      const sample = new URL(current.readerUrl.replace('{url}', encodeURIComponent('https://example.com')));
      ok = ['http:', 'https:'].includes(sample.protocol);
    } catch {
      ok = false;
    }
    if (!ok) {
      throw new ApiError(400, 'Enter a reader address with {url} where the page link goes, like https://reader.example/?url={url}.');
    }
  }
  kitchen.settings = normalizeSettings(current);
  saveStore();
  res.json({ settings: clientSettings(kitchen.settings) });
});

/* --------------------------------- Uploads -------------------------------- */

app.post('/api/uploads/image', (req, res) => {
  const dataUrl = String(req.body?.dataUrl || '');
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) throw new ApiError(400, 'Choose a JPEG, PNG, WebP or GIF image.');
  const ext = match[1] === 'jpeg' || match[1] === 'jpg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length < 80) throw new ApiError(400, 'That image is empty or too small to use.');
  if (buffer.length > 6 * 1024 * 1024) throw new ApiError(413, 'That image is too large. Choose one under 6 MB.');
  if (ext === 'jpg' && !(buffer[0] === 0xff && buffer[1] === 0xd8)) throw new ApiError(400, 'That file is not a valid JPEG image.');
  if (ext === 'png' && !(buffer[0] === 0x89 && buffer[1] === 0x50)) throw new ApiError(400, 'That file is not a valid PNG image.');
  fs.mkdirSync(getUploadsDir(), { recursive: true });
  const filename = `${newId('img')}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);
  res.status(201).json({ url: `/uploads/${filename}` });
});

/* --------------------------------- Import --------------------------------- */

app.post('/api/import/paste', (req, res) => {
  res.json(importFromPaste(req.body?.text, req.body?.sourceUrl));
});

app.post('/api/import/url', asyncRoute(async (req, res) => {
  const reader = { mode: req.kitchen.settings?.reader || 'auto', url: req.kitchen.settings?.readerUrl || '' };
  res.json(await importFromUrl(req.body?.url, { reader }));
}));

app.post('/api/import/video', asyncRoute(async (req, res) => {
  res.json(await importFromVideo(req.body?.url, req.body?.transcript || ''));
}));

app.post('/api/import/photo', asyncRoute(async (req, res) => {
  res.json(await importFromPhoto(req.body?.dataUrl));
}));

app.post('/api/import/pdf', asyncRoute(async (req, res) => {
  res.json(await importFromPdf(req.body?.dataUrl));
}));

app.post('/api/import/transcribe', asyncRoute(async (req, res) => {
  const audio = String(req.body?.audio || '');
  if (!audio) throw new ApiError(400, 'Record or upload a clip first.');
  try {
    const text = await transcribeSamples(audio);
    res.json({ text });
  } catch (error) {
    console.error('Speech reader failed:', error?.message || error);
    throw new ApiError(503, 'We could not read the speech in that clip. Try a shorter clip, or paste the recipe text instead.');
  }
}));

/* ------------------------------ Find on the web --------------------------- */

app.get(
  '/api/find',
  asyncRoute(async (req, res) => {
    const kitchen = {
      ...req.kitchen,
      recipes: visibleRecipeList(getDb(), req.user.id, req.kitchen)
    };
    const result = await findWebRecipes(req.query, kitchen);
    if (result.siteMemoryUpdated) {
      delete result.siteMemoryUpdated;
      saveStore();
    }
    res.json(result);
  })
);

/* ------------------------------ Saved websites --------------------------- */

app.get('/api/sites/favorites', (req, res) => {
  res.json({ favoriteSites: req.kitchen.favoriteSites || [] });
});

app.post('/api/sites/favorites', (req, res) => {
  const kitchen = req.kitchen;
  const now = new Date().toISOString();
  const entry = normalizeFavoriteSite({ site: req.body?.site, addedAt: now, lastVisitAt: now });
  if (!entry) throw new ApiError(400, 'Enter a website address, like thecookierookie.com.');
  kitchen.favoriteSites = Array.isArray(kitchen.favoriteSites) ? kitchen.favoriteSites : [];
  if (!kitchen.favoriteSites.some((item) => item.site === entry.site)) {
    if (kitchen.favoriteSites.length >= 30) throw new ApiError(400, 'You can save up to 30 websites.');
    kitchen.favoriteSites.push(entry);
    saveStore();
  }
  res.json({ favoriteSites: kitchen.favoriteSites });
});

app.delete('/api/sites/favorites/:site', (req, res) => {
  const kitchen = req.kitchen;
  const entry = normalizeFavoriteSite({ site: req.params.site });
  const site = entry?.site || String(req.params.site || '').toLowerCase();
  kitchen.favoriteSites = (kitchen.favoriteSites || []).filter((item) => item.site !== site);
  saveStore();
  res.json({ favoriteSites: kitchen.favoriteSites });
});

app.post(
  '/api/sites/favorites/:site/seen',
  asyncRoute(async (req, res) => {
    const kitchen = req.kitchen;
    const entry = normalizeFavoriteSite({ site: req.params.site });
    const site = entry?.site || String(req.params.site || '').toLowerCase();
    if (!(kitchen.favoriteSites || []).some((item) => item.site === site)) {
      throw new ApiError(404, 'Save this website first, then mark it as seen.');
    }
    // Remember today's page list so new recipes show up next time, even when sitemap dates are missing.
    let knownUrls = [];
    try {
      const result = await siteSitemap(site);
      knownUrls = (result.urls || []).slice(0, 4000);
    } catch {
      knownUrls = [];
    }
    const now = new Date().toISOString();
    kitchen.favoriteSites = (kitchen.favoriteSites || []).map((item) => {
      if (item.site !== site) return item;
      const next = { ...item, lastVisitAt: now };
      if (knownUrls.length) next.knownUrls = knownUrls;
      return next;
    });
    saveStore();
    res.json({ favoriteSites: kitchen.favoriteSites.map(({ site: name, addedAt, lastVisitAt }) => ({ site: name, addedAt, lastVisitAt })) });
  })
);

/* ----------------------------- Backup & restore --------------------------- */

function buildBackup(kitchen) {
  const attachments = {};
  for (const recipe of kitchen.recipes) {
    const match = String(recipe.image || '').match(/^\/uploads\/([A-Za-z0-9_.-]+)$/);
    if (!match || attachments[match[1]]) continue;
    const filename = match[1];
    if (!UPLOAD_NAME.test(filename)) continue;
    try {
      const buffer = fs.readFileSync(path.join(uploadsDir, filename));
      if (buffer.length > 8 * 1024 * 1024) continue;
      const ext = path.extname(filename).slice(1).toLowerCase();
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
      attachments[filename] = `data:${mime};base64,${buffer.toString('base64')}`;
    } catch {
      // Missing upload files are skipped so the rest of the backup still works.
    }
  }
  return {
    app: 'mise',
    version: 5,
    exportedAt: new Date().toISOString(),
    kitchen: {
      recipes: kitchen.recipes,
      cookbooks: kitchen.cookbooks,
      shopping: kitchen.shopping,
      mealPlan: kitchen.mealPlan,
      pantry: kitchen.pantry,
      planShares: kitchen.planShares || [],
      favoriteSites: (kitchen.favoriteSites || []).map(({ site, addedAt, lastVisitAt }) => ({ site, addedAt, lastVisitAt })),
      favoriteCookbooks: (kitchen.favoriteCookbooks || []).map(({ id, addedAt, lastVisitAt }) => ({ id, addedAt, lastVisitAt })),
      settings: kitchen.settings
    },
    attachments
  };
}

app.get('/api/backup', (req, res) => {
  const backup = buildBackup(req.kitchen);
  res.setHeader('Content-Disposition', 'attachment; filename="mise-kitchen-backup.json"');
  res.json(backup);
});

function restoreKitchen(rawBackup, db, currentUserId) {
  const source = rawBackup?.kitchen;
  if (rawBackup?.app !== 'mise' || !source || typeof source !== 'object' || !Array.isArray(source.recipes)) {
    throw new ApiError(400, 'That file is not a mise backup. Choose a backup file made by mise.');
  }
  if (source.recipes.length > 500) throw new ApiError(400, 'That backup has too many recipes to restore.');

  const usedTokens = collectShareTokens(db, currentUserId);

  const recipes = [];
  for (const raw of source.recipes) {
    if (!raw || typeof raw !== 'object') continue;
    let id = SAFE_ID.test(String(raw.id || '')) ? String(raw.id) : newId('r');
    if (recipes.some((recipe) => recipe.id === id)) id = newId('r');
    try {
      const existing = {
        id,
        catalogId: raw.catalogId ? String(raw.catalogId).slice(0, 90) : null,
        ratingSum: Number.isFinite(Number(raw.ratingSum)) ? Math.max(0, Number(raw.ratingSum)) : 0,
        ratingCount: Math.max(0, Math.round(Number(raw.ratingCount) || 0)),
        userRating: Number.isInteger(Number(raw.userRating)) && Number(raw.userRating) >= 1 && Number(raw.userRating) <= 5 ? Number(raw.userRating) : 0,
        shareToken: null,
        createdAt: isIsoDateString(raw.createdAt) ? raw.createdAt : new Date().toISOString()
      };
      const recipe = sanitizeRecipePayload({ ...raw, image: typeof raw.image === 'string' ? raw.image : '' }, existing);
      const token = typeof raw.shareToken === 'string' && /^[A-Za-z0-9_-]{6,60}$/.test(raw.shareToken) && !usedTokens.has(raw.shareToken)
        ? raw.shareToken
        : null;
      if (token) usedTokens.add(token);
      recipe.shareToken = token;
      recipe.notes = cleanString(raw.notes, 4000);
      recipe.cookCount = Math.min(10000, Math.max(0, Math.round(Number(raw.cookCount) || 0)));
      recipe.lastCookedAt = isIsoDateString(raw.lastCookedAt) ? raw.lastCookedAt : null;
      recipe.history = (Array.isArray(raw.history) ? raw.history : [])
        .slice(0, 100)
        .filter((entry) => entry && typeof entry === 'object')
        .map((entry) => ({
          id: SAFE_ID.test(String(entry.id || '')) ? String(entry.id) : newId('ck'),
          cookedAt: isIsoDateString(entry.cookedAt) ? entry.cookedAt : new Date().toISOString(),
          note: cleanString(entry.note, 500)
        }));
      recipes.push(recipe);
    } catch {
      // Skip a malformed recipe, but keep the rest of the backup.
    }
  }
  if (source.recipes.length > 0 && recipes.length === 0) {
    throw new ApiError(400, 'We could not read the recipes in that backup file.');
  }
  const recipeIds = new Set(recipes.map((recipe) => recipe.id));

  const cookbooks = [];
  for (const raw of (Array.isArray(source.cookbooks) ? source.cookbooks : []).slice(0, 200)) {
    if (!raw || typeof raw !== 'object') continue;
    let id = SAFE_ID.test(String(raw.id || '')) ? String(raw.id) : newId('cb');
    if (cookbooks.some((cookbook) => cookbook.id === id)) id = newId('cb');
    try {
      const cookbook = sanitizeCookbookPayload(
        {
          title: raw.title,
          description: raw.description,
          accent: raw.accent,
          recipeIds: Array.isArray(raw.recipeIds) ? raw.recipeIds : []
        },
        { id, createdAt: isIsoDateString(raw.createdAt) ? raw.createdAt : new Date().toISOString() },
        recipeIds
      );
      const cookbookToken =
        typeof raw.shareToken === 'string' && /^[A-Za-z0-9_-]{6,60}$/.test(raw.shareToken) && !usedTokens.has(raw.shareToken)
          ? raw.shareToken
          : null;
      if (cookbookToken) usedTokens.add(cookbookToken);
      cookbook.shareToken = cookbookToken;
      if (raw.copiedFrom && typeof raw.copiedFrom === 'object' && typeof raw.copiedFrom.cookbookId === 'string') {
        const ownerName = cleanString(raw.copiedFrom.ownerName, 80);
        const cookbookId = cleanString(raw.copiedFrom.cookbookId, 80);
        if (ownerName && cookbookId) {
          cookbook.copiedFrom = {
            ownerName,
            cookbookId,
            addedAt: isIsoDateString(raw.copiedFrom.addedAt) ? raw.copiedFrom.addedAt : new Date().toISOString()
          };
        }
      }
      if (raw.publishedSource && typeof raw.publishedSource === 'object') {
        const sourceId = cleanString(raw.publishedSource.cookbookId, 80);
        const sourceMeta = listPublishedCookbooks().find((item) => item.id === sourceId);
        if (sourceMeta) {
          cookbook.publishedSource = {
            cookbookId: sourceMeta.id,
            title: sourceMeta.title,
            author: sourceMeta.author,
            sourceName: sourceMeta.sourceName,
            sourceUrl: sourceMeta.sourceUrl,
            accent: sourceMeta.accent,
            tags: sourceMeta.tags || [],
            addedAt: isIsoDateString(raw.publishedSource.addedAt)
              ? raw.publishedSource.addedAt
              : new Date().toISOString()
          };
        }
      }
      cookbooks.push(cookbook);
    } catch {
      // Ignore a cookbook without a title.
    }
  }

  const shopping = [];
  for (const raw of (Array.isArray(source.shopping) ? source.shopping : []).slice(0, 3000)) {
    if (!raw || typeof raw !== 'object') continue;
    const name = cleanString(raw.name, 100);
    if (!name) continue;
    let amount = raw.amount === null || raw.amount === undefined || raw.amount === '' ? null : Number(raw.amount);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) amount = null;
    if (amount !== null) amount = roundAmount(amount, 2);
    let id = SAFE_ID.test(String(raw.id || '')) ? String(raw.id) : newId('sh');
    if (shopping.some((item) => item.id === id)) id = newId('sh');
    const sources = (Array.isArray(raw.sources) ? raw.sources : [])
      .slice(0, 20)
      .filter((s) => s && typeof s === 'object')
      .map((s) => ({
        recipeId: SAFE_ID.test(String(s.recipeId || '')) && recipeIds.has(String(s.recipeId)) ? String(s.recipeId) : null,
        title: cleanString(s.title, 120) || (s.recipeId ? 'Recipe' : 'Added manually'),
        multiplier: Number.isFinite(Number(s.multiplier)) && Number(s.multiplier) > 0 ? Number(s.multiplier) : 1
      }));
    const rawPrice = raw.price === null || raw.price === undefined || raw.price === '' ? null : Number(raw.price);
    const price = rawPrice !== null && Number.isFinite(rawPrice) && rawPrice >= 0 ? Math.min(1000000, roundAmount(rawPrice, 2)) : null;
    shopping.push({
      id,
      name,
      amount,
      unit: canonicalUnit(cleanString(raw.unit, 24)),
      price,
      checked: Boolean(raw.checked),
      sources: sources.length ? sources : [{ recipeId: null, title: 'Added manually', multiplier: 1 }],
      createdAt: isIsoDateString(raw.createdAt) ? raw.createdAt : new Date().toISOString()
    });
  }

  const mealPlan = [];
  for (const raw of (Array.isArray(source.mealPlan) ? source.mealPlan : []).slice(0, 2000)) {
    if (!raw || typeof raw !== 'object') continue;
    if (!isValidDateKey(raw.date) || !MEALS.includes(raw.meal) || !recipeIds.has(String(raw.recipeId))) continue;
    let id = SAFE_ID.test(String(raw.id || '')) ? String(raw.id) : newId('mp');
    if (mealPlan.some((entry) => entry.id === id)) id = newId('mp');
    mealPlan.push({
      id,
      date: raw.date,
      meal: raw.meal,
      recipeId: String(raw.recipeId),
      servings: Math.min(500, Math.max(1, Math.round(Number(raw.servings) || 1))),
      cookedAt: isIsoDateString(raw.cookedAt) ? raw.cookedAt : null,
      leftoverServings: Math.min(500, Math.max(0, Math.round(Number(raw.leftoverServings) || 0))),
      createdAt: isIsoDateString(raw.createdAt) ? raw.createdAt : new Date().toISOString()
    });
  }

  const pantry = [];
  for (const raw of (Array.isArray(source.pantry) ? source.pantry : []).slice(0, 300)) {
    if (!raw || typeof raw !== 'object') continue;
    const name = cleanString(raw.name, 80);
    if (!name || pantry.some((item) => normalizeItemName(item.name) === normalizeItemName(name))) continue;
    let id = SAFE_ID.test(String(raw.id || '')) ? String(raw.id) : newId('pa');
    if (pantry.some((item) => item.id === id)) id = newId('pa');
    pantry.push({ id, name });
  }

  const planShares = [];
  for (const raw of (Array.isArray(source.planShares) ? source.planShares : []).slice(0, 100)) {
    if (!raw || typeof raw !== 'object') continue;
    if (!isValidDateKey(raw.start) || !isValidDateKey(raw.end) || raw.start > raw.end) continue;
    const token =
      typeof raw.token === 'string' && /^[A-Za-z0-9_-]{6,60}$/.test(raw.token) && !usedTokens.has(raw.token)
        ? raw.token
        : null;
    if (!token) continue;
    usedTokens.add(token);
    let id = SAFE_ID.test(String(raw.id || '')) ? String(raw.id) : newId('ps');
    if (planShares.some((share) => share.id === id)) id = newId('ps');
    planShares.push({
      id,
      token,
      start: raw.start,
      end: raw.end,
      createdAt: isIsoDateString(raw.createdAt) ? raw.createdAt : new Date().toISOString()
    });
  }

  const attachments = rawBackup.attachments && typeof rawBackup.attachments === 'object' ? rawBackup.attachments : {};
  const referenced = new Set();
  for (const recipe of recipes) {
    const match = String(recipe.image || '').match(/^\/uploads\/([A-Za-z0-9_.-]+)$/);
    if (match && UPLOAD_NAME.test(match[1])) referenced.add(match[1]);
  }
  for (const filename of referenced) {
    const dataUrl = attachments[filename];
    if (typeof dataUrl !== 'string') continue;
    const match = dataUrl.match(/^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) continue;
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 6 * 1024 * 1024) continue;
    try {
      fs.mkdirSync(getUploadsDir(), { recursive: true });
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);
    } catch {
      // A photo that cannot be written does not block the rest of the restore.
    }
  }

  const favoriteSites = [];
  for (const raw of (Array.isArray(source.favoriteSites) ? source.favoriteSites : []).slice(0, 30)) {
    const entry = normalizeFavoriteSite(raw);
    if (entry && !favoriteSites.some((item) => item.site === entry.site)) favoriteSites.push(entry);
  }

  const favoriteCookbooks = [];
  for (const raw of (Array.isArray(source.favoriteCookbooks) ? source.favoriteCookbooks : []).slice(0, 60)) {
    const entry = normalizeFavoriteCookbook(raw);
    if (entry && !favoriteCookbooks.some((item) => item.id === entry.id)) favoriteCookbooks.push(entry);
  }

  return {
    recipes,
    cookbooks,
    shopping,
    mealPlan,
    pantry,
    planShares,
    favoriteSites,
    favoriteCookbooks,
    settings: normalizeSettings(source.settings)
  };
}

app.post('/api/backup/restore', (req, res) => {
  const db = getDb();
  const restored = restoreKitchen(req.body, db, req.user.id);
  db.kitchens[req.user.id] = restored;
  req.kitchen = restored;
  saveStore();
  res.json({ ok: true, state: stateFor(req) });
});

/* ---------------------------------- Static -------------------------------- */

app.use('/uploads', express.static(uploadsDir, { index: false, maxAge: '1h' }));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'That API route does not exist.' });
});

if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('*', (req, res) => {
    res.status(503).send('The app is not built yet. Run "npm run build" and restart the server.');
  });
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof ApiError || error instanceof ImportError || error instanceof WebSearchError || error instanceof PublishedError) {
    return res.status(error.status || 400).json({ error: error.message });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'That file is too large. Choose a smaller file.' });
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

// Checks every cookbook source once a day in the background, so cookbook cards can show a source that is down.
// The result is kept on disk with the cookbook cache. Set MISE_HEALTH_SCHEDULE=off to turn this off.
function scheduleCookbookHealth() {
  if (String(process.env.MISE_HEALTH_SCHEDULE || '').toLowerCase() === 'off') return;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const run = async () => {
    try {
      const snapshot = publishedHealthSnapshot();
      if (snapshot?.checkedAt && Date.now() - Date.parse(snapshot.checkedAt) < DAY_MS - 60 * 1000) return;
      const result = await checkPublishedHealth({ persist: true });
      console.log(`Cookbook sources checked: ${result.healthy}/${result.total} OK.`);
    } catch (error) {
      console.error('Cookbook source check failed:', error.message);
    }
  };
  const first = setTimeout(run, 45 * 1000);
  first.unref?.();
  const timer = setInterval(run, DAY_MS);
  timer.unref?.();
}

app.listen(port, '0.0.0.0', () => {
  console.log(`mise cookbook is running at http://0.0.0.0:${port}`);
  console.log(`Data file: ${getDataFile()}`);
  scheduleCookbookHealth();
});
