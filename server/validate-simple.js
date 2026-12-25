// Checks the built-in Simple Recipes cookbook data and photos.
// Run with: npm run check:simple
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simpleRecipeList, getSimpleRecipeDraft } from './simpleCookbook.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const imageDir = path.resolve(here, '..', 'public', 'simple-recipes');
const problems = [];
const seenSlugs = new Map();
const typeCounts = new Map();

function fail(message) {
  problems.push(message);
}

function isJpeg(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(3);
    fs.readSync(fd, head, 0, 3, 0);
    fs.closeSync(fd);
    return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  } catch {
    return false;
  }
}

for (const item of simpleRecipeList) {
  const url = String(item.url || '');
  const slug = url.split('recipe=')[1] || '';
  const label = item.title || url || 'Untitled recipe';
  if (!slug) fail(`${label}: no slug in the recipe link.`);
  if (slug) {
    if (seenSlugs.has(slug)) fail(`${label}: slug “${slug}” is also used by “${seenSlugs.get(slug)}”.`);
    seenSlugs.set(slug, label);
  }
  if (!item.title || !String(item.title).trim()) fail(`${slug || label}: missing title.`);
  if (!item.description || !String(item.description).trim()) fail(`${label}: missing description.`);
  if (!item.category || !String(item.category).trim()) fail(`${label}: missing food type.`);
  if (!Number.isFinite(Number(item.costPerServing)) || Number(item.costPerServing) <= 0) {
    fail(`${label}: missing cost per serving.`);
  }
  if (!Number.isFinite(Number(item.minutes)) || Number(item.minutes) <= 0) {
    fail(`${label}: missing total time.`);
  }
  if (!Array.isArray(item.tags) || !item.tags.length) fail(`${label}: no tags.`);

  if (item.image !== `/simple-recipes/${slug}.jpg`) fail(`${label}: photo path does not match the slug.`);
  const photoFile = path.join(imageDir, `${slug}.jpg`);
  if (!fs.existsSync(photoFile)) fail(`${label}: photo is missing (${photoFile}).`);
  else {
    const size = fs.statSync(photoFile).size;
    if (size < 8000) fail(`${label}: photo is too small (${size} bytes).`);
    if (!isJpeg(photoFile)) fail(`${label}: photo is not a JPEG file.`);
  }

  const draft = getSimpleRecipeDraft(url);
  if (!draft) {
    fail(`${label}: no full recipe draft.`);
    continue;
  }
  if (!Array.isArray(draft.ingredients) || draft.ingredients.length < 3) fail(`${label}: needs at least 3 ingredients.`);
  for (const [index, ingredient] of (draft.ingredients || []).entries()) {
    if (!ingredient || !ingredient.name) fail(`${label}: ingredient ${index + 1} has no name.`);
  }
  if (!Array.isArray(draft.steps) || draft.steps.length < 3) fail(`${label}: needs at least 3 steps.`);
  for (const [index, step] of (draft.steps || []).entries()) {
    if (!step || String(step).trim().length < 10) fail(`${label}: step ${index + 1} is empty or too short.`);
  }
  const cost = draft.estimatedCost;
  if (!cost || !(Number(cost.total) > 0) || !(Number(cost.perServing) > 0)) fail(`${label}: missing estimated cost.`);
  if (!(Number(draft.prepTime) >= 0) || !(Number(draft.cookTime) >= 0)) fail(`${label}: missing prep or cook time.`);
  if (!(Number(draft.baseServings) > 0)) fail(`${label}: missing base servings.`);
  if (draft.image !== item.image) fail(`${label}: preview photo does not match the list photo.`);

  const type = item.category || draft.category || 'Unknown';
  typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
}

// The food type counts printed below help spot a type that has become thin again.
const counts = [...typeCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
console.log(`Simple Recipes checked: ${simpleRecipeList.length} recipes`);
console.log(counts.map(([type, count]) => `${type} ${count}`).join(', '));
if (problems.length) {
  console.log(`FAIL ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}:`);
  for (const problem of problems) console.log(`- ${problem}`);
  process.exit(1);
}
console.log('OK: every recipe has ingredients, steps, a photo, a cost and a unique slug.');
