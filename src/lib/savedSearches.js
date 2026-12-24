const STORAGE_KEY = 'mise_saved_searches_v1';

// Saved searches live in this browser only. They are not sent to the server.
export function loadSavedSearches() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.params === 'string')
      .map((item) => ({ id: item.id, name: item.name.slice(0, 40), params: item.params }))
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function writeSavedSearches(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // Private browsing or a full storage quota should not break the page.
  }
}
