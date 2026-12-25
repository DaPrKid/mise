import { useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, LoaderCircle, Plus, Search, SlidersHorizontal, UtensilsCrossed, X } from 'lucide-react';
import RecipeCard from '../components/RecipeCard.jsx';
import { api } from '../api.js';
import { CATEGORY_META, getAverageRating, totalTime } from '../lib/format.js';
import { searchRecipes, suggestionsFor } from '../../shared/recipeSearch.js';
import { loadSavedSearches, writeSavedSearches } from '../lib/savedSearches.js';

const CATEGORY_KEYS = Object.keys(CATEGORY_META);

const FILTERS = [
  { key: 'all', label: 'All' },
  ...CATEGORY_KEYS.map((key) => ({ key, label: CATEGORY_META[key].label }))
];

const RATING_OPTIONS = [
  { value: 0, label: 'Any rating' },
  { value: 3, label: '3+ stars' },
  { value: 4, label: '4+ stars' },
  { value: 4.5, label: '4.5+ stars' }
];

const TIME_OPTIONS = [
  { value: 0, label: 'Any total time' },
  { value: 20, label: '20 min or less' },
  { value: 30, label: '30 min or less' },
  { value: 60, label: '1 hour or less' }
];

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'never', label: 'Never cooked' },
  { value: 'cooked', label: 'Cooked before' },
  { value: 'unrated', label: 'Unrated' },
  { value: 'rated', label: 'Rated' }
];

const SOURCE_OPTIONS = [
  { value: '', label: 'Any source' },
  { value: 'discover', label: 'From Discover' },
  { value: 'manual', label: 'My own recipes' },
  { value: 'imported', label: 'Imported' }
];

const SORT_VALUES = ['recent', 'rating', 'quick', 'cooked', 'relevance'];

function sourceKeyFor(recipe) {
  const type = recipe.sourceType || 'manual';
  if (type === 'mise') return 'discover';
  if (type === 'manual') return 'manual';
  return 'imported';
}

export default function RecipesPage() {
  const { data } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategory = searchParams.get('category') || 'all';
  const category = CATEGORY_KEYS.includes(rawCategory) ? rawCategory : 'all';
  const query = searchParams.get('q') || '';
  const hasQuery = Boolean(query.trim());
  const sortParam = searchParams.get('sort') || '';
  const sort = SORT_VALUES.includes(sortParam) ? sortParam : 'recent';
  const rawRating = Number(searchParams.get('rating') || 0);
  const minRating = RATING_OPTIONS.some((option) => option.value === rawRating) ? rawRating : 0;
  const rawTime = Number(searchParams.get('time') || 0);
  const maxTime = TIME_OPTIONS.some((option) => option.value === rawTime) ? rawTime : 0;
  const rawStatus = searchParams.get('status') || '';
  const status = STATUS_OPTIONS.some((option) => option.value === rawStatus) ? rawStatus : '';
  const rawCookbook = searchParams.get('cookbook') || '';
  const cookbook = rawCookbook === 'none' || data.cookbooks.some((item) => item.id === rawCookbook) ? rawCookbook : '';
  const rawSource = searchParams.get('source') || '';
  const source = SOURCE_OPTIONS.some((option) => option.value === rawSource) ? rawSource : '';
  const rawTags = searchParams.get('tags');
  const tags = [
    ...new Set(
      (rawTags !== null ? rawTags : searchParams.get('tag') || '')
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
    )
  ];

  const [savedSearches, setSavedSearches] = useState(() => loadSavedSearches());
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveError, setSaveError] = useState('');
  const [pantryOpen, setPantryOpen] = useState(false);
  const [pantry, setPantry] = useState({ loading: false, error: '', data: null });

  const togglePantry = async () => {
    if (pantryOpen) {
      setPantryOpen(false);
      return;
    }
    setPantryOpen(true);
    setPantry((previous) => ({ ...previous, loading: true, error: '' }));
    try {
      const result = await api.pantryMake();
      setPantry({ loading: false, error: '', data: result });
    } catch (error) {
      setPantry({
        loading: false,
        error: error.message || 'Could not match your pantry just now.',
        data: null
      });
    }
  };

  const effectiveSort = hasQuery
    ? sortParam === 'recent'
      ? 'recent'
      : sortParam && SORT_VALUES.includes(sortParam) && sortParam !== 'relevance'
        ? sortParam
        : 'relevance'
    : sort === 'relevance' || sort === 'recent'
      ? 'recent'
      : sort;

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    const isDefault =
      value === '' ||
      value === 'all' ||
      value === 0 ||
      value === '0' ||
      value === null ||
      value === undefined;
    if (isDefault) next.delete(key);
    else next.set(key, String(value));
    setSearchParams(next, { replace: true });
  };

  const setSort = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'relevance' || (value === 'recent' && !hasQuery)) next.delete('sort');
    else next.set('sort', value);
    setSearchParams(next, { replace: true });
  };

  const setTags = (nextTags) => {
    const next = new URLSearchParams(searchParams);
    next.delete('tag');
    if (nextTags.length) next.set('tags', nextTags.join(','));
    else next.delete('tags');
    setSearchParams(next, { replace: true });
  };

  const addTag = (tag) => {
    if (!tags.includes(tag)) setTags([...tags, tag]);
  };

  const removeTag = (tag) => setTags(tags.filter((item) => item !== tag));

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const counts = useMemo(() => {
    const base = { all: data.recipes.length };
    CATEGORY_KEYS.forEach((key) => {
      base[key] = 0;
    });
    data.recipes.forEach((recipe) => {
      if (base[recipe.category] !== undefined) base[recipe.category] += 1;
    });
    return base;
  }, [data.recipes]);

  const tagOptions = useMemo(() => {
    const countsByTag = new Map();
    for (const recipe of data.recipes) {
      for (const item of recipe.tags || []) {
        countsByTag.set(item, (countsByTag.get(item) || 0) + 1);
      }
    }
    return [...countsByTag.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [data.recipes]);

  const availableTags = tagOptions.filter(([name]) => !tags.includes(name));

  const passesFilters = (recipe, skip) => {
    if (skip?.type !== 'category' && category !== 'all' && recipe.category !== category) return false;
    if (skip?.type !== 'rating' && minRating > 0) {
      if (!(recipe.ratingCount > 0 && getAverageRating(recipe) >= minRating)) return false;
    }
    if (skip?.type !== 'time' && maxTime > 0 && totalTime(recipe) > maxTime) return false;
    if (skip?.type !== 'status' && status) {
      const cookCount = Number(recipe.cookCount) || 0;
      const ratingCount = Number(recipe.ratingCount) || 0;
      if (status === 'never' && cookCount > 0) return false;
      if (status === 'cooked' && cookCount === 0) return false;
      if (status === 'unrated' && ratingCount > 0) return false;
      if (status === 'rated' && ratingCount === 0) return false;
    }
    if (skip?.type !== 'cookbook' && cookbook) {
      if (cookbook === 'none') {
        if (data.cookbooks.some((item) => item.recipeIds.includes(recipe.id))) return false;
      } else {
        const selectedCookbook = data.cookbooks.find((item) => item.id === cookbook);
        if (!selectedCookbook || !selectedCookbook.recipeIds.includes(recipe.id)) return false;
      }
    }
    if (skip?.type !== 'source' && source && sourceKeyFor(recipe) !== source) return false;
    const activeTags = skip?.type === 'tag' ? tags.filter((tag) => tag !== skip.value) : tags;
    if (activeTags.length && !activeTags.every((tag) => (recipe.tags || []).includes(tag))) return false;
    return true;
  };

  const scoredFor = (skip) => {
    const base = data.recipes.filter((recipe) => passesFilters(recipe, skip));
    if (!hasQuery || skip?.type === 'q') return base.map((recipe, index) => ({ recipe, score: 0, index }));
    return searchRecipes(base, query).map((entry) => ({ recipe: entry.item, score: entry.score, index: entry.index }));
  };

  const sortEntries = (entries) => {
    if (effectiveSort === 'relevance') return entries.map((entry) => entry.recipe);
    const list = [...entries];
    if (effectiveSort === 'rating') {
      list.sort(
        (a, b) =>
          getAverageRating(b.recipe) - getAverageRating(a.recipe) ||
          (Number(b.recipe.ratingCount) || 0) - (Number(a.recipe.ratingCount) || 0) ||
          a.index - b.index
      );
    } else if (effectiveSort === 'quick') {
      list.sort((a, b) => totalTime(a.recipe) - totalTime(b.recipe) || a.index - b.index);
    } else if (effectiveSort === 'cooked') {
      list.sort(
        (a, b) =>
          (Number(b.recipe.cookCount) || 0) - (Number(a.recipe.cookCount) || 0) ||
          String(b.recipe.lastCookedAt || '').localeCompare(String(a.recipe.lastCookedAt || '')) ||
          a.index - b.index
      );
    } else {
      list.sort((a, b) => new Date(b.recipe.createdAt) - new Date(a.recipe.createdAt) || a.index - b.index);
    }
    return list.map((entry) => entry.recipe);
  };

  const filtered = sortEntries(scoredFor(null));

  const activeFilterCount =
    (category !== 'all' ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (maxTime > 0 ? 1 : 0) +
    (status ? 1 : 0) +
    (cookbook ? 1 : 0) +
    (source ? 1 : 0) +
    tags.length;

  const isFiltering = hasQuery || activeFilterCount > 0;
  const activeMeta = category !== 'all' ? CATEGORY_META[category] : null;
  const quickTags = tagOptions.slice(0, 3).map(([name]) => name);

  const suggestions = filtered.length === 0 && hasQuery ? suggestionsFor(data.recipes, query) : { words: [], tags: [] };
  const suggestedTags = [...new Set([...(suggestions.tags || []), ...tagOptions.map(([name]) => name)])]
    .filter((name) => !tags.includes(name))
    .slice(0, 4);

  const removalCandidates = [];
  if (hasQuery) removalCandidates.push({ type: 'q', label: `search “${query.trim()}”` });
  if (category !== 'all') {
    removalCandidates.push({ type: 'category', label: `${CATEGORY_META[category]?.label || category} filter` });
  }
  if (minRating > 0) removalCandidates.push({ type: 'rating', label: `${minRating}+ star rating` });
  if (maxTime > 0) removalCandidates.push({ type: 'time', label: `${maxTime}-minute limit` });
  if (status) {
    removalCandidates.push({
      type: 'status',
      label: `“${STATUS_OPTIONS.find((option) => option.value === status)?.label || status}” status`
    });
  }
  if (cookbook) removalCandidates.push({ type: 'cookbook', label: 'cookbook filter' });
  if (source) removalCandidates.push({ type: 'source', label: 'source filter' });
  for (const tag of tags) removalCandidates.push({ type: 'tag', value: tag, label: `tag “${tag}”` });

  const loosen =
    filtered.length === 0 && data.recipes.length > 0
      ? removalCandidates
          .map((candidate) => ({ ...candidate, count: scoredFor(candidate).length }))
          .filter((candidate) => candidate.count > 0)
          .sort((a, b) => b.count - a.count)
      : [];

  const removeFilter = (candidate) => {
    if (candidate.type === 'tag') {
      removeTag(candidate.value);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete(candidate.type);
    setSearchParams(next, { replace: true });
  };

  const openSave = () => {
    setSaveOpen(true);
    setSaveName('');
    setSaveError('');
  };

  const handleSaveSearch = (event) => {
    event.preventDefault();
    const name = saveName.trim();
    if (!name) {
      setSaveError('Give this search a name.');
      return;
    }
    if (savedSearches.length >= 8) {
      setSaveError('You can keep 8 saved searches. Remove one first.');
      return;
    }
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.slice(0, 40),
      params: searchParams.toString()
    };
    const next = [...savedSearches, entry];
    setSavedSearches(next);
    writeSavedSearches(next);
    setSaveOpen(false);
    setSaveName('');
    setSaveError('');
  };

  const applySavedSearch = (entry) => {
    setSearchParams(new URLSearchParams(entry.params), { replace: true });
  };

  const deleteSavedSearch = (id) => {
    const next = savedSearches.filter((item) => item.id !== id);
    setSavedSearches(next);
    writeSavedSearches(next);
  };

  return (
    <div className="page recipes-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Your collection</p>
          <h1>{activeMeta ? `${activeMeta.label} recipes` : 'My recipes'}</h1>
          <p className="lede">
            {activeMeta
              ? `${counts[category]} ${counts[category] === 1 ? 'recipe' : 'recipes'} for ${activeMeta.tagline.toLowerCase()}.`
              : `${data.recipes.length} ${data.recipes.length === 1 ? 'recipe' : 'recipes'} in your kitchen, ready to cook, scale and share.`}
          </p>
        </div>
        <Link to="/import" className="btn btn-primary btn-lg">
          <Plus size={18} aria-hidden="true" />
          Import a recipe
        </Link>
      </header>

      <div className="toolbar">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search my recipes</span>
          <input
            value={query}
            onChange={(event) => setParam('q', event.target.value)}
            placeholder="Search names, ingredients, tags, steps or notes…"
          />
          {query ? (
            <button type="button" onClick={() => setParam('q', '')} aria-label="Clear search">
              <X size={16} />
            </button>
          ) : null}
        </label>
        <div className="filter-tabs" role="group" aria-label="Filter by meal or course">
          {FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              className={`filter-tab ${category === filter.key ? 'is-active' : ''}`}
              aria-pressed={category === filter.key}
              onClick={() => setParam('category', filter.key)}
            >
              {filter.label}
              <span>{counts[filter.key]}</span>
            </button>
          ))}
        </div>
        <label className="sort-field">
          <span className="sr-only">Sort recipes</span>
          <select value={effectiveSort} onChange={(event) => setSort(event.target.value)}>
            {hasQuery ? <option value="relevance">Best match</option> : null}
            <option value="recent">Recently added</option>
            <option value="rating">Highest rated</option>
            <option value="quick">Quickest first</option>
            <option value="cooked">Most cooked</option>
          </select>
        </label>
      </div>

      <div className="recipe-filters" role="group" aria-label="More recipe filters">
        <span className="recipe-filters-label">
          <SlidersHorizontal size={15} aria-hidden="true" />
          Filters
          {activeFilterCount > 0 ? <em>{activeFilterCount}</em> : null}
        </span>
        <label className="filter-select">
          <span className="sr-only">Minimum rating</span>
          <select value={minRating} onChange={(event) => setParam('rating', Number(event.target.value))}>
            {RATING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span className="sr-only">Maximum total time</span>
          <select value={maxTime} onChange={(event) => setParam('time', Number(event.target.value))}>
            {TIME_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span className="sr-only">Cooking status</span>
          <select value={status} onChange={(event) => setParam('status', event.target.value)}>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        {data.cookbooks.length > 0 ? (
          <label className="filter-select">
            <span className="sr-only">Cookbook</span>
            <select value={cookbook} onChange={(event) => setParam('cookbook', event.target.value)}>
              <option value="">Any cookbook</option>
              <option value="none">Not in a cookbook</option>
              {data.cookbooks.map((item) => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="filter-select">
          <span className="sr-only">Recipe source</span>
          <select value={source} onChange={(event) => setParam('source', event.target.value)}>
            {SOURCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        {availableTags.length > 0 ? (
          <label className="filter-select">
            <span className="sr-only">Add a tag filter</span>
            <select
              value=""
              onChange={(event) => {
                if (event.target.value) addTag(event.target.value);
              }}
            >
              <option value="">Add a tag…</option>
              {availableTags.map(([name, count]) => (
                <option key={name} value={name}>{name} ({count})</option>
              ))}
            </select>
          </label>
        ) : null}
        {isFiltering ? (
          <button type="button" className="text-action recipe-filters-clear" onClick={clearFilters}>
            <X size={14} aria-hidden="true" />
            Clear all
          </button>
        ) : null}
      </div>

      {tags.length > 0 ? (
        <div className="active-tag-row" aria-label="Active tag filters">
          {tags.map((tag) => (
            <span className="active-tag-chip" key={tag}>
              {tag}
              <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove ${tag} filter`}>
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="quick-filter-row">
        <span className="quick-filter-label">Quick filters</span>
        <button
          type="button"
          className={`quick-chip ${maxTime === 30 ? 'is-active' : ''}`}
          aria-pressed={maxTime === 30}
          onClick={() => setParam('time', maxTime === 30 ? 0 : 30)}
        >
          Under 30 min
        </button>
        {quickTags.map((name) => (
          <button
            key={name}
            type="button"
            className={`quick-chip ${tags.includes(name) ? 'is-active' : ''}`}
            aria-pressed={tags.includes(name)}
            onClick={() => (tags.includes(name) ? removeTag(name) : addTag(name))}
          >
            {name}
          </button>
        ))}
        {savedSearches.length > 0 ? (
          <span className="saved-search-group">
            <span className="quick-filter-label">Saved</span>
            {savedSearches.map((entry) => (
              <span className={`saved-search-chip ${searchParams.toString() === entry.params ? 'is-active' : ''}`} key={entry.id}>
                <button type="button" className="saved-search-apply" onClick={() => applySavedSearch(entry)}>
                  {entry.name}
                </button>
                <button
                  type="button"
                  className="saved-search-remove"
                  onClick={() => deleteSavedSearch(entry.id)}
                  aria-label={`Delete saved search ${entry.name}`}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
          </span>
        ) : null}
        {isFiltering && !saveOpen ? (
          <button type="button" className="quick-save-btn" onClick={openSave}>
            Save this search
          </button>
        ) : null}
        <button
          type="button"
          className={`quick-chip ${pantryOpen ? 'is-active' : ''}`}
          aria-pressed={pantryOpen}
          onClick={togglePantry}
        >
          {pantryOpen ? <Check size={13} aria-hidden="true" /> : <UtensilsCrossed size={13} aria-hidden="true" />}
          {pantryOpen ? 'Showing pantry matches' : 'Cook with my pantry'}
        </button>
      </div>

      {pantryOpen ? (
        <section className="published-pantry-panel recipes-pantry-panel" aria-label="Recipes from your pantry">
          <div className="pantry-panel-head">
            <div>
              <p className="eyebrow">From your pantry</p>
              <h2>What can I make?</h2>
              <p className="published-pantry-note">
                {pantry.data
                  ? pantry.data.pantryCount === 0
                    ? 'Your pantry is empty. Add the items you always have at home to see what you can cook.'
                    : `You have ${pantry.data.pantryCount} ${pantry.data.pantryCount === 1 ? 'item' : 'items'} in your pantry. ${
                        pantry.data.canMake > 0
                          ? `${pantry.data.canMake} ${pantry.data.canMake === 1 ? 'recipe needs' : 'recipes need'} nothing more.`
                          : 'Add a few staples to see more matches.'
                      }`
                  : 'Checking your pantry items against your recipes.'}
              </p>
            </div>
            <Link to="/shopping" className="btn btn-soft btn-sm">
              Edit pantry
            </Link>
          </div>
          {pantry.loading ? (
            <p className="side-empty community-shelf-note">
              <LoaderCircle size={16} className="spin" aria-hidden="true" /> Looking through your recipes…
            </p>
          ) : pantry.error ? (
            <p className="mini-empty">{pantry.error}</p>
          ) : !pantry.data ? (
            <p className="mini-empty">Could not check your pantry just now.</p>
          ) : pantry.data.pantryCount === 0 ? (
            <p className="mini-empty">
              Add the items you always have at home on the Shopping page, then come back to see what you can cook.{' '}
              <Link to="/shopping">Open shopping list</Link>
            </p>
          ) : pantry.data.total === 0 ? (
            <p className="mini-empty">No recipe in your kitchen matches these pantry items yet.</p>
          ) : (
            <div className="published-pantry-list">
              {pantry.data.results.map((item) => (
                <article key={item.recipeId || item.url} className={`pantry-match ${item.canMake ? 'is-ready' : ''}`}>
                  <span className="published-recipe-thumb">
                    {item.image ? (
                      <img src={item.image} alt="" loading="lazy" />
                    ) : (
                      <span className="published-thumb-letter" aria-hidden="true">
                        {(item.title || '?').charAt(0)}
                      </span>
                    )}
                  </span>
                  <div className="pantry-match-body">
                    <span className="published-recipe-kicker">
                      {item.category}
                      {item.costPerServing ? ` · about $${Number(item.costPerServing).toFixed(2)} a serving` : ''}
                    </span>
                    <h3>{item.title}</h3>
                    <p className="pantry-match-have">
                      You have {item.have} of {item.total} ingredients.
                    </p>
                    {item.canMake ? (
                      <p className="pantry-match-ready">
                        <Check size={14} aria-hidden="true" /> Ready to cook with what you have.
                      </p>
                    ) : (
                      <p className="pantry-match-missing">
                        Missing {item.missingCount}: {item.missing.join(', ')}
                        {item.missingCount > item.missing.length ? '…' : ''}
                      </p>
                    )}
                  </div>
                  <Link to={`/recipes/${item.recipeId}`} className="btn btn-soft btn-sm">
                    Open recipe
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {saveOpen ? (
        <form className="save-search-form" onSubmit={handleSaveSearch}>
          <label className="field">
            <span className="sr-only">Name for this saved search</span>
            <input
              className="input"
              value={saveName}
              onChange={(event) => setSaveName(event.target.value)}
              placeholder="Name this search, e.g. Quick dinners"
              maxLength={40}
              autoFocus
            />
          </label>
          <button type="submit" className="btn btn-primary btn-sm">Save search</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSaveOpen(false)}>Cancel</button>
          {saveError ? <p className="form-error" role="alert">{saveError}</p> : null}
        </form>
      ) : null}

      <div className="results-bar">
        <p>
          Showing <strong>{filtered.length}</strong> of {data.recipes.length} {data.recipes.length === 1 ? 'recipe' : 'recipes'}
          {query.trim() ? ` for “${query.trim()}”` : ''}
          {activeFilterCount > 0 ? ` · ${activeFilterCount} ${activeFilterCount === 1 ? 'filter' : 'filters'} on` : ''}
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className="recipe-grid">
          {filtered.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      ) : data.recipes.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <BookOpen size={30} />
          </span>
          <p className="eyebrow">An empty shelf</p>
          <h2>Your first recipe is waiting.</h2>
          <p>Import one from a link, paste, or cooking video — or browse Discover and add a favourite.</p>
          <div className="empty-actions">
            <Link to="/import" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              Import a recipe
            </Link>
            <Link to="/discover" className="btn btn-soft">Browse Discover</Link>
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">
            <Search size={28} />
          </span>
          <p className="eyebrow">No matches</p>
          <h2>Nothing on this shelf yet.</h2>
          {hasQuery ? (
            <p>No recipe matches “{query.trim()}” with the current filters.</p>
          ) : (
            <p>No recipe matches all of these filters.</p>
          )}
          {suggestions.words.length > 0 ? (
            <div className="suggestion-row">
              <span>Did you mean</span>
              {suggestions.words.map((word) => (
                <button key={word} type="button" className="suggestion-chip" onClick={() => setParam('q', word)}>
                  {word}
                </button>
              ))}
            </div>
          ) : null}
          {suggestedTags.length > 0 ? (
            <div className="suggestion-row">
              <span>Try a tag</span>
              {suggestedTags.map((name) => (
                <button key={name} type="button" className="suggestion-chip" onClick={() => addTag(name)}>
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <div className="empty-actions">
            {loosen.length > 0 ? (
              <button type="button" className="btn btn-primary" onClick={() => removeFilter(loosen[0])}>
                Remove {loosen[0].label} ({loosen[0].count} {loosen[0].count === 1 ? 'recipe' : 'recipes'})
              </button>
            ) : null}
            <button type="button" className="btn btn-soft" onClick={clearFilters}>
              Clear all filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
