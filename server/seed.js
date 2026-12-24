import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalog } from './validate-catalog.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const catalogFile = path.join(here, 'data', 'catalog.json');
const catalogData = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));

const catalogErrors = validateCatalog(catalogData, { publicDir: path.join(here, '..', 'public') });
if (catalogErrors.length > 0) {
  throw new Error(`The recipe catalog is not valid:\n${catalogErrors.map((error) => `- ${error}`).join('\n')}`);
}

const catalog = catalogData.recipes;

export const catalogCollections = catalogData.collections;

export const DEFAULT_IMAGES = {
  breakfast: '/images/blueberry-pancakes.jpg',
  lunch: '/images/harvest-grain-bowl.jpg',
  dinner: '/images/rigatoni-fennel-sausage.jpg',
  dessert: '/images/dark-chocolate-olive-oil-cake.jpg',
  snack: '/images/crispy-roasted-chickpeas.jpg',
  drink: '/images/spiced-golden-milk.jpg'
};

const savedOrder = [
  ['lemon-herb-chicken', '2026-12-20T09:15:00.000Z'],
  ['rigatoni-fennel-sausage', '2026-12-18T18:40:00.000Z'],
  ['golden-shakshuka', '2026-12-14T08:05:00.000Z'],
  ['harvest-grain-bowl', '2026-12-10T12:20:00.000Z'],
  ['roasted-tomato-soup', '2026-12-06T17:30:00.000Z']
];

const userRecipeId = (catalogId) => `r-${catalogId}`;

export function cloneCatalogRecipe(item, id = `r-${item.id}`) {
  const { miseScore, ratingAvg, ratingCount, ...rest } = item;
  return {
    ...rest,
    id,
    catalogId: item.id,
    sourceType: 'mise',
    sourceName: 'mise kitchen',
    sourceUrl: '',
    ratingSum: 0,
    ratingCount: 0,
    userRating: 0,
    shareToken: null,
    notes: '',
    cookCount: 0,
    lastCookedAt: null,
    history: [],
    createdAt: new Date().toISOString()
  };
}

export function createInitialDb() {
  const recipes = savedOrder.map(([catalogId, createdAt]) => {
    const item = catalog.find((r) => r.id === catalogId);
    const recipe = cloneCatalogRecipe(item, userRecipeId(catalogId));
    recipe.createdAt = createdAt;
    return recipe;
  });

  const cookbooks = [
    {
      id: 'cb-weeknight',
      title: 'Weeknight Favourites',
      description: 'Dependable dinners for busy evenings, usually on the table in under 45 minutes.',
      accent: '#c65f3c',
      recipeIds: [
        userRecipeId('lemon-herb-chicken'),
        userRecipeId('rigatoni-fennel-sausage'),
        userRecipeId('roasted-tomato-soup')
      ],
      createdAt: '2026-12-01T10:00:00.000Z'
    },
    {
      id: 'cb-brunch',
      title: 'Weekend Brunch',
      description: 'Slow mornings, generous plates and something warm to drink.',
      accent: '#d29a2e',
      recipeIds: [userRecipeId('golden-shakshuka')],
      createdAt: '2026-12-02T10:00:00.000Z'
    },
    {
      id: 'cb-lunch',
      title: 'Lunch Club',
      description: 'Bright, satisfying midday meals that pack well and keep you going.',
      accent: '#6d8a5c',
      recipeIds: [userRecipeId('harvest-grain-bowl'), userRecipeId('roasted-tomato-soup')],
      createdAt: '2026-12-03T10:00:00.000Z'
    }
  ];

  return {
    recipes,
    cookbooks,
    shopping: [],
    mealPlan: [],
    pantry: [],
    settings: { units: 'original' }
  };
}

export const catalogRecipes = catalog;
