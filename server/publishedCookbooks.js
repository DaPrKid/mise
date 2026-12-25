// Cookbooks from famous cooks and bakers, published on the web.
// Each cookbook is a recipe collection read from the cook's own site or BBC Food.
// We only keep the recipe list and links. Full recipes are read from the source page when opened or saved.
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { safeFetch } from './safeUrl.js';
import { siteSitemap } from './websearch.js';
import { importFromUrl } from './importer.js';
import { decodeHtml } from './parsers.js';
import { dataDir } from './store.js';
import { getSimpleRecipeDraft, simpleRecipeList, SIMPLE_COOKBOOK_META } from './simpleCookbook.js';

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

// Each source loads a larger pool once. The cookbook page shows a page at a time,
// and Refresh moves to the next page of recipes and reads the source again.
const PUBLISHED_POOL_LIMIT = 96;
const PUBLISHED_PAGE_SIZE = 12;

// Food and cuisine labels that people can use to filter cookbooks and search across them.
export const PUBLISHED_TAGS = [
  'Baking & desserts',
  'Bread',
  'Mexican',
  'Chinese',
  'Korean',
  'Thai',
  'Indian',
  'Greek',
  'Mediterranean',
  'Italian',
  'French',
  'British',
  'American',
  'Southern',
  'BBQ',
  'Latin American',
  'African',
  'Vegetarian',
  'Seafood',
  'Budget & meal prep',
  'Dinner'
];

const COOKBOOK_TAGS = {
  'simple-recipes': ['Budget & meal prep'],
  'mary-berry': ['British', 'Baking & desserts'],
  'paul-hollywood': ['British', 'Baking & desserts', 'Bread'],
  'ina-garten': ['American', 'Dinner'],
  'sallys-baking-addiction': ['Baking & desserts'],
  'nigella-lawson': ['British', 'Dinner'],
  'delia-smith': ['British'],
  'yotam-ottolenghi': ['Mediterranean', 'Vegetarian'],
  'king-arthur-baking': ['Baking & desserts', 'Bread'],
  'rick-stein': ['British', 'Seafood'],
  'james-martin': ['British'],
  'tom-kerridge': ['British', 'Dinner'],
  'raymond-blanc': ['French'],
  'hairy-bikers': ['British', 'Dinner'],
  'madhur-jaffrey': ['Indian'],
  'recipetin-eats': ['Dinner'],
  'woks-of-life': ['Chinese'],
  'isabel-eats': ['Mexican'],
  'my-greek-dish': ['Greek', 'Mediterranean'],
  'ministry-of-curry': ['Indian'],
  'italian-food-forever': ['Italian'],
  'hot-thai-kitchen': ['Thai'],
  'david-lebovitz': ['French', 'Baking & desserts'],
  'preppy-kitchen': ['Baking & desserts'],
  'my-korean-kitchen': ['Korean'],
  'budget-bytes': ['Budget & meal prep', 'American'],
  'mediterranean-dish': ['Mediterranean'],
  'hey-grill-hey': ['BBQ', 'American'],
  'sugar-spun-run': ['Baking & desserts'],
  'perfect-loaf': ['Bread', 'Baking & desserts'],
  'love-and-lemons': ['Vegetarian'],
  'minimalist-baker': ['Vegetarian', 'Baking & desserts'],
  'smitten-kitchen': ['American', 'Dinner'],
  'korean-bapsang': ['Korean'],
  'spice-up-the-curry': ['Indian', 'Vegetarian'],
  'pina-en-la-cocina': ['Mexican'],
  'mexican-please': ['Mexican'],
  'cook-with-manali': ['Indian', 'Vegetarian'],
  'i-heart-recipes': ['American', 'Southern'],
  'sweet-peas-and-saffron': ['Budget & meal prep'],
  'african-bites': ['African', 'Southern'],
  'olivias-cuisine': ['Latin American']
};

// Last good lists and remembered recipe photos stay in the data folder, so cookbooks keep working after a restart or a source outage.
const DISK_CACHE_FILE = path.join(dataDir, 'published-cache.json');
let diskCache = null;

function readDiskCache() {
  if (diskCache) return diskCache;
  const loaded = { lists: {}, images: {}, health: null };
  try {
    const parsed = JSON.parse(fs.readFileSync(DISK_CACHE_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object') {
      loaded.lists = parsed.lists && typeof parsed.lists === 'object' ? parsed.lists : {};
      loaded.images = parsed.images && typeof parsed.images === 'object' ? parsed.images : {};
      loaded.health = parsed.health && typeof parsed.health === 'object' ? parsed.health : null;
    }
  } catch {
    // First run, or the file cannot be read. Start fresh.
  }
  diskCache = loaded;
  return diskCache;
}

function writeDiskCache() {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${DISK_CACHE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(diskCache || { lists: {}, images: {}, health: null }), 'utf8');
    fs.renameSync(tmp, DISK_CACHE_FILE);
  } catch {
    // A cache that cannot be saved does not stop the cookbook from working.
  }
}

function rememberedImage(cookbookId, url) {
  const byUrl = readDiskCache().images[cookbookId];
  return (byUrl && byUrl[publishedUrlKey(url)]) || '';
}

function rememberImage(cookbookId, url, image) {
  const value = String(image || '');
  if (!cookbookId || !/^(\/uploads\/|https?:\/\/)/i.test(value)) return;
  const key = publishedUrlKey(url);
  if (!key) return;
  const cache = readDiskCache();
  const byUrl = { ...(cache.images[cookbookId] || {}) };
  if (byUrl[key] === value) return;
  byUrl[key] = value;
  const keys = Object.keys(byUrl);
  if (keys.length > 120) delete byUrl[keys[0]];
  cache.images = { ...cache.images, [cookbookId]: byUrl };
  writeDiskCache();
}

function withRememberedImages(cookbookId, recipes) {
  return recipes.map((recipe) => {
    if (recipe.image) return recipe;
    const image = rememberedImage(cookbookId, recipe.url);
    return image ? { ...recipe, image } : recipe;
  });
}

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

// Cooks who publish recipes on their own WordPress site. We read their post list from the site's public news feed.
const wpCookbook = ({ id, title, author, description, sourceName, host, accent, categories, categoriesExclude, limit = PUBLISHED_POOL_LIMIT, contentImages = false }) => ({
  id,
  title,
  author,
  description,
  sourceName,
  sourceUrl: `https://${host}/`,
  accent,
  kind: 'wp',
  host,
  categories,
  categoriesExclude,
  limit,
  contentImages
});

const CLASSIC_COOKBOOKS = [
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

// Cooks and bakers from around the world, with cuisines and kinds of food to suit every mood.
const WORLD_COOKBOOKS = [
  wpCookbook({
    id: 'recipetin-eats',
    title: 'RecipeTin Eats',
    author: 'Nagi Maehashi',
    description: 'Weeknight dinners, big flavours and foolproof recipes from Sydney.',
    sourceName: 'RecipeTin Eats',
    host: 'recipetineats.com',
    accent: '#b4532f',
    categoriesExclude: '41685,40240,41538'
  }),
  wpCookbook({
    id: 'woks-of-life',
    title: 'The Woks of Life',
    author: 'The Leung family',
    description: 'Chinese home cooking, from dumplings and noodles to stir-fries and banquets.',
    sourceName: 'The Woks of Life',
    host: 'thewoksoflife.com',
    accent: '#a63d2f',
    categories: '4'
  }),
  wpCookbook({
    id: 'isabel-eats',
    title: 'Isabel Eats',
    author: 'Isabel Orozco-Moore',
    description: 'Easy Mexican favourites, from tacos and enchiladas to salsas and sweets.',
    sourceName: 'Isabel Eats',
    host: 'isabeleats.com',
    accent: '#c96a2e',
    categories: '5'
  }),
  wpCookbook({
    id: 'my-greek-dish',
    title: 'My Greek Dish',
    author: 'My Greek Dish',
    description: 'Greek family recipes, from moussaka and souvlaki to salads and bakes.',
    sourceName: 'My Greek Dish',
    host: 'mygreekdish.com',
    accent: '#3f7ea6',
    categories: '3'
  }),
  wpCookbook({
    id: 'ministry-of-curry',
    title: 'Ministry of Curry',
    author: 'Ministry of Curry',
    description: 'Indian home cooking: curries, dals, breads and sweets for family meals.',
    sourceName: 'Ministry of Curry',
    host: 'ministryofcurry.com',
    accent: '#b06b25',
    categories: '184,2313,1718,3030,492,3033,2321'
  }),
  wpCookbook({
    id: 'italian-food-forever',
    title: 'Italian Food Forever',
    author: 'Deborah Mele',
    description: 'Classic Italian recipes, from pasta and risotto to vegetables and dolci.',
    sourceName: 'Italian Food Forever',
    host: 'italianfoodforever.com',
    accent: '#7c8a3c',
    categories: '1'
  }),
  wpCookbook({
    id: 'hot-thai-kitchen',
    title: 'Hot Thai Kitchen',
    author: 'Pailin Chongchitnant',
    description: 'Real Thai recipes, from street food and stir-fries to curries and noodles.',
    sourceName: 'Hot Thai Kitchen',
    host: 'hot-thai-kitchen.com',
    accent: '#b34a3c',
    categories: '4,67,70,80,84,126,83'
  }),
  wpCookbook({
    id: 'david-lebovitz',
    title: 'David Lebovitz',
    author: 'David Lebovitz',
    description: 'French home cooking and sweet bakes from a Paris kitchen.',
    sourceName: 'David Lebovitz',
    host: 'davidlebovitz.com',
    accent: '#8a5d3b',
    categories: '7'
  }),
  wpCookbook({
    id: 'preppy-kitchen',
    title: 'Preppy Kitchen',
    author: 'John Kanell',
    description: 'Cakes, cookies and crowd-pleasing desserts for every occasion.',
    sourceName: 'Preppy Kitchen',
    host: 'preppykitchen.com',
    accent: '#4f7c8a',
    categories: '1'
  }),
  wpCookbook({
    id: 'my-korean-kitchen',
    title: 'My Korean Kitchen',
    author: 'Sue Presley',
    description: 'Everyday Korean cooking, from kimchi and side dishes to stews and rice.',
    sourceName: 'My Korean Kitchen',
    host: 'mykoreankitchen.com',
    accent: '#c0563e',
    categories: '620'
  }),
  wpCookbook({
    id: 'budget-bytes',
    title: 'Budget Bytes',
    author: 'Beth Moncel',
    description: 'Filling, tasty meals that cost little to make.',
    sourceName: 'Budget Bytes',
    host: 'budgetbytes.com',
    accent: '#4d7d5a',
    categories: '55'
  }),
  wpCookbook({
    id: 'mediterranean-dish',
    title: 'The Mediterranean Dish',
    author: 'Suzy Karadsheh',
    description: 'Bright Mediterranean meals, mezze and olive oil cooking.',
    sourceName: 'The Mediterranean Dish',
    host: 'themediterraneandish.com',
    accent: '#3b7a8c'
  }),
  wpCookbook({
    id: 'hey-grill-hey',
    title: 'Hey Grill Hey',
    author: 'Susie Bulloch',
    description: 'BBQ, smoking and grilling recipes for the backyard.',
    sourceName: 'Hey Grill Hey',
    host: 'heygrillhey.com',
    accent: '#8a4b2f',
    categories: '560'
  }),
  wpCookbook({
    id: 'sugar-spun-run',
    title: 'Sugar Spun Run',
    author: 'Sam Merritt',
    description: 'Cookies, cakes and easy homemade treats.',
    sourceName: 'Sugar Spun Run',
    host: 'sugarspunrun.com',
    accent: '#c26a86',
    categories: '5,165'
  }),
  wpCookbook({
    id: 'perfect-loaf',
    title: 'The Perfect Loaf',
    author: 'Maurizio Leo',
    description: 'Sourdough breads, bagels and whole-grain bakes for home bakers.',
    sourceName: 'The Perfect Loaf',
    host: 'theperfectloaf.com',
    accent: '#8a6a45',
    contentImages: true
  }),
  wpCookbook({
    id: 'love-and-lemons',
    title: 'Love and Lemons',
    author: 'Jeanine Donofrio',
    description: 'Seasonal vegetarian recipes, from salads and soups to pastas and sweets.',
    sourceName: 'Love and Lemons',
    host: 'loveandlemons.com',
    accent: '#5c8a4d',
    categories: '283'
  }),
  wpCookbook({
    id: 'minimalist-baker',
    title: 'Minimalist Baker',
    author: 'Minimalist Baker',
    description: 'Simple plant-based recipes with few ingredients and big flavour.',
    sourceName: 'Minimalist Baker',
    host: 'minimalistbaker.com',
    accent: '#7d8a3f',
    categories: '916'
  }),
  wpCookbook({
    id: 'smitten-kitchen',
    title: 'Smitten Kitchen',
    author: 'Deb Perelman',
    description: 'Trusted home cooking from a tiny New York kitchen.',
    sourceName: 'Smitten Kitchen',
    host: 'smittenkitchen.com',
    accent: '#b0563e',
    categories: '400230',
    contentImages: true
  }),
  wpCookbook({
    id: 'korean-bapsang',
    title: 'Korean Bapsang',
    author: 'Hyosun Ro',
    description: 'Home-style Korean dishes for family meals and sharing.',
    sourceName: 'Korean Bapsang',
    host: 'koreanbapsang.com',
    accent: '#a8503c',
    categories: '19'
  }),
  wpCookbook({
    id: 'spice-up-the-curry',
    title: 'Spice Up the Curry',
    author: 'Spice Up the Curry',
    description: 'Indian vegetarian recipes for every day, from dal and dosa to sweets.',
    sourceName: 'Spice Up the Curry',
    host: 'spiceupthecurry.com',
    accent: '#c07a24',
    categories: '221,302,281,283,306,329,291'
  }),
  wpCookbook({
    id: 'pina-en-la-cocina',
    title: 'Pina en la Cocina',
    author: 'Pina en la Cocina',
    description: 'Mexican home cooking: salsas, tamales, stews and pan dulce.',
    sourceName: 'Pina en la Cocina',
    host: 'pinaenlacocina.com',
    accent: '#b5523c',
    categories: '26'
  }),
  wpCookbook({
    id: 'mexican-please',
    title: 'Mexican Please',
    author: 'Mexican Please',
    description: 'Easy Mexican recipes with clear steps and everyday ingredients.',
    sourceName: 'Mexican Please',
    host: 'mexicanplease.com',
    accent: '#b0602c',
    categories: '30'
  }),
  wpCookbook({
    id: 'cook-with-manali',
    title: 'Cook With Manali',
    author: 'Manali Singh',
    description: 'Indian vegetarian cooking, sweets and easy everyday meals.',
    sourceName: 'Cook With Manali',
    host: 'cookwithmanali.com',
    accent: '#c46a2b'
  }),
  wpCookbook({
    id: 'i-heart-recipes',
    title: 'I Heart Recipes',
    author: 'Rosie Mayes',
    description: 'Southern and soul food classics for family tables.',
    sourceName: 'I Heart Recipes',
    host: 'iheartrecipes.com',
    accent: '#8a5a3c',
    categories: '1'
  }),
  wpCookbook({
    id: 'sweet-peas-and-saffron',
    title: 'Sweet Peas and Saffron',
    author: 'Denise Bustard',
    description: 'Meal prep and make-ahead recipes for busy weeks.',
    sourceName: 'Sweet Peas and Saffron',
    host: 'sweetpeasandsaffron.com',
    accent: '#5f8a6a'
  }),
  wpCookbook({
    id: 'african-bites',
    title: 'African Bites',
    author: 'African Bites',
    description: 'African, Caribbean and Southern recipes full of warmth and spice.',
    sourceName: 'African Bites',
    host: 'africanbites.com',
    accent: '#a25c2e'
  }),
  wpCookbook({
    id: 'olivias-cuisine',
    title: "Olivia's Cuisine",
    author: 'Olivia Mesquita',
    description: 'Brazilian and Latin comfort food, from chicken salad and soups to flan.',
    sourceName: "Olivia's Cuisine",
    host: 'oliviascuisine.com',
    accent: '#3f8a6a'
  })
];

// Mix cooks from many places with the BBC chefs, so the top row shows more than one kind of food.
function mixCookbooks(classic, world) {
  const out = [];
  const max = Math.max(classic.length, world.length);
  for (let i = 0; i < max; i += 1) {
    if (classic[i]) out.push(classic[i]);
    if (world[i]) out.push(world[i]);
  }
  return out;
}

// The built-in simple cookbook comes first, so it is easy to find on the cookbooks page.
const COOKBOOKS = [SIMPLE_COOKBOOK_META, ...mixCookbooks(CLASSIC_COOKBOOKS, WORLD_COOKBOOKS)];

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
const listInfo = new Map();
const listInflight = new Map();
const previewCache = new Map();
const previewInflight = new Map();

// Order here is the order of the food-type filter. Each recipe can have more than one type.
const FOOD_TYPE_RULES = [
  ['Breakfast', /\b(breakfast|brunch|pancake|waffle|omelet|omelette|frittata|porridge|granola|muffin|scone|bagel|cinnamon roll|french toast|hash brown|shakshuka|eggs?)\b/i],
  ['Soups', /\b(soup|broth|bisque|chowder|gazpacho|ramen|pho)\b/i],
  ['Salads', /\b(salads?|slaw|dressings?)\b/i],
  ['Sides', /\b(side dishes?|sides?|stuffings?|accompaniments?)\b/i],
  ['Bread', /\b(breads?|sourdough|loaf|loaves|baguette|brioche|focaccia|rolls?|flatbread|pita|naan|challah|rye|ciabatta|pretzels?|croissants?)\b/i],
  ['Desserts', /\b(desserts?|cakes?|cookies?|biscuits?|brownies?|pudding|tarts?|cheesecakes?|ice creams?|sorbets?|custards?|crumbles?|truffles?|fudges?|flans?|tiramisu|mousses?|cupcakes?|doughnuts?|donuts?|shortbreads?|macarons?|pavlova|trifles?|(?:apple|cherry|pumpkin|pecan|lemon|chocolate|banana|berry|blueberry|strawberry|peach|key lime|mince)\s+pie)\b/i],
  ['Baking', /\b(dough|pastry|croissant|cake|cookies?|cupcakes?|muffins?|scones?|brownies?|biscuits?|breads?|loaves|sourdough|pie crust|pizza dough)\b/i],
  ['Pasta', /\b(pasta|spaghetti|penne|rigatoni|lasagn|fettuccine|linguine|macaroni|gnocchi|ravioli|orzo|risotto|noodles?)\b/i],
  ['Seafood', /\b(fish|salmon|tuna|cod|shrimp|prawns?|shellfish|mussels?|clams?|oysters?|crab|lobster|squid|calamari|scallops?|anchov|sardine)\b/i],
  ['BBQ', /\b(bbq|barbecue|grill(?:ed|ing)?|smok(?:ed|er)|brisket|ribs|pulled pork|wings)\b/i],
  ['Chicken', /\b(chicken|turkey|duck)\b/i],
  ['Lunch', /\b(lunch|sandwich|wrap|panini|burger|toastie|tacos?|burritos?|quesadilla|fajitas?|enchiladas?)\b/i],
  ['Dinner', /\b(dinner|supper|roast|stew|curry|casserole|stir[- ]?fry|pie|braise|mains?|entree|main course|main dish)\b/i],
  ['Snacks', /\b(snack|appetizer|starter|dip|hummus|spread|nachos|popcorn|bruschetta|fries|finger food|canap)\b/i],
  ['Drinks', /\b(drink|cocktail|mocktail|smoothie|juice|lemonade|tea|coffee|latte|hot chocolate|milkshake|punch|sangria|cider)\b/i],
  ['Vegetarian', /\b(vegetarian|vegan|veggie|tofu|chickpeas?|lentils?|beans?|vegetables?|mushrooms?|cauliflower|broccoli|spinach|eggplant|aubergine|paneer|halloumi|carrots?|potatoes?|tomatoes?|peppers?|zucchini|courgette|squash|cabbage|kale|peas?|avocado)\b/i],
  ['Main dishes', /(?!)/]
];

function foodTypesFor(recipe) {
  // Built-in recipes carry their own food types, so every type has the recipes we chose for it.
  if (Array.isArray(recipe?.types) && recipe.types.length) {
    const known = recipe.types.filter((name) => FOOD_TYPE_RULES.some(([typeName]) => typeName === name));
    if (known.length) return known;
  }
  const titleText = `${recipe?.title || ''} ${recipe?.category || ''}`;
  // The title and the source category are the strongest clues. Use the description only when they give no type.
  // This stops words like "sweet peppers" or "sweet iced tea" from naming a taco or a drink as a dessert.
  const titleTypes = FOOD_TYPE_RULES.filter(([, pattern]) => pattern.test(titleText)).map(([name]) => name);
  if (titleTypes.length) return titleTypes;
  const fullText = `${titleText} ${recipe?.description || ''}`;
  const textTypes = FOOD_TYPE_RULES.filter(([, pattern]) => pattern.test(fullText)).map(([name]) => name);
  return textTypes.length ? textTypes : ['Main dishes'];
}

// Last source check result for one cookbook, or null when it was never checked.
function storedHealthFor(cookbookId) {
  const health = readDiskCache().health;
  if (!health || !Array.isArray(health.results)) return null;
  const found = health.results.find((item) => item.id === cookbookId);
  if (!found) return null;
  return {
    ok: Boolean(found.ok),
    checkedAt: typeof health.checkedAt === 'string' ? health.checkedAt : found.updatedAt || '',
    error: found.ok ? '' : String(found.error || 'Could not load this cookbook right now.')
  };
}

// The built-in cookbook reads no outside site, so it is always healthy.
function cookbookHealth(item) {
  if (item.kind === 'simple') {
    const stored = storedHealthFor(item.id);
    return { ok: true, checkedAt: (stored && stored.checkedAt) || new Date().toISOString(), error: '' };
  }
  return storedHealthFor(item.id);
}

// Summary of the last stored source check, for the cookbook list page.
export function publishedHealthSnapshot() {
  const health = readDiskCache().health;
  if (!health || typeof health !== 'object') return null;
  return {
    checkedAt: typeof health.checkedAt === 'string' ? health.checkedAt : '',
    total: Number(health.total) || 0,
    healthy: Number(health.healthy) || 0,
    failed: Number(health.failed) || 0
  };
}

function publicMeta(item) {
  return {
    id: item.id,
    title: item.title,
    author: item.author,
    description: item.description,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    accent: item.accent,
    tags: COOKBOOK_TAGS[item.id] || [],
    builtin: item.kind === 'simple',
    health: cookbookHealth(item)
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
  const raw = decodeHtml(String(value || '')).trim();
  // Some sites put a full "address 512w, address 1024w" image list in one field. Keep the first address only.
  const match = raw.match(/https?:\/\/\S+/i);
  if (!match) return '';
  return match[0].replace(/&amp;/g, '&');
}

// Reads the first real photo link from a post's HTML.
function imageFromHtml(html) {
  const text = String(html || '');
  for (const match of text.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    const attrs = tag.match(/\b(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i);
    const candidate = attrs ? attrs[1] : '';
    const cleaned = cleanImageUrl(candidate);
    if (cleaned) return cleaned;
    const srcset = tag.match(/\bsrcset=["']([^"']+)["']/i);
    if (srcset) {
      const first = cleanImageUrl(srcset[1]);
      if (first) return first;
    }
  }
  return '';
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
        /\s*[|–—-]\s*(?:Recipes?|Barefoot Contessa|BBC Food|Ottolenghi|King Arthur Baking|Sally'?s Baking Addiction|Ina Garten|RecipeTin Eats|The Woks of Life|Isabel Eats|My Greek Dish|Ministry of Curry|Italian Food Forever|Hot Thai Kitchen|David Lebovitz|Preppy Kitchen|My Korean Kitchen|Budget Bytes|The Mediterranean Dish|Hey Grill Hey|Sugar Spun Run|The Perfect Loaf|Love and Lemons|Minimalist Baker|Smitten Kitchen|Korean Bapsang|Spice Up the Curry|Pina en la Cocina|Mexican Please|Cook With Manali|I Heart Recipes|Sweet Peas and Saffron|African Bites|Olivia'?s Cuisine)\s*$/i,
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
    'https://sallysbakingaddiction.com/wp-json/wp/v2/posts?per_page=100&categories_exclude=153&_fields=link,title,yoast_head_json,categories';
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
    // Skip round-ups, gift guides and how-to posts that are not a single recipe.
    if (/\b(?:round-?up|ideas|ultimate guide|everything you need|how to|gift guide|holiday gift|gift ideas)\b/i.test(title)) continue;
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
    if (dedupeRecipes(items).length >= PUBLISHED_POOL_LIMIT) break;
  }
  return dedupeRecipes(items);
}

// Titles with these words are list posts, guides or news, not one recipe.
const WP_SKIP_TITLE = /\b(?:round-?up|ideas|guide|gift|itinerary|methods|conversions|hydration|pan sizes|freeze|thaw|sizes|review|gathering|what a|what is|meal plan|menu plan|feast of the seven fishes|pre-?order)\b/i;

function isListPost(title) {
  const text = String(title || '').toLowerCase();
  if (/\brecipes\b/.test(text)) return true;
  if (/^\d/.test(text)) return true;
  if (/^more\b/.test(text)) return true;
  if (/^why\b/.test(text)) return true;
  if (/^i (?:really )?(?:like|love)\b/.test(text)) return true;
  if (/^an? (?:italian|french|mexican) (?:christmas|holiday|thanksgiving)/.test(text)) return true;
  if (/\bhow to\b/.test(text) && !/\brecipe\b/.test(text)) return true;
  return WP_SKIP_TITLE.test(text);
}

async function wpPostList(cookbook, useFilter, limit) {
  const fields = ['link', 'title', 'excerpt', 'yoast_head_json', 'categories', '_embedded'];
  // A few sites keep their photo inside the post body, not in the featured image.
  if (cookbook.contentImages) fields.push('content');
  const params = new URLSearchParams({
    per_page: '100',
    _fields: fields.join(','),
    _embed: 'wp:featuredmedia'
  });
  if (useFilter && cookbook.categories) params.set('categories', cookbook.categories);
  if (useFilter && cookbook.categoriesExclude) params.set('categories_exclude', cookbook.categoriesExclude);
  const endpoint = `https://${cookbook.host}/wp-json/wp/v2/posts?${params.toString()}`;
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
    if (isListPost(title)) continue;
    let url;
    try {
      url = new URL(link);
    } catch {
      continue;
    }
    if (!url.hostname.toLowerCase().endsWith(cookbook.host)) continue;
    const yoast = post?.yoast_head_json || {};
    const embedded = post?._embedded?.['wp:featuredmedia']?.[0];
    const image =
      (Array.isArray(yoast.og_image) && yoast.og_image[0]?.url) ||
      embedded?.source_url ||
      embedded?.media_details?.sizes?.medium_large?.source_url ||
      '';
    const rawDescription = yoast.og_description || post?.excerpt?.rendered || '';
    const description = cleanText(rawDescription);
    items.push({
      title: title.slice(0, 160),
      url: `${url.origin}${url.pathname.replace(/\/+$/, '')}`,
      image: cleanImageUrl(image) || (cookbook.contentImages ? imageFromHtml(post?.content?.rendered) : ''),
      category: '',
      description: description.slice(0, 240)
    });
    if (dedupeRecipes(items).length >= limit) break;
  }
  return dedupeRecipes(items).slice(0, limit);
}

async function wpRecipes(cookbook) {
  const limit = cookbook.limit || PUBLISHED_POOL_LIMIT;
  const hasFilter = Boolean(cookbook.categories || cookbook.categoriesExclude);
  let items = await wpPostList(cookbook, hasFilter, limit);
  // If a site changes its category numbers, still show its latest recipes.
  if (hasFilter && items.length < 6) items = await wpPostList(cookbook, false, limit);
  return items;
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
    PUBLISHED_POOL_LIMIT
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
    PUBLISHED_POOL_LIMIT
  );
}

async function loadRecipes(cookbook) {
  let recipes;
  if (cookbook.kind === 'bbc') recipes = await bbcRecipes(cookbook);
  else if (cookbook.kind === 'ina') recipes = await inaRecipes();
  else if (cookbook.kind === 'sally') recipes = await sallyRecipes();
  else if (cookbook.kind === 'ottolenghi') recipes = await ottolenghiRecipes();
  else if (cookbook.kind === 'kingarthur') recipes = await kingArthurRecipes();
  else if (cookbook.kind === 'wp') recipes = await wpRecipes(cookbook);
  else if (cookbook.kind === 'simple') recipes = simpleRecipeList.map((recipe) => ({ ...recipe, types: [...recipe.types] }));
  else recipes = [];
  if (!recipes.length) {
    throw new PublishedError(`No recipes from ${cookbook.sourceName} could be loaded right now. Try again later.`, 502);
  }
  return recipes;
}

async function rememberImageInList(cookbookId, url, image) {
  const key = publishedUrlKey(url);
  const apply = (recipes) =>
    Array.isArray(recipes)
      ? recipes.map((recipe) => (publishedUrlKey(recipe.url) === key ? { ...recipe, image } : recipe))
      : recipes;
  const cached = listCache.get(cookbookId);
  if (cached?.recipes) cached.recipes = apply(cached.recipes);
  const cache = readDiskCache();
  const saved = cache.lists[cookbookId];
  if (saved?.recipes) {
    cache.lists = { ...cache.lists, [cookbookId]: { ...saved, recipes: apply(saved.recipes) } };
    writeDiskCache();
  }
  rememberImage(cookbookId, url, image);
}

async function recipesFor(cookbook) {
  const cached = listCache.get(cookbook.id);
  if (cached && Date.now() - cached.time < LIST_TTL_MS) return withRememberedImages(cookbook.id, cached.recipes);
  if (!listInflight.has(cookbook.id)) {
    const promise = loadRecipes(cookbook)
      .then((recipes) => {
        const now = Date.now();
        listCache.set(cookbook.id, { time: now, recipes });
        listInfo.set(cookbook.id, { updatedAt: new Date(now).toISOString(), stale: false });
        const cache = readDiskCache();
        cache.lists = { ...cache.lists, [cookbook.id]: { savedAt: new Date(now).toISOString(), recipes } };
        writeDiskCache();
        return recipes;
      })
      .finally(() => listInflight.delete(cookbook.id));
    listInflight.set(cookbook.id, promise);
  }
  try {
    const recipes = await listInflight.get(cookbook.id);
    return withRememberedImages(cookbook.id, recipes);
  } catch (error) {
    // Keep browsing when a source site is down: use the last good list saved on this server.
    const saved = readDiskCache().lists[cookbook.id];
    if (saved && Array.isArray(saved.recipes) && saved.recipes.length) {
      const recipes = withRememberedImages(cookbook.id, saved.recipes);
      listCache.set(cookbook.id, { time: Date.now() - LIST_TTL_MS + 10 * 60 * 1000, recipes });
      listInfo.set(cookbook.id, { updatedAt: saved.savedAt || new Date().toISOString(), stale: true });
      return recipes;
    }
    if (cached?.recipes?.length) {
      listCache.set(cookbook.id, { time: Date.now() - LIST_TTL_MS + 10 * 60 * 1000, recipes: cached.recipes });
      listInfo.set(cookbook.id, { updatedAt: new Date(cached.time).toISOString(), stale: true });
      return withRememberedImages(cookbook.id, cached.recipes);
    }
    throw error instanceof PublishedError
      ? error
      : new PublishedError(`Could not load the recipe list. ${error?.message || ''}`.trim(), 502);
  }
}

export function listPublishedCookbooks() {
  return COOKBOOKS.map(publicMeta);
}

// Total cooking time in minutes for a listed recipe. Built-in recipes carry it on the list item.
function minutesFor(recipe) {
  const listed = Number(recipe.minutes);
  if (Number.isFinite(listed) && listed > 0) return listed;
  const draft = recipe.draft;
  if (draft) return (Number(draft.prepTime) || 0) + (Number(draft.cookTime) || 0);
  return 0;
}

function costForRecipe(recipe) {
  const listed = recipe.costPerServing;
  if (listed !== null && listed !== undefined && listed !== '' && Number.isFinite(Number(listed))) return Number(listed);
  const draft = recipe.draft;
  if (draft?.estimatedCost) return Number(draft.estimatedCost.perServing) || 0;
  return NaN;
}

function tagsForRecipe(recipe) {
  const raw = Array.isArray(recipe.tags) ? recipe.tags : recipe.draft?.tags;
  if (!Array.isArray(raw)) return [];
  return raw.map((tag) => String(tag || '').trim().toLowerCase().replace(/\s+/g, '-'));
}

// Quick filters and sort for Simple Recipes. They use the time, cost and tags on each list item.
function quickFilterPool(chosen, { maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}) {
  const timeLimit = Number(maxTime) > 0 ? Number(maxTime) : 0;
  const costLimit = Number(maxCost) > 0 ? Number(maxCost) : 0;
  const dietKey = String(diet || '').trim().toLowerCase();
  const panOn = onePan === true || onePan === '1' || onePan === 'true';
  let filtered = chosen;
  if (timeLimit) filtered = filtered.filter((recipe) => minutesFor(recipe) > 0 && minutesFor(recipe) <= timeLimit);
  if (costLimit) {
    filtered = filtered.filter((recipe) => {
      const cost = costForRecipe(recipe);
      return Number.isFinite(cost) && cost <= costLimit;
    });
  }
  if (dietKey) filtered = filtered.filter((recipe) => tagsForRecipe(recipe).includes(dietKey));
  if (panOn) {
    filtered = filtered.filter((recipe) => {
      const tags = tagsForRecipe(recipe);
      return tags.includes('one-pan') || tags.includes('one-pot');
    });
  }
  const sortKey = ['fastest', 'cheapest'].includes(String(sort || '').trim()) ? String(sort).trim() : '';
  if (sortKey === 'fastest') {
    filtered = [...filtered].sort((a, b) => {
      const ta = minutesFor(a) || Infinity;
      const tb = minutesFor(b) || Infinity;
      return ta - tb || a.title.localeCompare(b.title);
    });
  } else if (sortKey === 'cheapest') {
    filtered = [...filtered].sort((a, b) => {
      const ca = costForRecipe(a);
      const cb = costForRecipe(b);
      return (Number.isFinite(ca) ? ca : Infinity) - (Number.isFinite(cb) ? cb : Infinity) || a.title.localeCompare(b.title);
    });
  }
  return { filtered, timeLimit, costLimit, dietKey, panOn, sortKey };
}

// Applies the food-type filter, search words, quick filters and sort to a full recipe pool.
// The cookbook page and server tasks such as a planned week use the same rules.
function matchingPool(pool, { type = '', q = '', maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}) {
  const typeCounts = new Map();
  for (const recipe of pool) {
    for (const name of foodTypesFor(recipe)) typeCounts.set(name, (typeCounts.get(name) || 0) + 1);
  }
  const foodTypes = FOOD_TYPE_RULES.map(([name]) => ({ name, count: typeCounts.get(name) || 0 })).filter(
    (item) => item.count > 0
  );
  const wantedType = String(type || '').trim();
  const activeType = foodTypes.some((item) => item.name === wantedType) ? wantedType : '';
  let chosen = activeType ? pool.filter((recipe) => foodTypesFor(recipe).includes(activeType)) : pool;
  const terms = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (terms.length) {
    chosen = chosen.filter((recipe) => {
      const haystack = `${recipe.title || ''} ${recipe.category || ''} ${recipe.description || ''} ${foodTypesFor(recipe).join(' ')}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }
  const quick = quickFilterPool(chosen, { maxTime, maxCost, diet, onePan, sort });
  return { chosen: quick.filtered, activeType, foodTypes, quick: { ...quick, filtered: undefined } };
}

// Built-in recipes carry their full draft, so the cookbook works without a second request or a network.
function recipeWithDraft(cookbook, recipe) {
  if (cookbook.kind !== 'simple') return recipe;
  const draft = getSimpleRecipeDraft(recipe.url);
  return draft ? { ...recipe, draft: { ...draft, title: cleanRecipeTitle(draft.title) } } : recipe;
}

// The full filtered recipe pool for server tasks such as a planned week or pantry matches.
export async function publishedPoolFor(id, { type = '', q = '', maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}) {
  const cookbook = findCookbook(id);
  const pool = await recipesFor(cookbook);
  return matchingPool(pool, { type, q, maxTime, maxCost, diet, onePan, sort }).chosen.map((recipe) => ({
    ...recipeWithDraft(cookbook, recipe),
    types: foodTypesFor(recipe),
    builtin: Boolean(recipe.builtin)
  }));
}

function publishedPage(
  cookbook,
  pool,
  { page = 0, type = '', seenUrls = null, q = '', hideSaved = false, savedKeys = new Set(), maxTime = 0, maxCost = 0, diet = '', onePan = false, sort = '' } = {}
) {
  const { chosen: matched, activeType, foodTypes, quick } = matchingPool(pool, { type, q, maxTime, maxCost, diet, onePan, sort });
  let chosen = matched;
  const savedSet = savedKeys instanceof Set ? savedKeys : new Set();
  if (hideSaved && savedSet.size) {
    chosen = chosen.filter((recipe) => !savedSet.has(publishedUrlKey(recipe.url)));
  }
  const pageCount = Math.max(1, Math.ceil(chosen.length / PUBLISHED_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, Math.floor(Number(page) || 0)), pageCount - 1);
  const start = safePage * PUBLISHED_PAGE_SIZE;
  const seen = Array.isArray(seenUrls) ? new Set(seenUrls.map(publishedUrlKey).filter(Boolean)) : null;
  const isNewFor = (recipe) => Boolean(seen && seen.size && !seen.has(publishedUrlKey(recipe.url)));
  const recipes = chosen.slice(start, start + PUBLISHED_PAGE_SIZE).map((recipe) => ({
    ...recipeWithDraft(cookbook, recipe),
    types: foodTypesFor(recipe),
    isNew: isNewFor(recipe)
  }));
  const info = listInfo.get(cookbook.id) || {};
  return {
    ...publicMeta(cookbook),
    recipes,
    totalRecipes: chosen.length,
    allRecipesCount: pool.length,
    page: safePage,
    pageCount,
    pageSize: PUBLISHED_PAGE_SIZE,
    type: activeType,
    foodTypes,
    quickFilters: {
      maxTime: quick.timeLimit,
      maxCost: quick.costLimit,
      diet: quick.dietKey,
      onePan: quick.panOn,
      sort: quick.sortKey
    },
    newCount: seen && seen.size ? pool.filter((recipe) => !seen.has(publishedUrlKey(recipe.url))).length : 0,
    updatedAt: info.updatedAt || '',
    stale: Boolean(info.stale)
  };
}

// One page of a published cookbook, with an optional food-type filter and new-recipe marks.
export async function getPublishedCookbook(id, options = {}) {
  const cookbook = findCookbook(id);
  const pool = await recipesFor(cookbook);
  return publishedPage(cookbook, pool, options);
}

// The full recipe pool for server tasks such as follow lists, seen marks and shelf copies.
export async function getPublishedCookbookPool(id) {
  const cookbook = findCookbook(id);
  const pool = await recipesFor(cookbook);
  const info = listInfo.get(cookbook.id) || {};
  return {
    ...publicMeta(cookbook),
    recipes: pool,
    updatedAt: info.updatedAt || '',
    stale: Boolean(info.stale)
  };
}

// Reads the source again, replaces the saved pool, then returns the asked page.
// If the source cannot be read, the last good pool stays and stale is true.
export async function refreshPublishedCookbook(id, options = {}) {
  const cookbook = findCookbook(id);
  listCache.delete(cookbook.id);
  listInfo.delete(cookbook.id);
  const pool = await recipesFor(cookbook);
  return publishedPage(cookbook, pool, options);
}

// Picks one Simple recipe for a quick dinner idea. It uses Dinner and Main dishes unless a type is given.
export async function pickPublishedRecipe(id, { type = '', q = '' } = {}) {
  const cookbook = findCookbook(id);
  if (cookbook.kind !== 'simple') {
    throw new PublishedError('Tonight picks work with Simple Recipes only.', 400);
  }
  const recipes = await recipesFor(cookbook);
  const terms = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  const wantedType = String(type || '').trim();
  let pool = recipes.filter((recipe) => {
    if (wantedType) return foodTypesFor(recipe).includes(wantedType);
    const types = foodTypesFor(recipe);
    return types.includes('Dinner') || types.includes('Main dishes');
  });
  if (terms.length) {
    pool = pool.filter((recipe) => {
      const haystack = `${recipe.title || ''} ${recipe.description || ''} ${foodTypesFor(recipe).join(' ')}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }
  if (!pool.length) throw new PublishedError('No recipe matches that filter. Clear the filter and try again.', 422);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return { recipe: { ...recipeWithDraft(cookbook, pick), types: foodTypesFor(pick) } };
}

// Reads one recipe from a published cookbook. Only links that are on the cookbook's own list are allowed.
export async function getPublishedRecipe(id, rawUrl, options = {}) {
  const cookbook = findCookbook(id);
  const recipes = await recipesFor(cookbook);
  const targetKey = publishedUrlKey(rawUrl);
  const listed = recipes.find((recipe) => publishedUrlKey(recipe.url) === targetKey);
  if (!listed) throw new PublishedError('Choose a recipe from this cookbook.', 400);

  // Built-in recipes already hold their full ingredients and method. No outside page is needed.
  if (cookbook.kind === 'simple') {
    const draft = getSimpleRecipeDraft(listed.url);
    if (!draft) throw new PublishedError('Recipe not found.', 404);
    return {
      cookbookId: cookbook.id,
      url: listed.url,
      recipe: { ...draft, title: cleanRecipeTitle(draft.title) },
      notice: ''
    };
  }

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
      if (result.recipe.image) {
        rememberImageInList(cookbook.id, listed.url, result.recipe.image);
      }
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

// Followed cookbooks with the number of recipes added since the last "Mark as seen" press.
export async function summarizeFollows(favorites = []) {
  const entries = Array.isArray(favorites) ? favorites : [];
  const out = [];
  for (const item of entries) {
    const cookbook = COOKBOOKS.find((entry) => entry.id === item.id);
    if (!cookbook) continue;
    const summary = {
      ...publicMeta(cookbook),
      addedAt: item.addedAt || null,
      lastVisitAt: item.lastVisitAt || null,
      newCount: 0,
      error: ''
    };
    try {
      const recipes = await recipesFor(cookbook);
      const seen = new Set(Array.isArray(item.knownUrls) ? item.knownUrls.map(publishedUrlKey) : []);
      summary.newCount = seen.size
        ? recipes.filter((recipe) => !seen.has(publishedUrlKey(recipe.url))).length
        : 0;
    } catch (error) {
      summary.error = error?.message || 'Could not check this cookbook right now.';
    }
    out.push(summary);
  }
  return out;
}

// Searches the recipe lists of all published cookbooks at once, with an optional tag filter.
// savedKeys holds the URLs the kitchen already saved, so saved flags and hideSaved use the same count.
export async function searchPublishedCookbooks({ q = '', tag = '', hideSaved = false, savedKeys = new Set() } = {}) {
  const text = String(q || '').trim().toLowerCase();
  const wantedTag = String(tag || '').trim();
  const savedSet = savedKeys instanceof Set ? savedKeys : new Set();
  const terms = text.split(/\s+/).filter(Boolean).slice(0, 6);
  const chosen = COOKBOOKS.filter((cookbook) => {
    if (!wantedTag) return true;
    return (COOKBOOK_TAGS[cookbook.id] || []).includes(wantedTag);
  });
  const failed = [];
  const lists = await Promise.all(
    chosen.map(async (cookbook) => {
      try {
        return { cookbook, recipes: await recipesFor(cookbook) };
      } catch (error) {
        failed.push({ id: cookbook.id, title: cookbook.title, error: error?.message || 'Could not load this cookbook.' });
        return null;
      }
    })
  );
  const matches = [];
  for (const entry of lists) {
    if (!entry) continue;
    const { cookbook, recipes } = entry;
    const meta = publicMeta(cookbook);
    for (const recipe of recipes) {
      const recipeTypes = foodTypesFor(recipe);
      const haystack = `${recipe.title} ${recipe.category || ''} ${recipe.description || ''} ${recipeTypes.join(' ')} ${meta.title} ${meta.author} ${(meta.tags || []).join(' ')}`.toLowerCase();
      if (terms.length && !terms.every((term) => haystack.includes(term))) continue;
      const saved = savedSet.has(publishedUrlKey(recipe.url));
      if (hideSaved && saved) continue;
      matches.push({
        cookbookId: cookbook.id,
        cookbookTitle: cookbook.title,
        author: cookbook.author,
        sourceName: cookbook.sourceName,
        accent: cookbook.accent,
        tags: meta.tags || [],
        title: recipe.title,
        url: recipe.url,
        image: recipe.image || '',
        category: recipe.category || '',
        description: recipe.description || '',
        types: recipeTypes,
        builtin: Boolean(recipe.builtin),
        health: meta.health || null,
        saved
      });
    }
  }
  return {
    results: matches.slice(0, 120),
    total: matches.length,
    scanned: chosen.length - failed.length,
    totalCookbooks: chosen.length,
    failed
  };
}

// Loads every source fresh and reports which cookbooks work right now.
export async function checkPublishedHealth({ persist = true } = {}) {
  const startedAt = new Date().toISOString();
  const results = [];
  const queue = [...COOKBOOKS];
  async function worker() {
    while (queue.length) {
      const cookbook = queue.shift();
      const started = Date.now();
      try {
        const recipes = await loadRecipes(cookbook);
        const now = Date.now();
        if (persist) {
          listCache.set(cookbook.id, { time: now, recipes });
          listInfo.set(cookbook.id, { updatedAt: new Date(now).toISOString(), stale: false });
          const cache = readDiskCache();
          cache.lists = { ...cache.lists, [cookbook.id]: { savedAt: new Date(now).toISOString(), recipes } };
          writeDiskCache();
        }
        results.push({
          id: cookbook.id,
          title: cookbook.title,
          sourceName: cookbook.sourceName,
          ok: true,
          recipeCount: recipes.length,
          ms: now - started,
          error: '',
          updatedAt: new Date(now).toISOString()
        });
      } catch (error) {
        results.push({
          id: cookbook.id,
          title: cookbook.title,
          sourceName: cookbook.sourceName,
          ok: false,
          recipeCount: 0,
          ms: Date.now() - started,
          error: error?.message || 'Could not load this cookbook right now.'
        });
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  results.sort((a, b) => COOKBOOKS.findIndex((c) => c.id === a.id) - COOKBOOKS.findIndex((c) => c.id === b.id));
  const broken = results.filter((item) => !item.ok);
  const checkedAt = new Date().toISOString();
  if (persist) {
    // Keep the last check result with the list cache, so cookbook cards can show a source that is down.
    const cache = readDiskCache();
    cache.health = {
      checkedAt,
      total: results.length,
      healthy: results.length - broken.length,
      failed: broken.length,
      results: results.map((item) => ({
        id: item.id,
        ok: Boolean(item.ok),
        recipeCount: item.recipeCount || 0,
        ms: item.ms || 0,
        error: item.error || '',
        updatedAt: item.updatedAt || checkedAt
      }))
    };
    writeDiskCache();
  }
  return {
    checkedAt,
    startedAt,
    total: results.length,
    healthy: results.length - broken.length,
    failed: broken.length,
    results
  };
}
