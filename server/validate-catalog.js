import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECIPE_CATEGORIES, DIFFICULTIES } from '../shared/recipeSearch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_PATTERN = /^\/images\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/;
const TAG_PATTERN = /^[a-z0-9][a-z0-9 -]*$/;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// Returns a list of human-readable problems. An empty list means the catalog is valid.
export function validateCatalog(data, options = {}) {
  const publicDir = options.publicDir || path.join(root, 'public');
  const errors = [];
  if (!data || typeof data !== 'object') return ['Catalog data must be an object.'];
  const recipes = Array.isArray(data.recipes) ? data.recipes : null;
  const collections = Array.isArray(data.collections) ? data.collections : null;
  if (!recipes || recipes.length === 0) errors.push('Catalog must have a non-empty recipes list.');
  if (!collections) errors.push('Catalog must have a collections list.');
  if (!recipes) return errors;

  const ids = new Set();
  const titles = new Set();
  const categoryCounts = Object.fromEntries(RECIPE_CATEGORIES.map((category) => [category, 0]));

  recipes.forEach((recipe, index) => {
    const label = `recipes[${index}]${recipe?.id ? ` (${recipe.id})` : ''}`;
    if (!recipe || typeof recipe !== 'object') {
      errors.push(`${label}: must be an object.`);
      return;
    }
    if (!isNonEmptyString(recipe.id) || !ID_PATTERN.test(recipe.id)) {
      errors.push(`${label}: id must use lowercase letters, numbers and single hyphens.`);
    } else if (ids.has(recipe.id)) {
      errors.push(`${label}: id is used more than once.`);
    } else {
      ids.add(recipe.id);
    }

    if (!isNonEmptyString(recipe.title)) errors.push(`${label}: title is required.`);
    else if (titles.has(recipe.title.toLowerCase())) errors.push(`${label}: title is used more than once.`);
    else titles.add(recipe.title.toLowerCase());

    if (!isNonEmptyString(recipe.description)) errors.push(`${label}: description is required.`);
    if (!RECIPE_CATEGORIES.includes(recipe.category)) {
      errors.push(`${label}: category must be one of ${RECIPE_CATEGORIES.join(', ')}.`);
    } else {
      categoryCounts[recipe.category] += 1;
    }
    if (!DIFFICULTIES.includes(recipe.difficulty)) {
      errors.push(`${label}: difficulty must be one of ${DIFFICULTIES.join(', ')}.`);
    }
    if (!isNonEmptyString(recipe.image) || !IMAGE_PATTERN.test(recipe.image)) {
      errors.push(`${label}: image must be a local /images/... file path.`);
    } else {
      const imagePath = path.join(publicDir, recipe.image);
      if (!fs.existsSync(imagePath)) errors.push(`${label}: image file is missing (${recipe.image}).`);
    }

    if (!Number.isInteger(recipe.prepTime) || recipe.prepTime < 0 || recipe.prepTime > 600) {
      errors.push(`${label}: prepTime must be a whole number of minutes from 0 to 600.`);
    }
    if (!Number.isInteger(recipe.cookTime) || recipe.cookTime < 0 || recipe.cookTime > 600) {
      errors.push(`${label}: cookTime must be a whole number of minutes from 0 to 600.`);
    }
    if (!Number.isInteger(recipe.baseServings) || recipe.baseServings < 1 || recipe.baseServings > 100) {
      errors.push(`${label}: baseServings must be a whole number from 1 to 100.`);
    }
    if (!isFiniteNumber(recipe.miseScore) || recipe.miseScore < 0 || recipe.miseScore > 5) {
      errors.push(`${label}: miseScore must be a number from 0 to 5.`);
    }

    if (!Array.isArray(recipe.tags) || recipe.tags.length === 0) {
      errors.push(`${label}: at least one tag is required.`);
    } else {
      const seenTags = new Set();
      recipe.tags.forEach((tag) => {
        if (!isNonEmptyString(tag) || !TAG_PATTERN.test(tag)) {
          errors.push(`${label}: tag "${tag}" must be lowercase text with single spaces or hyphens.`);
        } else if (seenTags.has(tag)) {
          errors.push(`${label}: tag "${tag}" is used more than once.`);
        }
        seenTags.add(tag);
      });
    }

    if (!Array.isArray(recipe.equipment) || recipe.equipment.length === 0 || recipe.equipment.some((item) => !isNonEmptyString(item))) {
      errors.push(`${label}: equipment must list at least one tool or cookware item.`);
    }

    if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
      errors.push(`${label}: at least one ingredient is required.`);
    } else {
      recipe.ingredients.forEach((item, ingIndex) => {
        const ingLabel = `${label} ingredients[${ingIndex}]`;
        if (!item || typeof item !== 'object') {
          errors.push(`${ingLabel}: must be an object.`);
          return;
        }
        if (!isNonEmptyString(item.name)) errors.push(`${ingLabel}: name is required.`);
        if (item.amount !== null && item.amount !== undefined && (!isFiniteNumber(item.amount) || item.amount <= 0)) {
          errors.push(`${ingLabel}: amount must be a positive number or null.`);
        }
        if (typeof item.unit !== 'string') errors.push(`${ingLabel}: unit must be text.`);
        if (item.note !== undefined && typeof item.note !== 'string') errors.push(`${ingLabel}: note must be text.`);
      });
    }

    if (!Array.isArray(recipe.steps) || recipe.steps.length === 0) {
      errors.push(`${label}: at least one method step is required.`);
    } else {
      const seenSteps = new Set();
      recipe.steps.forEach((step, stepIndex) => {
        if (!isNonEmptyString(step) || step.trim().length < 8) {
          errors.push(`${label} steps[${stepIndex}]: steps must be full sentences.`);
        } else if (seenSteps.has(step)) {
          errors.push(`${label} steps[${stepIndex}]: step is repeated.`);
        }
        seenSteps.add(step);
      });
    }
  });

  for (const category of RECIPE_CATEGORIES) {
    if (categoryCounts[category] < 2) {
      errors.push(`Catalog needs at least 2 recipes in category "${category}" (found ${categoryCounts[category]}).`);
    }
  }

  if (collections) {
    const collectionIds = new Set();
    collections.forEach((collection, index) => {
      const label = `collections[${index}]${collection?.id ? ` (${collection.id})` : ''}`;
      if (!collection || typeof collection !== 'object') {
        errors.push(`${label}: must be an object.`);
        return;
      }
      if (!isNonEmptyString(collection.id) || !ID_PATTERN.test(collection.id)) {
        errors.push(`${label}: id must use lowercase letters, numbers and single hyphens.`);
      } else if (collectionIds.has(collection.id)) {
        errors.push(`${label}: id is used more than once.`);
      } else {
        collectionIds.add(collection.id);
      }
      if (!isNonEmptyString(collection.title)) errors.push(`${label}: title is required.`);
      if (!isNonEmptyString(collection.description)) errors.push(`${label}: description is required.`);
      if (!Array.isArray(collection.recipeIds) || collection.recipeIds.length === 0) {
        errors.push(`${label}: recipeIds must list at least one recipe.`);
      } else {
        const seen = new Set();
        for (const recipeId of collection.recipeIds) {
          if (!ids.has(recipeId)) errors.push(`${label}: recipe "${recipeId}" is not in the catalog.`);
          if (seen.has(recipeId)) errors.push(`${label}: recipe "${recipeId}" is listed more than once.`);
          seen.add(recipeId);
        }
      }
    });
  }

  return errors;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const catalogFile = process.argv[2] || path.join(here, 'data', 'catalog.json');
  let data;
  try {
    data = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  } catch (error) {
    console.error(`Could not read ${catalogFile}: ${error.message}`);
    process.exit(1);
  }
  const errors = validateCatalog(data);
  if (errors.length > 0) {
    console.error(`Catalog check failed with ${errors.length} ${errors.length === 1 ? 'problem' : 'problems'}:`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log(`Catalog OK: ${data.recipes.length} recipes, ${data.collections.length} collections.`);
}
