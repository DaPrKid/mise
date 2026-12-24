import { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChefHat,
  Clock,
  Globe,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  X,
  ShoppingBasket
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import Stars from '../components/Stars.jsx';
import { RecipeCardSkeleton } from '../components/RecipeCard.jsx';
import { api } from '../api.js';
import {
  CATEGORY_META,
  fallbackImage,
  formatDuration,
  formatQuantity
} from '../lib/format.js';
import { DIFFICULTIES, MAX_TIME_OPTIONS } from '../../shared/recipeSearch.js';

const CATEGORY_KEYS = Object.keys(CATEGORY_META);

const CATEGORY_FILTERS = [
  { key: 'all', label: 'All recipes' },
  ...CATEGORY_KEYS.map((key) => ({ key, label: CATEGORY_META[key].label }))
];

const TIME_OPTIONS = [
  { value: 0, label: 'Any total time' },
  { value: 20, label: '20 min or less' },
  { value: 30, label: '30 min or less' },
  { value: 60, label: '1 hour or less' }
];

const EMPTY_META = {
  catalogTotal: 0,
  facets: { tags: [], difficulties: DIFFICULTIES, categories: CATEGORY_KEYS },
  collections: [],
  featured: null,
  activeFilters: [],
  loosen: [],
  suggestions: { words: [], tags: [] }
};

const scoreText = (value) => Number(value || 0).toFixed(1);

export default function DiscoverPage() {
  const { data, refresh, notify } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategory = searchParams.get('category') || 'all';
  const category = CATEGORY_KEYS.includes(rawCategory) ? rawCategory : 'all';
  const q = searchParams.get('q') || '';
  const tag = searchParams.get('tag') || '';
  const rawDifficulty = searchParams.get('difficulty') || '';
  const difficulty = DIFFICULTIES.includes(rawDifficulty) ? rawDifficulty : '';
  const rawTime = Number(searchParams.get('time') || 0);
  const time = MAX_TIME_OPTIONS.includes(rawTime) ? rawTime : 0;
  const hideAdded = searchParams.get('hideAdded') === '1';
  const collection = searchParams.get('collection') || '';
  const useShopping = searchParams.get('shopping') === '1';
  const have = searchParams.get('have') || '';

  const [debounced, setDebounced] = useState({ q, have });
  const [results, setResults] = useState([]);
  const [meta, setMeta] = useState(EMPTY_META);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [selected, setSelected] = useState(null);
  const [selectedCookbooks, setSelectedCookbooks] = useState([]);
  const [adding, setAdding] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [addError, setAddError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced({ q, have }), 240);
    return () => window.clearTimeout(timer);
  }, [q, have]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    api
      .discover({
        q: debounced.q.trim(),
        category: category === 'all' ? '' : category,
        tag,
        difficulty,
        time: time || '',
        hideAdded: hideAdded ? '1' : '',
        collection,
        shopping: useShopping ? '1' : '',
        have: debounced.have.trim()
      })
      .then((response) => {
        if (!active) return;
        setResults(response.results || []);
        setMeta({
          catalogTotal: response.catalogTotal || 0,
          facets: response.facets || EMPTY_META.facets,
          collections: response.collections || [],
          featured: response.featured || null,
          activeFilters: response.activeFilters || [],
          loosen: response.loosen || [],
          suggestions: response.suggestions || { words: [], tags: [] }
        });
      })
      .catch((error) => {
        if (active) setLoadError(error.message || 'Could not load the discover shelf.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debounced, category, tag, difficulty, time, hideAdded, collection, useShopping, reloadTick]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    const isDefault =
      value === '' ||
      value === false ||
      value === null ||
      value === undefined ||
      value === 0 ||
      value === '0' ||
      (key === 'category' && value === 'all');
    if (isDefault) next.delete(key);
    else next.set(key, value === true ? '1' : String(value));
    setSearchParams(next, { replace: true });
  };

  const clearAll = () => {
    setSearchParams({}, { replace: true });
    setDebounced({ q: '', have: '' });
  };

  const clearFilter = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'ingredients') {
      next.delete('shopping');
      next.delete('have');
      setDebounced((previous) => ({ ...previous, have: '' }));
    } else {
      next.delete(key);
      if (key === 'q') setDebounced((previous) => ({ ...previous, q: '' }));
    }
    setSearchParams(next, { replace: true });
  };

  const markAdded = (catalogId, recipeId) => {
    setResults((previous) =>
      previous.map((item) => (item.id === catalogId ? { ...item, added: true, addedRecipeId: recipeId } : item))
    );
    setMeta((previous) =>
      previous.featured && previous.featured.id === catalogId
        ? { ...previous, featured: { ...previous.featured, added: true, addedRecipeId: recipeId } }
        : previous
    );
  };

  const openPreview = (item) => {
    setSelected(item);
    setSelectedCookbooks([]);
    setAddError('');
  };

  const closePreview = () => {
    if (adding) return;
    setSelected(null);
    setAddError('');
  };

  const quickAdd = async (item) => {
    if (addingId) return;
    setAddingId(item.id);
    try {
      const { recipe } = await api.addDiscoveredRecipe(item.id, []);
      markAdded(item.id, recipe.id);
      await refresh();
      notify(`“${item.title}” is now in your kitchen.`);
    } catch (error) {
      if (error.status === 409) {
        setReloadTick((tick) => tick + 1);
        await refresh();
        notify('That recipe is already in your kitchen.', 'error');
      } else {
        notify(error.message || 'Could not add that recipe.', 'error');
      }
    } finally {
      setAddingId(null);
    }
  };

  const addFromPreview = async () => {
    if (!selected || adding) return;
    setAdding(true);
    setAddError('');
    try {
      const { recipe } = await api.addDiscoveredRecipe(selected.id, selectedCookbooks);
      markAdded(selected.id, recipe.id);
      const state = await refresh();
      const savedRecipe = state.recipes.find((item) => item.id === recipe.id);
      setSelected((previous) =>
        previous ? { ...previous, added: true, addedRecipeId: recipe.id } : previous
      );
      const cookbookCount = selectedCookbooks.length;
      notify(
        cookbookCount > 0
          ? `“${itemTitle(savedRecipe, selected)}” was added to your kitchen and ${cookbookCount} ${cookbookCount === 1 ? 'cookbook' : 'cookbooks'}.`
          : `“${itemTitle(savedRecipe, selected)}” is now in your kitchen.`
      );
    } catch (error) {
      if (error.status === 409) {
        const state = await refresh();
        const existing = state.recipes.find((item) => item.catalogId === selected.id);
        if (existing) {
          setSelected((previous) => (previous ? { ...previous, added: true, addedRecipeId: existing.id } : previous));
          markAdded(selected.id, existing.id);
        }
        setReloadTick((tick) => tick + 1);
      } else {
        setAddError(error.message || 'Could not add that recipe. Please try again.');
      }
    } finally {
      setAdding(false);
    }
  };

  const toggleCookbook = (id) =>
    setSelectedCookbooks((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );

  const surpriseMe = () => {
    if (!results.length) return;
    const pool = results.length > 1 && selected ? results.filter((item) => item.id !== selected.id) : results;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) openPreview(pick);
  };

  const openShopping = data.shopping.filter((item) => !item.checked && item.name);
  const ingredientMode = useShopping || Boolean(have.trim());
  const activeFilterCount =
    (category !== 'all' ? 1 : 0) +
    (tag ? 1 : 0) +
    (difficulty ? 1 : 0) +
    (time ? 1 : 0) +
    (hideAdded ? 1 : 0) +
    (collection ? 1 : 0) +
    (ingredientMode ? 1 : 0);
  const isFiltering = Boolean(q.trim()) || activeFilterCount > 0;
  const selectedMeta = selected ? CATEGORY_META[selected.category] || CATEGORY_META.dinner : null;
  const activeCollection = meta.collections.find((item) => item.id === collection) || null;
  const facetTags = meta.facets?.tags || [];
  const shownTags = [...new Set([...(meta.suggestions?.tags || []), ...facetTags.map((item) => item.name)])]
    .filter((name) => name !== tag)
    .slice(0, 4);

  const resultsSummary = () => {
    if (loading && results.length === 0) return 'Searching the shelf…';
    const countLabel = `${results.length} ${results.length === 1 ? 'recipe' : 'recipes'}`;
    if (ingredientMode) {
      if (useShopping && openShopping.length === 0 && !have.trim()) {
        return 'Your shopping list has no open items yet';
      }
      return `${countLabel} ${results.length === 1 ? 'uses' : 'use'} something you have${debounced.q.trim() ? ` for “${debounced.q.trim()}”` : ''}`;
    }
    if (debounced.q.trim()) return `${countLabel} for “${debounced.q.trim()}”`;
    if (activeCollection) return `${countLabel} in ${activeCollection.title}`;
    return `${countLabel} to explore`;
  };

  return (
    <div className="page discover-page">
      <header className="page-heading discover-heading">
        <div>
          <p className="eyebrow">The discover shelf</p>
          <h1>
            Find your next <em>favourite.</em>
          </h1>
          <p className="lede">
            Search the built-in collection by dish, ingredient, diet or mealtime. When something catches your eye, add it straight to your kitchen.
          </p>
        </div>
        <span className="discover-head-art" aria-hidden="true">
          <Sparkles size={22} />
        </span>
      </header>

      <div className="discover-search-wrap">
        <div className="discover-search-row">
          <label className="discover-search">
            <Search size={21} aria-hidden="true" />
            <span className="sr-only">Search the discover recipe collection</span>
            <input
              value={q}
              onChange={(event) => setParam('q', event.target.value)}
              placeholder="Try “pasta”, “salmon”, “vegan” or “chickpeas”…"
            />
            {q ? (
              <button type="button" onClick={() => setParam('q', '')} aria-label="Clear search">
                <X size={18} />
              </button>
            ) : null}
          </label>
          <button type="button" className="btn btn-soft discover-surprise" onClick={surpriseMe} disabled={results.length === 0}>
            <Shuffle size={16} aria-hidden="true" />
            Surprise me
          </button>
        </div>

        <div className="discover-filters" role="group" aria-label="Filter discover recipes by category">
          {CATEGORY_FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              className={`filter-pill ${category === filter.key ? 'is-active' : ''}`}
              aria-pressed={category === filter.key}
              onClick={() => setParam('category', filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="discover-extra-filters" role="group" aria-label="More discover filters">
          <span className="recipe-filters-label">
            <SlidersHorizontal size={15} aria-hidden="true" />
            Filters
            {activeFilterCount > 0 ? <em>{activeFilterCount}</em> : null}
          </span>
          <label className="filter-select">
            <span className="sr-only">Maximum total time</span>
            <select value={time} onChange={(event) => setParam('time', Number(event.target.value))}>
              {TIME_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="filter-select">
            <span className="sr-only">Difficulty</span>
            <select value={difficulty} onChange={(event) => setParam('difficulty', event.target.value)}>
              <option value="">Any difficulty</option>
              {DIFFICULTIES.map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </label>
          <label className="filter-select">
            <span className="sr-only">Tag</span>
            <select value={tag} onChange={(event) => setParam('tag', event.target.value)}>
              <option value="">All tags</option>
              {facetTags.map((item) => (
                <option key={item.name} value={item.name}>{item.name} ({item.count})</option>
              ))}
            </select>
          </label>
          <label className={`toggle-chip ${hideAdded ? 'is-active' : ''}`}>
            <input
              type="checkbox"
              checked={hideAdded}
              onChange={(event) => setParam('hideAdded', event.target.checked ? '1' : '')}
            />
            <span>Hide added</span>
          </label>
          {isFiltering ? (
            <button type="button" className="text-action recipe-filters-clear" onClick={clearAll}>
              <X size={14} aria-hidden="true" />
              Clear all
            </button>
          ) : null}
        </div>

        <section className="discover-pantry" aria-label="Cook from what you have">
          <div className="pantry-head">
            <span className="pantry-icon" aria-hidden="true">
              <ShoppingBasket size={18} />
            </span>
            <div>
              <strong>Cook from what you have</strong>
              <p>We show recipes that use at least one item you have.</p>
            </div>
          </div>
          <div className="pantry-controls">
            <label className={`toggle-chip ${useShopping ? 'is-active' : ''} ${openShopping.length === 0 ? 'is-disabled' : ''}`}>
              <input
                type="checkbox"
                checked={useShopping}
                disabled={openShopping.length === 0}
                onChange={(event) => setParam('shopping', event.target.checked ? '1' : '')}
              />
              <span>Use my shopping list ({openShopping.length} {openShopping.length === 1 ? 'item' : 'items'})</span>
            </label>
            <label className="pantry-have">
              <span className="sr-only">Ingredients you have</span>
              <input
                value={have}
                onChange={(event) => setParam('have', event.target.value)}
                placeholder="Or type what you have: eggs, spinach, garlic"
              />
              {have ? (
                <button type="button" onClick={() => setParam('have', '')} aria-label="Clear ingredients you have">
                  <X size={15} />
                </button>
              ) : null}
            </label>
          </div>
          {openShopping.length === 0 && !have.trim() ? (
            <p className="pantry-hint">Your shopping list has no open items yet. Add items there, or type ingredients above.</p>
          ) : null}
        </section>
      </div>

      {meta.collections.length > 0 ? (
        <div className="discover-collections">
          <div className="discover-collections-row" role="group" aria-label="Recipe collections">
            <span className="discover-collections-label">Collections</span>
            {meta.collections.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`collection-pill ${collection === item.id ? 'is-active' : ''}`}
                aria-pressed={collection === item.id}
                title={item.description}
                onClick={() => setParam('collection', collection === item.id ? '' : item.id)}
              >
                {item.title}
                <span>{item.count}</span>
              </button>
            ))}
          </div>
          {activeCollection ? (
            <p className="collection-blurb">
              <strong>{activeCollection.title}:</strong> {activeCollection.description}
            </p>
          ) : null}
        </div>
      ) : null}

      {meta.featured && !isFiltering ? (
        <section className="discover-featured" aria-label="Pick of the day">
          <button
            type="button"
            className="discover-featured-media"
            onClick={() => openPreview(meta.featured)}
            aria-label={`Preview ${meta.featured.title}`}
          >
            <img
              src={meta.featured.image || fallbackImage(meta.featured.category)}
              alt={meta.featured.title}
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = fallbackImage(meta.featured.category);
              }}
            />
          </button>
          <div className="discover-featured-body">
            <p className="eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              Pick of the day
            </p>
            <h2>
              <button type="button" className="discover-featured-title" onClick={() => openPreview(meta.featured)}>
                {meta.featured.title}
              </button>
            </h2>
            <p className="discover-featured-desc">{meta.featured.description}</p>
            <div className="recipe-card-meta">
              <span>
                <Clock size={14} aria-hidden="true" />
                {formatDuration(meta.featured.prepTime + meta.featured.cookTime)}
              </span>
              <span>
                <Users size={14} aria-hidden="true" />
                Serves {meta.featured.baseServings}
              </span>
              <span>
                <ChefHat size={14} aria-hidden="true" />
                {meta.featured.difficulty}
              </span>
              <span title={`Mise score ${scoreText(meta.featured.miseScore)} out of 5 from our kitchen`}>
                <Star size={14} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                Mise score {scoreText(meta.featured.miseScore)}
              </span>
            </div>
            <div className="discover-featured-actions">
              <button type="button" className="btn btn-soft" onClick={() => openPreview(meta.featured)}>
                See recipe
              </button>
              {meta.featured.added ? (
                <Link to={`/recipes/${meta.featured.addedRecipeId}`} className="btn btn-primary">
                  <BookOpen size={15} aria-hidden="true" />
                  Open recipe
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => quickAdd(meta.featured)}
                  disabled={addingId === meta.featured.id}
                >
                  {addingId === meta.featured.id ? (
                    'Adding…'
                  ) : (
                    <>
                      <Plus size={15} aria-hidden="true" />
                      Add to kitchen
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </section>
      ) : null}

      <div className="results-bar">
        <p aria-live="polite">{resultsSummary()}</p>
        {meta.catalogTotal > 0 ? <span className="results-note">Mise scores are our kitchen's picks, not user reviews.</span> : null}
      </div>

      {loadError ? (
        <div className="empty-state">
          <span className="empty-icon">
            <RotateCcw size={28} />
          </span>
          <p className="eyebrow">A small hiccup</p>
          <h2>We could not open the discover shelf.</h2>
          <p>{loadError}</p>
          <button type="button" className="btn btn-primary" onClick={() => setReloadTick((tick) => tick + 1)}>
            Try again
          </button>
        </div>
      ) : loading && results.length === 0 ? (
        <div className="discover-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <RecipeCardSkeleton key={item} />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Search size={28} />
          </span>
          <p className="eyebrow">Nothing found</p>
          <h2>No recipes match that search.</h2>
          {useShopping && openShopping.length === 0 && !have.trim() ? (
            <p>Your shopping list has no open items yet. Uncheck items on your shopping list, or type ingredients above.</p>
          ) : (
            <p>Try a different word or loosen a filter to see more of the discover shelf.</p>
          )}
          {meta.suggestions?.words?.length ? (
            <div className="suggestion-row">
              <span>Did you mean</span>
              {meta.suggestions.words.map((word) => (
                <button key={word} type="button" className="suggestion-chip" onClick={() => setParam('q', word)}>
                  {word}
                </button>
              ))}
            </div>
          ) : null}
          {shownTags.length ? (
            <div className="suggestion-row">
              <span>Try a tag</span>
              {shownTags.map((name) => (
                <button key={name} type="button" className="suggestion-chip" onClick={() => setParam('tag', name)}>
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <div className="empty-actions">
            {meta.loosen?.length ? (
              <button type="button" className="btn btn-primary" onClick={() => clearFilter(meta.loosen[0].key)}>
                Remove {meta.loosen[0].label} ({meta.loosen[0].count} {meta.loosen[0].count === 1 ? 'recipe' : 'recipes'})
              </button>
            ) : null}
            <button type="button" className="btn btn-soft" onClick={clearAll}>
              Clear all filters
            </button>
          </div>
        </div>
      ) : (
        <div className={`discover-grid ${loading ? 'is-refreshing' : ''}`}>
          {results.map((item) => {
            const metaInfo = CATEGORY_META[item.category] || CATEGORY_META.dinner;
            const score = scoreText(item.miseScore);
            return (
              <article className="discover-card" key={item.id}>
                <button type="button" className="discover-card-media" onClick={() => openPreview(item)} aria-label={`Preview ${item.title}`}>
                  <img
                    src={item.image || fallbackImage(item.category)}
                    alt={item.title}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = fallbackImage(item.category);
                    }}
                  />
                  <span className="badge" style={{ '--badge-color': metaInfo.color, '--badge-soft': metaInfo.soft }}>
                    {metaInfo.label}
                  </span>
                  <span className="rating-pill" title={`Mise score ${score} out of 5 from our kitchen`}>
                    <Star size={12} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                    Mise {score}
                  </span>
                  {item.added ? (
                    <span className="added-corner">
                      <Check size={13} aria-hidden="true" />
                      In your kitchen
                    </span>
                  ) : null}
                </button>
                <div className="discover-card-body">
                  <button type="button" className="discover-card-title" onClick={() => openPreview(item)}>
                    <h3>{item.title}</h3>
                  </button>
                  <div className="recipe-card-meta">
                    <span>
                      <Clock size={14} aria-hidden="true" />
                      {formatDuration(item.prepTime + item.cookTime)}
                    </span>
                    <span>
                      <Users size={14} aria-hidden="true" />
                      Serves {item.baseServings}
                    </span>
                  </div>
                  <p className="discover-card-desc">{item.description}</p>
                  {item.matched?.length ? (
                    <p className="matched-line">
                      Uses: {item.matched.slice(0, 4).join(', ')}
                      {item.matched.length > 4 ? ` +${item.matched.length - 4} more` : ''}
                    </p>
                  ) : null}
                  <div className="discover-card-footer">
                    <button type="button" className="text-action" onClick={() => openPreview(item)}>
                      See recipe
                    </button>
                    {item.added ? (
                      <Link to={`/recipes/${item.addedRecipeId}`} className="btn btn-soft btn-sm">
                        <BookOpen size={15} aria-hidden="true" />
                        Open recipe
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => quickAdd(item)}
                        disabled={addingId === item.id}
                      >
                        {addingId === item.id ? (
                          'Adding…'
                        ) : (
                          <>
                            <Plus size={15} aria-hidden="true" />
                            Add to kitchen
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="discover-web-cta">
        <div>
          <strong>Looking for something else?</strong>
          <p>Search the web for recipes by name, ingredients, cuisine, diet, time or site. Import any result in one press.</p>
        </div>
        <Link to="/find" className="btn btn-soft">
          <Globe size={16} aria-hidden="true" />
          Search the web
        </Link>
      </div>

      <Modal open={Boolean(selected)} onClose={closePreview} className="discover-modal" label={selected?.title || 'Recipe preview'}>
        {selected ? (
          <div className="discover-preview">
            <div className="preview-visual">
              <img
                src={selected.image || fallbackImage(selected.category)}
                alt={selected.title}
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = fallbackImage(selected.category);
                }}
              />
              <div className="preview-visual-top">
                <span className="badge" style={{ '--badge-color': selectedMeta.color, '--badge-soft': selectedMeta.soft }}>
                  {selectedMeta.label}
                </span>
              </div>
              <div className="preview-visual-bottom">
                <span>
                  <Clock size={15} aria-hidden="true" />
                  {formatDuration(selected.prepTime + selected.cookTime)}
                </span>
                <span>
                  <Users size={15} aria-hidden="true" />
                  Serves {selected.baseServings}
                </span>
                <span>
                  <ChefHat size={15} aria-hidden="true" />
                  {selected.difficulty}
                </span>
              </div>
            </div>
            <div className="preview-content">
              <div className="preview-scroll">
                <p className="eyebrow">From the discover shelf</p>
                <h2>{selected.title}</h2>
                <div className="preview-rating mise-score">
                  <Stars value={selected.miseScore} size={16} />
                  <strong>{scoreText(selected.miseScore)}</strong>
                  <span>mise score · our kitchen's pick, not a user review</span>
                </div>
                <p className="preview-desc">{selected.description}</p>

                <div className="preview-tags">
                  {selected.tags.map((itemTag) => (
                    <span className="tag" key={itemTag}>{itemTag}</span>
                  ))}
                </div>

                <div className="preview-columns">
                  <div>
                    <h4>Ingredients</h4>
                    <ul className="preview-ingredients">
                      {selected.ingredients.map((ingredient, index) => (
                        <li key={`${ingredient.name}-${index}`}>
                          <span>{formatQuantity(ingredient.amount, ingredient.unit)}</span> {ingredient.name}
                          {ingredient.note ? <em>, {ingredient.note}</em> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4>Tools &amp; cookware</h4>
                    <ul className="preview-tools">
                      {selected.equipment.map((tool) => (
                        <li key={tool}>{tool}</li>
                      ))}
                    </ul>
                    <h4 className="preview-method-title">Method</h4>
                    <ol className="preview-steps">
                      {selected.steps.slice(0, 3).map((step, index) => (
                        <li key={index}>{step}</li>
                      ))}
                    </ol>
                    {selected.steps.length > 3 ? (
                      <p className="preview-more">Plus {selected.steps.length - 3} more steps once added.</p>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="preview-add">
                {selected.added ? (
                  <div className="preview-added">
                    <span className="preview-added-icon">
                      <Check size={19} aria-hidden="true" />
                    </span>
                    <div>
                      <strong>This recipe is in your kitchen.</strong>
                      <p>Open it to scale servings, rate it, or add it to a cookbook.</p>
                    </div>
                    <Link to={`/recipes/${selected.addedRecipeId}`} className="btn btn-primary">
                      Open recipe
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <>
                    {data.cookbooks.length > 0 ? (
                      <div className="preview-cookbooks">
                        <span className="field-label">Also add to a cookbook <em>optional</em></span>
                        <div className="preview-cookbook-list">
                          {data.cookbooks.map((cookbook) => (
                            <label key={cookbook.id} className="cookbook-chip-check">
                              <input
                                type="checkbox"
                                checked={selectedCookbooks.includes(cookbook.id)}
                                onChange={() => toggleCookbook(cookbook.id)}
                              />
                              <span className="cookbook-check-dot" style={{ background: cookbook.accent || '#c65f3c' }} />
                              {cookbook.title}
                            </label>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {addError ? <p className="form-error" role="alert">{addError}</p> : null}
                    <div className="preview-add-actions">
                      <p>
                        Free to add. Yours to edit, scale and share.
                      </p>
                      <button type="button" className="btn btn-primary btn-lg" onClick={addFromPreview} disabled={adding}>
                        {adding ? (
                          'Adding to your kitchen…'
                        ) : (
                          <>
                            <Plus size={18} aria-hidden="true" />
                            Add to my kitchen
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function itemTitle(savedRecipe, selected) {
  return savedRecipe?.title || selected?.title || 'Recipe';
}
