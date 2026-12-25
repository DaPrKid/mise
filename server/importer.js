import * as cheerio from 'cheerio';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readTextFromImage } from './ocr.js';
import { getUploadsDir } from './store.js';
import { findMediaUrl, transcribeMediaUrl } from './speech.js';
import { validatePublicUrl, safeFetch, PublicUrlError } from './safeUrl.js';

const require = createRequire(import.meta.url);
import {
  parseRecipeText,
  parseIngredientLine,
  parseIsoDuration,
  parseServings,
  parseDurationText as parseDurationTextLoose,
  extractEquipment,
  classifyCategory,
  stripHtml,
  decodeHtml,
  titleCaseFirst
} from './parsers.js';

export class ImportError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9'
};

// Some sites refuse browsers on server addresses but still send the page to link-preview bots or plain clients.
// Instagram also sends the full caption and photo to link-preview readers.
const LINK_PREVIEW_HEADERS = {
  'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  Accept: 'text/html,*/*'
};
const CURL_HEADERS = { 'User-Agent': 'curl/8.5.0', Accept: '*/*' };
const FALLBACK_CLIENT_HEADERS = [
  LINK_PREVIEW_HEADERS,
  {
    'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    Accept: 'text/html,*/*'
  },
  CURL_HEADERS
];
const BLOCK_STATUSES = [401, 402, 403, 429];

// Checks the link is public, including names that resolve to the local network.
export async function validateHttpUrl(input) {
  try {
    return await validatePublicUrl(input);
  } catch (error) {
    if (error instanceof PublicUrlError) throw new ImportError(error.message);
    throw new ImportError('Enter a full link starting with http:// or https://.');
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  try {
    return await safeFetch(
      url,
      { ...options, headers: { ...BROWSER_HEADERS, ...(options.headers || {}) } },
      timeoutMs
    );
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new ImportError('That site took too long to respond. Try again, or paste the recipe text instead.');
    }
    if (error instanceof PublicUrlError) throw new ImportError(error.message);
    throw new ImportError('We could not reach that link. Check the address and try again, or paste the recipe text instead.');
  }
}

function blockedPageError(status = 403) {
  const error = new ImportError(
    `That site blocked automatic reading (HTTP ${status}). Use the Send to mise extension or the bookmarklet, or copy the recipe text and use the Paste text tab.`
  );
  error.code = 'blocked';
  return error;
}

// Some sites send a 200 page that is only a bot check or an error notice, not the recipe.
function looksBlockedHtml(html) {
  const text = String(html || '');
  const head = text.slice(0, 5000);
  if (/<title>\s*(?:just a moment|attention required|access denied|forbidden|403 forbidden|404 not found|page not found)/i.test(head)) return true;
  if (/just a moment\.\.\.|checking your browser before accessing|enable javascript and cookies to continue|cf-chl|cf_chl_opt|challenge-platform|ddos-guard|attention required!? \| cloudflare/i.test(head)) return true;
  if (text.length < 350 && !/<(?:article|main|body)/i.test(text)) return true;
  return false;
}

async function fetchPage(url, timeoutMs = 15000) {
  let res = await fetchWithTimeout(url, {}, timeoutMs);
  if (BLOCK_STATUSES.includes(res.status)) {
    // Some sites only refuse the first bare request. Try again like a browser that followed a link.
    try {
      res = await fetchWithTimeout(
        url,
        {
          headers: {
            Referer: `${new URL(url).origin}/`,
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Site': 'same-origin',
            'Upgrade-Insecure-Requests': '1'
          }
        },
        timeoutMs
      );
    } catch {
      // Keep the first response and show the friendly message below.
    }
  }
  if (BLOCK_STATUSES.includes(res.status)) {
    for (const headers of FALLBACK_CLIENT_HEADERS) {
      try {
        res = await fetchWithTimeout(url, { headers }, timeoutMs);
        if (res.ok) break;
      } catch {
        // Try the next client headers.
      }
    }
  }
  if (!res.ok) {
    const blocked = [401, 402, 403, 429, 451].includes(res.status);
    if (blocked) throw blockedPageError(res.status);
    throw new ImportError(`That site did not return the recipe page (HTTP ${res.status}). Check the link, or paste the recipe text instead.`);
  }
  const type = res.headers.get('content-type') || '';
  if (type && !/html|xml|text\/plain/i.test(type)) {
    throw new ImportError('That link does not point to a web page. Check the address and try again.');
  }
  const html = await res.text();
  if (looksBlockedHtml(html)) throw blockedPageError(res.status || 403);
  return html.slice(0, 3_000_000);
}

function archivedHtmlOk(html) {
  const text = String(html || '');
  if (text.length < 500 || !/recipe|ingredient/i.test(text)) return '';
  if (looksBlockedHtml(text)) return '';
  return text.slice(0, 3_000_000);
}

// Wayback answers Node fetch with HTTP 429, so archive requests use the plain https client.
// Every link and redirect target is checked first, the same as fetchWithTimeout.
function nodeGetText(targetUrl, timeoutMs = 20000, redirects = 3) {
  const empty = { ok: false, status: 0, type: '', text: '' };
  return validatePublicUrl(targetUrl)
    .catch(() => null)
    .then((parsed) => {
      if (!parsed) return empty;
      return new Promise((resolve) => {
        const client = parsed.protocol === 'http:' ? http : https;
        let settled = false;
        const finish = (value) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        const req = client.get(
          parsed,
          {
            headers: {
              'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
              Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.7'
            }
          },
          (res) => {
            const status = res.statusCode || 0;
            const type = String(res.headers['content-type'] || '');
            const chunks = [];
            const done = () =>
              finish({ ok: status >= 200 && status < 300, status, type, text: Buffer.concat(chunks).toString('utf8') });
            if (status >= 300 && status < 400 && res.headers.location && redirects > 0) {
              res.resume();
              nodeGetText(new URL(res.headers.location, parsed).href, timeoutMs, redirects - 1).then(finish);
              return;
            }
            let size = 0;
            res.on('data', (chunk) => {
              size += chunk.length;
              if (size > 3_500_000) {
                req.destroy();
                done();
                return;
              }
              chunks.push(chunk);
            });
            res.on('end', done);
            res.on('error', () => finish({ ...empty, status, type }));
          }
        );
        req.setTimeout(timeoutMs, () => {
          req.destroy();
          finish(empty);
        });
        req.on('error', () => finish(empty));
      });
    });
}

async function readWaybackSnapshot(snapshotUrl) {
  const page = await nodeGetText(snapshotUrl, 20000);
  if (!page.ok) return '';
  if (page.type && !/html|xml|text\/plain/i.test(page.type)) return '';
  return archivedHtmlOk(page.text);
}

async function fetchArchivedPage(url) {
  try {
    const res = await nodeGetText(
      `https://archive.org/wayback/available?url=${encodeURIComponent(url.href)}`,
      8000
    );
    if (res.ok) {
      const info = JSON.parse(res.text);
      const snap = info?.archived_snapshots?.closest;
      if (snap?.available && snap.url && String(snap.status) === '200') {
        const snapshotUrl = String(snap.url).replace(/\/web\/(\d+)\//, '/web/$1id_/');
        const html = await readWaybackSnapshot(snapshotUrl);
        if (html) return html;
      }
    }
  } catch {
    // Try the archive list and latest copy below.
  }
  try {
    const cdx = await nodeGetText(
      `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(url.href)}&output=json&filter=statuscode:200&filter=mimetype:text/html&fl=timestamp,original&limit=-3&collapse=digest`,
      10000
    );
    if (cdx.ok) {
      const rows = JSON.parse(cdx.text);
      for (const row of (Array.isArray(rows) ? rows.slice(1) : []).reverse()) {
        if (!Array.isArray(row) || row.length < 2) continue;
        const html = await readWaybackSnapshot(`https://web.archive.org/web/${row[0]}id_/${row[1]}`);
        if (html) return html;
      }
    }
  } catch {
    // Fall through to the direct latest copy.
  }
  return readWaybackSnapshot(`https://web.archive.org/web/2id_/${url.href}`);
}

// A plain-text reader copy of a blocked page. People can pick Reader, Off or their own reader in Settings.
async function fetchReaderText(url, reader = {}) {
  const mode = ['auto', 'custom', 'off'].includes(reader?.mode) ? reader.mode : 'auto';
  if (mode === 'off') return '';
  if (mode === 'custom' && reader?.url) {
    const target = String(reader.url).replace('{url}', encodeURIComponent(url.href));
    if (!/^https?:\/\//i.test(target)) return '';
    try {
      const res = await fetch(target, {
        headers: { Accept: 'text/plain' },
        signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) return '';
      const text = await res.text();
      return text.length > 80 ? text.slice(0, 200000) : '';
    } catch {
      return '';
    }
  }
  try {
    const res = await fetchWithTimeout(
      `https://r.jina.ai/${url.href}`,
      { headers: { Accept: 'text/plain' } },
      20000
    );
    if (!res.ok) return '';
    const text = await res.text();
    return text.length > 80 ? text.slice(0, 200000) : '';
  } catch {
    return '';
  }
}

function readerMarkdownToRecipeText(markdown) {
  const lines = String(markdown || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) =>
      line
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s*/, '')
        .replace(/^\s*[*+]\s+/, '- ')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
    );
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function absoluteUrl(value, base) {
  if (!value) return '';
  const raw = Array.isArray(value) ? value[0] : value;
  const str = typeof raw === 'object' ? raw.url || raw.contentUrl || raw['@id'] : raw;
  if (!str || typeof str !== 'string') return '';
  try {
    const url = new URL(String(str).trim(), base);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function findRecipeNode(data) {
  if (!data) return null;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof data !== 'object') return null;
  const types = (Array.isArray(data['@type']) ? data['@type'] : [data['@type']]).filter(Boolean).map((t) => String(t).toLowerCase());
  if (types.some((t) => t === 'recipe' || t.endsWith('/recipe') || t.endsWith(':recipe'))) return data;
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'hasPart']) {
    if (data[key]) {
      const found = findRecipeNode(data[key]);
      if (found) return found;
    }
  }
  return null;
}

function htmlLines(value) {
  return stripHtml(
    String(value)
      .replace(/<\s*br\s*\/?\s*>/gi, '\n')
      .replace(/<\s*\/\s*(?:p|li|div|h[1-6]|tr)\s*>/gi, '\n')
      .replace(/<\s*li[^>]*>/gi, '\n')
  )
    .split('\n')
    .map((s) => s.replace(/^[\s•·▪◦*\-–—]+/, '').replace(/^\d+[.)]\s*/, '').trim())
    .filter(Boolean);
}

function extractStepsFromJsonLd(value) {
  const steps = [];
  const walk = (node) => {
    if (!node) return;
    if (typeof node === 'string') {
      const parts = htmlLines(node);
      if (parts.length === 1 && parts[0].length > 300) {
        const inline = parts[0].split(/(?=(?:^|\s)(?:step\s+)?\d{1,2}[.)]\s+[A-Z])/i).map((s) => s.replace(/^(?:step\s*)?\d+[.)]\s*/i, '').trim()).filter(Boolean);
        steps.push(...(inline.length > 1 ? inline : parts));
      } else {
        steps.push(...parts);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object') {
      if (node.itemListElement) {
        walk(node.itemListElement);
      } else if (node.text) {
        walk(node.text);
      } else if (node.name) {
        walk(node.name);
      }
    }
  };
  walk(value);
  return [...new Set(steps.filter((s) => s.length >= 3))];
}

function tagsFromJsonLd(node, category, totalTime, context) {
  const raw = [];
  const push = (value) => {
    if (!value) return;
    if (Array.isArray(value)) return value.forEach(push);
    String(value)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2 && s.length <= 28)
      .forEach((s) => raw.push(s));
  };
  push(node.keywords);
  push(node.recipeCategory);
  push(node.recipeCuisine);
  const excluded = new Set(['recipe', 'main dish', 'main course', 'dinner', 'lunch', 'breakfast', 'easy']);
  const tags = [...new Set(raw.filter((t) => !excluded.has(t)))].slice(0, 5);
  if (!tags.length) return makeTagsFallback(context, category, totalTime);
  return tags;
}

function makeTagsFallback(text, category, totalTime) {
  const t = text.toLowerCase();
  const tags = [];
  if (/\bvegetarian\b/.test(t)) tags.push('vegetarian');
  if (/\bvegan\b/.test(t)) tags.push('vegan');
  if (totalTime > 0 && totalTime <= 20) tags.push('quick');
  if (/\bweeknight\b/.test(t)) tags.push('weeknight');
  if (!tags.length) tags.push(category);
  return tags;
}

function toolNames(value) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    if (typeof node === 'string') {
      const cleaned = stripHtml(node).trim();
      if (cleaned) out.push(titleCaseFirst(cleaned.length > 48 ? cleaned.slice(0, 48) : cleaned));
      return;
    }
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node === 'object') {
      if (node.itemListElement) walk(node.itemListElement);
      if (node.name) walk(node.name);
      else if (node.text) walk(node.text);
    }
  };
  walk(value);
  return out;
}

function mapJsonLdRecipe(node, pageUrl, $) {
  const title = titleCaseFirst(stripHtml(Array.isArray(node.name) ? node.name[0] : node.name || 'Imported recipe').slice(0, 160));
  const description = stripHtml(Array.isArray(node.description) ? node.description[0] : node.description || '');
  const rawIngredients = node.recipeIngredient || node.ingredients || [];
  const ingredientLines = [];
  const pushIngredient = (value) => {
    if (!value) return;
    if (Array.isArray(value)) return value.forEach(pushIngredient);
    if (typeof value === 'object') return pushIngredient(value.text || value.name || '');
    String(value)
      .split(/\n|<br\s*\/?>|<\/li>/i)
      .map((s) => stripHtml(s).trim())
      .filter(Boolean)
      .forEach((line) => ingredientLines.push(line));
  };
  pushIngredient(rawIngredients);
  let ingredients = ingredientLines.map(parseIngredientLine).filter(Boolean);

  let steps = extractStepsFromJsonLd(node.recipeInstructions || node.recipeInstruction || []);
  steps = steps.filter((s) => !/^(step\s*)?\d+$/i.test(s));

  const equipment = [];
  const addEquipment = (name) => {
    const cleaned = String(name || '').trim();
    if (cleaned && !equipment.some((e) => e.toLowerCase() === cleaned.toLowerCase())) equipment.push(cleaned);
  };
  toolNames(node.tool || node.tools).forEach(addEquipment);

  const categoryText = [
    title,
    description,
    Array.isArray(node.recipeCategory) ? node.recipeCategory.join(' ') : node.recipeCategory || '',
    Array.isArray(node.keywords) ? node.keywords.join(' ') : node.keywords || '',
    ingredientLines.join(' '),
    steps.join(' ')
  ].join('\n');
  const category = classifyCategory(categoryText);

  const prepTime = parseIsoDuration(node.prepTime);
  const cookTime = parseIsoDuration(node.cookTime);
  const totalIso = parseIsoDuration(node.totalTime);
  const totalGuess = totalIso || parseDurationTextLoose(node.totalTimeText || '') || 0;
  let prep = prepTime;
  let cook = cookTime;
  if (!prep && !cook) {
    if (totalGuess) {
      prep = totalGuess <= 15 ? totalGuess : Math.min(15, Math.round(totalGuess / 3));
      cook = Math.max(0, totalGuess - prep);
    } else {
      prep = 10;
      cook = 20;
    }
  } else if (!prep && totalGuess) {
    prep = Math.max(0, totalGuess - cook);
  } else if (!cook && totalGuess) {
    cook = Math.max(0, totalGuess - prep);
  }

  if (!equipment.length) {
    extractEquipment(`${title}\n${steps.join('\n')}`).forEach(addEquipment);
  }

  const image =
    absoluteUrl(node.image, pageUrl) ||
    $('meta[property="og:image"]').attr('content') ||
    $('meta[name="twitter:image"]').attr('content') ||
    '';

  const baseServings = parseServings(node.recipeYield || node.yield);
  const totalTime = prep + cook;

  return {
    title: title || 'Imported recipe',
    description: description || 'A recipe saved from the web.',
    category,
    image,
    prepTime: prep,
    cookTime: cook,
    baseServings,
    difficulty: steps.length > 11 ? 'Medium' : 'Easy',
    ingredients,
    steps,
    equipment,
    tags: tagsFromJsonLd(node, category, totalTime, categoryText),
    _sourceHost: pageUrl ? new URL(pageUrl).hostname.replace(/^www\./, '') : ''
  };
}

function visiblePageText(html) {
  const $ = cheerio.load(html);
  $('script, style, noscript, svg, nav, header, footer, aside, form, iframe, button').remove();
  $('br').replaceWith('\n');
  $('p, li, h1, h2, h3, h4, h5, tr, div, section').each((_, el) => {
    $(el).append('\n');
  });
  const main = $('article').first().length ? $('article').first() : $('main').first().length ? $('main').first() : $('body');
  return decodeHtml(main.text())
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function firstText($, selectors) {
  for (const selector of selectors) {
    const el = $(selector).first();
    if (el.length) {
      const text = el.text().replace(/\s+/g, ' ').trim();
      if (text) return text;
    }
  }
  return '';
}

function collectTexts($, selectors) {
  for (const selector of selectors) {
    const els = $(selector);
    if (els.length) {
      const items = els
        .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
        .get()
        .filter(Boolean);
      if (items.length) return items;
    }
  }
  return [];
}

function extractMicrodataRecipe($, pageUrl) {
  const scope = $('[itemtype*="schema.org/Recipe"]').first();
  if (!scope.length) return null;
  const name =
    scope.find('[itemprop="name"]').first().text().trim() ||
    metaContent($, ['meta[property="og:title"]', 'meta[name="twitter:title"]']) ||
    '';
  const ingredientLines = scope
    .find('[itemprop="recipeIngredient"], [itemprop="ingredients"]')
    .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
    .get()
    .filter(Boolean);
  const stepLines = [];
  scope.find('[itemprop="recipeInstructions"]').each((_, el) => {
    const $el = $(el);
    const items = $el.find('li');
    if (items.length) {
      items.each((__, li) => {
        const text = $(li).text().replace(/\s+/g, ' ').trim();
        if (text) stepLines.push(text);
      });
    } else {
      const text = $el.text().replace(/\s+/g, ' ').trim();
      if (text) stepLines.push(text);
    }
  });
  if (!ingredientLines.length || !stepLines.length) return null;
  const image =
    scope.find('[itemprop="image"]').attr('src') ||
    scope.find('[itemprop="image"]').attr('content') ||
    metaContent($, ['meta[property="og:image"]', 'meta[name="twitter:image"]']);
  return mapJsonLdRecipe(
    {
      name,
      description: metaContent($, ['meta[name="description"]', 'meta[property="og:description"]']),
      image,
      recipeIngredient: ingredientLines,
      recipeInstructions: stepLines.map((text) => ({ text })),
      recipeYield: scope.find('[itemprop="recipeYield"]').first().text().trim()
    },
    pageUrl,
    $
  );
}

function extractRecipeCard($, pageUrl) {
  const title = firstText($, [
    '.wprm-recipe-name',
    '.tasty-recipes-title',
    '.mv-create-title',
    '.recipe-title',
    '.recipe-name',
    'h1.entry-title'
  ]);
  const ingredientLines = collectTexts($, [
    '.wprm-recipe-ingredient',
    '.tasty-recipes-ingredients li',
    '.mv-create-ingredients li',
    '.recipe-ingredients li',
    '.ingredients li',
    '[class*="recipe-ingredient"] li'
  ]);
  const stepLines = collectTexts($, [
    '.wprm-recipe-instruction-text',
    '.tasty-recipes-instructions li',
    '.mv-create-instructions li',
    '.recipe-instructions li',
    '.instructions li',
    '.directions li',
    '[class*="recipe-instruction"] li'
  ]);
  if (ingredientLines.length < 2 || stepLines.length < 1) return null;
  const prepText = firstText($, [
    '.wprm-recipe-prep-time-container',
    '.tasty-recipes-prep-time',
    '.mv-create-time-prep'
  ]);
  const cookText = firstText($, [
    '.wprm-recipe-cook-time-container',
    '.tasty-recipes-cook-time',
    '.mv-create-time-cook'
  ]);
  const draft = mapJsonLdRecipe(
    {
      name: title || metaContent($, ['meta[property="og:title"]']) || 'Imported recipe',
      description: metaContent($, ['meta[property="og:description"]', 'meta[name="description"]']),
      image: metaContent($, ['meta[property="og:image"]', 'meta[name="twitter:image"]']),
      recipeIngredient: ingredientLines,
      recipeInstructions: stepLines.map((text) => ({ text }))
    },
    pageUrl,
    $
  );
  const prep = parseDurationTextLoose(prepText);
  const cook = parseDurationTextLoose(cookText);
  if (prep) draft.prepTime = prep;
  if (cook) draft.cookTime = cook;
  return draft;
}

/* --------------------------------- Instagram ------------------------------- */

function isInstagramHost(url) {
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  return host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'instagr.am' || host.endsWith('.instagr.am');
}

function instagramTarget(url) {
  const match = url.pathname.match(/\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  if (!match) return null;
  return { kind: match[1] === 'reels' ? 'reel' : match[1], code: match[2] };
}

function instagramShareCode(url) {
  const match = url.pathname.match(/^\/share\/([A-Za-z0-9_-]+)\/?$/);
  return match ? match[1] : null;
}

// The Share button gives a short instagram.com/share/... link. Follow its redirects to find the post or reel.
async function resolveInstagramShare(code) {
  for (const headers of [LINK_PREVIEW_HEADERS, CURL_HEADERS]) {
    let current = `https://www.instagram.com/share/${code}/`;
    for (let hop = 0; hop < 5; hop += 1) {
      let res;
      try {
        res = await fetch(current, { redirect: 'manual', headers, signal: AbortSignal.timeout(9000) });
      } catch {
        break;
      }
      const location = res.headers.get('location');
      if (!location) break;
      let next;
      try {
        next = new URL(location, current);
      } catch {
        break;
      }
      const target = instagramTarget(next);
      if (target) return target;
      if (next.href === current) break;
      current = next.href;
    }
  }
  return null;
}

const INSTAGRAM_HEADERS = {
  'User-Agent': BROWSER_HEADERS['User-Agent'],
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  Referer: 'https://www.instagram.com/'
};

function looksLikeInstagramEmbed(html) {
  return /class="Caption"|CaptionUsername|EmbeddedMediaImage/.test(String(html || ''));
}

function cleanCaption(raw) {
  return String(raw || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

// Uses the page description when it has one, or a short line that says where the recipe came from.
function trimmedDescription(description, fallback) {
  if (!description || description === 'A recipe saved for your kitchen.') return fallback;
  if (description.length <= 700) return description;
  return description.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ').slice(0, 700);
}

function instagramImageUrl(raw) {
  let image = String(raw || '').trim();
  if (image.startsWith('//')) image = `https:${image}`;
  return image;
}

function parseInstagramEmbed(html) {
  const $ = cheerio.load(html);
  const username = $('.CaptionUsername').first().text().trim() || $('.UsernameText').first().text().trim();
  let caption = '';
  const capEl = $('.Caption').first();
  if (capEl.length) {
    const clone = capEl.clone();
    clone.find('.CaptionUsername').remove();
    caption = cleanCaption(clone.text().replace(/\u00a0/g, ' '));
  }
  const image = $('.EmbeddedMediaImage').first().attr('src') || $('meta[property="og:image"]').attr('content') || '';
  const video = $('video').first().attr('src') || $('video source').first().attr('src') || findMediaUrl(html);
  return { username, caption, image: instagramImageUrl(image), video: video || '' };
}

// Reads the caption and photo from the page link-preview tags: og:title is `<name> on Instagram: "<caption>"`.
function parseInstagramMeta(html) {
  const $ = cheerio.load(html);
  const title = $('meta[property="og:title"]').attr('content') || '';
  const desc = $('meta[property="og:description"]').attr('content') || '';
  const image = $('meta[property="og:image"]').attr('content') || '';
  const ogUrl = $('meta[property="og:url"]').attr('content') || '';
  let username = (String(html).match(/"username":"([A-Za-z0-9._]+)"/) || [])[1] || '';
  if (!username && ogUrl) {
    const match = ogUrl.match(/instagram\.com\/([A-Za-z0-9._]+)\//);
    if (match && !['p', 'reel', 'reels', 'tv'].includes(match[1])) username = match[1];
  }
  let caption = '';
  const titleMatch = title.match(/ on Instagram:\s*"([\s\S]*)"\s*$/);
  if (titleMatch) caption = titleMatch[1];
  if (!caption) {
    const descMatch = desc.match(/:\s*"([\s\S]*)"\.?\s*$/);
    if (descMatch) caption = descMatch[1];
  }
  return { username, caption: cleanCaption(caption), image: instagramImageUrl(image), video: findMediaUrl(html) };
}

async function readInstagramLinks(kinds, code, suffix, headers, timeoutMs, parse) {
  for (const kind of kinds) {
    const url = `https://www.instagram.com/${kind}/${code}/${suffix}`;
    try {
      const res = await fetch(url, { redirect: 'follow', headers, signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok || /\/accounts\/login/.test(res.url || '')) continue;
      const html = await res.text();
      if (suffix.startsWith('embed') && !looksLikeInstagramEmbed(html)) continue;
      const parsed = parse(html);
      if (parsed.caption || parsed.image || parsed.video) return parsed;
    } catch {
      // Try the next link form.
    }
  }
  return null;
}

// Reads the public embed page for one post or reel. Falls back to the public post page read as a link preview.
async function readInstagramPost(kind, code) {
  const kinds = [...new Set([kind, 'p'])];
  return (
    (await readInstagramLinks(kinds, code, 'embed/captioned/', INSTAGRAM_HEADERS, 8000, parseInstagramEmbed)) ||
    (await readInstagramLinks(kinds, code, '', LINK_PREVIEW_HEADERS, 9000, parseInstagramMeta))
  );
}

const IMAGE_MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

async function readLimitedBuffer(res, maxBytes) {
  if (!res.body) {
    const buffer = Buffer.from(await res.arrayBuffer());
    return buffer.length > maxBytes ? null : buffer;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body) {
    total += chunk.length;
    if (total > maxBytes) return null;
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

// Copies a recipe photo into uploads, so it still shows if the source page changes or the app is offline.
async function saveRemoteImage(imageUrl, prefix = 'img') {
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return imageUrl || '';
  try {
    const res = await safeFetch(
      imageUrl,
      {
        headers: { 'User-Agent': BROWSER_HEADERS['User-Agent'], Accept: 'image/*,*/*;q=0.8' }
      },
      12000
    );
    if (!res.ok) return imageUrl;
    const ext = IMAGE_MIME_EXT[String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()];
    if (!ext) return imageUrl;
    if (Number(res.headers.get('content-length') || 0) > 6 * 1024 * 1024) return imageUrl;
    const buffer = await readLimitedBuffer(res, 6 * 1024 * 1024);
    if (!buffer || buffer.length < 80) return imageUrl;
    fs.mkdirSync(getUploadsDir(), { recursive: true });
    const filename = `${prefix}-${crypto.randomUUID()}.${ext}`;
    fs.writeFileSync(path.join(getUploadsDir(), filename), buffer);
    return `/uploads/${filename}`;
  } catch {
    return imageUrl;
  }
}

export async function importFromInstagram(rawUrl, captionInput = '') {
  const url = await validateHttpUrl(rawUrl);
  const extraText = String(captionInput || '').trim();
  const shareCode = instagramShareCode(url);
  const target = instagramTarget(url) || (shareCode ? await resolveInstagramShare(shareCode) : null);
  if (!target) {
    throw new ImportError(
      'Use a link to one public Instagram post, reel or share link, like instagram.com/p/…, instagram.com/reel/… or instagram.com/share/….'
    );
  }
  const { kind, code } = target;
  const post = await readInstagramPost(kind, code);
  let username = '';
  let caption = '';
  let image = '';
  if (post) {
    username = post.username;
    caption = post.caption;
    image = post.image ? await saveRemoteImage(post.image, 'ig') : '';
  }
  // When the caption does not hold a recipe, listen to the reel or video for spoken ingredients and steps.
  let speech = '';
  if (post?.video && !extraText && (!caption || parseRecipeText(caption).ingredients.length === 0)) {
    speech = await transcribeMediaUrl(post.video);
  }
  const speechUsed = Boolean(speech && speech.length > 20);
  const readText = [extraText, caption, speechUsed ? speech : ''].filter(Boolean).join('\n\n');
  if (!readText) {
    if (image) {
      throw new ImportError(
        'This Instagram post has no caption or spoken words we can read. It may be private, or it may have no recipe text. Copy the caption and paste it on the Paste text tab, or add the link on the Video tab and paste the caption in the box.',
        422
      );
    }
    throw new ImportError(
      'We could not read this Instagram post. It may be private, deleted, or Instagram is blocking the request. Copy the caption and paste it on the Paste text tab, or add the link on the Video tab and paste the caption in the box.',
      422
    );
  }

  const draft = parseRecipeText(readText);
  // Captions often start with a call to action, so skip those lines when picking a title.
  const titleCandidates = (caption || extraText)
    .split('\n')
    .map((line) =>
      line
        .replace(/[#*_`~|]+/g, ' ')
        .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^[-–—•·\s]+|[-–—•·\s]+$/g, '')
    )
    .filter((line) =>
      line.length >= 3 &&
      line.length <= 90 &&
      /[A-Za-z]{2}/.test(line) &&
      !/^(?:full\s+|the\s+)?(?:written\s+)?(?:recipe|recipes|ingredients|method|steps|instructions|directions)\b/i.test(line) &&
      !/^(?:follow|like|save|share|comment|tag|subscribe|check)\b/i.test(line) &&
      !/https?:\/\//i.test(line) &&
      !/^[\d\s\p{P}]+$/u.test(line)
    );
  const firstLine = titleCandidates[0] || '';
  const cleanedTitle = (firstLine || `Recipe from Instagram${username ? ` · ${username}` : ''}`).slice(0, 160);
  const ingredientText = draft.ingredients.map((item) => item.name || '').join(' ');
  const total = (draft.prepTime || 0) + (draft.cookTime || 0);
  const notice = speechUsed && !extraText
    ? `Recipe details read from the spoken words in the Instagram ${kind === 'p' ? 'post' : 'reel'}${username ? ` by @${username}` : ''}${caption ? ', plus its caption' : ''}. Check the amounts and steps and make any edits before saving.`
    : !caption && extraText
      ? 'We could not read the public Instagram page, so we used the caption you pasted. Check the details and make any edits before saving.'
      : !draft.ingredients.length
        ? `We read the Instagram caption${username ? ` from @${username}` : ''}, but could not find a clear ingredient list. Add or edit the ingredients below before saving.`
        : `Recipe details read from the Instagram caption${username ? ` by @${username}` : ''}. Check the amounts and steps and make any edits before saving.`;
  const finalDescription = trimmedDescription(
    draft.description,
    `A recipe saved from ${username ? `@${username}'s` : 'an'} Instagram ${kind === 'p' ? 'post' : 'reel'}.`
  );
  // The title carries the main dish name, so trust its category over words like "juice" in the method.
  const titleCategory = classifyCategory(cleanedTitle);
  const bodyCategory = classifyCategory(`${finalDescription}\n${ingredientText}`);
  const titleNamesDinner = /\b(dinner|supper|chicken|salmon|pasta|rigatoni|noodle|steak|roast|curry|stir[- ]fry|casserole|sausage|risotto|lasagna|tacos|chili)\b/i.test(cleanedTitle);
  const category = titleCategory !== 'dinner' ? titleCategory : titleNamesDinner ? 'dinner' : bodyCategory;
  const categoryWords = ['breakfast', 'lunch', 'dinner', 'dessert', 'snack', 'drink', 'drinks'];
  const draftTags = (draft.tags || []).filter((tag) => !categoryWords.includes(String(tag).toLowerCase()));

  return {
    draft: {
      title: cleanedTitle,
      description: finalDescription,
      category,
      image: image || draft.image || '',
      prepTime: draft.prepTime,
      cookTime: draft.cookTime,
      baseServings: draft.baseServings,
      difficulty: draft.difficulty,
      ingredients: draft.ingredients,
      steps: draft.steps,
      equipment: draft.equipment,
      tags: draftTags.length ? draftTags : makeTagsFallback(readText, category, total),
      sourceType: kind === 'p' ? 'url' : 'video',
      sourceName: username ? `Instagram · ${username}` : 'Instagram',
      sourceUrl: url.href
    },
    notice
  };
}

export async function importFromUrl(rawUrl, options = {}) {
  const url = await validateHttpUrl(rawUrl);
  if (isInstagramHost(url)) return importFromInstagram(url.href);
  const host = url.hostname.replace(/^www\./, '');
  let html = '';
  let blockedError = null;
  try {
    html = await fetchPage(url.href);
  } catch (error) {
    if (error?.code === 'blocked') blockedError = error;
    else throw error;
  }

  if (!html) {
    const archived = await fetchArchivedPage(url);
    if (archived) html = archived;
  }

  if (!html) {
    // Last try before giving up: a plain-text reader copy of the page.
    const readerRaw = await fetchReaderText(url, options.reader);
    const readerText = readerRaw ? readerMarkdownToRecipeText(readerRaw) : '';
    const parsed = readerText ? parseRecipeText(readerText) : null;
    if (!parsed || !parsed.ingredients.length) throw blockedError || new ImportError('We could not read that page.');
    const { _meta, ...readerDraft } = parsed;
    return {
      draft: {
        ...readerDraft,
        title: (readerDraft.title || 'Imported recipe').slice(0, 160),
        description: (readerDraft.description || 'A recipe saved from the web.').slice(0, 900),
        tags: (readerDraft.tags || []).slice(0, 5),
        sourceType: 'url',
        sourceName: host,
        sourceUrl: url.href
      },
      notice:
        'That site blocked a direct read, so we used a plain-text copy of the page. Check the amounts and steps and make any edits before saving.'
    };
  }

  const usedArchive = Boolean(blockedError && html);
  const $ = cheerio.load(html);

  let node = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (node) return;
    try {
      const raw = $(el).contents().text().trim();
      if (!raw) return;
      const parsed = JSON.parse(raw);
      node = findRecipeNode(parsed);
    } catch {
      // Ignore malformed structured data and keep looking.
    }
  });

  let draft = null;
  let notices = usedArchive
    ? ['That site blocked a direct read, so we used an archived copy of the page. Check the details below.']
    : [];

  if (node) {
    draft = mapJsonLdRecipe(node, url.href, $);
  } else {
    draft = extractMicrodataRecipe($, url.href) || extractRecipeCard($, url.href);
  }

  const pageText = visiblePageText(html);
  const textDraft = pageText.length > 60 ? parseRecipeText(pageText) : null;

  if (!draft) {
    if (!textDraft || !textDraft.ingredients.length) {
      throw new ImportError(
        'We could not find a recipe on that page. Copy the recipe text and use the Paste text tab instead.'
      );
    }
    draft = {
      ...textDraft,
      image:
        absoluteUrl($('meta[property="og:image"]').attr('content'), url.href) ||
        absoluteUrl($('meta[name="twitter:image"]').attr('content'), url.href) ||
        '',
      title:
        titleCaseFirst(
          ($('meta[property="og:title"]').attr('content') || $('title').text() || textDraft.title || 'Imported recipe')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 140)
        ) || 'Imported recipe',
      description:
        ($('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || textDraft.description || '')
          .replace(/\s+/g, ' ')
          .trim() || 'A recipe saved from the web.'
    };
    notices.push('This page did not list structured recipe data, so we read the visible text. Check the details below.');
  } else {
    if (!draft.ingredients.length && textDraft?.ingredients?.length) {
      draft.ingredients = textDraft.ingredients;
    }
    if (!draft.steps.length && textDraft?.steps?.length) {
      draft.steps = textDraft.steps;
    }
    if (!draft.equipment.length && textDraft?.equipment?.length) {
      draft.equipment = textDraft.equipment;
    }
    if ((!draft.title || draft.title === 'Imported recipe') && textDraft?.title) draft.title = textDraft.title;
    if (draft.description === 'A recipe saved from the web.' && textDraft?.description) draft.description = textDraft.description;
  }

  if (!draft.ingredients.length) {
    throw new ImportError(
      'We found the page, but no ingredient list. Copy the recipe text and use the Paste text tab instead.'
    );
  }

  const { _sourceHost, _meta, ...cleanDraft } = draft;
  const image = cleanDraft.image ? await saveRemoteImage(cleanDraft.image) : '';
  return {
    draft: {
      ...cleanDraft,
      image,
      title: cleanDraft.title.slice(0, 160),
      description: cleanDraft.description.slice(0, 900),
      tags: (cleanDraft.tags || []).slice(0, 5),
      sourceType: 'url',
      sourceName: host,
      sourceUrl: url.href
    },
    notice: notices.join(' ') || `Recipe found on ${host}. Check the details and make any edits before saving.`
  };
}

function toEmbeddableVideo(url) {
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') return { site: 'YouTube', id: url.pathname.split('/').filter(Boolean)[0] };
  if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    let id = url.searchParams.get('v');
    const m = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
    if (!id && m) id = m[1];
    return { site: 'YouTube', id: id || '' };
  }
  if (host.endsWith('vimeo.com')) {
    const m = url.pathname.match(/(\d+)/);
    return { site: 'Vimeo', id: m ? m[1] : '' };
  }
  if (host.endsWith('tiktok.com')) return { site: 'TikTok', id: '' };
  if (host.endsWith('instagram.com')) return { site: 'Instagram', id: '' };
  return { site: titleCaseFirst(host.split('.')[0] || 'Video'), id: '' };
}

function decodeJsonString(raw) {
  try {
    return JSON.parse(`"${raw}"`);
  } catch {
    return raw.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\u0026/g, '&').replace(/\\\\/g, '\\');
  }
}

function metaContent($, selectors) {
  for (const selector of selectors) {
    const value = $(selector).attr('content');
    if (value) return value.trim();
  }
  return '';
}

async function fetchJson(url, timeoutMs = 8000) {
  const res = await fetchWithTimeout(url, {}, timeoutMs);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function captionTracksFromHtml(html) {
  try {
    const match = String(html || '').match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});/s);
    if (!match) return [];
    const player = JSON.parse(match[1]);
    return player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
  } catch {
    return [];
  }
}

async function fetchYouTubeCaptions(html) {
  const tracks = captionTracksFromHtml(html);
  if (!tracks.length) return '';
  const track =
    tracks.find((item) => item.languageCode === 'en' && item.kind !== 'asr') ||
    tracks.find((item) => item.languageCode === 'en') ||
    tracks.find((item) => String(item.languageCode || '').toLowerCase().startsWith('en')) ||
    tracks[0];
  if (!track?.baseUrl) return '';
  try {
    const url = new URL(track.baseUrl);
    url.searchParams.set('fmt', 'json3');
    const res = await fetch(url.href, {
      headers: { ...BROWSER_HEADERS, Accept: '*/*' },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return '';
    const body = (await res.text()).slice(0, 400000);
    if (!body) return '';
    let text = '';
    try {
      const data = JSON.parse(body);
      const parts = [];
      for (const event of data.events || []) {
        for (const segment of event.segs || []) {
          if (segment.utf8) parts.push(segment.utf8);
        }
      }
      text = parts.join('');
    } catch {
      const matches = [...body.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)];
      text = matches.map((match) => decodeHtml(match[1])).join(' ');
    }
    return text.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30000);
  } catch {
    return '';
  }
}

// Spoken words often use number words. Turn "two cups" into "2 cups" so the recipe reader can use them.
const SPOKEN_NUMBERS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12
};
const SPOKEN_MEASURES =
  'cups?|tablespoons?|tbsps?|teaspoons?|tsps?|ounces?|oz|pounds?|lbs?|grams?|g|kilograms?|kg|milliliters?|ml|liters?|litres?|cloves?|cans?|pinch(?:es)?|dash(?:es)?|slices?|sticks?|sprigs?|bunch(?:es)?|heads?|eggs?|onions?|potatoes?|carrots?|tomatoes?|chickens?|lemons?|limes?';
const SPOKEN_METHOD_START = /(?:^|[.!?]\s+|\n)(?=(?:preheat|heat|start|first|next|then|now|after that|add|mix|stir|combine|whisk|pour|place|put|cook|bake|roast|simmer|boil|fry|sauté|saute|sear|season|serve|toss|transfer|drain|cover|flip|slice|chop|dice|melt|blend|fold|knead|roll|brush|garnish)\b)/i;

function normalizeSpokenNumbers(text) {
  const words = Object.keys(SPOKEN_NUMBERS).join('|');
  let out = String(text || '').replace(/\r/g, '');
  out = out.replace(new RegExp(`\\b(${words})\\s+and\\s+a\\s+half\\b`, 'gi'), (match, word) => String(SPOKEN_NUMBERS[word.toLowerCase()] + 0.5));
  out = out.replace(/\b(?:a\s+half|half\s+a|half\s+of\s+a)\b\s*/gi, '0.5 ');
  out = out.replace(/\b(?:a\s+quarter|quarter\s+of\s+a|one\s+quarter)\b\s*/gi, '0.25 ');
  out = out.replace(
    new RegExp(`\\b(${words})\\s+(?=(?:${SPOKEN_MEASURES})\\b)`, 'gi'),
    (match, word) => `${SPOKEN_NUMBERS[word.toLowerCase()]} `
  );
  return out;
}

// Finds a spoken ingredient list ("you need two cups flour, one egg…") and adds headings so it parses as a recipe.
export function spokenRecipeText(spoken) {
  const numeric = normalizeSpokenNumbers(spoken);
  if (!numeric.trim()) return '';
  const cue = numeric.match(/\b(?:you(?:'ll| will)?\s+need|we(?:'ll| will)?\s+need|the\s+ingredients?\s+(?:are|is)|ingredients?)\b[:,\s-]*/i);
  if (!cue) return numeric;
  const after = numeric.slice(cue.index + cue[0].length);
  if (/^to\s+/i.test(after)) return numeric;
  const endMatch = after.match(SPOKEN_METHOD_START);
  const listText = endMatch ? after.slice(0, endMatch.index) : after;
  const lines = listText
    .split(/[;,\n]+|\band\b/i)
    .map((line) => line.replace(/^[\s.]+|[\s.]+$/g, '').trim())
    .filter((line) => line.length > 2 && line.length < 80);
  const parsed = lines.map(parseIngredientLine).filter((item) => item && (item.amount !== null || item.unit));
  if (parsed.length < 2) return numeric;
  const rest = endMatch ? after.slice(endMatch.index) : '';
  const head = numeric.slice(0, cue.index).trim();
  return [head, 'Ingredients', ...lines, 'Instructions', rest.trim()].filter(Boolean).join('\n');
}

export async function importFromVideo(rawUrl, transcriptInput = '') {
  const url = await validateHttpUrl(rawUrl);
  if (isInstagramHost(url)) return importFromInstagram(url.href, transcriptInput);
  const transcript = String(transcriptInput || '').trim();
  const { site, id } = toEmbeddableVideo(url);
  const host = url.hostname.replace(/^www\./, '');

  let title = '';
  let image = '';
  let author = '';
  let description = '';
  let pageText = '';
  let captions = '';
  let mediaUrl = '';
  let mediaCookie = '';

  async function fetchTikTokPage(targetUrl) {
    try {
      const res = await fetchWithTimeout(targetUrl.href, {}, 15000);
      if (!res.ok) return '';
      const html = await res.text();
      // TikTok only sends the video file to a client that carries the page cookies.
      const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
      mediaCookie = cookies.map((item) => item.split(';')[0]).join('; ');
      return html;
    } catch {
      return '';
    }
  }

  if (site === 'YouTube' && id) {
    try {
      const oembed = await fetchJson(`https://www.youtube.com/oembed?url=${encodeURIComponent(url.href)}&format=json`, 9000);
      title = decodeHtml(oembed.title || '');
      author = decodeHtml(oembed.author_name || '');
      image = oembed.thumbnail_url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    } catch {
      image = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    }
    try {
      const html = await fetchPage(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}&hl=en`, 14000);
      const shortDesc = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
      const attributedDesc = html.match(/"attributedDescription":\{"content":"((?:\\.|[^"\\])*)"/);
      if (shortDesc) description = decodeJsonString(shortDesc[1]);
      else if (attributedDesc) description = decodeJsonString(attributedDesc[1]);
      const $ = cheerio.load(html);
      if (!title) title = metaContent($, ['meta[property="og:title"]', 'meta[name="title"]']) || $('title').text();
      if (!image) image = metaContent($, ['meta[property="og:image"]']);
      if (!description) description = metaContent($, ['meta[name="description"]', 'meta[property="og:description"]']) || '';
      captions = await fetchYouTubeCaptions(html);
    } catch {
      // oEmbed details and the optional transcript are still enough to continue.
    }
  } else {
    let oembed = null;
    if (site === 'Vimeo' && id) {
      try { oembed = await fetchJson(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url.href)}`, 9000); } catch { /* optional */ }
    } else if (site === 'TikTok') {
      try { oembed = await fetchJson(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url.href)}`, 9000); } catch { /* optional */ }
    }
    if (oembed) {
      title = decodeHtml(oembed.title || '');
      author = decodeHtml(oembed.author_name || '');
      image = oembed.thumbnail_url || '';
      description = decodeHtml(oembed.description || '');
    }
    try {
      let html = site === 'TikTok' ? await fetchTikTokPage(url) : '';
      if (!html) html = await fetchPage(url.href, 12000);
      const $ = cheerio.load(html);
      if (!title) title = metaContent($, ['meta[property="og:title"]', 'meta[name="title"]']) || $('title').text();
      if (!image) image = metaContent($, ['meta[property="og:image"]', 'meta[name="twitter:image"]']);
      if (!description) {
        description = metaContent($, ['meta[property="og:description"]', 'meta[name="description"]', 'meta[name="twitter:description"]']);
      }
      const text = visiblePageText(html);
      if (text.length > (description || '').length) pageText = text.slice(0, 20000);
      mediaUrl = findMediaUrl(html);
    } catch {
      if (!oembed && !transcript) {
        throw new ImportError(
          'We could not read that video link. Try a YouTube or Vimeo link, or paste the recipe description or transcript in the box below.'
        );
      }
    }
  }

  const captionsUsed = Boolean(captions && captions.length > 20);
  const baseText = [transcript, captions, description, pageText].filter(Boolean).join('\n\n');
  // No written recipe? Listen to the video sound and use the spoken words.
  let spoken = '';
  if (mediaUrl && !transcript) {
    const quick = baseText ? parseRecipeText(baseText) : null;
    if (!quick || quick.ingredients.length === 0) {
      spoken = await transcribeMediaUrl(mediaUrl, {
        headers: { ...(mediaCookie ? { Cookie: mediaCookie } : {}), Referer: url.href }
      });
    }
  }
  const spokenUsed = Boolean(spoken && spoken.length > 20);
  const spokenText = spokenUsed ? spokenRecipeText(spoken) : '';
  const recipeText = [baseText, spokenText].filter(Boolean).join('\n\n');
  const parsed = recipeText ? parseRecipeText(recipeText) : null;
  let cleanedTitle = title
    ? titleCaseFirst(
        title
          .replace(/\s*[|–—]\s*(?:YouTube|Vimeo|TikTok|Instagram)\s*$/i, '')
          .replace(/\s+/g, ' ')
          .trim()
      )
    : '';
  if (/^(?:tiktok|instagram|youtube|vimeo)\b/i.test(cleanedTitle) || /make your day/i.test(cleanedTitle)) cleanedTitle = '';
  if (cleanedTitle && author) {
    const suffix = cleanedTitle.match(/\s*[|–—-]\s*([^|–—-]{2,40})$/);
    if (suffix && suffix[1].trim().toLowerCase().includes(author.toLowerCase().split(' ')[0])) {
      const shorter = cleanedTitle.slice(0, suffix.index).trim();
      if (shorter.length >= 12) cleanedTitle = shorter;
    }
  }
  const finalTitle = cleanedTitle
    ? cleanedTitle.slice(0, 140)
    : parsed?.title && parsed.title !== 'Imported recipe'
      ? parsed.title
      : `Recipe from ${site}`;

  const hasText = Boolean(recipeText.trim());
  if (!hasText && !title && !image) {
    throw new ImportError('We could not read that video link. Add the recipe description or transcript below and try again.');
  }

  const draft = parsed || parseRecipeText('');
  const spokenLines = spokenUsed
    ? spoken
        .split(/(?<=[.!?])\s+|\n+/)
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter((line) => line.length > 2)
        .slice(0, 24)
    : [];
  const finalSteps = !draft.steps.length && spokenLines.length ? spokenLines : draft.steps;
  const total = (draft.prepTime || 0) + (draft.cookTime || 0);
  const siteLabel = site || host;
  const notice = !hasText
    ? 'We found the video, but no recipe text was listed with it. Paste the description or transcript into the box and extract again, or fill in the recipe below.'
    : !draft.ingredients.length
      ? spokenUsed
        ? finalSteps.length
          ? 'We read the spoken words from the video and put them in the method steps. Add the ingredients with amounts below before saving.'
          : 'We read the spoken words from the video, but could not find a clear ingredient list. Add or edit the ingredients below before saving.'
        : 'We read the video details, but could not find a clear ingredient list. Add or edit the ingredients below before saving.'
      : `Recipe details read from ${siteLabel}${captionsUsed ? ', including the spoken recipe from the video captions' : spokenUsed ? ', including the spoken words from the video' : ''}. Check the amounts and steps and make any edits before saving.`;

  const finalDescription = trimmedDescription(
    draft.description,
    `A recipe saved from ${author ? `${author}'s` : 'a'} ${siteLabel} video.`
  );

  const imageSource = image || draft.image || '';
  const localImage = imageSource ? await saveRemoteImage(imageSource, 'video') : '';

  return {
    draft: {
      title: finalTitle,
      description: finalDescription,
      category: classifyCategory(`${finalTitle}\n${finalDescription}\n${draft.tags.join(' ')}`) || draft.category,
      image: localImage,
      prepTime: draft.prepTime,
      cookTime: draft.cookTime,
      baseServings: draft.baseServings,
      difficulty: draft.difficulty,
      ingredients: draft.ingredients,
      steps: finalSteps,
      equipment: draft.equipment,
      tags: draft.tags?.length ? draft.tags : makeTagsFallback(recipeText, draft.category, total),
      sourceType: 'video',
      sourceName: author ? `${siteLabel} · ${author}` : siteLabel,
      sourceUrl: url.href
    },
    notice
  };
}

// Turns recipe text read from a photo or a PDF into an import draft.
function readRecipesFromText(text, { kind, sourceName, fixHint, emptyMessage, noRecipeMessage }) {
  const cleaned = String(text || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (cleaned.length < 20) throw new ImportError(emptyMessage);
  const parsed = parseRecipeText(cleaned);
  if (!parsed.ingredients.length && !parsed.steps.length) throw new ImportError(noRecipeMessage);
  const { _meta, ...draft } = parsed;
  const hasBoth = parsed.ingredients.length > 0 && parsed.steps.length > 0;
  return {
    draft: { ...draft, sourceType: 'photo', sourceName, sourceUrl: '' },
    notice: hasBoth
      ? `Recipe text read from your ${kind}. ${fixHint}`
      : parsed.ingredients.length
        ? `We read the ingredients from your ${kind}. Add the method steps below before saving.`
        : `We read the method from your ${kind}. Add the ingredients below before saving.`
  };
}

export async function importFromPhoto(dataUrlInput) {
  const dataUrl = String(dataUrlInput || '');
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw new ImportError('Choose a photo of a recipe first. JPEG, PNG, WebP and GIF images work.');
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length < 80) throw new ImportError('That image is empty or too small to read.');
  if (buffer.length > 8 * 1024 * 1024) throw new ImportError('That photo is too large. Choose one under 8 MB.');

  let text = '';
  try {
    text = await readTextFromImage(buffer);
  } catch (error) {
    console.error('Photo text reader failed:', error?.message || error);
    throw new ImportError('We could not read that photo right now. Please try again, or use the Paste text tab.', 503);
  }
  return readRecipesFromText(text, {
    kind: 'photo',
    sourceName: 'Photo of a recipe',
    fixHint: 'Check it and fix any words the scan misread.',
    emptyMessage:
      'We could not find text in that photo. Use a bright, sharp photo with the full recipe in view, or use the Paste text tab.',
    noRecipeMessage:
      'We read some text, but could not find a recipe in that photo. Try a closer, sharper photo, or use the Paste text tab.'
  });
}

export async function importFromPdf(dataUrlInput) {
  const dataUrl = String(dataUrlInput || '');
  const match = dataUrl.match(/^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw new ImportError('Choose a PDF file of a recipe first.');
  }
  const buffer = Buffer.from(match[1].replace(/\s+/g, ''), 'base64');
  if (buffer.length < 100) throw new ImportError('That PDF is empty or too small to read.');
  if (buffer.length > 15 * 1024 * 1024) throw new ImportError('That PDF is too large. Choose one under 15 MB.');

  let text = '';
  try {
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    const data = await pdfParse(buffer, { max: 12 });
    text = String(data?.text || '');
  } catch (error) {
    console.error('PDF reader failed:', error?.message || error);
    throw new ImportError('We could not read that PDF. Try a screenshot or photo of the recipe page instead.', 422);
  }
  return readRecipesFromText(text, {
    kind: 'PDF',
    sourceName: 'PDF of a recipe',
    fixHint: 'Check it and fix any words that look wrong.',
    emptyMessage:
      'That PDF has no text we can read. It may be a scan. Use a screenshot or photo of the recipe page instead, or use the Paste text tab.',
    noRecipeMessage:
      'We read the PDF, but could not find a recipe in it. Check the file, or copy the recipe text and paste it instead.'
  });
}

// Keeps a public page link that comes with pasted text, such as from the bookmarklet or extension.
function cleanSourceLink(value) {
  try {
    const parsed = new URL(String(value || '').trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.href.slice(0, 2000);
  } catch {
    return '';
  }
}

export function importFromPaste(text, sourceUrl = '') {
  const raw = String(text || '').trim();
  if (raw.length < 20) {
    throw new ImportError('Paste a recipe with at least a few ingredients or steps.');
  }
  const parsed = parseRecipeText(raw);
  if (!parsed.ingredients.length && !parsed.steps.length) {
    throw new ImportError('We could not find ingredients or steps in that text. Try adding headings like "Ingredients" and "Instructions".');
  }
  const { _meta, ...draft } = parsed;
  const link = cleanSourceLink(sourceUrl);
  let host = '';
  if (link) {
    try {
      host = new URL(link).hostname.replace(/^www\./, '');
    } catch {
      host = '';
    }
  }
  return {
    draft: {
      ...draft,
      sourceType: link ? 'url' : 'paste',
      sourceName: link ? host : 'Pasted recipe',
      sourceUrl: link
    },
    notice:
      parsed.ingredients.length && parsed.steps.length
        ? 'Recipe parsed from your text. Give it a quick check, then save it to your kitchen.'
        : parsed.ingredients.length
          ? 'We found the ingredients. Add the method steps below before saving.'
          : 'We found the method. Add the ingredients below before saving.'
  };
}
