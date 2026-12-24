export const CATEGORY_META = {
  breakfast: {
    label: 'Breakfast',
    tagline: 'Slow mornings',
    color: '#a56a17',
    soft: '#f5e7c8',
    image: '/images/blueberry-pancakes.jpg'
  },
  lunch: {
    label: 'Lunch',
    tagline: 'Midday reset',
    color: '#47633a',
    soft: '#e2e9d5',
    image: '/images/harvest-grain-bowl.jpg'
  },
  dinner: {
    label: 'Dinner',
    tagline: 'Around the table',
    color: '#b54a2b',
    soft: '#f6dccf',
    image: '/images/lemon-herb-chicken.jpg'
  },
  dessert: {
    label: 'Dessert',
    tagline: 'A sweet finish',
    color: '#8c4a6b',
    soft: '#f3dfe8',
    image: '/images/dark-chocolate-olive-oil-cake.jpg'
  },
  snack: {
    label: 'Snack',
    tagline: 'Little bites',
    color: '#7a6a2f',
    soft: '#efe8cc',
    image: '/images/crispy-roasted-chickpeas.jpg'
  },
  drink: {
    label: 'Drink',
    tagline: 'Sip and reset',
    color: '#3f6b78',
    soft: '#d9e9ee',
    image: '/images/spiced-golden-milk.jpg'
  }
};

export const DEFAULT_IMAGES = {
  breakfast: '/images/blueberry-pancakes.jpg',
  lunch: '/images/harvest-grain-bowl.jpg',
  dinner: '/images/rigatoni-fennel-sausage.jpg',
  dessert: '/images/dark-chocolate-olive-oil-cake.jpg',
  snack: '/images/crispy-roasted-chickpeas.jpg',
  drink: '/images/spiced-golden-milk.jpg'
};

const FRACTIONS = [
  { value: 0.125, label: '⅛' },
  { value: 0.25, label: '¼' },
  { value: 1 / 3, label: '⅓' },
  { value: 0.375, label: '⅜' },
  { value: 0.5, label: '½' },
  { value: 0.625, label: '⅝' },
  { value: 2 / 3, label: '⅔' },
  { value: 0.75, label: '¾' },
  { value: 0.875, label: '⅞' }
];

export function formatAmount(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  if (n === 0) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);

  if (abs >= 16) {
    const nearest = Math.round(abs);
    if (Math.abs(abs - nearest) < 0.08) return sign + String(nearest);
    return sign + String(Math.round(abs * 10) / 10);
  }

  const whole = Math.floor(abs + 1e-9);
  const frac = abs - whole;
  if (Math.abs(frac - 1) < 0.03) return sign + String(whole + 1);

  let best = null;
  let bestDiff = Infinity;
  for (const fraction of FRACTIONS) {
    const diff = Math.abs(frac - fraction.value);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = fraction;
    }
  }
  if (best && bestDiff <= 0.045) {
    return `${sign}${whole ? whole : ''}${best.label}`;
  }
  return sign + String(Math.round(abs * 100) / 100);
}

const UNIT_FORMS = {
  cup: ['cup', 'cups'],
  cups: ['cup', 'cups'],
  clove: ['clove', 'cloves'],
  cloves: ['clove', 'cloves'],
  can: ['can', 'cans'],
  cans: ['can', 'cans'],
  slice: ['slice', 'slices'],
  slices: ['slice', 'slices'],
  sheet: ['sheet', 'sheets'],
  sheets: ['sheet', 'sheets'],
  bulb: ['bulb', 'bulbs'],
  bulbs: ['bulb', 'bulbs'],
  bunch: ['bunch', 'bunches'],
  bunches: ['bunch', 'bunches'],
  sprig: ['sprig', 'sprigs'],
  sprigs: ['sprig', 'sprigs'],
  pinch: ['pinch', 'pinches'],
  pinches: ['pinch', 'pinches'],
  dash: ['dash', 'dashes'],
  dashes: ['dash', 'dashes'],
  packet: ['packet', 'packets'],
  packets: ['packet', 'packets'],
  stick: ['stick', 'sticks'],
  sticks: ['stick', 'sticks'],
  piece: ['piece', 'pieces'],
  pieces: ['piece', 'pieces'],
  fillet: ['fillet', 'fillets'],
  fillets: ['fillet', 'fillets'],
  jar: ['jar', 'jars'],
  jars: ['jar', 'jars'],
  handful: ['handful', 'handfuls'],
  handfuls: ['handful', 'handfuls'],
  tbsp: ['tbsp', 'tbsp'],
  tsp: ['tsp', 'tsp'],
  g: ['g', 'g'],
  kg: ['kg', 'kg'],
  ml: ['ml', 'ml'],
  l: ['L', 'L'],
  oz: ['oz', 'oz'],
  lb: ['lb', 'lb']
};

export function displayUnit(unit, amount) {
  if (!unit) return '';
  const key = String(unit).toLowerCase().trim();
  const forms = UNIT_FORMS[key];
  if (!forms) return unit;
  const n = amount === null || amount === undefined ? 0 : Number(amount);
  return n > 1.001 ? forms[1] : forms[0];
}

export function formatQuantity(amount, unit) {
  const amountText = formatAmount(amount);
  const unitText = displayUnit(unit, amount);
  return [amountText, unitText].filter(Boolean).join(' ');
}

export function scaleAmount(amount, factor) {
  if (amount === null || amount === undefined) return null;
  const n = Number(amount) * factor;
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 1000) / 1000;
}

export function ingredientDisplay(ingredient, factor = 1) {
  const amount = scaleAmount(ingredient.amount, factor);
  const quantity = formatQuantity(amount, ingredient.unit);
  return [quantity, ingredient.name].filter(Boolean).join(' ');
}

export function getAverageRating(recipe) {
  if (!recipe || !recipe.ratingCount) return 0;
  return recipe.ratingSum / recipe.ratingCount;
}

export function formatRating(recipe) {
  const avg = getAverageRating(recipe);
  return avg ? avg.toFixed(1) : 'New';
}

export function totalTime(recipe) {
  return (Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0);
}

export function formatDuration(minutes) {
  const n = Math.max(0, Math.round(Number(minutes) || 0));
  if (n === 0) return '0 min';
  if (n < 60) return `${n} min`;
  const hours = Math.floor(n / 60);
  const rest = n % 60;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

export function formatFactor(factor) {
  return formatAmount(factor);
}

export function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return `$${n.toFixed(2)}`;
}

export function fallbackImage(category) {
  return DEFAULT_IMAGES[category] || DEFAULT_IMAGES.dinner;
}

export function sourceLabel(recipe) {
  if (!recipe?.sourceName) return 'Your kitchen';
  return recipe.sourceName;
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy copy method.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function todayLabel() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}
