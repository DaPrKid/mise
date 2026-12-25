const CACHE_KEY = 'mise_state_cache';

function readStateCache() {
  try {
    return JSON.parse(window.localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeStateCache(state) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing or a full storage quota should not break the app.
  }
}

export function clearOfflineCache() {
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Nothing to clear.
  }
  try {
    if (typeof caches !== 'undefined') {
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((key) => key.endsWith('-api')).map((key) => caches.delete(key))))
        .catch(() => {});
    }
  } catch {
    // Cache storage is optional.
  }
}

async function request(path, options = {}) {
  const config = { ...options };
  if (config.body !== undefined) {
    config.headers = { 'Content-Type': 'application/json', ...(config.headers || {}) };
    config.body = JSON.stringify(config.body);
  }
  let response;
  try {
    response = await fetch(path, config);
  } catch {
    const method = String(config.method || 'GET').toUpperCase();
    if (method === 'GET' && path === '/api/state') {
      const cached = readStateCache();
      if (cached) return { ...cached, offline: true };
    }
    if (method === 'GET' && path === '/api/auth/me') {
      const cached = readStateCache();
      if (cached) return { user: cached.user || null };
    }
    const error = new Error('Could not reach the kitchen server. Check your connection and try again.');
    error.code = 'offline';
    throw error;
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (response.headers.get('X-Mise-Offline') === '1') {
    data = { ...data, offline: true };
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/')) {
      window.dispatchEvent(new Event('mise:unauthorized'));
    }
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  me: () => request('/api/auth/me'),
  signup: (payload) => request('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST', body: {} }),
  resetPassword: (payload) => request('/api/auth/reset', { method: 'POST', body: payload }),
  getRecoveryCode: (password) => request('/api/auth/recovery-code', { method: 'POST', body: { password } }),
  changeEmail: (payload) => request('/api/auth/email', { method: 'POST', body: payload }),
  setupTwoFactor: () => request('/api/auth/2fa/setup', { method: 'POST', body: {} }),
  enableTwoFactor: (code) => request('/api/auth/2fa/enable', { method: 'POST', body: { code } }),
  disableTwoFactor: (payload) => request('/api/auth/2fa/disable', { method: 'POST', body: payload }),
  getSessions: () => request('/api/auth/sessions'),
  deleteSession: (id) => request(`/api/auth/sessions/${id}`, { method: 'DELETE' }),
  signOutOtherSessions: () => request('/api/auth/sessions/sign-out-others', { method: 'POST', body: {} }),

  listUsers: () => request('/api/users'),
  createUser: (payload) => request('/api/users', { method: 'POST', body: payload }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),

  getState: async () => {
    const state = await request('/api/state');
    if (!state.offline) writeStateCache(state);
    return state;
  },

  createRecipe: (payload) => request('/api/recipes', { method: 'POST', body: payload }),
  updateRecipe: (id, payload) => request(`/api/recipes/${id}`, { method: 'PUT', body: payload }),
  deleteRecipe: (id) => request(`/api/recipes/${id}`, { method: 'DELETE' }),
  rateRecipe: (id, rating) => request(`/api/recipes/${id}/rate`, { method: 'POST', body: { rating } }),
  setRecipePrivate: (id, isPrivate) =>
    request(`/api/recipes/${id}/visibility`, { method: 'PATCH', body: { private: isPrivate } }),
  shareRecipe: (id) => request(`/api/recipes/${id}/share`, { method: 'POST' }),
  getSharedRecipe: (token) => request(`/api/share/${token}`),
  updateRecipeNotes: (id, notes) => request(`/api/recipes/${id}/notes`, { method: 'PUT', body: { notes } }),
  markCooked: (id, payload = {}) => request(`/api/recipes/${id}/cooked`, { method: 'POST', body: payload }),
  deleteHistoryEntry: (recipeId, entryId) =>
    request(`/api/recipes/${recipeId}/history/${entryId}`, { method: 'DELETE' }),

  createCookbook: (payload) => request('/api/cookbooks', { method: 'POST', body: payload }),
  updateCookbook: (id, payload) => request(`/api/cookbooks/${id}`, { method: 'PUT', body: payload }),
  deleteCookbook: (id) => request(`/api/cookbooks/${id}`, { method: 'DELETE' }),
  addRecipeToCookbook: (cookbookId, recipeId) =>
    request(`/api/cookbooks/${cookbookId}/recipes`, { method: 'POST', body: { recipeId } }),
  removeRecipeFromCookbook: (cookbookId, recipeId) =>
    request(`/api/cookbooks/${cookbookId}/recipes/${recipeId}`, { method: 'DELETE' }),
  shareCookbook: (id) => request(`/api/cookbooks/${id}/share`, { method: 'POST' }),
  getSharedCookbook: (token) => request(`/api/share/cookbook/${token}`),
  communityCookbooks: () => request('/api/community/cookbooks'),
  addCommunityCookbook: (id) => request(`/api/community/cookbooks/${id}/add`, { method: 'POST', body: {} }),
  saveSharedRecipe: (id, cookbookId = '') =>
    request(`/api/recipes/${id}/save`, { method: 'POST', body: { cookbookId } }),

  publishedCookbooks: () => request('/api/published/cookbooks'),
  publishedCookbook: (
    id,
    { page = 0, type = '', q = '', hideSaved = false, maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}
  ) => {
    const params = new URLSearchParams();
    if (Number(page) > 0) params.set('page', String(page));
    if (type) params.set('type', type);
    if (q) params.set('q', q);
    if (hideSaved) params.set('hideSaved', '1');
    if (Number(maxTime) > 0) params.set('maxTime', String(maxTime));
    if (Number(maxCost) > 0) params.set('maxCost', String(maxCost));
    if (diet) params.set('diet', diet);
    if (onePan) params.set('onePan', '1');
    if (sort) params.set('sort', sort);
    const query = params.toString();
    return request(`/api/published/cookbooks/${encodeURIComponent(id)}${query ? `?${query}` : ''}`);
  },
  refreshPublishedCookbook: (
    id,
    { page = 0, type = '', q = '', hideSaved = false, maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}
  ) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/refresh`, {
      method: 'POST',
      body: { page, type, q, hideSaved, maxTime, maxCost, diet, onePan, sort }
    }),
  pickPublishedRecipe: (id, { type = '', q = '' } = {}) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (q) params.set('q', q);
    const query = params.toString();
    return request(`/api/published/cookbooks/${encodeURIComponent(id)}/pick${query ? `?${query}` : ''}`);
  },
  publishedRecipe: (id, url) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/recipe`, { method: 'POST', body: { url } }),
  addPublishedToPlan: (id, url, { date, meal, servings }) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/plan`, {
      method: 'POST',
      body: { url, date, meal, servings }
    }),
  addPublishedToShopping: (id, url, servings) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/shopping`, {
      method: 'POST',
      body: { url, servings }
    }),
  planPublishedWeek: (
    id,
    {
      start = '',
      days = 5,
      meal = 'dinner',
      servings = '',
      type = '',
      q = '',
      shuffle = false,
      addToShopping = false,
      maxTime = 0,
      maxCost = 0,
      diet = '',
      onePan = false,
      sort = ''
    } = {}
  ) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/plan-week`, {
      method: 'POST',
      body: { start, days, meal, servings, type, q, shuffle, addToShopping, maxTime, maxCost, diet, onePan, sort }
    }),
  publishedMake: (id, { type = '', q = '', maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (q) params.set('q', q);
    if (Number(maxTime) > 0) params.set('maxTime', String(maxTime));
    if (Number(maxCost) > 0) params.set('maxCost', String(maxCost));
    if (diet) params.set('diet', diet);
    if (onePan) params.set('onePan', '1');
    if (sort) params.set('sort', sort);
    const query = params.toString();
    return request(`/api/published/cookbooks/${encodeURIComponent(id)}/make${query ? `?${query}` : ''}`);
  },
  pantryMake: () => request('/api/pantry/make'),
  savePublishedRecipe: (id, url, options = {}) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/save`, {
      method: 'POST',
      body: { url, text: options.text || '', cookbookId: options.cookbookId || '' }
    }),
  publishedFollows: () => request('/api/published/follows'),
  followPublishedCookbook: (id) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/follow`, { method: 'POST', body: {} }),
  unfollowPublishedCookbook: (id) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/follow`, { method: 'DELETE' }),
  markPublishedSeen: (id) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/seen`, { method: 'POST', body: {} }),
  addPublishedCookbook: (id) =>
    request(`/api/published/cookbooks/${encodeURIComponent(id)}/add`, { method: 'POST', body: {} }),
  searchPublished: ({ q = '', tag = '', hideSaved = false } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (tag) params.set('tag', tag);
    if (hideSaved) params.set('hideSaved', '1');
    const query = params.toString();
    return request(`/api/published/search${query ? `?${query}` : ''}`);
  },
  publishedHealth: () => request('/api/published/health', { method: 'POST', body: {} }),

  discover: (options = {}, legacyCategory = '') => {
    const opts = typeof options === 'string' ? { q: options, category: legacyCategory } : options || {};
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(opts)) {
      if (value === undefined || value === null || value === '' || value === false) continue;
      params.set(key, value === true ? '1' : String(value));
    }
    const query = params.toString();
    return request(`/api/discover${query ? `?${query}` : ''}`);
  },
  addDiscoveredRecipe: (catalogId, cookbookIds = []) =>
    request(`/api/discover/${catalogId}/add`, { method: 'POST', body: { cookbookIds } }),

  addRecipeToShopping: (recipeId, servings) =>
    request('/api/shopping/from-recipe', { method: 'POST', body: { recipeId, servings } }),
  addShoppingItem: (payload) => request('/api/shopping/manual', { method: 'POST', body: payload }),
  updateShoppingItem: (id, payload) =>
    request(`/api/shopping/${id}`, {
      method: 'PATCH',
      body: typeof payload === 'object' && payload !== null ? payload : { checked: payload }
    }),
  deleteShoppingItem: (id) => request(`/api/shopping/${id}`, { method: 'DELETE' }),
  clearCheckedShopping: () => request('/api/shopping/clear-checked', { method: 'POST' }),
  combineShopping: () => request('/api/shopping/combine', { method: 'POST', body: {} }),
  refreshShoppingPrices: () => request('/api/shopping/prices', { method: 'POST', body: {} }),

  addPantryItem: (name) => request('/api/pantry', { method: 'POST', body: { name } }),
  deletePantryItem: (id) => request(`/api/pantry/${id}`, { method: 'DELETE' }),

  addMealPlanEntry: (payload) => request('/api/meal-plan', { method: 'POST', body: payload }),
  updateMealPlanEntry: (id, payload) => request(`/api/meal-plan/${id}`, { method: 'PATCH', body: payload }),
  deleteMealPlanEntry: (id) => request(`/api/meal-plan/${id}`, { method: 'DELETE' }),
  addMealPlanToShopping: (start, end) => request('/api/meal-plan/to-shopping', { method: 'POST', body: { start, end } }),
  cookMealPlanEntry: (id, payload = {}) =>
    request(`/api/meal-plan/${id}/cooked`, { method: 'POST', body: payload }),
  sharePlan: (start, end) => request('/api/meal-plan/share', { method: 'POST', body: { start, end } }),
  getSharedPlan: (token) => request(`/api/share/plan/${token}`),

  updateSettings: (payload) => request('/api/settings', { method: 'PATCH', body: payload }),

  searchStores: (zip) => request(`/api/stores/search?zip=${encodeURIComponent(zip)}`),
  addStore: (payload) => request('/api/stores', { method: 'POST', body: payload }),
  deleteStore: (id) => request(`/api/stores/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  searchStoreProducts: (id, q = '') => {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return request(`/api/stores/${encodeURIComponent(id)}/products${query}`);
  },
  addStoreProduct: (id, payload) =>
    request(`/api/stores/${encodeURIComponent(id)}/products`, { method: 'POST', body: payload }),

  uploadImage: (dataUrl) => request('/api/uploads/image', { method: 'POST', body: { dataUrl } }),
  getBackup: () => request('/api/backup'),
  restoreBackup: (backup) => request('/api/backup/restore', { method: 'POST', body: backup }),

  importPaste: (text, sourceUrl = '') => request('/api/import/paste', { method: 'POST', body: { text, sourceUrl } }),
  importUrl: (url) => request('/api/import/url', { method: 'POST', body: { url } }),
  importVideo: (url, transcript) => request('/api/import/video', { method: 'POST', body: { url, transcript } }),
  importPhoto: (dataUrl) => request('/api/import/photo', { method: 'POST', body: { dataUrl } }),
  importPdf: (dataUrl) => request('/api/import/pdf', { method: 'POST', body: { dataUrl } }),
  transcribeAudio: (audio) => request('/api/import/transcribe', { method: 'POST', body: { audio } }),

  findWeb: (query = '') => request(`/api/find${query ? `?${query}` : ''}`),

  addFavoriteSite: (site) => request('/api/sites/favorites', { method: 'POST', body: { site } }),
  removeFavoriteSite: (site) => request(`/api/sites/favorites/${encodeURIComponent(site)}`, { method: 'DELETE' }),
  markSiteVisited: (site) => request(`/api/sites/favorites/${encodeURIComponent(site)}/seen`, { method: 'POST', body: {} })
};
