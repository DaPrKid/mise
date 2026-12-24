// Shared choices for the web recipe finder.
// The server turns these choices into search words; the client draws the controls.
import { RECIPE_CATEGORIES, CATEGORY_LABELS } from './recipeSearch.js';

export const FIND_MEALS = RECIPE_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value]
}));

export const FIND_DISH_TYPES = [
  { value: 'soup', label: 'Soup' },
  { value: 'salad', label: 'Salad' },
  { value: 'pasta', label: 'Pasta' },
  { value: 'noodles', label: 'Noodles' },
  { value: 'curry', label: 'Curry', match: ['curry', 'curried'] },
  { value: 'stir-fry', label: 'Stir-fry', query: 'stir fry', match: ['stir fry', 'stir fried', 'stir-fry'] },
  { value: 'tacos', label: 'Tacos' },
  { value: 'stew', label: 'Stew' },
  { value: 'casserole', label: 'Casserole' },
  { value: 'sandwich', label: 'Sandwich' },
  { value: 'wrap', label: 'Wrap' },
  { value: 'pizza', label: 'Pizza' },
  { value: 'burger', label: 'Burger' },
  { value: 'bowl', label: 'Bowl' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'pancakes', label: 'Pancakes' },
  { value: 'cake', label: 'Cake' },
  { value: 'cookies', label: 'Cookies' },
  { value: 'pie', label: 'Pie' },
  { value: 'bread', label: 'Bread' },
  { value: 'muffins', label: 'Muffins' },
  { value: 'smoothie', label: 'Smoothie' }
];

export const FIND_CUISINES = [
  { value: 'italian', label: 'Italian' },
  { value: 'mexican', label: 'Mexican' },
  { value: 'thai', label: 'Thai' },
  { value: 'indian', label: 'Indian' },
  { value: 'japanese', label: 'Japanese' },
  { value: 'chinese', label: 'Chinese' },
  { value: 'korean', label: 'Korean' },
  { value: 'vietnamese', label: 'Vietnamese' },
  { value: 'mediterranean', label: 'Mediterranean' },
  { value: 'greek', label: 'Greek' },
  { value: 'middle-eastern', label: 'Middle Eastern', query: 'middle eastern' },
  { value: 'moroccan', label: 'Moroccan' },
  { value: 'turkish', label: 'Turkish' },
  { value: 'lebanese', label: 'Lebanese' },
  { value: 'french', label: 'French' },
  { value: 'spanish', label: 'Spanish' },
  { value: 'caribbean', label: 'Caribbean' },
  { value: 'american', label: 'American' },
  { value: 'british', label: 'British' },
  { value: 'peruvian', label: 'Peruvian' },
  { value: 'brazilian', label: 'Brazilian' }
];

export const FIND_DIETS = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'gluten-free', label: 'Gluten-free', query: 'gluten free' },
  { value: 'dairy-free', label: 'Dairy-free', query: 'dairy free' },
  { value: 'egg-free', label: 'Egg-free', query: 'egg free' },
  { value: 'nut-free', label: 'Nut-free', query: 'nut free' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'low-carb', label: 'Low-carb', query: 'low carb' },
  { value: 'keto', label: 'Keto' },
  { value: 'high-protein', label: 'High protein', query: 'high protein' },
  { value: 'low-calorie', label: 'Low calorie', query: 'low calorie' },
  { value: 'high-fiber', label: 'High fibre', query: 'high fiber' },
  { value: 'paleo', label: 'Paleo' }
];

export const FIND_METHODS = [
  { value: 'one-pan', label: 'One pan', query: 'one pan' },
  { value: 'one-pot', label: 'One pot', query: 'one pot' },
  { value: 'sheet-pan', label: 'Sheet pan', query: 'sheet pan' },
  { value: 'slow-cooker', label: 'Slow cooker', query: 'slow cooker' },
  { value: 'air-fryer', label: 'Air fryer', query: 'air fryer' },
  { value: 'pressure-cooker', label: 'Pressure cooker', query: 'pressure cooker' },
  { value: 'no-cook', label: 'No cook', query: 'no cook' },
  { value: 'grill', label: 'Grill', query: 'grilled' },
  { value: 'oven-baked', label: 'Oven baked', query: 'baked' },
  { value: 'stovetop', label: 'Stovetop', query: 'stovetop' },
  { value: 'blender', label: 'Blender', query: 'blender' },
  { value: 'wok', label: 'Wok', query: 'wok' }
];

export const FIND_TIMES = [
  { value: 20, label: '20 minutes or less' },
  { value: 30, label: '30 minutes or less' },
  { value: 45, label: '45 minutes or less' },
  { value: 60, label: '1 hour or less' },
  { value: 90, label: '1 hour 30 minutes or less' }
];

export const FIND_OCCASIONS = [
  { value: 'weeknight', label: 'Weeknight', query: 'weeknight' },
  { value: 'meal-prep', label: 'Meal prep', query: 'meal prep' },
  { value: 'brunch', label: 'Brunch', query: 'brunch' },
  { value: 'party', label: 'Party', query: 'party' },
  { value: 'holiday', label: 'Holiday', query: 'holiday' },
  { value: 'date-night', label: 'Date night', query: 'date night' },
  { value: 'lunchbox', label: 'Lunchbox', query: 'lunchbox' },
  { value: 'game-day', label: 'Game day', query: 'game day' },
  { value: 'comfort', label: 'Comfort food', query: 'comfort food' }
];

export const FIND_SERVINGS = [
  { value: '2', label: 'For two', query: 'for two' },
  { value: '4', label: 'Serves 4', query: 'serves 4' },
  { value: '6', label: 'For a crowd', query: 'for a crowd' }
];

export const FIND_EFFORT = [
  { value: 'easy', label: 'Easy', query: 'easy' },
  { value: 'medium', label: 'Medium', query: 'medium' },
  { value: 'advanced', label: 'Project', query: 'advanced' }
];

// Recipe websites the finder can browse. A cook can type the label or the domain.
export const FIND_SITES = [
  { value: 'allrecipes.com', label: 'Allrecipes', aliases: ['all recipes'] },
  { value: 'bbcgoodfood.com', label: 'BBC Good Food', aliases: ['bbc', 'bbc food'] },
  { value: 'foodnetwork.com', label: 'Food Network' },
  { value: 'seriouseats.com', label: 'Serious Eats' },
  { value: 'bonappetit.com', label: 'Bon Appétit', aliases: ['bon appetit'] },
  { value: 'epicurious.com', label: 'Epicurious' },
  { value: 'cooking.nytimes.com', label: 'NYT Cooking', aliases: ['new york times cooking', 'nytimes cooking', 'nytimes'] },
  { value: 'delish.com', label: 'Delish' },
  { value: 'tasteofhome.com', label: 'Taste of Home' },
  { value: 'simplyrecipes.com', label: 'Simply Recipes' },
  { value: 'thekitchn.com', label: 'The Kitchn', aliases: ['kitchn'] },
  { value: 'recipetineats.com', label: 'RecipeTin Eats', aliases: ['recipe tin eats'] },
  { value: 'budgetbytes.com', label: 'Budget Bytes' },
  { value: 'skinnytaste.com', label: 'Skinnytaste', aliases: ['skinny taste'] },
  { value: 'food52.com', label: 'Food52', aliases: ['food 52'] },
  { value: 'jamieoliver.com', label: 'Jamie Oliver' },
  { value: 'kingarthurbaking.com', label: 'King Arthur Baking' },
  { value: 'justonecookbook.com', label: 'Just One Cookbook' },
  { value: 'loveandlemons.com', label: 'Love and Lemons' },
  { value: 'minimalistbaker.com', label: 'Minimalist Baker' },
  { value: 'food.com', label: 'Food.com', aliases: ['food com'] },
  { value: 'tasty.co', label: 'Tasty' },
  { value: 'halfbakedharvest.com', label: 'Half Baked Harvest' },
  { value: 'sallysbakingaddiction.com', label: 'Sally’s Baking Addiction', aliases: ['sallys baking addiction', 'sallys baking'] }
];

// One-tap searches that show off different ways to ask.
export const FIND_IDEAS = [
  { id: 'pasta-30', label: '30-minute pasta', params: { q: 'pasta', time: '30' } },
  { id: 'vegan-dinner', label: 'Vegan dinner', params: { meal: 'dinner', diet: ['vegan'] } },
  { id: 'brunch-crowd', label: 'Brunch for a crowd', params: { meal: 'breakfast', occasion: 'brunch', servings: '6' } },
  { id: 'sheet-pan', label: 'Sheet-pan chicken', params: { q: 'chicken', method: 'sheet-pan' } },
  { id: 'gf-dessert', label: 'Gluten-free dessert', params: { meal: 'dessert', diet: ['gluten-free'] } },
  { id: 'soup-night', label: 'Soup night', params: { type: 'soup', occasion: 'weeknight' } },
  { id: 'easy-snack', label: 'Easy snack', params: { meal: 'snack', effort: 'easy' } },
  { id: 'pantry', label: 'Use up my pantry', params: {}, fillFromPantry: true },
  { id: 'shopping', label: 'Cook from my list', params: {}, fillFromShopping: true }
];
