// Finds a saved recipe that is the same as an imported draft, by link or by title.

export function canonicalRecipeUrl(raw) {
  try {
    const url = new URL(String(raw || ''));
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    url.hash = '';
    const removable = [];
    for (const key of url.searchParams.keys()) {
      if (/^(utm_|fbclid$|gclid$|mc_|ref_|igshid$|s_cid$)/i.test(key)) removable.push(key);
    }
    for (const key of removable) url.searchParams.delete(key);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const pathName = url.pathname.replace(/\/+$/, '') || '/';
    return `${host}${pathName}${url.search}`;
  } catch {
    return '';
  }
}

export function normalizeRecipeTitle(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findDuplicateRecipe(recipes, draft) {
  const list = Array.isArray(recipes) ? recipes : [];
  const url = canonicalRecipeUrl(draft?.sourceUrl);
  if (url) {
    const byUrl = list.find((recipe) => canonicalRecipeUrl(recipe.sourceUrl) === url);
    if (byUrl) return byUrl;
  }
  const title = normalizeRecipeTitle(draft?.title);
  if (!title || title.length < 6) return null;
  return (
    list.find((recipe) => {
      const saved = normalizeRecipeTitle(recipe.title);
      if (!saved || saved.length < 6) return false;
      if (saved === title) return true;
      // One title may add a site name or extra words on the end, such as "Recipe | Site".
      const shorter = saved.length < title.length ? saved : title;
      const longer = saved.length < title.length ? title : saved;
      return shorter.length >= 12 && longer.startsWith(shorter) && longer.length - shorter.length <= 18;
    }) || null
  );
}
