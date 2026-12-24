// Shared recipe search rules for the Discover shelf and My recipes.
// Server and client both import this file so the same word gives the same results.

export const RECIPE_CATEGORIES = ['breakfast', 'lunch', 'dinner', 'dessert', 'snack', 'drink'];

export const CATEGORY_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  dessert: 'Dessert',
  snack: 'Snack',
  drink: 'Drink'
};

export const DIFFICULTIES = ['Easy', 'Medium', 'Advanced'];
export const MAX_TIME_OPTIONS = [20, 30, 60];

export function normalizeText(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const IRREGULAR_SINGULARS = {
  tomatoes: 'tomato',
  potatoes: 'potato',
  mangoes: 'mango',
  avocados: 'avocado',
  chiles: 'chile',
  chilis: 'chili',
  leaves: 'leaf',
  loaves: 'loaf',
  knives: 'knife',
  peaches: 'peach',
  cookies: 'cookie',
  brownies: 'brownie',
  smoothies: 'smoothie'
};

export function singularize(word) {
  const w = String(word || '').toLowerCase();
  if (w.length <= 2) return w;
  if (IRREGULAR_SINGULARS[w]) return IRREGULAR_SINGULARS[w];
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (/(oes|ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
    return w.slice(0, -1);
  }
  return w;
}

// Words a cook may type that mean the same as a tag or common ingredient.
const SYNONYMS = {
  veggie: ['vegetarian'],
  veg: ['vegetarian'],
  meatless: ['vegetarian'],
  plantbased: ['vegan'],
  fast: ['quick'],
  speedy: ['quick'],
  appetizer: ['snack'],
  appetiser: ['snack'],
  nibbles: ['snack'],
  nibble: ['snack'],
  beverages: ['drink'],
  beverage: ['drink'],
  drinks: ['drink'],
  sweets: ['dessert'],
  pudding: ['dessert'],
  yoghurt: ['yogurt'],
  coriander: ['cilantro'],
  garbanzo: ['chickpea'],
  garbanzos: ['chickpea'],
  aubergine: ['eggplant'],
  courgette: ['zucchini'],
  prawns: ['shrimp'],
  capsicum: ['pepper'],
  scallion: ['green onion'],
  scallions: ['green onion'],
  spring: ['green onion']
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'with', 'without', 'for', 'of', 'in', 'to', 'on', 'at', 'from',
  'some', 'my', 'i', 'have', 'use', 'using', 'make', 'making', 'cook', 'cooking', 'recipe', 'recipes',
  'what', 'can', 'do', 'me', 'something', 'any'
]);

export function canonicalToken(word) {
  const base = singularize(word);
  const mapped = SYNONYMS[word] || SYNONYMS[base];
  return mapped ? singularize(mapped[0]) : base;
}

export function tokenizeQuery(query = '') {
  const seen = new Set();
  const tokens = [];
  for (const word of normalizeText(query).split(' ')) {
    if (!word || STOP_WORDS.has(word) || seen.has(word)) continue;
    seen.add(word);
    tokens.push(word);
  }
  return tokens;
}

function tokenVariants(token) {
  const variants = new Set([token, singularize(token)]);
  const mapped = SYNONYMS[token] || SYNONYMS[singularize(token)];
  if (mapped) {
    for (const phrase of mapped) {
      for (const word of normalizeText(phrase).split(' ')) {
        if (word) variants.add(singularize(word));
      }
    }
  }
  return [...variants];
}

const FIELD_WEIGHTS = [
  ['title', 12, (recipe) => recipe.title],
  ['tags', 8, (recipe) => (recipe.tags || []).join(' ')],
  ['ingredients', 6, (recipe) => (recipe.ingredients || []).map((item) => `${item.name || ''} ${item.note || ''}`).join(' ')],
  ['category', 5, (recipe) => `${recipe.category || ''} ${CATEGORY_LABELS[recipe.category] || ''}`],
  ['description', 3, (recipe) => recipe.description || ''],
  ['equipment', 2, (recipe) => (recipe.equipment || []).join(' ')],
  ['source', 2, (recipe) => recipe.sourceName || ''],
  ['notes', 2, (recipe) => recipe.notes || ''],
  ['steps', 2, (recipe) => (recipe.steps || []).join(' ')]
];

function indexRecipe(recipe) {
  return FIELD_WEIGHTS.map(([name, weight, get]) => {
    const words = normalizeText(get(recipe) || '').split(' ').filter(Boolean);
    return {
      name,
      weight,
      words: words.map((raw) => ({ raw, canon: canonicalToken(raw) }))
    };
  });
}

function levenshtein(a, b, limit) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const prev = new Array(b.length + 1);
  const cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > limit) return limit + 1;
    for (let j = 0; j <= b.length; j += 1) prev[j] = cur[j];
  }
  return prev[b.length];
}

function matchesVariant(word, variant) {
  if (variant.length <= 2) return word.canon === variant || word.raw === variant;
  return word.canon === variant || word.raw.startsWith(variant) || word.canon.startsWith(variant);
}

function fuzzyLimit(length) {
  if (length >= 7) return 2;
  if (length >= 4) return 1;
  return 0;
}

function matchesFuzzy(word, variant) {
  const limit = fuzzyLimit(variant.length);
  if (!limit) return false;
  if (!word.raw || word.raw[0] !== variant[0]) return false;
  return (
    levenshtein(word.raw, variant, limit) <= limit ||
    levenshtein(word.canon, variant, limit) <= limit
  );
}

function scoreField(field, variants) {
  let exact = false;
  for (const variant of variants) {
    if (field.words.some((word) => matchesVariant(word, variant))) {
      exact = true;
      break;
    }
  }
  if (exact) return field.weight;
  for (const variant of variants) {
    if (field.words.some((word) => matchesFuzzy(word, variant))) {
      return field.weight * 0.35;
    }
  }
  return 0;
}

export function scoreRecipe(recipe, tokens) {
  if (!tokens.length) return 0;
  const fields = indexRecipe(recipe);
  let total = 0;
  for (const token of tokens) {
    const variants = tokenVariants(token);
    let best = 0;
    for (const field of fields) {
      const score = scoreField(field, variants);
      if (score > best) best = score;
    }
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

// Returns [{ item, score, index }], best matches first. An empty query returns all items in order.
export function searchRecipes(items, query = '') {
  const tokens = tokenizeQuery(query);
  if (!tokens.length) return items.map((item, index) => ({ item, score: 0, index }));
  const results = [];
  items.forEach((item, index) => {
    const score = scoreRecipe(item, tokens);
    if (score > 0) results.push({ item, score, index });
  });
  results.sort((a, b) => b.score - a.score || a.index - b.index);
  return results;
}

// Ingredient matching for "what do I have" searches.

const DESCRIPTOR_WORDS = new Set([
  'fresh', 'large', 'small', 'medium', 'extra', 'jumbo', 'baby', 'mini', 'ripe', 'ripe', 'organic',
  'boneless', 'skinless', 'canned', 'dried', 'frozen', 'ground', 'chopped', 'minced', 'sliced', 'diced',
  'grated', 'shredded', 'crushed', 'crumbled', 'softened', 'melted', 'thawed', 'toasted', 'cooked', 'raw',
  'low', 'sodium', 'reduced', 'fat', 'virgin', 'unsalted', 'salted', 'whole', 'plain', 'natural',
  'old', 'fashioned', 'all', 'purpose', 'packed', 'divided', 'optional', 'plus', 'more', 'serve',
  'serving', 'servings', 'taste', 'cut', 'into', 'wedges', 'halves', 'halved', 'thinly', 'roughly',
  'finely', 'peeled', 'pitted', 'seeded', 'trimmed', 'washed', 'cold', 'warm', 'hot', 'room',
  'temperature', 'each', 'about', 'red', 'green', 'yellow', 'white', 'black', 'purple', 'brown',
  'of', 'or', 'and', 'the', 'a', 'an', 'with', 'without', 'for', 'your', 'favorite', 'favourite', 'any',
  'kind', 'some', 'few', 'handful', 'clove', 'cloves', 'can', 'cans', 'jar', 'jars', 'package', 'packages'
]);

export function extractIngredientKeys(name) {
  const words = normalizeText(name).split(' ').filter(Boolean);
  const keys = [];
  for (const word of words) {
    if (word.length < 2) continue;
    if (/^\d+$/.test(word)) continue;
    if (DESCRIPTOR_WORDS.has(word)) continue;
    const canon = canonicalToken(word);
    if (!keys.includes(canon)) keys.push(canon);
  }
  if (keys.length) return keys;
  return words.filter((word) => word.length >= 2);
}

function ingredientEquals(a, b) {
  if (a === b) return true;
  if (a.length >= 5 && b.length >= 5) {
    return a.startsWith(b) || b.startsWith(a);
  }
  return false;
}

// Returns the names of the have-items that at least one ingredient of the recipe can use.
export function matchedIngredients(recipe, haveItems) {
  const ingredientKeySets = (recipe.ingredients || [])
    .map((item) => extractIngredientKeys(item.name || ''))
    .filter((keys) => keys.length > 0);
  const matched = [];
  const seen = new Set();
  for (const raw of haveItems || []) {
    const name = typeof raw === 'string' ? raw : raw?.name;
    if (!name) continue;
    const label = String(name).trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    const keys = extractIngredientKeys(label);
    if (!keys.length) continue;
    const hit = ingredientKeySets.some((ingredientKeys) =>
      keys.every((needle) => ingredientKeys.some((word) => ingredientEquals(word, needle)))
    );
    if (hit) {
      seen.add(key);
      matched.push(label);
    }
  }
  return matched;
}

// Suggests close words from the item titles, tags and ingredient names when a search finds nothing.
export function suggestionsFor(items, query = '', limit = 4) {
  const tokens = tokenizeQuery(query);
  if (!tokens.length) return { words: [], tags: [] };
  const tokenVariantsList = tokens.map((token) => tokenVariants(token));

  const vocabulary = new Map();
  const addWords = (text) => {
    for (const word of normalizeText(text).split(' ')) {
      if (word.length < 4 || STOP_WORDS.has(word)) continue;
      vocabulary.set(word, (vocabulary.get(word) || 0) + 1);
    }
  };
  for (const item of items) {
    addWords(item.title || '');
    for (const tag of item.tags || []) addWords(tag);
    for (const ingredient of item.ingredients || []) addWords(ingredient.name || '');
  }

  const words = [];
  for (const [word, count] of vocabulary.entries()) {
    let bestDistance = Infinity;
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (tokenVariantsList[i].some((variant) => matchesVariant({ raw: word, canon: canonicalToken(word) }, variant))) {
        bestDistance = 0;
        break;
      }
      // Suggestions reach one step wider than search, so a close word can show after an empty search.
      const limit = token.length >= 7 ? 3 : token.length >= 5 ? 2 : token.length >= 4 ? 1 : 0;
      if (!limit) continue;
      const distance = Math.min(
        levenshtein(word, token, limit),
        levenshtein(canonicalToken(word), canonicalToken(token), limit)
      );
      if (distance <= limit && distance < bestDistance) bestDistance = distance;
    }
    if (bestDistance > 0 && Number.isFinite(bestDistance)) {
      words.push({ word, count, distance: bestDistance });
    }
  }
  words.sort((a, b) => a.distance - b.distance || b.count - a.count || a.word.localeCompare(b.word));
  const wordList = [];
  for (const entry of words) {
    if (wordList.length >= limit) break;
    if (!wordList.includes(entry.word)) wordList.push(entry.word);
  }

  const tagCounts = new Map();
  for (const item of items) {
    for (const tag of item.tags || []) {
      const normalizedTag = normalizeText(tag);
      const related = tokens.some((token) => {
        const variantList = tokenVariants(token);
        return variantList.some((variant) => normalizedTag.split(' ').some((word) => word.startsWith(variant) || canonicalToken(word) === variant));
      });
      if (related) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const tagList = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tag]) => tag);

  return { words: wordList, tags: tagList };
}
