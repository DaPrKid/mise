// A built-in cookbook of simple recipes. It does not read any outside site.
// Each recipe is original, with a full ingredient list and method so it opens and saves like other published recipes.
// There are two recipes for every food type in the cookbook filter.
// Each recipe has a photo in public/simple-recipes and a rough cost estimate in US dollars per serving.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dinnersOne from './simple-extra/dinners-one.js';
import dinnersTwo from './simple-extra/dinners-two.js';
import mainsOne from './simple-extra/mains-one.js';
import mainsTwo from './simple-extra/mains-two.js';
import proteins from './simple-extra/proteins.js';
import everyday from './simple-extra/everyday.js';
import thinBreakfastSoups from './simple-extra/thin-breakfast-soups.js';
import thinSaladsBread from './simple-extra/thin-salads-bread.js';
import thinDessertsBaking from './simple-extra/thin-desserts-baking.js';
import thinSnacksDrinks from './simple-extra/thin-snacks-drinks.js';
import thinLunchSides from './simple-extra/thin-lunch-sides.js';

const SIMPLE_SOURCE_NAME = 'mise kitchen';
const SIMPLE_SOURCE_URL = '';

const here = path.dirname(fileURLToPath(import.meta.url));
const imageDir = path.resolve(here, '..', 'public', 'simple-recipes');

// The photo is used only when the file is there, so a missing image never breaks a recipe.
function imageFor(def) {
  const rel = `/simple-recipes/${def.slug}.jpg`;
  try {
    if (fs.existsSync(path.join(imageDir, `${def.slug}.jpg`))) return rel;
  } catch {
    // Use no image when the folder cannot be read.
  }
  return '';
}

// Rough supermarket prices in USD sit in each recipe's prices list, one value per ingredient line.
function costFor(def) {
  const prices = Array.isArray(def.prices) ? def.prices : [];
  const total = Math.round(
    def.ingredients.reduce((sum, line, index) => sum + (Number(prices[index]) || 0), 0) * 100
  ) / 100;
  const perServing = Math.round((total / Math.max(1, Number(def.baseServings) || 1)) * 100) / 100;
  return { currency: 'USD', total, perServing };
}

function ingredient([amount, unit, name, note = '']) {
  return { amount, unit, name, note };
}

function draftFor(def) {
  return {
    title: def.title,
    description: def.description,
    category: def.category,
    image: imageFor(def),
    estimatedCost: costFor(def),
    prepTime: def.prepTime,
    cookTime: def.cookTime,
    baseServings: def.baseServings,
    difficulty: 'Easy',
    ingredients: def.ingredients.map(ingredient),
    steps: def.steps,
    equipment: def.equipment || [],
    tags: def.tags || [],
    sourceType: 'url',
    sourceName: SIMPLE_SOURCE_NAME,
    sourceUrl: `${SIMPLE_SOURCE_BASE}${def.slug}`
  };
}

function listItemFor(def) {
  return {
    title: def.title,
    url: `${SIMPLE_SOURCE_BASE}${def.slug}`,
    image: imageFor(def),
    category: def.type,
    description: def.description,
    types: [def.type],
    builtin: true,
    costPerServing: costFor(def).perServing,
    minutes: (Number(def.prepTime) || 0) + (Number(def.cookTime) || 0),
    tags: Array.isArray(def.tags) ? def.tags.map((tag) => String(tag).trim().toLowerCase()) : []
  };
}

const CORE_DEFINITIONS = [
  /* ------------------------------- Breakfast ------------------------------ */
  {
    slug: 'simple-pancakes',
    title: 'Simple Pancakes',
    type: 'Breakfast',
    category: 'breakfast',
    description: 'Fluffy pancakes made with five everyday ingredients. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 2,
    prices: [0.15,  0.3,  0.25,  0.03,  0.15,  0],
    ingredients: [
      [1, 'cup', 'plain flour'],
      [1, 'cup', 'milk'],
      [1, '', 'egg'],
      [2, 'tsp', 'baking powder'],
      [1, 'tbsp', 'butter', 'melted, plus extra for the pan'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Whisk the flour, baking powder and salt in a bowl.',
      'Add the milk, egg and melted butter. Stir until just mixed, with a few small lumps left.',
      'Heat a little butter in a frying pan over medium heat. Pour small rounds of batter into the pan.',
      'Cook for about 2 minutes, until bubbles show on top. Flip and cook for 1 to 2 minutes more, until golden.'
    ],
    equipment: ['Mixing bowl', 'Frying pan'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'quick-scrambled-eggs',
    title: 'Quick Scrambled Eggs',
    type: 'Breakfast',
    category: 'breakfast',
    description: 'Soft scrambled eggs on toast in five minutes.',
    prepTime: 2,
    cookTime: 5,
    baseServings: 2,
    prices: [1.0,  0.15,  0.04,  0,  0.02,  0.3],
    ingredients: [
      [4, '', 'eggs'],
      [1, 'tbsp', 'butter'],
      [2, 'tbsp', 'milk'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [2, 'slices', 'bread', 'to serve']
    ],
    steps: [
      'Beat the eggs, milk, salt and pepper in a bowl.',
      'Melt the butter in a frying pan over low heat. Add the eggs.',
      'Stir gently for 2 to 3 minutes, until the eggs are soft and just set. Take the pan off the heat.',
      'Toast the bread and spoon the eggs on top.'
    ],
    equipment: ['Mixing bowl', 'Frying pan', 'Toaster'],
    tags: ['quick', 'vegetarian']
  },

  /* --------------------------------- Soups -------------------------------- */
  {
    slug: 'easy-tomato-soup',
    title: 'Easy Tomato Soup',
    type: 'Soups',
    category: 'lunch',
    description: 'A smooth tomato soup from pantry basics. Ready in 20 minutes.',
    prepTime: 5,
    cookTime: 20,
    baseServings: 4,
    prices: [0.15,  0.4,  0.1,  1.8,  0.5,  0.01,  0,  0.02],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'crushed'],
      [2, 'cans', 'chopped tomatoes', '400 g each'],
      [2, 'cups', 'vegetable stock'],
      [1, 'tsp', 'sugar'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic and cook for 1 minute more.',
      'Add the tomatoes, stock and sugar. Bring to a simmer and cook for 10 minutes.',
      'Blend the soup until smooth if you like, or leave it chunky. Add salt and pepper to taste.'
    ],
    equipment: ['Large pot', 'Spoon', 'Blender'],
    tags: ['vegetarian', 'budget']
  },
  {
    slug: 'simple-vegetable-soup',
    title: 'Simple Vegetable Soup',
    type: 'Soups',
    category: 'lunch',
    description: 'A warm soup with frozen vegetables and stock. Ready in 25 minutes.',
    prepTime: 5,
    cookTime: 20,
    baseServings: 4,
    prices: [0.15,  0.4,  0.1,  1.5,  1.0,  0.05,  0,  0.02],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'crushed'],
      [3, 'cups', 'frozen mixed vegetables'],
      [4, 'cups', 'vegetable stock'],
      [1, 'tsp', 'dried thyme'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic and cook for 1 minute.',
      'Add the frozen vegetables, stock and thyme. Bring to a boil, then lower the heat.',
      'Simmer for 15 minutes, until the vegetables are tender. Add salt and pepper to taste.'
    ],
    equipment: ['Large pot', 'Spoon'],
    tags: ['vegetarian', 'budget']
  },

  /* -------------------------------- Salads -------------------------------- */
  {
    slug: 'simple-garden-salad',
    title: 'Simple Garden Salad',
    type: 'Salads',
    category: 'lunch',
    description: 'Crisp lettuce, cucumber and tomato with a lemon dressing.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 4,
    prices: [1.5,  0.75,  1.0,  0.3,  0.15,  0,  0.02],
    ingredients: [
      [1, 'head', 'romaine lettuce', 'chopped'],
      [1, '', 'cucumber', 'sliced'],
      [2, '', 'tomatoes', 'chopped'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tbsp', 'lemon juice'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Put the lettuce, cucumber and tomatoes in a large bowl.',
      'Whisk the olive oil, lemon juice, salt and pepper in a small cup.',
      'Pour the dressing over the salad and toss gently. Serve at once.'
    ],
    equipment: ['Large bowl', 'Small cup'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'easy-tuna-salad',
    title: 'Easy Tuna Salad',
    type: 'Salads',
    category: 'lunch',
    description: 'Creamy tuna salad for sandwiches or a quick lunch.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 2,
    prices: [2.6,  0.3,  0.15,  0.25,  0,  0.02,  0.6],
    ingredients: [
      [2, 'cans', 'tuna', 'drained'],
      [3, 'tbsp', 'mayonnaise'],
      [1, 'tbsp', 'lemon juice'],
      [1, '', 'celery stalk', 'finely chopped'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [4, 'slices', 'bread', 'to serve']
    ],
    steps: [
      'Put the tuna in a bowl and break it into small pieces with a fork.',
      'Add the mayonnaise, lemon juice, celery, salt and pepper. Mix well.',
      'Serve on bread, or on a bed of lettuce.'
    ],
    equipment: ['Mixing bowl', 'Fork'],
    tags: ['quick']
  },

  /* --------------------------------- Sides -------------------------------- */
  {
    slug: 'buttered-green-beans',
    title: 'Buttered Green Beans',
    type: 'Sides',
    category: 'dinner',
    description: 'Tender green beans with butter and a little salt.',
    prepTime: 5,
    cookTime: 8,
    baseServings: 4,
    prices: [1.8,  0.3,  0,  0.02],
    ingredients: [
      [500, 'g', 'green beans', 'trimmed'],
      [2, 'tbsp', 'butter'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Bring a pot of water to a boil. Add the green beans.',
      'Cook for 5 to 7 minutes, until the beans are tender but still bright green. Drain well.',
      'Return the beans to the pot. Add the butter, salt and pepper and toss until coated.'
    ],
    equipment: ['Pot', 'Colander'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'simple-rice-pilaf',
    title: 'Simple Rice Pilaf',
    type: 'Sides',
    category: 'dinner',
    description: 'Fluffy rice cooked with onion and stock in one pan.',
    prepTime: 5,
    cookTime: 18,
    baseServings: 4,
    prices: [0.15,  0.4,  0.4,  0.5,  0],
    ingredients: [
      [1, 'tbsp', 'butter'],
      [1, '', 'onion', 'chopped'],
      [1, 'cup', 'long-grain rice'],
      [2, 'cups', 'vegetable stock'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Melt the butter in a pot over medium heat. Cook the onion for 4 minutes, until soft.',
      'Add the rice and stir for 1 minute.',
      'Add the stock and salt. Bring to a boil, then cover and lower the heat.',
      'Simmer for 15 minutes, or until the rice is tender and the liquid is gone. Rest for 5 minutes, then fluff with a fork.'
    ],
    equipment: ['Pot', 'Fork'],
    tags: ['vegetarian', 'budget']
  },

  /* --------------------------------- Bread -------------------------------- */
  {
    slug: 'easy-flatbread',
    title: 'Easy Flatbread',
    type: 'Bread',
    category: 'dinner',
    description: 'Soft flatbreads with flour and yogurt. No yeast needed.',
    prepTime: 10,
    cookTime: 10,
    baseServings: 4,
    prices: [0.3,  0.6,  0.02,  0,  0.15],
    ingredients: [
      [2, 'cups', 'plain flour', 'plus extra for dusting'],
      [1, 'cup', 'plain yogurt'],
      [1, 'tsp', 'baking powder'],
      [null, '', 'salt', 'a pinch'],
      [1, 'tbsp', 'olive oil']
    ],
    steps: [
      'Mix the flour, baking powder and salt in a bowl. Add the yogurt and stir until a soft dough forms.',
      'Knead the dough on a floured surface for 2 minutes. Divide it into 4 balls.',
      'Roll each ball into a thin round.',
      'Heat a dry frying pan over high heat. Cook each flatbread for 1 to 2 minutes each side, until browned in spots. Brush with oil and keep warm.'
    ],
    equipment: ['Mixing bowl', 'Rolling pin', 'Frying pan'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'simple-garlic-bread',
    title: 'Simple Garlic Bread',
    type: 'Bread',
    category: 'dinner',
    description: 'Crisp garlic bread with butter and parsley.',
    prepTime: 5,
    cookTime: 8,
    baseServings: 4,
    prices: [0.6,  0.45,  0.1,  0.15,  0],
    ingredients: [
      [4, 'slices', 'bread'],
      [3, 'tbsp', 'butter', 'softened'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tbsp', 'parsley', 'chopped'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C.',
      'Mix the butter, garlic, parsley and salt in a small bowl. Spread the mixture on the bread slices.',
      'Put the bread on a baking tray. Bake for 8 minutes, until golden and crisp.'
    ],
    equipment: ['Baking tray', 'Small bowl'],
    tags: ['quick', 'vegetarian']
  },

  /* ------------------------------- Desserts ------------------------------- */
  {
    slug: 'easy-chocolate-mug-cake',
    title: 'Easy Chocolate Mug Cake',
    type: 'Desserts',
    category: 'dessert',
    description: 'A warm chocolate cake made in a mug in three minutes.',
    prepTime: 3,
    cookTime: 2,
    baseServings: 1,
    prices: [0.08,  0.2,  0.03,  0.08,  0.08,  0.01,  0],
    ingredients: [
      [4, 'tbsp', 'plain flour'],
      [2, 'tbsp', 'cocoa powder'],
      [2, 'tbsp', 'sugar'],
      [4, 'tbsp', 'milk'],
      [2, 'tbsp', 'vegetable oil'],
      [1, 'pinch', 'baking powder'],
      [1, 'pinch', 'salt']
    ],
    steps: [
      'Mix the flour, cocoa, sugar, baking powder and salt in a large microwave-safe mug.',
      'Add the milk and oil. Stir until the batter is smooth.',
      'Microwave on high for 90 seconds to 2 minutes, until the cake has risen and the top is set. Rest for 1 minute before eating.'
    ],
    equipment: ['Microwave-safe mug', 'Spoon'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'simple-fruit-salad',
    title: 'Simple Fruit Salad',
    type: 'Desserts',
    category: 'dessert',
    description: 'Fresh fruit with honey and lemon. Ready in 10 minutes.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 4,
    prices: [1.0,  0.5,  1.0,  0.2,  0.15],
    ingredients: [
      [2, '', 'apples', 'chopped'],
      [2, '', 'bananas', 'sliced'],
      [2, '', 'oranges', 'peeled and chopped'],
      [1, 'tbsp', 'honey'],
      [1, 'tbsp', 'lemon juice']
    ],
    steps: [
      'Put the apples, bananas and oranges in a large bowl.',
      'Drizzle the honey and lemon juice over the fruit.',
      'Toss gently and serve.'
    ],
    equipment: ['Large bowl', 'Spoon'],
    tags: ['quick', 'vegetarian']
  },

  /* -------------------------------- Baking -------------------------------- */
  {
    slug: 'simple-banana-bread',
    title: 'Simple Banana Bread',
    type: 'Baking',
    category: 'dessert',
    description: 'Moist banana bread with ripe bananas and basic pantry staples.',
    prepTime: 10,
    cookTime: 55,
    baseServings: 8,
    prices: [0.75,  0.25,  0.25,  0.75,  0.15,  0.02,  0],
    ingredients: [
      [3, '', 'bananas', 'mashed'],
      [1, 'cup', 'sugar'],
      [1, '', 'egg'],
      [5, 'tbsp', 'butter', 'melted'],
      [1, 'cup', 'plain flour'],
      [1, 'tsp', 'baking soda'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Heat the oven to 175°C. Grease a loaf tin.',
      'Mash the bananas in a bowl. Mix in the sugar, egg and melted butter.',
      'Stir in the flour, baking soda and salt until just mixed.',
      'Pour the batter into the tin. Bake for 50 to 55 minutes, until a skewer comes out clean.',
      'Cool in the tin for 10 minutes, then turn out onto a rack to cool fully.'
    ],
    equipment: ['Loaf tin', 'Mixing bowl', 'Skewer'],
    tags: ['vegetarian', 'baking']
  },
  {
    slug: 'easy-cheese-scones',
    title: 'Easy Cheese Scones',
    type: 'Baking',
    category: 'snack',
    description: 'Light cheese scones for breakfast or a snack.',
    prepTime: 10,
    cookTime: 15,
    baseServings: 6,
    prices: [0.3,  0.03,  0,  0.45,  1.2,  0.23],
    ingredients: [
      [2, 'cups', 'plain flour'],
      [2, 'tsp', 'baking powder'],
      [null, '', 'salt', 'a pinch'],
      [3, 'tbsp', 'butter', 'cold and cubed'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [0.75, 'cup', 'milk']
    ],
    steps: [
      'Heat the oven to 220°C. Line a baking tray with paper.',
      'Mix the flour, baking powder and salt in a bowl. Rub in the butter with your fingers until the mix looks like crumbs.',
      'Stir in the cheese. Add the milk and mix to a soft dough.',
      'Pat the dough into a round about 2 cm thick. Cut out rounds with a small glass.',
      'Put the scones on the tray. Bake for 12 to 15 minutes, until risen and golden. Cool for 5 minutes before serving.'
    ],
    equipment: ['Baking tray', 'Mixing bowl', 'Round cutter'],
    tags: ['vegetarian', 'baking']
  },

  /* --------------------------------- Pasta -------------------------------- */
  {
    slug: 'simple-tomato-pasta',
    title: 'Simple Tomato Pasta',
    type: 'Pasta',
    category: 'dinner',
    description: 'Spaghetti with a quick garlic and tomato sauce.',
    prepTime: 5,
    cookTime: 15,
    baseServings: 4,
    prices: [1.0,  0.3,  0.15,  0.9,  0.1,  0,  0.02],
    ingredients: [
      [400, 'g', 'spaghetti'],
      [2, 'tbsp', 'olive oil'],
      [3, 'cloves', 'garlic', 'sliced'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [1, 'tbsp', 'dried basil'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Cook the spaghetti in a large pot of salted boiling water for 8 to 10 minutes, until tender. Save half a cup of the pasta water, then drain.',
      'Heat the oil in a pan over medium heat. Cook the garlic for 1 minute.',
      'Add the tomatoes, dried basil, salt and pepper. Simmer for 8 minutes.',
      'Add the spaghetti and a splash of pasta water. Toss until the sauce coats every strand. Serve hot.'
    ],
    equipment: ['Large pot', 'Frying pan', 'Colander'],
    tags: ['vegetarian', 'budget']
  },
  {
    slug: 'easy-mac-and-cheese',
    title: 'Easy Mac and Cheese',
    type: 'Pasta',
    category: 'dinner',
    description: 'Creamy mac and cheese with a simple milk sauce.',
    prepTime: 5,
    cookTime: 15,
    baseServings: 4,
    prices: [0.8,  0.3,  0.04,  0.6,  2.4,  0,  0.02],
    ingredients: [
      [300, 'g', 'macaroni'],
      [2, 'tbsp', 'butter'],
      [2, 'tbsp', 'plain flour'],
      [2, 'cups', 'milk'],
      [2, 'cups', 'cheddar cheese', 'grated'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Cook the macaroni in salted boiling water for 8 to 10 minutes, until tender. Drain.',
      'Melt the butter in a pot over medium heat. Add the flour and stir for 1 minute.',
      'Add the milk a little at a time, whisking until the sauce is smooth and thick.',
      'Take the pot off the heat. Stir in the cheese, salt and pepper until melted. Mix in the macaroni and serve.'
    ],
    equipment: ['Large pot', 'Pot', 'Whisk', 'Colander'],
    tags: ['vegetarian', 'budget']
  },

  /* -------------------------------- Seafood ------------------------------- */
  {
    slug: 'simple-lemon-salmon',
    title: 'Simple Lemon Salmon',
    type: 'Seafood',
    category: 'dinner',
    description: 'Baked salmon with lemon and olive oil. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 12,
    baseServings: 2,
    prices: [7.0,  0.15,  0.6,  0,  0.02],
    ingredients: [
      [2, '', 'salmon fillets'],
      [1, 'tbsp', 'olive oil'],
      [1, '', 'lemon', 'sliced'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Put the salmon on a lined baking tray.',
      'Brush the salmon with oil and season with salt and pepper. Put lemon slices on top.',
      'Bake for 10 to 12 minutes, until the salmon flakes easily with a fork.'
    ],
    equipment: ['Baking tray', 'Pastry brush'],
    tags: ['quick']
  },
  {
    slug: 'garlic-butter-shrimp',
    title: 'Garlic Butter Shrimp',
    type: 'Seafood',
    category: 'dinner',
    description: 'Quick shrimp in a garlic butter sauce.',
    prepTime: 5,
    cookTime: 6,
    baseServings: 2,
    prices: [6.0,  0.3,  0.15,  0.15,  0.15,  0],
    ingredients: [
      [300, 'g', 'shrimp', 'peeled'],
      [2, 'tbsp', 'butter'],
      [3, 'cloves', 'garlic', 'minced'],
      [1, 'tbsp', 'lemon juice'],
      [1, 'tbsp', 'parsley', 'chopped'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Melt the butter in a frying pan over medium heat. Add the garlic and cook for 30 seconds.',
      'Add the shrimp in one layer. Cook for 2 to 3 minutes each side, until pink and cooked through.',
      'Add the lemon juice, parsley and salt. Toss and serve at once.'
    ],
    equipment: ['Frying pan', 'Spoon'],
    tags: ['quick']
  },

  /* ---------------------------------- BBQ --------------------------------- */
  {
    slug: 'easy-grilled-corn',
    title: 'Easy Grilled Corn',
    type: 'BBQ',
    category: 'dinner',
    description: 'Sweet corn grilled in its husk with butter.',
    prepTime: 5,
    cookTime: 15,
    baseServings: 4,
    prices: [2.0,  0.3,  0,  0.02],
    ingredients: [
      [4, '', 'corn cobs', 'husks left on'],
      [2, 'tbsp', 'butter'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the grill to medium-high heat.',
      'Put the corn on the grill with the husks on. Cook for 12 to 15 minutes, turning often, until the kernels are tender.',
      'Remove the husks. Brush the corn with butter and season with salt and pepper.'
    ],
    equipment: ['Grill', 'Tongs'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'simple-bbq-pork-chops',
    title: 'Simple BBQ Pork Chops',
    type: 'BBQ',
    category: 'dinner',
    description: 'Juicy pork chops with a quick barbecue glaze.',
    prepTime: 5,
    cookTime: 15,
    baseServings: 2,
    prices: [4.5,  0.15,  0.6,  0,  0.02],
    ingredients: [
      [2, '', 'pork chops'],
      [1, 'tbsp', 'olive oil'],
      [0.5, 'cup', 'barbecue sauce'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the grill or a frying pan over medium-high heat. Brush the pork chops with oil and season with salt and pepper.',
      'Cook for 6 to 7 minutes each side, until almost cooked through.',
      'Brush the chops with barbecue sauce during the last 3 minutes of cooking.',
      'Rest the chops on a plate for 3 minutes before serving.'
    ],
    equipment: ['Grill or frying pan', 'Tongs', 'Pastry brush'],
    tags: ['quick']
  },

  /* -------------------------------- Chicken ------------------------------- */
  {
    slug: 'simple-roast-chicken-breast',
    title: 'Simple Roast Chicken Breast',
    type: 'Chicken',
    category: 'dinner',
    description: 'Juicy chicken breast with paprika and olive oil.',
    prepTime: 5,
    cookTime: 20,
    baseServings: 2,
    prices: [5.0,  0.15,  0.05,  0.03,  0,  0.02],
    ingredients: [
      [2, '', 'chicken breasts'],
      [1, 'tbsp', 'olive oil'],
      [1, 'tsp', 'paprika'],
      [0.5, 'tsp', 'garlic powder'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Put the chicken breasts on a baking tray.',
      'Rub the chicken with oil, paprika, garlic powder, salt and pepper.',
      'Bake for 18 to 20 minutes, until the chicken is golden and cooked through.',
      'Rest for 5 minutes, then slice and serve.'
    ],
    equipment: ['Baking tray', 'Pastry brush'],
    tags: ['quick']
  },
  {
    slug: 'easy-chicken-stir-fry',
    title: 'Easy Chicken Stir-Fry',
    type: 'Chicken',
    category: 'dinner',
    description: 'Chicken and vegetables in a simple soy sauce.',
    prepTime: 10,
    cookTime: 10,
    baseServings: 4,
    prices: [5.0,  0.15,  1.5,  0.25,  0.1,  0.05],
    ingredients: [
      [2, '', 'chicken breasts', 'sliced'],
      [1, 'tbsp', 'vegetable oil'],
      [3, 'cups', 'frozen mixed vegetables'],
      [3, 'tbsp', 'soy sauce'],
      [2, 'cloves', 'garlic', 'minced'],
      [0.5, 'tsp', 'ground ginger']
    ],
    steps: [
      'Heat the oil in a wok or large frying pan over high heat.',
      'Add the chicken and cook for 5 to 6 minutes, until golden and cooked through.',
      'Add the garlic and cook for 30 seconds. Add the vegetables, soy sauce and ginger.',
      'Stir-fry for 4 to 5 minutes, until the vegetables are hot and tender. Serve with rice or noodles.'
    ],
    equipment: ['Wok or large frying pan', 'Spoon'],
    tags: ['quick']
  },

  /* --------------------------------- Lunch -------------------------------- */
  {
    slug: 'simple-cheese-sandwich',
    title: 'Simple Cheese Sandwich',
    type: 'Lunch',
    category: 'lunch',
    description: 'A classic toasted cheese sandwich in five minutes.',
    prepTime: 3,
    cookTime: 4,
    baseServings: 1,
    prices: [0.3,  0.6,  0.15],
    ingredients: [
      [2, 'slices', 'bread'],
      [2, 'slices', 'cheddar cheese'],
      [1, 'tbsp', 'butter']
    ],
    steps: [
      'Butter one side of each bread slice.',
      'Put the cheese between the slices, with the buttered sides on the outside.',
      'Cook in a frying pan over medium heat for 2 minutes each side, until golden and the cheese has melted.'
    ],
    equipment: ['Frying pan', 'Spatula'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'easy-bean-wrap',
    title: 'Easy Bean Wrap',
    type: 'Lunch',
    category: 'lunch',
    description: 'A filling bean and cheese wrap for a quick lunch.',
    prepTime: 5,
    cookTime: 5,
    baseServings: 2,
    prices: [0.8,  1.0,  0.6,  0.5,  0.3],
    ingredients: [
      [2, '', 'large flour tortillas'],
      [1, 'can', 'black beans', 'drained and rinsed'],
      [0.5, 'cup', 'cheddar cheese', 'grated'],
      [0.5, 'cup', 'salsa'],
      [1, 'cup', 'lettuce', 'shredded']
    ],
    steps: [
      'Mash the beans lightly with the salsa in a bowl.',
      'Spread the bean mix over the tortillas. Top with cheese and lettuce.',
      'Roll up the wraps. Toast them in a dry frying pan for 2 minutes each side if you like them warm.'
    ],
    equipment: ['Mixing bowl', 'Frying pan'],
    tags: ['quick', 'vegetarian']
  },

  /* --------------------------------- Dinner ------------------------------- */
  {
    slug: 'simple-sausage-tray-bake',
    title: 'Simple Sausage Tray Bake',
    type: 'Dinner',
    category: 'dinner',
    description: 'Sausages, potatoes and onion baked on one tray.',
    prepTime: 10,
    cookTime: 30,
    baseServings: 4,
    prices: [4.5,  1.5,  0.4,  0.3,  0.05,  0,  0.02],
    ingredients: [
      [8, '', 'sausages'],
      [4, '', 'potatoes', 'cut into chunks'],
      [1, '', 'onion', 'cut into wedges'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tsp', 'dried herbs'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C.',
      'Put the potatoes, onion, oil, herbs, salt and pepper on a large baking tray. Toss to coat.',
      'Add the sausages and turn to coat them in a little oil.',
      'Bake for 30 minutes, turning once, until the sausages are cooked and the potatoes are golden.'
    ],
    equipment: ['Large baking tray', 'Spoon'],
    tags: ['budget']
  },
  {
    slug: 'easy-beef-stir-fry',
    title: 'Easy Beef Stir-Fry',
    type: 'Dinner',
    category: 'dinner',
    description: 'Beef strips with frozen vegetables and soy sauce.',
    prepTime: 10,
    cookTime: 10,
    baseServings: 4,
    prices: [6.0,  0.15,  1.5,  0.25,  0.1,  0.03],
    ingredients: [
      [400, 'g', 'beef strips'],
      [1, 'tbsp', 'vegetable oil'],
      [3, 'cups', 'frozen mixed vegetables'],
      [3, 'tbsp', 'soy sauce'],
      [2, 'cloves', 'garlic', 'minced'],
      [1, 'tsp', 'cornflour', 'mixed with 2 tbsp water']
    ],
    steps: [
      'Heat the oil in a wok or large frying pan over high heat. Add the beef and cook for 2 to 3 minutes, until browned. Move the beef to a plate.',
      'Add the garlic and vegetables to the pan. Stir-fry for 4 minutes.',
      'Return the beef to the pan. Add the soy sauce and the cornflour mix.',
      'Stir for 1 minute, until the sauce thickens and coats the beef and vegetables. Serve hot.'
    ],
    equipment: ['Wok or large frying pan', 'Spoon'],
    tags: ['quick']
  },

  /* -------------------------------- Snacks -------------------------------- */
  {
    slug: 'simple-hummus',
    title: 'Simple Hummus',
    type: 'Snacks',
    category: 'snack',
    description: 'Smooth chickpea dip with lemon and garlic. Ready in five minutes.',
    prepTime: 5,
    cookTime: 0,
    baseServings: 6,
    prices: [1.0,  0.3,  0.3,  0.05,  0,  0,  0.02],
    ingredients: [
      [1, 'can', 'chickpeas', 'drained and rinsed'],
      [2, 'tbsp', 'olive oil', 'plus extra to serve'],
      [2, 'tbsp', 'lemon juice'],
      [1, '', 'garlic clove'],
      [2, 'tbsp', 'water'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'paprika', 'a pinch, to serve']
    ],
    steps: [
      'Put the chickpeas, olive oil, lemon juice, garlic, water and salt in a blender or food processor.',
      'Blend for 1 to 2 minutes, until smooth. Add a little more water if it is too thick.',
      'Spoon the hummus into a bowl. Drizzle with olive oil and sprinkle with paprika. Serve with bread or vegetable sticks.'
    ],
    equipment: ['Blender or food processor'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'simple-popcorn',
    title: 'Simple Popcorn',
    type: 'Snacks',
    category: 'snack',
    description: 'Stovetop popcorn with oil and salt.',
    prepTime: 3,
    cookTime: 5,
    baseServings: 4,
    prices: [0.35,  0.15,  0.01],
    ingredients: [
      [0.5, 'cup', 'popcorn kernels'],
      [2, 'tbsp', 'vegetable oil'],
      [1, 'tsp', 'salt']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Add 3 popcorn kernels and cover the pot.',
      'When the kernels pop, add the rest of the popcorn in one layer. Cover the pot again.',
      'Shake the pot now and then for 3 to 4 minutes, until the popping slows to one pop every few seconds.',
      'Take the pot off the heat. Wait for the popping to stop, then add the salt and shake well.'
    ],
    equipment: ['Large pot with lid'],
    tags: ['quick', 'vegetarian']
  },

  /* -------------------------------- Drinks -------------------------------- */
  {
    slug: 'simple-lemonade',
    title: 'Simple Lemonade',
    type: 'Drinks',
    category: 'drink',
    description: 'Fresh lemonade with lemons, water and sugar.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 4,
    prices: [2.0,  0.07,  0,  0.1,  0.5],
    ingredients: [
      [4, '', 'lemons', 'juiced'],
      [0.25, 'cup', 'sugar'],
      [4, 'cups', 'cold water'],
      [1, 'cup', 'ice'],
      [1, '', 'lemon', 'sliced, to serve']
    ],
    steps: [
      'Stir the sugar into half a cup of warm water until it dissolves.',
      'Pour the lemon juice, sugar water and cold water into a jug. Stir well.',
      'Add ice and lemon slices. Serve at once.'
    ],
    equipment: ['Jug', 'Spoon'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'easy-fruit-smoothie',
    title: 'Easy Fruit Smoothie',
    type: 'Drinks',
    category: 'drink',
    description: 'A creamy banana and berry smoothie in five minutes.',
    prepTime: 5,
    cookTime: 0,
    baseServings: 2,
    prices: [0.25,  1.2,  0.3,  0.5,  0.07],
    ingredients: [
      [1, '', 'banana'],
      [1, 'cup', 'frozen berries'],
      [1, 'cup', 'milk'],
      [0.5, 'cup', 'plain yogurt'],
      [1, 'tsp', 'honey']
    ],
    steps: [
      'Put the banana, berries, milk, yogurt and honey in a blender.',
      'Blend for 30 to 60 seconds, until smooth.',
      'Pour into glasses and serve cold.'
    ],
    equipment: ['Blender'],
    tags: ['quick', 'vegetarian']
  },

  /* ------------------------------- Vegetarian ----------------------------- */
  {
    slug: 'simple-vegetable-curry',
    title: 'Simple Vegetable Curry',
    type: 'Vegetarian',
    category: 'dinner',
    description: 'Chickpeas and tomatoes in a mild curry sauce.',
    prepTime: 5,
    cookTime: 20,
    baseServings: 4,
    prices: [0.15,  0.4,  0.1,  0.2,  0.9,  1.0,  0.25,  0],
    ingredients: [
      [1, 'tbsp', 'vegetable oil'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'minced'],
      [2, 'tbsp', 'curry powder'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [1, 'can', 'chickpeas', 'drained and rinsed'],
      [1, 'cup', 'vegetable stock'],
      [null, '', 'salt', 'to taste']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic and curry powder. Cook for 1 minute, stirring.',
      'Add the tomatoes, chickpeas, stock and salt. Bring to a simmer.',
      'Cook for 15 minutes, stirring now and then, until the sauce is thick. Serve with rice or bread.'
    ],
    equipment: ['Large pot', 'Spoon'],
    tags: ['vegetarian', 'budget']
  },
  {
    slug: 'simple-bean-chili',
    title: 'Simple Bean Chili',
    type: 'Vegetarian',
    category: 'dinner',
    description: 'A hearty bean chili with pantry staples.',
    prepTime: 5,
    cookTime: 25,
    baseServings: 4,
    prices: [0.15,  0.4,  0.1,  2.0,  0.9,  0.1,  0.05,  0],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'minced'],
      [2, 'cans', 'mixed beans', 'drained and rinsed'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [2, 'tsp', 'chili powder'],
      [1, 'tsp', 'ground cumin'],
      [null, '', 'salt', 'to taste']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic, chili powder and cumin. Cook for 1 minute, stirring.',
      'Add the beans, tomatoes and salt. Cover and bring to a simmer.',
      'Cook for 20 minutes over low heat, stirring now and then. Serve with rice or bread.'
    ],
    equipment: ['Large pot', 'Spoon'],
    tags: ['vegetarian', 'budget']
  },

  /* ------------------------------ Main dishes ----------------------------- */
  {
    slug: 'simple-rice-and-bean-bowl',
    title: 'Simple Rice and Bean Bowl',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Rice, beans, corn and salsa in one quick bowl.',
    prepTime: 5,
    cookTime: 15,
    baseServings: 4,
    prices: [0.5,  1.0,  0.5,  1.0,  1.2,  1.0],
    ingredients: [
      [2, 'cups', 'cooked rice'],
      [1, 'can', 'black beans', 'drained and rinsed'],
      [1, 'cup', 'frozen corn'],
      [1, 'cup', 'salsa'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [1, '', 'avocado', 'sliced, to serve']
    ],
    steps: [
      'Warm the beans and corn in a frying pan over medium heat for 4 to 5 minutes, until hot.',
      'Divide the warm rice between four bowls.',
      'Top the rice with the beans, corn, salsa and cheese. Add avocado slices if you like and serve.'
    ],
    equipment: ['Frying pan', 'Four bowls'],
    tags: ['quick', 'vegetarian']
  },
  {
    slug: 'simple-baked-potatoes-with-cheese',
    title: 'Simple Baked Potatoes with Cheese',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Fluffy baked potatoes with butter and melted cheese.',
    prepTime: 5,
    cookTime: 50,
    baseServings: 4,
    prices: [1.6,  0.15,  0.3,  1.2,  0,  0.02],
    ingredients: [
      [4, '', 'large potatoes'],
      [1, 'tbsp', 'olive oil'],
      [2, 'tbsp', 'butter'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Prick each potato a few times with a fork and rub with oil.',
      'Put the potatoes on a baking tray. Bake for 45 to 50 minutes, until soft inside.',
      'Cut a cross in the top of each potato. Add butter, cheese, salt and pepper.',
      'Return the potatoes to the oven for 2 minutes, until the cheese melts. Serve hot.'
    ],
    equipment: ['Baking tray', 'Fork', 'Knife'],
    tags: ['vegetarian', 'budget']
  }
];

// Extra recipes give more choices where the first list was thin, with the most for dinners and main dishes.
const EXTRA_DEFINITIONS = [
  ...dinnersOne,
  ...dinnersTwo,
  ...mainsOne,
  ...mainsTwo,
  ...proteins,
  ...everyday,
  ...thinBreakfastSoups,
  ...thinSaladsBread,
  ...thinDessertsBaking,
  ...thinSnacksDrinks,
  ...thinLunchSides
];

const DEFINITIONS = [...CORE_DEFINITIONS, ...EXTRA_DEFINITIONS];

const SIMPLE_SOURCE_BASE = '/cookbooks/published/simple-recipes?recipe=';

const DRAFT_BY_URL = new Map(DEFINITIONS.map((def) => [draftFor(def).sourceUrl, draftFor(def)]));

export const simpleRecipeList = DEFINITIONS.map(listItemFor);

export function getSimpleRecipeDraft(url) {
  const key = String(url || '').trim();
  const draft = DRAFT_BY_URL.get(key);
  return draft ? { ...draft, ingredients: draft.ingredients.map((item) => ({ ...item })), steps: [...draft.steps] } : null;
}

export const SIMPLE_COOKBOOK_META = {
  id: 'simple-recipes',
  title: 'Simple Recipes',
  author: SIMPLE_SOURCE_NAME,
  description: 'Easy recipes with few ingredients and clear steps. Many simple recipes for every type of food, with lots of dinners and main dishes.',
  sourceName: 'mise',
  sourceUrl: SIMPLE_SOURCE_URL,
  accent: '#3f7a5a',
  kind: 'simple'
};
