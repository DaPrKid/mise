// Cookbooks from famous cooks and bakers, published on the web.
// Each cookbook is a recipe collection read from the cook's own site or BBC Food.
// We only keep the recipe list and links. Full recipes are read from the source page when opened or saved.
import * as cheerio from 'cheerio';
import { safeFetch } from './safeUrl.js';
import { siteSitemap } from './websearch.js';
import { importFromUrl } from './importer.js';
import { decodeHtml } from './parsers.js';

export class PublishedError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9'
};

const LIST_TTL_MS = 6 * 60 * 60 * 1000;
const PREVIEW_TTL_MS = 2 * 60 * 60 * 1000;

const bbcChef = (id, title, author, description, slug, accent) => ({
  id,
  title,
  author,
  description,
  sourceName: 'BBC Food',
  sourceUrl: `https://www.bbc.co.uk/food/chefs/${slug}`,
  accent,
  kind: 'bbc',
  source: slug
});

const COOKBOOKS = [
  bbcChef(
    'mary-berry',
    "Mary Berry's best recipes",
    'Mary Berry',
    "Bakes, puddings and family favourites from Britain's best-loved home cook.",
    'mary_berry',
    '#c65f3c'
  ),
  bbcChef(
    'paul-hollywood',
    "Paul Hollywood's bakes",
    'Paul Hollywood',
    'Bread, pastries and showstopping bakes from the Bake Off judge.',
    'paul_hollywood',
    '#b07a3c'
  ),
  {
    id: 'ina-garten',
    title: "Ina Garten's Barefoot Contessa",
    author: 'Ina Garten',
    description: 'Easy, elegant recipes for friends and family from the Hamptons kitchen.',
    sourceName: 'Barefoot Contessa',
    sourceUrl: 'https://barefootcontessa.com/recipes',
    accent: '#8a6d3b',
    kind: 'ina'
  },
  {
    id: 'sallys-baking-addiction',
    title: "Sally's Baking Addiction",
    author: 'Sally McKenney',
    description: 'Trusted baking recipes, from cookies and cakes to pies and breads.',
    sourceName: "Sally's Baking Addiction",
    sourceUrl: 'https://sallysbakingaddiction.com/recipe-index/',
    accent: '#c0567a',
    kind: 'sally'
  },
  bbcChef(
    'nigella-lawson',
    "Nigella's kitchen",
    'Nigella Lawson',
    'Quick suppers, comfort food and sweet treats with a little indulgence.',
    'nigella_lawson',
    '#7c4b6d'
  ),
  bbcChef(
    'delia-smith',
    "Delia's classic recipes",
    'Delia Smith',
    'Trusty classics for everyday cooking and weekend baking.',
    'delia_smith',
    '#4c6d55'
  ),
  {
    id: 'yotam-ottolenghi',
    title: "Yotam Ottolenghi's recipes",
    author: 'Yotam Ottolenghi',
    description: 'Vegetable-rich dishes, bold spices and bakes from the Ottolenghi kitchen.',
    sourceName: 'Ottolenghi',
    sourceUrl: 'https://ottolenghi.co.uk/pages/recipes',
    accent: '#6d8a5c',
    kind: 'ottolenghi'
  },
  {
    id: 'king-arthur-baking',
    title: 'King Arthur Baking recipes',
    author: 'King Arthur Baking',
    description: 'Tested recipes for breads, cakes, cookies and every bake in between.',
    sourceName: 'King Arthur Baking',
    sourceUrl: 'https://www.kingarthurbaking.com/recipes',
    accent: '#4f6d8a',
    kind: 'kingarthur'
  },
  bbcChef(
    'rick-stein',
    "Rick Stein's travels in food",
    'Rick Stein',
    'Seafood, curries and dishes inspired by his travels.',
    'rick_stein',
    '#336270'
  ),
  bbcChef(
    'james-martin',
    "James Martin's favourites",
    'James Martin',
    'Hearty classics, puddings and weekend bakes.',
    'james_martin',
    '#8a5a44'
  ),
  bbcChef(
    'tom-kerridge',
    "Tom Kerridge's comfort food",
    'Tom Kerridge',
    'Big-flavour comfort food and pub classics.',
    'tom_kerridge',
    '#5f5a8a'
  ),
  bbcChef(
    'raymond-blanc',
    "Raymond Blanc's French kitchen",
    'Raymond Blanc',
    'French classics and seasonal cooking from a master chef.',
    'raymond_blanc',
    '#3f6b78'
  ),
  bbcChef(
    'hairy-bikers',
    "The Hairy Bikers' hearty food",
    'The Hairy Bikers',
    'Generous, hearty food made for sharing.',
    'hairy_bikers',
    '#a1633a'
  ),
  bbcChef(
    'madhur-jaffrey',
    "Madhur Jaffrey's Indian kitchen",
    'Madhur Jaffrey',
    'Fragrant Indian home cooking from a trailblazing cook.',
    'madhur_jaffrey',
    '#9a5b2e'
  )
];

const IN_SHORT_FORMS = new Set([
  'cocktails',
  'starters',
  'lunch',
  'dinner',
  'sides',
  'dessert',
  'breakfast',
  'vegetarian',
  'soups',
  'salads',
  'sandwiches',
  'drinks',
  'pasta',
  'chicken',
  'fish',
  'meat',
  'grilling',
  'holiday',
  'video',
  'videos'
]);

const listCache = new Map();
const listInflight = new Map();
const previewCache = new Map();
const previewInflight = new Map();

function publicMeta(item) {
  return {
    id: item.id,
    title: item.title,
    author: item.author,
    description: item.description,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    accent: item.accent
  };
}

function findCookbook(id) {
  const key = String(id || '').trim();
  const item = COOKBOOKS.find((cookbook) => cookbook.id === key);
  if (!item) throw new PublishedError('Cookbook not found.', 404);
  return item;
}

function stripTags(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ');
}

function cleanText(value) {
  return decodeHtml(stripTags(value)).replace(/\s+/g, ' ').trim();
}

function cleanImageUrl(value) {
  const raw = String(value || '').trim();
  if (!/^https?:\/\//i.test(raw)) return '';
  return raw.replace(/&amp;/g, '&');
}

export function publishedUrlKey(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return `${url.origin.toLowerCase()}${url.pathname.replace(/\/+$/, '')}${url.search}`;
  } catch {
    return raw.replace(/\/+$/, '');
  }
}

function titleFromSlug(slug) {
  let text = String(slug || '');
  try {
    text = decodeURIComponent(text);
  } catch {
    // Keep the slug text as it is.
  }
  const small = new Set(['and', 'with', 'the', 'of', 'a', 'an', 'in', 'on', 'for', 'to', 'or', 'at', 'by']);
  const words = text
    .replace(/-recipe$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && small.has(lower)) return lower;
      if (lower === 'nz') return 'NZ';
      if (lower === 'bbq') return 'BBQ';
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ')
    .slice(0, 160);
}

function cleanRecipeTitle(value) {
  const title = cleanText(value);
  if (!title) return 'Imported recipe';
  return (
    title
      .replace(
        /\s*[|–—-]\s*(?:Recipes?|Barefoot Contessa|BBC Food|Ottolenghi|King Arthur Baking|Sally'?s Baking Addiction|Ina Garten)\s*$/i,
        ''
      )
      .trim() || title
  );
}

async function readText(url, timeoutMs = 20000, headers = BROWSER_HEADERS) {
  let res;
  try {
    res = await safeFetch(url, { headers }, timeoutMs);
  } catch (error) {
    throw new PublishedError(`Could not reach the source site. ${error?.message || ''}`.trim(), 502);
  }
  if (!res.ok) throw new PublishedError(`The source site answered with HTTP ${res.status}.`, 502);
  return res.text();
}

function dedupeRecipes(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = publishedUrlKey(item.url);
    if (!key || seen.has(key) || !item.title) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

async function bbcRecipes(cookbook) {
  const html = await readText(cookbook.sourceUrl);
  const $ = cheerio.load(html);
  const items = [];
  $('a[href*="/food/recipes/"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    let url;
    try {
      url = new URL(href, 'https://www.bbc.co.uk');
    } catch {
      return;
    }
    if (!['www.bbc.co.uk', 'bbc.co.uk'].includes(url.hostname)) return;
    if (!/^\/food\/recipes\/[^/]+\/?$/.test(url.pathname)) return;
    const title = cleanText($(el).find('.promo__title').first().text());
    if (!title) return;
    const image = $(el).find('img').first();
    items.push({
      title: title.slice(0, 160),
      url: `https://www.bbc.co.uk${url.pathname.replace(/\/+$/, '')}`,
      image: cleanImageUrl(image.attr('data-src') || image.attr('src')),
      category: cleanText($(el).find('.promo__type').first().text()).slice(0, 40),
      description: ''
    });
  });
  return dedupeRecipes(items);
}

async function inaRecipes() {
  const html = await readText('https://barefootcontessa.com/recipes');
  const $ = cheerio.load(html);
  const items = [];
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    let url;
    try {
      url = new URL(href, 'https://barefootcontessa.com');
    } catch {
      return;
    }
    if (!['barefootcontessa.com', 'www.barefootcontessa.com'].includes(url.hostname)) return;
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments[0] !== 'recipes' || segments.length !== 2) return;
    const slug = segments[1];
    if (IN_SHORT_FORMS.has(slug.toLowerCase())) return;
    const img = $(el).find('img').first();
    const title = cleanText(img.attr('alt') || '');
    if (!title) return;
    items.push({
      title: title.slice(0, 160),
      url: `https://barefootcontessa.com/recipes/${slug}`,
      image: cleanImageUrl(img.attr('data-src') || img.attr('src')),
      category: '',
      description: ''
    });
  });
  return dedupeRecipes(items);
}

async function sallyRecipes() {
  const endpoint =
    'https://sallysbakingaddiction.com/wp-json/wp/v2/posts?per_page=30&categories_exclude=153&_fields=link,title,yoast_head_json,categories';
  // This site's firewall blocks browser-like requests on the JSON endpoint, so ask for JSON only.
  const body = await readText(endpoint, 20000, { Accept: 'application/json,text/html' });
  let posts;
  try {
    posts = JSON.parse(body);
  } catch {
    throw new PublishedError('The source site sent a reply we could not read.', 502);
  }
  const items = [];
  for (const post of Array.isArray(posts) ? posts : []) {
    const title = cleanText(post?.title?.rendered || '');
    const link = String(post?.link || '');
    if (!title || !/^https?:\/\//i.test(link)) continue;
    if (Array.isArray(post?.categories) && post.categories.includes(153)) continue;
    // Skip round-ups and guides that are not a single recipe.
    if (/\b(?:round-?up|ideas|ultimate guide|everything you need|how to)\b/i.test(title)) continue;
    let url;
    try {
      url = new URL(link);
    } catch {
      continue;
    }
    if (!url.hostname.endsWith('sallysbakingaddiction.com')) continue;
    const yoast = post?.yoast_head_json || {};
    const image = Array.isArray(yoast.og_image) && yoast.og_image[0]?.url ? yoast.og_image[0].url : '';
    const description = cleanText(yoast.og_description || yoast.description || '');
    items.push({
      title: title.slice(0, 160),
      url: `${url.origin}${url.pathname.replace(/\/+$/, '')}`,
      image: cleanImageUrl(image),
      category: '',
      description: description.slice(0, 240)
    });
    if (items.length >= 24) break;
  }
  return dedupeRecipes(items);
}

async function sitemapRecipes(domain, accept, limit) {
  let urls = [];
  try {
    const sitemap = await siteSitemap(domain);
    urls = Array.isArray(sitemap?.urls) ? sitemap.urls : [];
  } catch (error) {
    throw new PublishedError(`Could not load the recipe list. ${error?.message || ''}`.trim(), 502);
  }
  const items = [];
  for (const raw of urls) {
    let url;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    const recipe = accept(url);
    if (!recipe) continue;
    items.push(recipe);
    if (dedupeRecipes(items).length >= limit) break;
  }
  return dedupeRecipes(items).slice(0, limit);
}

async function ottolenghiRecipes() {
  return sitemapRecipes(
    'ottolenghi.co.uk',
    (url) => {
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments[0] !== 'pages' || segments[1] !== 'recipes' || segments.length !== 3) return null;
      const title = titleFromSlug(segments[2]);
      if (!title) return null;
      return {
        title,
        url: `https://ottolenghi.co.uk/pages/recipes/${segments[2]}`,
        image: '',
        category: '',
        description: ''
      };
    },
    24
  );
}

async function kingArthurRecipes() {
  return sitemapRecipes(
    'kingarthurbaking.com',
    (url) => {
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments[0] !== 'recipes' || segments.length !== 2) return null;
      if (!/-recipe$/i.test(segments[1])) return null;
      const title = titleFromSlug(segments[1]);
      if (!title) return null;
      return {
        title,
        url: `https://www.kingarthurbaking.com/recipes/${segments[1]}`,
        image: '',
        category: '',
        description: ''
      };
    },
    24
  );
}

async function loadRecipes(cookbook) {
  let recipes;
  if (cookbook.kind === 'bbc') recipes = await bbcRecipes(cookbook);
  else if (cookbook.kind === 'ina') recipes = await inaRecipes();
  else if (cookbook.kind === 'sally') recipes = await sallyRecipes();
  else if (cookbook.kind === 'ottolenghi') recipes = await ottolenghiRecipes();
  else if (cookbook.kind === 'kingarthur') recipes = await kingArthurRecipes();
  else recipes = [];
  if (!recipes.length) {
    throw new PublishedError(`No recipes from ${cookbook.sourceName} could be loaded right now. Try again later.`, 502);
  }
  return recipes;
}

async function recipesFor(cookbook) {
  const cached = listCache.get(cookbook.id);
  if (cached && Date.now() - cached.time < LIST_TTL_MS) return cached.recipes;
  if (listInflight.has(cookbook.id)) return listInflight.get(cookbook.id);
  const promise = loadRecipes(cookbook)
    .then((recipes) => {
      listCache.set(cookbook.id, { time: Date.now(), recipes });
      return recipes;
    })
    .finally(() => listInflight.delete(cookbook.id));
  listInflight.set(cookbook.id, promise);
  return promise;
}

export function listPublishedCookbooks() {
  return COOKBOOKS.map(publicMeta);
}

export async function getPublishedCookbook(id) {
  const cookbook = findCookbook(id);
  const recipes = await recipesFor(cookbook);
  return { ...publicMeta(cookbook), recipes };
}

// Reads one recipe from a published cookbook. Only links that are on the cookbook's own list are allowed.
export async function getPublishedRecipe(id, rawUrl, options = {}) {
  const cookbook = findCookbook(id);
  const recipes = await recipesFor(cookbook);
  const targetKey = publishedUrlKey(rawUrl);
  const listed = recipes.find((recipe) => publishedUrlKey(recipe.url) === targetKey);
  if (!listed) throw new PublishedError('Choose a recipe from this cookbook.', 400);

  const cached = previewCache.get(listed.url);
  if (cached && Date.now() - cached.time < PREVIEW_TTL_MS) return cached.result;
  if (previewInflight.has(listed.url)) return previewInflight.get(listed.url);

  const promise = importFromUrl(listed.url, { reader: options.reader })
    .then((imported) => {
      const result = {
        cookbookId: cookbook.id,
        url: listed.url,
        recipe: {
          ...imported.draft,
          title: cleanRecipeTitle(imported.draft.title)
        },
        notice: imported.notice || ''
      };
      previewCache.set(listed.url, { time: Date.now(), result });
      if (previewCache.size > 80) {
        const oldest = previewCache.keys().next().value;
        previewCache.delete(oldest);
      }
      return result;
    })
    .finally(() => previewInflight.delete(listed.url));
  previewInflight.set(listed.url, promise);
  return promise;
}
