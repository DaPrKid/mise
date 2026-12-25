// Checks every published cookbook source and reports the cookbooks that fail.
// Run with: npm run check:cookbooks
import { checkPublishedHealth } from './publishedCookbooks.js';

const result = await checkPublishedHealth({ persist: false });
console.log(`Cookbook sources checked: ${result.healthy}/${result.total} OK at ${result.checkedAt}`);
for (const item of result.results) {
  if (item.ok) {
    console.log(`OK   ${item.id} (${item.recipeCount} recipes, ${item.ms} ms)`);
  } else {
    console.log(`FAIL ${item.id}: ${item.error}`);
  }
}
if (result.failed > 0) process.exit(1);
