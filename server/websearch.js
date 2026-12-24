// Web recipe finder: turns a set of choices into a web search, then cleans and ranks the hits.
// Search providers: optional API keys (Brave, Serper, Tavily), then SearXNG (no key), then Bing.
import * as cheerio from 'cheerio';
import { normalizeText, singularize, tokenizeQuery } from '../shared/recipeSearch.js';
import {
  FIND_MEALS,
  FIND_DISH_TYPES,
  FIND_CUISINES,
  FIND_DIETS,
  FIND_METHODS,
  FIND_TIMES,
  FIND_OCCASIONS,
  FIND_SERVINGS,
  FIND_EFFORT,
  FIND_SITES
} from '../shared/webSearchOptions.js';

export class WebSearchError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9'
};

const MAX_RESULTS = 16;
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX = 80;

const BLOCKED_HOSTS = [
  'pinterest.com',
  'pin.it',
  'facebook.com',
  'instagram.com',
  'threads.net',
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  'twitter.com',
  'x.com',
  'snapchat.com',
  'linkedin.com',
  'reddit.com',
  'quora.com',
  'wikipedia.org',
  'wikihow.com',
  'amazon.com',
  'amazon.co.uk',
  'amazon.ca',
  'amazon.in',
  'amazon.de',
  'amazon.fr',
  'ebay.com',
  'walmart.com',
  'target.com',
  'etsy.com',
  'aliexpress.com',
  'temu.com',
  'booking.com',
  'tripadvisor.com',
  'healthline.com',
  'webmd.com',
  'mayoclinic.org',
  'medicalnewstoday.com',
  'verywellhealth.com',
  'verywellfit.com',
  'istockphoto.com',
  'shutterstock.com',
  'alamy.com',
  'gettyimages.com',
  'dreamstime.com',
  '123rf.com',
  'vecteezy.com',
  'freepik.com',
  'scribd.com',
  'slideshare.net',
  'github.com',
  'gitlab.com',
  'stackoverflow.com',
  'bing.com',
  'google.com',
  'yahoo.com',
  'duckduckgo.com',
  'yandex.com'
];

const NON_PAGE_EXT = /\.(pdf|jpe?g|png|gif|webp|svg|zip|rar|mp4|mp3|docx?|xlsx?|pptx?|csv|xml|rss)$/i;

function cleanText(value, max = 200) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

// Removes quotes, colons and other search operators from words a cook types.
function cleanWords(value, max = 80) {
  return cleanText(value, max)
    .replace(/["\\<>]/g, ' ')
    .replace(/[^\p{L}\p{N}\s'&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-\s]+/, '')
    .trim()
    .slice(0, max)
    .trim();
}

function firstValue(value) {
  if (Array.isArray(value)) return value.join(',');
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return '';
}

function splitTerms(raw, maxItems = 8, maxLength = 36) {
  const seen = new Set();
  const items = [];
  for (const part of firstValue(raw).split(/[,;\n]+/)) {
    const term = cleanWords(part, maxLength).toLowerCase();
    if (!term || seen.has(term)) continue;
    seen.add(term);
    items.push(term);
    if (items.length >= maxItems) break;
  }
  return items;
}

function pickOption(list, raw) {
  const value = cleanText(firstValue(raw), 40);
  return list.find((item) => String(item.value) === value) || null;
}

function normalizeSiteName(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const SITE_ALIASES = (() => {
  const map = new Map();
  const add = (alias, host) => {
    const key = normalizeSiteName(alias);
    if (key && !map.has(key)) map.set(key, host);
  };
  for (const site of FIND_SITES) {
    const host = site.value.toLowerCase();
    add(host, host);
    add(site.label, host);
    add(host.replace(/\.[a-z0-9]+$/, ''), host);
    for (const alias of site.aliases || []) add(alias, host);
  }
  return map;
})();

function isHostLike(value) {
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value);
}

function stripSiteFiller(value) {
  return String(value || '')
    .replace(/^(?:(?:recipes?|recipe)\s+from\s+|from\s+|on\s+|only\s+(?:from|on)\s+|site[:=]?\s*|website\s+)/i, '')
    .trim();
}

// Turns a website name ("Allrecipes", "bbc good food") or address into a host name.
function resolveSiteHost(raw) {
  const input = cleanText(firstValue(raw), 120);
  if (!input) return '';
  let text = input.toLowerCase().trim();
  text = text.replace(/^https?:\/\//, '').replace(/^www\./, '');
  text = text.split(/[/?#]/)[0].trim();
  if (!text) return '';
  if (isHostLike(text)) return text;
  const alias = SITE_ALIASES.get(normalizeSiteName(text));
  if (alias) return alias;
  if (/^[a-z0-9-]+$/.test(text) && text.length >= 3) return `${text}.com`;
  throw new WebSearchError('Enter a website name or address, like “allrecipes” or “bbcgoodfood.com”.', 400);
}

// Pulls a website out of the main search words: "allrecipes pasta" → site allrecipes.com, words "pasta".
function splitSiteFromQuery(rawQ) {
  const text = cleanText(firstValue(rawQ), 160).replace(/\s+/g, ' ').trim();
  if (!text) return { q: '', site: '' };
  const rest = stripSiteFiller(text);
  const tokens = rest.split(' ').filter(Boolean);
  if (!tokens.length) return { q: text, site: '' };
  const cleanRemaining = (value) => {
    let remaining = stripSiteFiller(value);
    if (/^recipes?$/i.test(remaining.trim())) remaining = '';
    return remaining;
  };
  const first = tokens[0].replace(/[.,;:!?]+$/, '');
  const firstHost = first.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  if (isHostLike(firstHost)) {
    return { q: cleanRemaining(tokens.slice(1).join(' ')), site: firstHost };
  }
  for (let n = Math.min(tokens.length, 4); n >= 1; n -= 1) {
    const candidate = tokens.slice(0, n).join(' ').replace(/[.,;:!?]+$/, '');
    const host = SITE_ALIASES.get(normalizeSiteName(candidate));
    if (!host) continue;
    return { q: cleanRemaining(tokens.slice(n).join(' ')), site: host };
  }
  return { q: text, site: '' };
}

function parseFindParams(rawQuery = {}) {
  const source = rawQuery && typeof rawQuery === 'object' ? rawQuery : {};
  const rawQ = firstValue(source.q);
  const fromQuery = splitSiteFromQuery(rawQ);
  const explicitSite = resolveSiteHost(source.site);
  const site = explicitSite || fromQuery.site;
  const q = cleanWords(fromQuery.site ? fromQuery.q : rawQ, 120);
  const dietRaw = firstValue(source.diet).toLowerCase();
  const dietAllowed = new Set(FIND_DIETS.map((item) => item.value));
  const diet = [...new Set(dietRaw.split(',').map((item) => cleanText(item, 30)).filter((item) => dietAllowed.has(item)))];
  const timeOption = pickOption(FIND_TIMES, source.time);
  const similarRaw = cleanText(firstValue(source.similar), 100);
  return {
    q,
    meal: pickOption(FIND_MEALS, source.meal),
    type: pickOption(FIND_DISH_TYPES, source.type),
    cuisine: pickOption(FIND_CUISINES, source.cuisine),
    diet,
    include: splitTerms(source.include),
    exclude: splitTerms(source.exclude),
    method: pickOption(FIND_METHODS, source.method),
    time: timeOption ? Number(timeOption.value) : 0,
    occasion: pickOption(FIND_OCCASIONS, source.occasion),
    servings: pickOption(FIND_SERVINGS, source.servings),
    effort: pickOption(FIND_EFFORT, source.effort),
    site,
    similarTo: similarRaw
  };
}

function hasCriteria(params) {
  return Boolean(
    params.q ||
      params.meal ||
      params.type ||
      params.cuisine ||
      params.diet.length ||
      params.include.length ||
      params.exclude.length ||
      params.method ||
      params.time ||
      params.occasion ||
      params.servings ||
      params.effort ||
      params.site ||
      params.similarTo
  );
}

function optionQuery(option) {
  return option ? option.query || option.label.toLowerCase() : '';
}

export function buildSearchQuery(params, similarRecipe = null) {
  const parts = [];
  const keywords = [];
  if (params.q) keywords.push(params.q);
  if (similarRecipe?.title) keywords.push(cleanWords(similarRecipe.title, 120));
  if (keywords.length) parts.push(keywords.filter(Boolean).join(' '));
  if (params.site) parts.push(`site:${params.site}`);

  const mealValue = params.meal?.value || (similarRecipe && !params.q ? similarRecipe.category : null);
  const meal = mealValue ? FIND_MEALS.find((item) => item.value === mealValue) : null;
  if (meal) parts.push(meal.label.toLowerCase());
  if (params.type) parts.push(optionQuery(params.type));
  if (params.cuisine) parts.push(optionQuery(params.cuisine));
  for (const item of FIND_DIETS) {
    if (params.diet.includes(item.value)) parts.push(optionQuery(item));
  }
  if (params.include.length) parts.push(params.include.join(' '));
  if (params.method) parts.push(optionQuery(params.method));
  if (params.time) parts.push(`under ${params.time} minutes`);
  if (params.occasion) parts.push(optionQuery(params.occasion));
  if (params.servings) parts.push(optionQuery(params.servings));
  if (params.effort) parts.push(optionQuery(params.effort));
  const positive = parts.filter(Boolean);
  // Leaving out the word "recipe" would hide the pages we want, so skip it.
  for (const term of params.exclude) {
    if (/^recipes?$/i.test(term)) continue;
    positive.push(/\s/.test(term) ? `-"${term}"` : `-${term}`);
  }
  const asked = positive.filter((part) => !part.startsWith('-')).join(' ');
  if (!/\brecipes?\b/i.test(asked)) positive.push('recipe');
  return cleanText(positive.join(' '), 400);
}

/* ------------------------------- Providers -------------------------------- */

async function safeFetch(url, options = {}, timeoutMs = 12000) {
  return fetch(url, {
    ...options,
    headers: { ...BROWSER_HEADERS, ...(options.headers || {}) },
    signal: AbortSignal.timeout(timeoutMs)
  });
}

async function runBrave(query) {
  const key = process.env.BRAVE_SEARCH_API_KEY;
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=20&search_lang=en&safesearch=moderate`;
  const res = await safeFetch(url, {
    headers: { Accept: 'application/json', 'X-Subscription-Token': key }
  });
  if (!res.ok) throw new Error(`Brave Search HTTP ${res.status}`);
  const data = await res.json();
  return (data?.web?.results || []).map((item) => ({
    title: cleanText(item.title, 200),
    url: String(item.url || ''),
    snippet: cleanText(item.description, 500)
  }));
}

async function runSerper(query) {
  const key = process.env.SERPER_API_KEY;
  const res = await safeFetch(
    'https://google.serper.dev/search',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': key, Accept: 'application/json' },
      body: JSON.stringify({ q: query, num: 20, gl: 'us', hl: 'en' })
    },
    15000
  );
  if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
  const data = await res.json();
  return (data?.organic || []).map((item) => ({
    title: cleanText(item.title, 200),
    url: String(item.link || ''),
    snippet: cleanText(item.snippet, 500)
  }));
}

async function runTavily(query) {
  const key = process.env.TAVILY_API_KEY;
  const res = await safeFetch(
    'https://api.tavily.com/search',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, Accept: 'application/json' },
      body: JSON.stringify({ query, max_results: 20, search_depth: 'basic' })
    },
    20000
  );
  if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
  const data = await res.json();
  return (data?.results || []).map((item) => ({
    title: cleanText(item.title, 200),
    url: String(item.url || ''),
    snippet: cleanText(item.content, 500)
  }));
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return n >= 32 && n <= 126 ? String.fromCharCode(n) : ' ';
    });
}

function plainSnippet(html) {
  return cleanText(decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')), 500);
}

async function runSearxng(query) {
  const base = (process.env.SEARXNG_URL || 'https://searxng.world').replace(/\/+$/, '');
  const url = `${base}/search?q=${encodeURIComponent(query)}&format=json&language=en-US&safesearch=0&categories=general`;
  const res = await safeFetch(url, { headers: { Accept: 'application/json' } }, 15000);
  if (!res.ok) throw new Error(`SearXNG HTTP ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data?.results) ? data.results : [];
  return list
    .map((item) => ({
      title: cleanText(item.title, 200),
      url: String(item.url || ''),
      snippet: plainSnippet(item.content || '')
    }))
    .filter((item) => item.url);
}

function decodeBingLink(href) {
  if (!href) return '';
  try {
    const url = new URL(href, 'https://www.bing.com');
    if (url.hostname.endsWith('bing.com') && url.pathname.startsWith('/ck/a')) {
      const payload = url.searchParams.get('u') || '';
      if (!payload.startsWith('a1')) return '';
      const decoded = Buffer.from(payload.slice(2), 'base64url').toString('utf8');
      return /^https?:\/\//i.test(decoded) ? decoded : '';
    }
    if (url.hostname.endsWith('bing.com') || url.hostname.endsWith('microsoft.com')) return '';
    return url.href;
  } catch {
    return '';
  }
}

async function runBing(query) {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&count=30&setlang=en-US&cc=US&form=QBLH`;
  const res = await safeFetch(url, { headers: { Accept: 'text/html,application/xhtml+xml' } });
  if (!res.ok) throw new Error(`Bing HTTP ${res.status}`);
  const html = (await res.text()).slice(0, 2_000_000);
  const $ = cheerio.load(html);
  const items = [];
  $('li.b_algo').each((index, element) => {
    const anchor = $(element).find('h2 a').first();
    const decoded = decodeBingLink(anchor.attr('href') || '');
    if (!decoded) return;
    const title = cleanText(anchor.text() || $(element).find('h2').first().text(), 200);
    const snippet = cleanText(
      $(element).find('.b_caption p').first().text() ||
        $(element).find('.b_caption').first().text() ||
        $(element).find('p').first().text(),
      500
    );
    if (title) items.push({ title, url: decoded, snippet });
  });
  return items;
}

function providerPlan() {
  const providers = [];
  if (process.env.BRAVE_SEARCH_API_KEY) providers.push({ label: 'Brave Search', run: runBrave });
  if (process.env.SERPER_API_KEY) providers.push({ label: 'Google via Serper', run: runSerper });
  if (process.env.TAVILY_API_KEY) providers.push({ label: 'Tavily', run: runTavily });
  providers.push({ label: 'SearXNG', run: runSearxng });
  providers.push({ label: 'Bing', run: runBing });
  return providers;
}

const searchCache = new Map();

async function searchWeb(query) {
  const cacheKey = query.toLowerCase();
  const now = Date.now();
  const cached = searchCache.get(cacheKey);
  if (cached && now - cached.time < CACHE_TTL_MS) return cached.value;
  if (cached) searchCache.delete(cacheKey);

  let sawSuccess = false;
  let lastItems = [];
  let lastProvider = '';
  let lastError = null;

  for (const provider of providerPlan()) {
    try {
      const items = await provider.run(query);
      sawSuccess = true;
      lastItems = items;
      lastProvider = provider.label;
      if (items.length > 0) break;
    } catch (error) {
      lastError = error;
      console.error(`Web search with ${provider.label} failed:`, error?.message || error);
    }
  }

  if (!sawSuccess) {
    throw new WebSearchError(
      'Web search is not available right now. Try again in a minute, or paste a recipe link on the Import page.',
      503
    );
  }

  const value = { items: lastItems, provider: lastProvider };
  if (searchCache.size >= CACHE_MAX) {
    const oldestKey = searchCache.keys().next().value;
    searchCache.delete(oldestKey);
  }
  searchCache.set(cacheKey, { time: now, value });
  return value;
}

/* ------------------------------ Clean and rank ----------------------------- */

function canonicalUrl(raw) {
  try {
    const url = new URL(String(raw || ''));
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    url.hash = '';
    const removable = [];
    for (const key of url.searchParams.keys()) {
      if (/^(utm_|fbclid$|gclid$|mc_|ref_|igshid$|s_cid$)/i.test(key)) removable.push(key);
    }
    for (const key of removable) url.searchParams.delete(key);
    const pathName = url.pathname.replace(/\/+$/, '') || '/';
    const port = url.port ? `:${url.port}` : '';
    return `${url.protocol}//${url.hostname.toLowerCase()}${port}${pathName}${url.search}`;
  } catch {
    return '';
  }
}

function displayDomain(host) {
  return host.toLowerCase().replace(/^www\./, '');
}

function isBlockedHost(host) {
  const h = host.toLowerCase();
  if (h.includes('pinterest.')) return true;
  return BLOCKED_HOSTS.some((rule) => h === rule || h.endsWith(`.${rule}`));
}

function titleFromUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const segment = url.pathname.split('/').filter(Boolean).pop() || '';
    let slug = decodeURIComponent(segment)
      .replace(/\.(html?|php|aspx?)$/i, '')
      .replace(/[-_]\d{3,}$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    if (!slug || /^(recipe|recipes|index|home|default)$/i.test(slug)) return '';
    const small = new Set(['and', 'or', 'with', 'the', 'a', 'an', 'of', 'in', 'for', 'to']);
    return slug
      .split(' ')
      .map((word, index) => (index > 0 && small.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
      .join(' ')
      .replace(/\bIi\b/g, 'II')
      .replace(/\bIii\b/g, 'III')
      .replace(/\bIv\b/g, 'IV')
      .slice(0, 90);
  } catch {
    return '';
  }
}

function cleanResultTitle(rawTitle, url, host) {
  const title = cleanText(rawTitle, 200);
  if (!title || /^link to /i.test(title) || /^(access denied|just a moment|attention required|forbidden|404)/i.test(title)) {
    return titleFromUrl(url) || displayDomain(host);
  }
  return title;
}

function termWords(term) {
  return normalizeText(term)
    .split(' ')
    .filter(Boolean)
    .map(singularize)
    .filter((word) => word.length > 1);
}

function containsTerm(wordSet, term) {
  const words = termWords(term);
  if (!words.length) return false;
  return words.every((word) => wordSet.has(word));
}

function matchesOption(wordSet, option) {
  if (!option) return true;
  return [optionQuery(option), ...(option.match || [])].some((term) => containsTerm(wordSet, term));
}

const JUNK_TITLE = /(stock photos?|royalty[- ]free|latest news|breaking news|videos? and photos|news, videos|shop now|coupon|promo code)/i;
const JUNK_PATH = /^\/(news|photos?|images?|videos?|stock|sports?|entertainment|weather|obituaries)(\/|$)/i;

function isJunkResult(title, path) {
  return JUNK_TITLE.test(title) || JUNK_PATH.test(path);
}

function detectTimeMinutes(text) {
  const normalized = normalizeText(text);
  const hours = normalized.match(/\b(\d{1,2})\s*(?:hours?|hrs?)\s*(?:and\s*)?(?:(\d{1,2})\s*(?:minutes?|mins?))?/);
  if (hours) {
    const minutes = Number(hours[1]) * 60 + Number(hours[2] || 0);
    if (minutes >= 10 && minutes <= 720) return minutes;
  }
  const mins = normalized.match(/\b(\d{1,3})\s*(?:minutes?|mins?|min)\b/);
  if (mins) {
    const minutes = Number(mins[1]);
    if (minutes >= 3 && minutes <= 720) return minutes;
  }
  return 0;
}

function formatMinutes(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

function selectedSoftTerms(params) {
  const terms = [];
  const add = (value) => {
    const text = cleanText(value, 60).toLowerCase();
    if (text && !terms.includes(text)) terms.push(text);
  };
  if (params.meal) add(params.meal.label);
  if (params.type) add(optionQuery(params.type));
  if (params.cuisine) add(optionQuery(params.cuisine));
  for (const item of FIND_DIETS) if (params.diet.includes(item.value)) add(optionQuery(item));
  if (params.method) add(optionQuery(params.method));
  if (params.occasion) add(optionQuery(params.occasion));
  if (params.servings) add(optionQuery(params.servings));
  if (params.effort) add(optionQuery(params.effort));
  return terms;
}

function rankResults(rawItems, params, similarRecipe, kitchen) {
  const softTerms = selectedSoftTerms(params).map((term) => ({
    term,
    words: termWords(term)
  }));
  const keywordTokens = tokenizeQuery(`${params.q || ''} ${similarRecipe?.title || ''}`);
  const similarCanonical = canonicalUrl(similarRecipe?.sourceUrl || '');
  const savedByUrl = new Map();
  for (const recipe of kitchen?.recipes || []) {
    const canonical = canonicalUrl(recipe.sourceUrl || '');
    if (canonical && !savedByUrl.has(canonical)) savedByUrl.set(canonical, recipe);
  }

  const siteHost = params.site || '';
  const siteBrowsing = Boolean(siteHost) && keywordTokens.length === 0 && softTerms.length === 0;
  const seen = new Set();
  const candidates = [];
  rawItems.forEach((item, index) => {
    const canonical = canonicalUrl(item.url);
    if (!canonical) return;
    let parsed;
    try {
      parsed = new URL(canonical);
    } catch {
      return;
    }
    const host = parsed.hostname.toLowerCase();
    if (isBlockedHost(host)) return;
    if (siteHost && host !== siteHost && !host.endsWith(`.${siteHost}`)) return;
    if (NON_PAGE_EXT.test(parsed.pathname)) return;
    if (isJunkResult(cleanText(item.title, 200), parsed.pathname.toLowerCase())) return;
    if (seen.has(canonical)) return;
    seen.add(canonical);
    if (similarCanonical && canonical === similarCanonical) return;

    const title = cleanResultTitle(item.title, canonical, host);
    const snippet = plainSnippet(item.snippet || '');
    const haystack = `${title} ${snippet}`;
    const wordList = normalizeText(haystack)
      .split(' ')
      .filter(Boolean)
      .map(singularize);
    const wordSet = new Set(wordList);

    if (params.exclude.some((term) => containsTerm(wordSet, term))) return;

    const matchedIngredients = params.include.filter((term) => containsTerm(wordSet, term));
    const typeMatch = matchesOption(wordSet, params.type);
    const timeMinutes = detectTimeMinutes(haystack);
    const path = parsed.pathname.toLowerCase();
    const recipePath = /\/recipes?\//.test(path) || /(^|\/)recipes?(\/|$)/.test(path);
    let keywordHits = 0;
    let score = 0;

    for (const token of keywordTokens) {
      const base = singularize(token);
      if (wordSet.has(base)) {
        score += 2.5;
        keywordHits += 1;
      } else if (base.length >= 4 && wordList.some((word) => word.length >= 5 && word.startsWith(base))) {
        score += 2;
        keywordHits += 1;
      }
    }
    score += matchedIngredients.length * 3;
    let softMatched = 0;
    for (const { words } of softTerms) {
      if (words.length && words.every((word) => wordSet.has(word))) softMatched += 1;
    }
    score += softMatched * 1.5;
    if (softTerms.length && softMatched === 0) score -= 1.5;

    // Leave out pages that show no sign at all of being a recipe.
    const looksLikeRecipe =
      recipePath ||
      /\brecipes?\b/i.test(haystack) ||
      matchedIngredients.length > 0 ||
      keywordHits > 0 ||
      softMatched > 0 ||
      siteBrowsing;
    if (!looksLikeRecipe) return;

    const segments = path.split('/').filter(Boolean);
    if (/\/recipes?\//.test(path)) score += 3;
    else if (/(^|\/)recipes?(\/|$)/.test(path)) score += 2;
    if (/collection|category|collections|topics|roundup|ideas|article|tag\//.test(path)) score -= 3;
    if (segments.length === 0) score -= 5;
    if (segments.length === 1 && /^(recipes?|food|cooking|cuisine)$/i.test(segments[0])) score -= 3;
    if (/^\d+\s/.test(title) || /\b(best|top)\b.*\brecipes\b/i.test(title)) score -= 1.5;
    if (params.time && timeMinutes) {
      score += timeMinutes <= params.time ? 2.5 : -2.5;
    }

    const saved = savedByUrl.get(canonical) || null;
    candidates.push({
      score,
      index,
      host,
      typeMatch,
      data: {
        title,
        url: canonical,
        domain: displayDomain(host),
        snippet: snippet.slice(0, 420),
        matchedIngredients,
        timeHint: timeMinutes ? `≈ ${formatMinutes(timeMinutes)}` : '',
        savedRecipeId: saved?.id || null,
        savedRecipeTitle: saved?.title || ''
      }
    });
  });

  const typed = params.type ? candidates.filter((candidate) => candidate.typeMatch) : candidates;
  const pool = params.type && typed.length >= 3 ? typed : candidates;
  pool.sort((a, b) => b.score - a.score || a.index - b.index);

  const chosen = [];
  const perHost = new Map();
  for (const hostLimit of [2, 3, 99]) {
    for (const candidate of pool) {
      if (chosen.length >= MAX_RESULTS) break;
      if (chosen.includes(candidate)) continue;
      const count = perHost.get(candidate.host) || 0;
      if (count >= hostLimit) continue;
      chosen.push(candidate);
      perHost.set(candidate.host, count + 1);
    }
    if (chosen.length >= MAX_RESULTS) break;
  }
  chosen.sort((a, b) => b.score - a.score || a.index - b.index);
  return chosen.map((candidate) => candidate.data);
}

/* --------------------------------- Public --------------------------------- */

export async function findWebRecipes(rawQuery, kitchen) {
  const params = parseFindParams(rawQuery);
  if (!hasCriteria(params)) {
    throw new WebSearchError('Add a dish name, an ingredient, or a choice to start a web search.', 400);
  }

  let similarRecipe = null;
  if (params.similarTo) {
    similarRecipe = (kitchen?.recipes || []).find((recipe) => recipe.id === params.similarTo) || null;
    if (!similarRecipe) {
      throw new WebSearchError('That saved recipe is not in your kitchen any more. Pick another one, or clear “More like a saved recipe”.', 400);
    }
  }

  const query = buildSearchQuery(params, similarRecipe);
  const { items, provider } = await searchWeb(query);
  const results = rankResults(items, params, similarRecipe, kitchen);
  return {
    query,
    provider,
    site: params.site || '',
    results,
    total: results.length,
    similarTo: similarRecipe ? { id: similarRecipe.id, title: similarRecipe.title } : null
  };
}
