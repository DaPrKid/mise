export function normalizePantryName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pantryKeySet(pantry = []) {
  return new Set(pantry.map((item) => normalizePantryName(item.name)).filter(Boolean));
}

export function isPantryItem(item, keys) {
  return keys.has(normalizePantryName(item?.name));
}
