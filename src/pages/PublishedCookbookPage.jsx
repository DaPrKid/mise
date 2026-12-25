import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  CircleAlert,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Leaf,
  LoaderCircle,
  RefreshCw,
  Search,
  Shuffle,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  UtensilsCrossed
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import RecipePreviewModal from '../components/RecipePreviewModal.jsx';
import PublishedRecipeCard from '../components/PublishedRecipeCard.jsx';
import { api } from '../api.js';

function urlKey(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return `${url.origin.toLowerCase()}${url.pathname.replace(/\/+$/, '')}${url.search}`;
  } catch {
    return raw.replace(/\/+$/, '');
  }
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function PublishedCookbookPage() {
  const { id } = useParams();
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, error: '', cookbook: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');
  const [hideSaved, setHideSaved] = useState(false);
  const [selected, setSelected] = useState(null);
  const [previews, setPreviews] = useState({});
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [saving, setSaving] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [seenBusy, setSeenBusy] = useState(false);
  const [shelfBusy, setShelfBusy] = useState(false);
  const [foodType, setFoodType] = useState('');
  const [filterBusy, setFilterBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [pantryOn, setPantryOn] = useState(false);
  const [pantry, setPantry] = useState({ loading: false, error: '', data: null });
  const [planWeekOpen, setPlanWeekOpen] = useState(false);
  const [planWeek, setPlanWeek] = useState({
    start: localDateKey(),
    days: 5,
    meal: 'dinner',
    shuffle: false,
    addToShopping: false
  });
  const [planWeekBusy, setPlanWeekBusy] = useState(false);
  const [quick, setQuick] = useState({ maxTime: 0, maxCost: 0, diet: '', onePan: false, sort: '' });
  const [pickBusy, setPickBusy] = useState(false);
  const filtersReadyRef = useRef(false);
  const filterSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    filterSeqRef.current += 1;
    setFilterBusy(false);
    setState({ loading: true, error: '', cookbook: null, offline: false });
    setQuery('');
    setHideSaved(false);
    setFoodType('');
    setQuick({ maxTime: 0, maxCost: 0, diet: '', onePan: false, sort: '' });
    setPantryOn(false);
    setPantry({ loading: false, error: '', data: null });
    api
      .publishedCookbook(id)
      .then((response) => {
        if (active) {
          setState({
            loading: false,
            error: '',
            cookbook: response.cookbook,
            offline: Boolean(response.offline)
          });
        }
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error.message || 'Could not load that cookbook just now.',
            cookbook: null
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const cookbook = state.cookbook;
  const recipes = cookbook?.recipes || [];

  const savedByUrl = useMemo(() => {
    const map = new Map();
    for (const recipe of data.recipes) {
      if (!recipe.readOnly && recipe.sourceUrl) map.set(urlKey(recipe.sourceUrl), recipe);
    }
    return map;
  }, [data.recipes]);

  const filtered = recipes;

  const openPreview = async (recipe) => {
    setSelected(recipe);
    setPreviewError('');
    if (previews[recipe.url]) return;
    // Built-in recipes carry their full draft in the list, so they open right away and work offline.
    if (recipe.draft) {
      setPreviews((previous) => ({
        ...previous,
        [recipe.url]: { recipe: recipe.draft, notice: '', pastedText: '' }
      }));
      return;
    }
    setPreviewLoading(true);
    try {
      const response = await api.publishedRecipe(id, recipe.url);
      setPreviews((previous) => ({
        ...previous,
        [recipe.url]: { recipe: response.recipe, notice: response.notice || '', pastedText: '' }
      }));
    } catch (error) {
      setPreviewError(error.message || 'Could not read that recipe right now. Try again, or open the original page.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const retryPreview = async () => {
    if (!selected) return;
    setPreviewError('');
    if (selected.draft) {
      setPreviews((previous) => ({
        ...previous,
        [selected.url]: { recipe: selected.draft, notice: '', pastedText: '' }
      }));
      return;
    }
    setPreviewLoading(true);
    try {
      const response = await api.publishedRecipe(id, selected.url);
      setPreviews((previous) => ({
        ...previous,
        [selected.url]: { recipe: response.recipe, notice: response.notice || '', pastedText: '' }
      }));
    } catch (error) {
      setPreviewError(error.message || 'Could not read that recipe right now. Try again, or open the original page.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleUsePaste = async (text) => {
    if (!selected) return;
    const response = await api.importPaste(text, selected.url);
    setPreviews((previous) => ({
      ...previous,
      [selected.url]: {
        recipe: { ...response.draft, title: selected.title },
        notice: response.notice || 'Recipe read from your pasted text. Check it before saving.',
        pastedText: text
      }
    }));
    setPreviewError('');
  };

  const closePreview = () => {
    if (saving || actionBusy) return;
    setSelected(null);
    setPreviewError('');
    setPreviewLoading(false);
  };

  const preview = selected ? previews[selected.url] : null;
  const previewRecipe = preview?.recipe || null;
  const selectedSaved = selected ? savedByUrl.get(urlKey(selected.url)) : null;

  const handleSave = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const { recipe: saved, existing } = await api.savePublishedRecipe(id, selected.url, {
        text: preview?.pastedText || '',
        cookbookId: cookbook?.ownCookbookId || ''
      });
      await refresh();
      notify(
        existing
          ? `“${saved.title}” is already in your kitchen. Opening your saved copy.`
          : `“${saved.title}” was saved to your kitchen.`
      );
      setSelected(null);
      navigate(`/recipes/${saved.id}`);
    } catch (error) {
      notify(error.message || 'Could not save that recipe to your kitchen.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddToPlan = async ({ date, meal, servings }) => {
    if (!selected || !previewRecipe || actionBusy) return;
    setActionBusy('plan');
    try {
      const { recipe: saved, duplicate } = await api.addPublishedToPlan(id, selected.url, { date, meal, servings });
      await refresh();
      const dayLabel = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
      });
      notify(
        duplicate
          ? `“${saved.title}” is already planned for ${dayLabel} ${meal}.`
          : `“${saved.title}” was added to your meal plan for ${dayLabel} ${meal}.`
      );
      setSelected(null);
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your meal plan.', 'error');
    } finally {
      setActionBusy('');
    }
  };

  const handleAddToShopping = async (chosenServings) => {
    if (!selected || !previewRecipe || actionBusy) return;
    setActionBusy('shop');
    try {
      const fallback = Number(previewRecipe.baseServings) || 4;
      const servings = Number(chosenServings) > 0 ? Number(chosenServings) : fallback;
      const result = await api.addPublishedToShopping(id, selected.url, servings);
      await refresh();
      notify(
        `Added ${result.addedLines} ${result.addedLines === 1 ? 'ingredient' : 'ingredients'} from “${result.recipe.title}” to your shopping list.`
      );
      setSelected(null);
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your shopping list.', 'error');
    } finally {
      setActionBusy('');
    }
  };

  const handlePlanWeek = async () => {
    if (!cookbook || planWeekBusy) return;
    setPlanWeekBusy(true);
    try {
      const result = await api.planPublishedWeek(id, {
        start: planWeek.start,
        days: Number(planWeek.days) || 5,
        meal: planWeek.meal,
        type: foodType,
        q: query.trim(),
        shuffle: planWeek.shuffle,
        addToShopping: planWeek.addToShopping,
        maxTime: quick.maxTime,
        maxCost: quick.maxCost,
        diet: quick.diet,
        onePan: quick.onePan,
        sort: quick.sort
      });
      await refresh();
      setPlanWeekOpen(false);
      const meals = result.planned.length;
      const savedText = result.savedCount
        ? ` Saved ${result.savedCount} ${result.savedCount === 1 ? 'recipe' : 'recipes'} to your kitchen.`
        : '';
      const skippedText = result.skipped
        ? ` Skipped ${result.skipped} already in the plan.`
        : '';
      const costText = result.estimatedCost > 0 ? ` About $${Number(result.estimatedCost).toFixed(2)} for the week.` : '';
      const shopText = result.shoppingAddedLines > 0
        ? ` Added ${result.shoppingAddedLines} ${result.shoppingAddedLines === 1 ? 'ingredient' : 'ingredients'} to your shopping list.`
        : '';
      notify(
        meals
          ? `Added ${meals} ${meals === 1 ? 'meal' : 'meals'} to your meal plan.${savedText}${skippedText}${costText}${shopText}`
          : `Those meals are already in your plan.${skippedText}`
      );
      if (meals) navigate('/plan');
    } catch (error) {
      notify(error.message || 'Could not plan meals from this cookbook just now.', 'error');
    } finally {
      setPlanWeekBusy(false);
    }
  };

  const toggleFollow = async () => {
    if (!cookbook || followBusy) return;
    setFollowBusy(true);
    try {
      if (cookbook.followed) {
        await api.unfollowPublishedCookbook(id);
        await refresh();
        setState((previous) => ({
          ...previous,
          cookbook: {
            ...previous.cookbook,
            followed: false,
            newCount: 0,
            lastVisitAt: null,
            recipes: previous.cookbook.recipes.map((recipe) => ({ ...recipe, isNew: false }))
          }
        }));
        notify(`Stopped following ${cookbook.title}.`);
      } else {
        await api.followPublishedCookbook(id);
        await refresh();
        setState((previous) => ({
          ...previous,
          cookbook: {
            ...previous.cookbook,
            followed: true,
            newCount: 0,
            lastVisitAt: new Date().toISOString(),
            recipes: previous.cookbook.recipes.map((recipe) => ({ ...recipe, isNew: false }))
          }
        }));
        notify(`Following ${cookbook.title}. New recipes will get a “New” tag.`);
      }
    } catch (error) {
      notify(error.message || 'Could not update this cookbook just now.', 'error');
    } finally {
      setFollowBusy(false);
    }
  };

  const markSeen = async () => {
    if (seenBusy) return;
    setSeenBusy(true);
    try {
      await api.markPublishedSeen(id);
      await refresh();
      setState((previous) => ({
        ...previous,
        cookbook: {
          ...previous.cookbook,
          newCount: 0,
          lastVisitAt: new Date().toISOString(),
          recipes: previous.cookbook.recipes.map((recipe) => ({ ...recipe, isNew: false }))
        }
      }));
      notify('New recipes in this cookbook are marked as seen.');
    } catch (error) {
      notify(error.message || 'Could not mark this cookbook as seen.', 'error');
    } finally {
      setSeenBusy(false);
    }
  };

  const addToShelf = async () => {
    if (!cookbook || shelfBusy) return;
    setShelfBusy(true);
    try {
      const { cookbook: shelf, existing } = await api.addPublishedCookbook(id);
      await refresh();
      notify(
        existing
          ? `“${shelf.title}” is already on your shelf. Opening your copy.`
          : `“${shelf.title}” is on your shelf. Save recipes from it as you like them.`
      );
      navigate(`/cookbooks/${shelf.id}`);
    } catch (error) {
      notify(error.message || 'Could not add this cookbook to your shelf.', 'error');
      setShelfBusy(false);
    }
  };

  const applyCookbook = (nextCookbook) => {
    setState((previous) => ({ ...previous, error: '', cookbook: nextCookbook }));
    if (nextCookbook?.type !== undefined) setFoodType(nextCookbook.type || '');
  };

  const loadFilteredCookbook = async ({ type = foodType, q = query, hide = hideSaved, quick: quickOverride = quick } = {}) => {
    const seq = ++filterSeqRef.current;
    setFilterBusy(true);
    try {
      const response = await api.publishedCookbook(id, {
        page: 0,
        type,
        q: q.trim(),
        hideSaved: hide,
        maxTime: quickOverride.maxTime,
        maxCost: quickOverride.maxCost,
        diet: quickOverride.diet,
        onePan: quickOverride.onePan,
        sort: quickOverride.sort
      });
      if (seq !== filterSeqRef.current) return false;
      applyCookbook(response.cookbook);
      return true;
    } catch (error) {
      if (seq === filterSeqRef.current) {
        notify(error.message || 'Could not filter this cookbook just now.', 'error');
      }
      return false;
    } finally {
      if (seq === filterSeqRef.current) setFilterBusy(false);
    }
  };

  useEffect(() => {
    if (!filtersReadyRef.current) {
      filtersReadyRef.current = true;
      return undefined;
    }
    const timer = window.setTimeout(() => {
      loadFilteredCookbook({ q: query, hide: hideSaved });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, hideSaved]);

  const handleTypeChange = async (value) => {
    if (!cookbook || filterBusy || refreshing) return;
    const previous = cookbook.type || '';
    setFoodType(value);
    const ok = await loadFilteredCookbook({ type: value });
    if (!ok) setFoodType(previous);
  };

  const emptyQuick = { maxTime: 0, maxCost: 0, diet: '', onePan: false, sort: '' };

  const applyQuick = (patch) => {
    if (!cookbook || filterBusy || refreshing) return;
    const next = { ...quick, ...patch };
    setQuick(next);
    loadFilteredCookbook({ quick: next });
  };

  const clearFilters = () => {
    if (!cookbook || refreshing) return;
    setQuery('');
    setHideSaved(false);
    setFoodType('');
    setQuick(emptyQuick);
    loadFilteredCookbook({ type: '', q: '', hide: false, quick: emptyQuick });
  };

  const handlePickTonight = async () => {
    if (!cookbook || pickBusy) return;
    setPickBusy(true);
    try {
      const { recipe } = await api.pickPublishedRecipe(id, { type: foodType, q: query.trim() });
      if (recipe?.url) openPreview(recipe);
    } catch (error) {
      notify(error.message || 'Could not pick a recipe just now.', 'error');
    } finally {
      setPickBusy(false);
    }
  };

  const handleRefresh = async () => {
    if (!cookbook || refreshing) return;
    setRefreshing(true);
    try {
      const current = cookbook.page ?? 0;
      const count = cookbook.pageCount ?? 1;
      const nextPage = count > 1 ? (current + 1) % count : 0;
      const response = await api.refreshPublishedCookbook(id, {
        page: nextPage,
        type: foodType,
        q: query.trim(),
        hideSaved,
        maxTime: quick.maxTime,
        maxCost: quick.maxCost,
        diet: quick.diet,
        onePan: quick.onePan,
        sort: quick.sort
      });
      applyCookbook(response.cookbook);
      if (response.cookbook.stale) {
        notify('The source site did not answer. Showing the recipes saved on this server.');
      } else if (count > 1) {
        notify(`Refreshed. Showing page ${response.cookbook.page + 1} of ${response.cookbook.pageCount}.`);
      } else {
        notify('Cookbook refreshed.');
      }
    } catch (error) {
      notify(error.message || 'Could not refresh this cookbook just now.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!pantryOn) return undefined;
    let active = true;
    setPantry((previous) => ({ ...previous, loading: true, error: '' }));
    const timer = window.setTimeout(async () => {
      try {
        const data = await api.publishedMake(id, {
          type: foodType,
          q: query.trim(),
          maxTime: quick.maxTime,
          maxCost: quick.maxCost,
          diet: quick.diet,
          onePan: quick.onePan,
          sort: quick.sort
        });
        if (active) setPantry({ loading: false, error: '', data });
      } catch (error) {
        if (active) {
          setPantry({
            loading: false,
            error: error.message || 'Could not match your pantry just now.',
            data: null
          });
        }
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pantryOn, id, foodType, query, quick.maxTime, quick.maxCost, quick.diet, quick.onePan, quick.sort]);

  if (state.loading) {
    return (
      <div className="page">
        <div className="detail-topbar">
          <Link to="/cookbooks" className="back-link">
            <ChevronLeft size={17} aria-hidden="true" />
            All cookbooks
          </Link>
        </div>
        <p className="side-empty community-shelf-note">
          <LoaderCircle size={16} className="spin" aria-hidden="true" /> Looking for recipes from this cookbook…
        </p>
      </div>
    );
  }

  if (state.error || !cookbook) {
    return (
      <div className="page">
        <div className="detail-topbar">
          <Link to="/cookbooks" className="back-link">
            <ChevronLeft size={17} aria-hidden="true" />
            All cookbooks
          </Link>
        </div>
        <div className="empty-state tall">
          <span className="empty-icon">
            <Globe size={28} aria-hidden="true" />
          </span>
          <p className="eyebrow">Cookbook not ready</p>
          <h1>We could not open this cookbook.</h1>
          <p>{state.error || 'The cookbook was not found.'}</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-primary" onClick={() => setReloadKey((value) => value + 1)}>
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
            <Link to="/cookbooks" className="btn btn-soft">
              Back to cookbooks
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const accent = cookbook.accent || '#c65f3c';
  const updatedText = formatDate(cookbook.updatedAt);
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';

  return (
    <div className="page published-cookbook-page">
      <div className="detail-topbar">
        <Link to="/cookbooks" className="back-link">
          <ChevronLeft size={17} aria-hidden="true" />
          All cookbooks
        </Link>
      </div>

      <section className="cookbook-hero" style={{ '--cb-accent': accent }}>
        <div className="cookbook-hero-cover">
          <div className="published-cover is-large" style={{ '--cb-accent': accent }}>
            <span className="published-cover-source">{cookbook.sourceName}</span>
            <strong>{cookbook.author}</strong>
          </div>
        </div>
        <div className="cookbook-hero-info">
          <p className="eyebrow">Published cookbook · {cookbook.sourceName}</p>
          <h1>{cookbook.title}</h1>
          <p className="lede">{cookbook.description}</p>
          <div className="cookbook-hero-meta">
            <span>
              <BookOpen size={16} aria-hidden="true" />
              {cookbook.allRecipesCount ?? cookbook.totalRecipes ?? recipes.length}{' '}
              {(cookbook.allRecipesCount ?? cookbook.totalRecipes ?? recipes.length) === 1 ? 'recipe' : 'recipes'}
            </span>
            <span>
              <Users size={16} aria-hidden="true" />
              {cookbook.author}
            </span>
            {cookbook.sourceUrl && !cookbook.builtin ? (
              <a href={cookbook.sourceUrl} target="_blank" rel="noopener noreferrer" className="published-source-link">
                Visit {cookbook.sourceName}
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            ) : null}
          </div>
          {cookbook.tags?.length ? (
            <div className="published-tag-row">
              {cookbook.tags.map((tag) => (
                <span key={tag} className="published-tag-pill">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
          <div className="detail-actions published-hero-actions">
            {cookbook.ownCookbookId ? (
              <Link to={`/cookbooks/${cookbook.ownCookbookId}`} className="btn btn-primary btn-lg">
                <BookOpen size={17} aria-hidden="true" />
                Open your copy
              </Link>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={addToShelf} disabled={shelfBusy}>
                {shelfBusy ? (
                  <LoaderCircle size={17} className="spin" aria-hidden="true" />
                ) : (
                  <Download size={17} aria-hidden="true" />
                )}
                {shelfBusy ? 'Adding…' : 'Add to my shelf'}
              </button>
            )}
            <button
              type="button"
              className={`btn btn-soft btn-lg ${cookbook.followed ? 'is-active' : ''}`}
              onClick={toggleFollow}
              disabled={followBusy}
              aria-pressed={cookbook.followed}
            >
              {followBusy ? (
                <LoaderCircle size={17} className="spin" aria-hidden="true" />
              ) : (
                <Star size={17} aria-hidden="true" fill={cookbook.followed ? 'currentColor' : 'none'} />
              )}
              {followBusy ? 'Saving…' : cookbook.followed ? 'Following' : 'Follow cookbook'}
            </button>
            <button
              type="button"
              className="btn btn-soft btn-lg"
              onClick={handleRefresh}
              disabled={refreshing || filterBusy}
            >
              {refreshing ? (
                <LoaderCircle size={17} className="spin" aria-hidden="true" />
              ) : (
                <RefreshCw size={17} aria-hidden="true" />
              )}
              {refreshing ? 'Refreshing…' : 'Refresh recipes'}
            </button>
            <button
              type="button"
              className="btn btn-soft btn-lg"
              onClick={() => {
                setPlanWeek({ start: localDateKey(), days: 5, meal: 'dinner', shuffle: false, addToShopping: false });
                setPlanWeekOpen(true);
              }}
              disabled={filterBusy || refreshing}
            >
              <CalendarDays size={17} aria-hidden="true" />
              Plan a week
            </button>
            {cookbook.builtin ? (
              <button
                type="button"
                className="btn btn-soft btn-lg"
                onClick={handlePickTonight}
                disabled={pickBusy || filterBusy || refreshing}
              >
                {pickBusy ? (
                  <LoaderCircle size={17} className="spin" aria-hidden="true" />
                ) : (
                  <Shuffle size={17} aria-hidden="true" />
                )}
                {pickBusy ? 'Picking…' : 'What should I cook tonight?'}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {state.offline ? (
        <div className="published-offline-note" role="status">
          <Globe size={15} aria-hidden="true" />
          <span>
            You are offline. Showing the Simple Recipes list saved on this device. Recipes still open and read. Saving,
            planning and shopping need a connection.
          </span>
        </div>
      ) : null}

      {cookbook.health && cookbook.health.ok === false ? (
        <div className="published-health-alert" role="status">
          <CircleAlert size={17} aria-hidden="true" />
          <div>
            <strong>Source is down</strong>
            <span>
              {cookbook.health.error || 'The source site did not answer at the last check.'}
              {cookbook.health.checkedAt ? ` Checked ${formatDate(cookbook.health.checkedAt)}.` : ''} Recipes saved on
              this server stay available.
            </span>
          </div>
        </div>
      ) : null}

      {cookbook.followed && cookbook.newCount > 0 ? (
        <div className="find-new-banner" role="status">
          <Sparkles size={15} aria-hidden="true" />
          <div>
            <strong>
              {cookbook.newCount} new {cookbook.newCount === 1 ? 'recipe' : 'recipes'} in this cookbook since your last
              visit.
            </strong>
            <span>New ones have a “New” tag.</span>
          </div>
          <button type="button" className="btn btn-soft btn-sm" onClick={markSeen} disabled={seenBusy}>
            <Sparkles size={14} aria-hidden="true" />
            {seenBusy ? 'Saving…' : 'Mark as seen'}
          </button>
        </div>
      ) : null}

      {cookbook.foodTypes?.length ? (
        <div className="published-filter-panel published-recipe-filter" role="group" aria-label="Filter recipes by type of food">
          <label className="published-filter-field" htmlFor="published-recipe-type">
            <span className="published-filter-label">
              <SlidersHorizontal size={15} aria-hidden="true" />
              Filter by type of food
            </span>
            <select
              id="published-recipe-type"
              className="input select published-type-select"
              value={foodType}
              onChange={(event) => handleTypeChange(event.target.value)}
              disabled={filterBusy || refreshing}
            >
              <option value="">All types of food</option>
              {cookbook.foodTypes.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name} ({item.count})
                </option>
              ))}
            </select>
          </label>
          {filterBusy ? (
            <span className="published-filter-busy">
              <LoaderCircle size={14} className="spin" aria-hidden="true" />
              Looking through all recipes…
            </span>
          ) : null}
          <button
            type="button"
            className={`btn btn-soft btn-sm published-pantry-toggle ${pantryOn ? 'is-active' : ''}`}
            onClick={() => setPantryOn((value) => !value)}
            aria-pressed={pantryOn}
          >
            {pantryOn ? <Check size={15} aria-hidden="true" /> : <UtensilsCrossed size={15} aria-hidden="true" />}
            {pantryOn ? 'Showing pantry matches' : 'Cook with my pantry'}
          </button>
        </div>
      ) : null}

      {cookbook.builtin ? (
        <div className="quick-filter-row published-quick-row" role="group" aria-label="Quick filters for Simple Recipes">
          <span className="quick-filter-label">Quick filters</span>
          <button
            type="button"
            className={`quick-chip ${quick.maxTime === 30 ? 'is-active' : ''}`}
            aria-pressed={quick.maxTime === 30}
            onClick={() => applyQuick({ maxTime: quick.maxTime === 30 ? 0 : 30 })}
          >
            <Clock size={13} aria-hidden="true" />
            Under 30 minutes
          </button>
          <button
            type="button"
            className={`quick-chip ${quick.maxCost === 2 ? 'is-active' : ''}`}
            aria-pressed={quick.maxCost === 2}
            onClick={() => applyQuick({ maxCost: quick.maxCost === 2 ? 0 : 2 })}
          >
            Under $2 a serving
          </button>
          <button
            type="button"
            className={`quick-chip ${quick.diet === 'vegetarian' ? 'is-active' : ''}`}
            aria-pressed={quick.diet === 'vegetarian'}
            onClick={() => applyQuick({ diet: quick.diet === 'vegetarian' ? '' : 'vegetarian' })}
          >
            <Leaf size={13} aria-hidden="true" />
            Vegetarian
          </button>
          <button
            type="button"
            className={`quick-chip ${quick.onePan ? 'is-active' : ''}`}
            aria-pressed={quick.onePan}
            onClick={() => applyQuick({ onePan: !quick.onePan })}
          >
            One pan
          </button>
          <label className="sort-field published-quick-sort">
            <span className="sr-only">Sort Simple Recipes</span>
            <select value={quick.sort} onChange={(event) => applyQuick({ sort: event.target.value })} aria-label="Sort recipes">
              <option value="">Best order</option>
              <option value="fastest">Fastest first</option>
              <option value="cheapest">Cheapest first</option>
            </select>
          </label>
          {quick.maxTime || quick.maxCost || quick.diet || quick.onePan || quick.sort ? (
            <button type="button" className="text-action recipe-filters-clear" onClick={() => applyQuick(emptyQuick)}>
              Clear quick filters
            </button>
          ) : null}
        </div>
      ) : null}

      {!pantryOn ? (
      <div className="results-bar published-bar">
        <p>
          <strong>{filtered.length}</strong> {filtered.length === 1 ? 'recipe' : 'recipes'}
          {query.trim() || hideSaved
            ? filtered.length === 1
              ? ' matches your search and filters'
              : ' match your search and filters'
            : foodType
              ? ` of ${foodType} to look at`
              : ' to look at'}
          {cookbook.totalRecipes > filtered.length || cookbook.pageCount > 1 ? (
            <span className="published-page-info">
              {' '}
              · Page {cookbook.page + 1} of {cookbook.pageCount} ({cookbook.totalRecipes}{' '}
              {cookbook.totalRecipes === 1 ? 'recipe' : 'recipes'} in all)
            </span>
          ) : null}
          . Nothing is saved until you choose it.
          {updatedText ? (
            <span className={`published-updated ${cookbook.stale ? 'is-stale' : ''}`}>
              {' '}
              {cookbook.stale
                ? `Showing the last saved list from ${updatedText}. The source site could not be read just now.`
                : `List updated ${updatedText}.`}
            </span>
          ) : null}
        </p>
        <div className="published-bar-tools">
          <label className="published-hide-saved">
            <input
              type="checkbox"
              checked={hideSaved}
              onChange={(event) => setHideSaved(event.target.checked)}
            />
            Not in my kitchen yet
          </label>
          {(cookbook.allRecipesCount ?? recipes.length) > 6 ? (
            <label className="search-field compact published-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search all recipes in this cookbook</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search all recipes in this cookbook…"
              />
            </label>
          ) : null}
        </div>
      </div>
      ) : null}

      {pantryOn ? (
        <section className="published-pantry-panel" aria-label="Recipes from your pantry">
          <div className="pantry-panel-head">
            <div>
              <p className="eyebrow">From your pantry</p>
              <h2>What can I make?</h2>
              <p className="published-pantry-note">
                {pantry.data
                  ? pantry.data.savedOnly
                    ? pantry.data.pantryCount === 0
                      ? 'Your pantry is empty. Add the items you always have at home to see what you can cook.'
                      : pantry.data.savedCount === 0
                        ? 'Save recipes from this cookbook to your kitchen first. Pantry matches check the recipes you saved from it.'
                        : `You saved ${pantry.data.savedCount} ${pantry.data.savedCount === 1 ? 'recipe' : 'recipes'} from this cookbook. ${
                            pantry.data.canMake > 0
                              ? `${pantry.data.canMake} ${pantry.data.canMake === 1 ? 'recipe needs' : 'recipes need'} nothing more.`
                              : 'Add a few staples to see more matches.'
                          }`
                    : pantry.data.pantryCount === 0
                      ? 'Your pantry is empty. Add the items you always have at home to see what you can cook.'
                      : `You have ${pantry.data.pantryCount} ${pantry.data.pantryCount === 1 ? 'item' : 'items'} in your pantry. ${
                          pantry.data.canMake > 0
                            ? `${pantry.data.canMake} ${pantry.data.canMake === 1 ? 'recipe needs' : 'recipes need'} nothing more.`
                            : 'Add a few staples to see more matches.'
                        }`
                  : 'Checking your pantry items against these recipes.'}
              </p>
            </div>
            <div className="published-pantry-tools">
              <label className="search-field compact published-pantry-search">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">Search pantry matches</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter matches…"
                />
              </label>
              <Link to="/shopping" className="btn btn-soft btn-sm">
                <ShoppingBasket size={15} aria-hidden="true" />
                Edit pantry
              </Link>
            </div>
          </div>
          {pantry.loading ? (
            <p className="side-empty community-shelf-note">
              <LoaderCircle size={16} className="spin" aria-hidden="true" /> Looking through the recipes…
            </p>
          ) : pantry.error ? (
            <p className="mini-empty">{pantry.error}</p>
          ) : !pantry.data ? (
            <p className="mini-empty">Could not check your pantry just now.</p>
          ) : pantry.data.pantryCount === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                <UtensilsCrossed size={24} aria-hidden="true" />
              </span>
              <h2>Your pantry is empty.</h2>
              <p>Add the items you always have at home on the Shopping page. Then come back to see what you can cook.</p>
              <Link to="/shopping" className="btn btn-soft">
                Open shopping list
              </Link>
            </div>
          ) : pantry.data.total === 0 ? (
            <p className="mini-empty">
              {pantry.data.savedOnly
                ? pantry.data.savedCount === 0
                  ? 'No recipes from this cookbook are saved in your kitchen yet. Save one, then come back to check it against your pantry.'
                  : 'None of your saved recipes from this cookbook match this filter. Clear the filter and try again.'
                : 'No recipes match this filter. Clear the filter or search to see all pantry matches.'}
            </p>
          ) : (
            <div className="published-pantry-list">
              {pantry.data.results.map((item) => (
                <article key={item.url} className={`pantry-match ${item.canMake ? 'is-ready' : ''}`}>
                  <span className="published-recipe-thumb">
                    {item.image ? (
                      <img src={item.image} alt="" loading="lazy" />
                    ) : (
                      <span className="published-thumb-letter" aria-hidden="true">
                        {item.title.charAt(0)}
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
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => openPreview(item)}>
                    View recipe
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : filtered.length > 0 ? (
        <div className="published-recipe-grid">
          {filtered.map((recipe) => {
            const saved = savedByUrl.get(urlKey(recipe.url));
            return (
              <PublishedRecipeCard
                key={recipe.url}
                recipe={recipe}
                saved={Boolean(saved)}
                isNew={Boolean(recipe.isNew)}
                onOpen={openPreview}
              />
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">
            <Search size={26} aria-hidden="true" />
          </span>
          <p className="eyebrow">No matches</p>
          <h2>No recipes match that search.</h2>
          <p>Try another type of food, a different word, or clear the search and filters to see more recipes.</p>
          <button type="button" className="btn btn-soft" onClick={clearFilters}>
            Clear search and filters
          </button>
        </div>
      )}

      <RecipePreviewModal
        open={Boolean(selected)}
        onClose={closePreview}
        accent={accent}
        eyebrow={`From ${cookbook.sourceName}`}
        title={selected?.title || ''}
        loading={previewLoading}
        loadingText={`Reading the recipe from ${cookbook.sourceName}…`}
        error={previewError}
        recipe={previewRecipe}
        notice={preview?.notice || ''}
        originalUrl={selected?.builtin ? '' : selected?.url || ''}
        savedRecipe={selectedSaved}
        saving={saving}
        onSave={handleSave}
        onRetry={retryPreview}
        onUsePaste={selected?.builtin ? undefined : handleUsePaste}
        units={units}
        onAddToPlan={handleAddToPlan}
        onAddToShopping={handleAddToShopping}
        actionBusy={actionBusy}
      />

      <Modal
        open={planWeekOpen}
        onClose={() => {
          if (!planWeekBusy) setPlanWeekOpen(false);
        }}
        label="Plan meals from this cookbook"
      >
        <div className="published-planweek-modal">
          <p className="eyebrow">Meal plan</p>
          <h2>Plan a week from this cookbook.</h2>
          <p className="community-shelf-note">
            Choose the days and the meal. Recipes are added to your meal plan and saved to your kitchen if they are not
            there yet.{' '}
            {foodType || query.trim()
              ? `It uses your current filter (${[foodType, query.trim() ? `search “${query.trim()}”` : '']
                  .filter(Boolean)
                  .join(', ')}).`
              : 'It uses the whole cookbook.'}
          </p>
          <div className="published-plan-fields">
            <label>
              <span>Start day</span>
              <input
                type="date"
                className="input"
                value={planWeek.start}
                onChange={(event) => setPlanWeek((previous) => ({ ...previous, start: event.target.value }))}
              />
            </label>
            <label>
              <span>Meal</span>
              <select
                className="input select"
                value={planWeek.meal}
                onChange={(event) => setPlanWeek((previous) => ({ ...previous, meal: event.target.value }))}
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
            </label>
            <label>
              <span>Days</span>
              <input
                type="number"
                className="input"
                min="1"
                max="7"
                value={planWeek.days}
                onChange={(event) => setPlanWeek((previous) => ({ ...previous, days: event.target.value }))}
              />
            </label>
          </div>
          <div className="published-plan-options">
            <label className="published-plan-check">
              <input
                type="checkbox"
                checked={planWeek.shuffle}
                onChange={(event) => setPlanWeek((previous) => ({ ...previous, shuffle: event.target.checked }))}
              />
              Shuffle the picks
            </label>
            <label className="published-plan-check">
              <input
                type="checkbox"
                checked={planWeek.addToShopping}
                onChange={(event) => setPlanWeek((previous) => ({ ...previous, addToShopping: event.target.checked }))}
              />
              Also add the ingredients to my shopping list
            </label>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPlanWeekOpen(false)}
              disabled={planWeekBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handlePlanWeek}
              disabled={planWeekBusy || !planWeek.start}
            >
              {planWeekBusy ? (
                <LoaderCircle size={15} className="spin" aria-hidden="true" />
              ) : (
                <CalendarDays size={15} aria-hidden="true" />
              )}
              {planWeekBusy
                ? 'Adding to your plan…'
                : `Add ${Math.min(7, Math.max(1, Number(planWeek.days) || 5))} meals`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
