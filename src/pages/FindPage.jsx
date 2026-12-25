import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  Clock,
  Download,
  Eye,
  Globe,
  Info,
  LoaderCircle,
  Package,
  RotateCcw,
  Search,
  ShoppingBasket,
  Sparkles,
  Star,
  X
} from 'lucide-react';
import RecipeEditor from '../components/RecipeEditor.jsx';
import RecipePreviewModal from '../components/RecipePreviewModal.jsx';
import { api } from '../api.js';
import { findDuplicateRecipe } from '../lib/duplicates.js';
import {
  FIND_MEALS,
  FIND_DISH_TYPES,
  FIND_CUISINES,
  FIND_DIETS,
  FIND_METHODS,
  FIND_TIMES,
  FIND_OCCASIONS,
  FIND_SERVINGS,
  FIND_EFFORT,
  FIND_IDEAS,
  FIND_SITES
} from '../../shared/webSearchOptions.js';

const EMPTY_FORM = {
  q: '',
  meal: '',
  type: '',
  cuisine: '',
  diet: [],
  include: '',
  exclude: '',
  method: '',
  time: '',
  occasion: '',
  servings: '',
  effort: '',
  site: '',
  similar: ''
};

const valueSet = (list) => new Set(list.map((item) => String(item.value)));
const MEAL_VALUES = valueSet(FIND_MEALS);
const TYPE_VALUES = valueSet(FIND_DISH_TYPES);
const CUISINE_VALUES = valueSet(FIND_CUISINES);
const DIET_VALUES = valueSet(FIND_DIETS);
const METHOD_VALUES = valueSet(FIND_METHODS);
const TIME_VALUES = valueSet(FIND_TIMES);
const OCCASION_VALUES = valueSet(FIND_OCCASIONS);
const SERVINGS_VALUES = valueSet(FIND_SERVINGS);
const EFFORT_VALUES = valueSet(FIND_EFFORT);

function splitList(value) {
  const seen = new Set();
  const items = [];
  for (const part of String(value || '').split(/[,;\n]+/)) {
    const term = part.replace(/\s+/g, ' ').trim();
    const key = term.toLowerCase();
    if (!term || seen.has(key)) continue;
    seen.add(key);
    items.push(term);
  }
  return items;
}

function listForInput(raw) {
  return splitList(raw).join(', ');
}

function formFromParams(params) {
  const single = (key, allowed) => {
    const value = params.get(key) || '';
    return !allowed || allowed.has(value) ? value : '';
  };
  const diet = [...new Set(
    (params.get('diet') || '')
      .split(',')
      .map((value) => value.trim())
      .filter((value) => DIET_VALUES.has(value))
  )];
  return {
    q: params.get('q') || '',
    meal: single('meal', MEAL_VALUES),
    type: single('type', TYPE_VALUES),
    cuisine: single('cuisine', CUISINE_VALUES),
    diet,
    include: listForInput(params.get('include') || ''),
    exclude: listForInput(params.get('exclude') || ''),
    method: single('method', METHOD_VALUES),
    time: single('time', TIME_VALUES),
    occasion: single('occasion', OCCASION_VALUES),
    servings: single('servings', SERVINGS_VALUES),
    effort: single('effort', EFFORT_VALUES),
    site: params.get('site') || '',
    similar: params.get('similar') || ''
  };
}

function paramsFromForm(form) {
  const params = new URLSearchParams();
  const add = (key, value) => {
    const text = String(value ?? '').trim();
    if (text) params.set(key, text);
  };
  add('q', form.q.replace(/\s+/g, ' '));
  add('meal', form.meal);
  add('type', form.type);
  add('cuisine', form.cuisine);
  add('diet', form.diet.join(','));
  add('include', splitList(form.include).join(','));
  add('exclude', splitList(form.exclude).join(','));
  add('method', form.method);
  add('time', form.time);
  add('occasion', form.occasion);
  add('servings', form.servings);
  add('effort', form.effort);
  add('site', form.site.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0].trim());
  add('similar', form.similar);
  return params;
}

function countChoices(form) {
  let count = 0;
  if (form.q.trim()) count += 1;
  if (form.meal) count += 1;
  if (form.type) count += 1;
  if (form.cuisine) count += 1;
  if (form.diet.length) count += 1;
  if (splitList(form.include).length) count += 1;
  if (splitList(form.exclude).length) count += 1;
  if (form.method) count += 1;
  if (form.time) count += 1;
  if (form.occasion) count += 1;
  if (form.servings) count += 1;
  if (form.effort) count += 1;
  if (form.site.trim()) count += 1;
  if (form.similar) count += 1;
  return count;
}

const SEARCH_WAYS = [
  ['By name or dish', 'Type “chicken curry”, “lasagne” or “birthday cake”.'],
  ['By meal or course', 'Breakfast, lunch, dinner, dessert, snack or drink.'],
  ['By ingredients you have', 'Type them, or pull in your shopping list or pantry.'],
  ['By ingredients to avoid', 'Leave out nuts, mushrooms, cream or anything else.'],
  ['By dish type', 'Soup, pasta, curry, tacos, cake, smoothies and more.'],
  ['By cuisine', 'Italian, Thai, Mexican, Indian, Lebanese and others.'],
  ['By diet or nutrition', 'Vegan, gluten-free, high protein, low carb and more.'],
  ['By cooking method', 'One pan, sheet pan, slow cooker, air fryer, no cook.'],
  ['By time or effort', '20 minutes or less, easy, or a weekend project.'],
  ['By occasion or servings', 'Weeknight, brunch, meal prep, for two or a crowd.'],
  ['From one website', 'Type a website name or address, like “allrecipes” or “thecookierookie.com”. We list the recipes from that site. Or tap a recipe website below the search box.'],
  ['More like a saved recipe', 'Pick one from your kitchen to find close matches.']
];

export default function FindPage() {
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const [form, setForm] = useState(() => formFromParams(searchParams));
  const [formError, setFormError] = useState('');
  const [response, setResponse] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState('');
  const [nonce, setNonce] = useState(0);
  const queryRef = useRef(queryString);
  queryRef.current = queryString;
  const [imported, setImported] = useState(null);
  const [importingUrl, setImportingUrl] = useState('');
  const [importError, setImportError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewSaving, setPreviewSaving] = useState(false);
  const [siteBusy, setSiteBusy] = useState(false);
  const [seenBusy, setSeenBusy] = useState(false);

  const favoriteSites = data.favoriteSites || [];
  const favoriteSiteSaved = Boolean(response?.site && favoriteSites.some((item) => item.site === response.site));
  const openShopping = (data.shopping || []).filter((item) => !item.checked);
  const pantry = data.pantry || [];
  const hasSearch = Boolean(queryString);

  useEffect(() => {
    setForm(formFromParams(new URLSearchParams(queryString)));
  }, [queryString]);

  useEffect(() => {
    setImported(null);
    setImportError(null);
    setPreview(null);
    setMoreLoading(false);
    setMoreError('');
    if (!queryString) {
      setResponse(null);
      setSearchLoading(false);
      setSearchError('');
      return undefined;
    }
    let ignore = false;
    setSearchLoading(true);
    setSearchError('');
    setResponse(null);
    api
      .findWeb(queryString)
      .then((result) => {
        if (!ignore) setResponse(result);
      })
      .catch((error) => {
        if (!ignore) {
          setSearchError(error.message || 'Web search did not work just now. Please try again.');
          setResponse(null);
        }
      })
      .finally(() => {
        if (!ignore) setSearchLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [queryString, nonce]);

  const setField = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFormError('');
  };

  const toggleDiet = (value) => {
    setForm((previous) => ({
      ...previous,
      diet: previous.diet.includes(value) ? previous.diet.filter((item) => item !== value) : [...previous.diet, value]
    }));
    setFormError('');
  };

  const runForm = (nextForm) => {
    const params = paramsFromForm(nextForm);
    if (![...params.keys()].length) {
      setFormError('Add a dish name, an ingredient, or pick a choice first. You can also tap a quick idea.');
      return;
    }
    if (nextForm.similar && !data.recipes.some((recipe) => recipe.id === nextForm.similar)) {
      setFormError('That saved recipe is not in your kitchen any more. Pick another one, or clear “More like a saved recipe”.');
      return;
    }
    setFormError('');
    const nextString = params.toString();
    if (nextString === queryString) setNonce((value) => value + 1);
    else setSearchParams(params);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (searchLoading) return;
    runForm(form);
  };

  const clearForm = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setImportError(null);
    if (queryString) setSearchParams(new URLSearchParams());
    else {
      setResponse(null);
      setSearchError('');
    }
  };

  const addNamesToInclude = (names, label) => {
    const MAX_INCLUDE = 8;
    const existing = splitList(form.include);
    const seen = new Set(existing.map((item) => item.toLowerCase()));
    const added = [];
    let clipped = false;
    for (const raw of names) {
      const name = String(raw || '').replace(/\s+/g, ' ').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      if (existing.length + added.length >= MAX_INCLUDE) {
        clipped = true;
        break;
      }
      seen.add(key);
      added.push(name);
    }
    if (!added.length) {
      notify(
        clipped
          ? 'The web search uses up to 8 ingredients at a time.'
          : `All ${label} items are already in the ingredients list.`
      );
      return;
    }
    setField('include', [...existing, ...added].join(', '));
    if (clipped) notify('The web search uses up to 8 ingredients at a time.');
  };

  const applyIdea = (idea) => {
    if (searchLoading) return;
    const next = { ...EMPTY_FORM, ...(idea.params || {}) };
    next.diet = [...(next.diet || [])];
    if (idea.fillFromPantry) {
      const names = pantry.map((item) => item.name).filter(Boolean);
      if (!names.length) return;
      next.include = names.slice(0, 8).join(', ');
      if (names.length > 8) notify('Added the first 8 pantry items to the ingredients list.');
    }
    if (idea.fillFromShopping) {
      const names = openShopping.map((item) => item.name).filter(Boolean);
      if (!names.length) return;
      next.include = names.slice(0, 8).join(', ');
      if (names.length > 8) notify('Added the first 8 open shopping items to the ingredients list.');
    }
    setForm(next);
    runForm(next);
  };

  const browseSite = (site) => {
    if (searchLoading) return;
    const next = { ...EMPTY_FORM, site: site.value };
    setForm(next);
    runForm(next);
  };

  const loadMore = async () => {
    if (!response || moreLoading || !response.hasMore) return;
    const requested = queryString;
    const nextPage = (response.page || 1) + 1;
    const params = new URLSearchParams(queryString);
    params.set('page', String(nextPage));
    setMoreLoading(true);
    setMoreError('');
    try {
      const result = await api.findWeb(params.toString());
      if (queryRef.current !== requested) return;
      setResponse((previous) => {
        if (!previous) return result;
        const seen = new Set(previous.results.map((item) => item.url));
        const extra = result.results.filter((item) => !seen.has(item.url));
        return { ...result, results: [...previous.results, ...extra], page: result.page || nextPage };
      });
    } catch (error) {
      if (queryRef.current === requested) {
        setMoreError(error.message || 'We could not load more recipes just now. Please try again.');
      }
    } finally {
      if (queryRef.current === requested) setMoreLoading(false);
    }
  };

  const toggleFavoriteSite = async (site) => {
    if (siteBusy || !site) return;
    setSiteBusy(true);
    try {
      if (favoriteSites.some((item) => item.site === site)) {
        await api.removeFavoriteSite(site);
        notify(`Removed ${site} from your sites.`);
      } else {
        await api.addFavoriteSite(site);
        notify(`Saved ${site} to your sites. Next time, you will see new recipes from it.`);
      }
      await refresh();
      setNonce((value) => value + 1);
    } catch (error) {
      notify(error.message || 'Could not update your saved sites just now.', 'error');
    } finally {
      setSiteBusy(false);
    }
  };

  const markSiteSeen = async (site) => {
    if (seenBusy || !site) return;
    setSeenBusy(true);
    try {
      await api.markSiteVisited(site);
      await refresh();
      setNonce((value) => value + 1);
      notify(`${site} marked as seen.`);
    } catch (error) {
      notify(error.message || 'Could not mark the site as seen.', 'error');
    } finally {
      setSeenBusy(false);
    }
  };

  const handleImport = async (item) => {
    if (importingUrl) return;
    setImportingUrl(item.url);
    setImportError(null);
    try {
      const result = await api.importUrl(item.url);
      setImported({ result, item });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const message = error.message || 'We could not read that recipe. Open the page or use the Import page instead.';
      setImportError({
        url: item.url,
        message,
        blocked: /blocked|bookmarklet|HTTP 4\d\d/i.test(message)
      });
    } finally {
      setImportingUrl('');
    }
  };

  const openPreview = async (item) => {
    setPreview({ item, loading: true, error: '', recipe: null, notice: '', pastedText: '' });
    try {
      const result = await api.importUrl(item.url);
      setPreview((previous) =>
        previous && previous.item.url === item.url
          ? { ...previous, loading: false, recipe: result.draft, notice: result.notice || '' }
          : previous
      );
    } catch (error) {
      setPreview((previous) =>
        previous && previous.item.url === item.url
          ? {
              ...previous,
              loading: false,
              error: error.message || 'We could not read that recipe. Open the page or paste its text instead.'
            }
          : previous
      );
    }
  };

  const retryPreview = async () => {
    if (!preview?.item) return;
    const { item } = preview;
    setPreview((previous) => ({ ...previous, loading: true, error: '' }));
    try {
      const result = await api.importUrl(item.url);
      setPreview((previous) =>
        previous && previous.item.url === item.url
          ? { ...previous, loading: false, recipe: result.draft, notice: result.notice || '' }
          : previous
      );
    } catch (error) {
      setPreview((previous) =>
        previous && previous.item.url === item.url
          ? { ...previous, loading: false, error: error.message || 'We could not read that recipe.' }
          : previous
      );
    }
  };

  const handlePreviewPaste = async (text) => {
    if (!preview?.item) return;
    const { item } = preview;
    const response = await api.importPaste(text, item.url);
    setPreview((previous) =>
      previous && previous.item.url === item.url
        ? {
            ...previous,
            error: '',
            recipe: response.draft,
            notice: response.notice || 'Recipe read from your pasted text. Check it before saving.',
            pastedText: text
          }
        : previous
    );
  };

  const savePreview = async () => {
    if (!preview?.recipe || previewSaving) return;
    setPreviewSaving(true);
    try {
      const { recipe } = await api.createRecipe(preview.recipe);
      await refresh();
      notify('Recipe saved to your kitchen.');
      setPreview(null);
      navigate(`/recipes/${recipe.id}`);
    } catch (error) {
      notify(error.message || 'Could not save that recipe to your kitchen.', 'error');
    } finally {
      setPreviewSaving(false);
    }
  };

  const handleSave = async (payload, cookbookIds) => {
    const { recipe } = await api.createRecipe(payload);
    if (cookbookIds.length > 0) {
      await Promise.all(cookbookIds.map((cookbookId) => api.addRecipeToCookbook(cookbookId, recipe.id)));
      await refresh();
      notify(`Saved to your kitchen and ${cookbookIds.length} ${cookbookIds.length === 1 ? 'cookbook' : 'cookbooks'}.`);
    } else {
      await refresh();
      notify('Recipe saved to your kitchen.');
    }
    navigate(`/recipes/${recipe.id}`);
  };

  if (imported) {
    const duplicate = findDuplicateRecipe(data.recipes, imported.result.draft);
    return (
      <div className="page find-page">
        <div className="detail-topbar">
          <button type="button" className="back-link" onClick={() => setImported(null)}>
            <ChevronLeft size={17} aria-hidden="true" />
            Back to web results
          </button>
        </div>
        <div className="import-ready-banner" role="status">
          <span className="import-ready-icon" aria-hidden="true">
            <Check size={20} />
          </span>
          <div>
            <strong>Recipe ready to review</strong>
            <p>{imported.result.notice || 'Check the recipe details below and fix anything that looks wrong before saving.'}</p>
          </div>
        </div>
        {duplicate ? (
          <div className="import-ready-banner import-duplicate-banner" role="status">
            <span className="import-ready-icon" aria-hidden="true">
              <Info size={20} />
            </span>
            <div>
              <strong>You already saved this recipe: {duplicate.title}</strong>
              <p>Open your saved copy. You can still save another copy below if you want a changed version.</p>
              <Link className="btn btn-soft btn-sm" to={`/recipes/${duplicate.id}`}>Open saved recipe</Link>
            </div>
          </div>
        ) : null}
        <RecipeEditor
          key={imported.result.draft.sourceUrl || imported.result.draft.title}
          initial={imported.result.draft}
          mode="create"
          submitLabel="Save recipe"
          cookbooks={data.cookbooks}
          settings={data.settings}
          showCookbooks
          onSave={handleSave}
          onCancel={() => setImported(null)}
        />
      </div>
    );
  }

  const activeChoices = countChoices(form);
  const availableIdeas = FIND_IDEAS.filter((idea) =>
    idea.fillFromPantry ? pantry.length > 0 : idea.fillFromShopping ? openShopping.length > 0 : true
  );
  const similarMissing = form.similar && !data.recipes.some((recipe) => recipe.id === form.similar);

  return (
    <div className="page find-page">
      <header className="page-heading discover-heading find-heading">
        <div>
          <p className="eyebrow">Find recipes on the web</p>
          <h1>
            Search the web. <em>Cook it at home.</em>
          </h1>
          <p className="lede">
            Ask for a dish, a course, ingredients you have, a cuisine, a diet, a method or a site. We search the web, then you can import any result to your kitchen.
          </p>
        </div>
        <span className="discover-head-art" aria-hidden="true">
          <Globe size={22} />
        </span>
      </header>

      <form className="find-builder" onSubmit={handleSubmit} noValidate>
        <div className="discover-search-row find-search-row">
          <label className="discover-search">
            <Search size={21} aria-hidden="true" />
            <span className="sr-only">Dish name or search words</span>
            <input
              value={form.q}
              onChange={(event) => setField('q', event.target.value)}
              placeholder="Try “chicken curry”, “allrecipes” or “lasagne”…"
              maxLength={120}
              autoComplete="off"
            />
            {form.q ? (
              <button type="button" onClick={() => setField('q', '')} aria-label="Clear search words">
                <X size={18} aria-hidden="true" />
              </button>
            ) : null}
          </label>
          <button type="submit" className="btn btn-primary find-submit" disabled={searchLoading}>
            {searchLoading ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Globe size={17} aria-hidden="true" />}
            {searchLoading ? 'Searching…' : 'Find recipes'}
          </button>
        </div>

        <div className="find-ideas" role="group" aria-label="Quick search ideas">
          <span className="find-ideas-label">
            <Sparkles size={14} aria-hidden="true" />
            Quick ideas
          </span>
          {availableIdeas.map((idea) => (
            <button
              key={idea.id}
              type="button"
              className="filter-pill find-idea"
              onClick={() => applyIdea(idea)}
              disabled={searchLoading}
            >
              {idea.label}
            </button>
          ))}
        </div>

        {favoriteSites.length > 0 ? (
          <div className="find-ideas find-sites find-my-sites" role="group" aria-label="Your saved websites">
            <span className="find-ideas-label">
              <Star size={14} aria-hidden="true" />
              My sites
            </span>
            {favoriteSites.map((item) => (
              <button
                key={item.site}
                type="button"
                className={`filter-pill find-idea ${form.site === item.site ? 'is-active' : ''}`}
                onClick={() => browseSite({ value: item.site })}
                disabled={searchLoading}
              >
                {item.site}
              </button>
            ))}
          </div>
        ) : null}

        <div className="find-ideas find-sites" role="group" aria-label="Recipe websites">
          <span className="find-ideas-label">
            <Globe size={14} aria-hidden="true" />
            Recipe websites
          </span>
          {FIND_SITES.map((site) => (
            <button
              key={site.value}
              type="button"
              className={`filter-pill find-idea ${form.site === site.value ? 'is-active' : ''}`}
              onClick={() => browseSite(site)}
              disabled={searchLoading}
            >
              {site.label}
            </button>
          ))}
        </div>

        <div className="find-filters">
          <div className="find-block">
            <h3>Meal or course</h3>
            <div className="find-chips" role="group" aria-label="Meal or course">
              <button
                type="button"
                className={`filter-pill ${form.meal === '' ? 'is-active' : ''}`}
                aria-pressed={form.meal === ''}
                onClick={() => setField('meal', '')}
              >
                Any meal
              </button>
              {FIND_MEALS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`filter-pill ${form.meal === item.value ? 'is-active' : ''}`}
                  aria-pressed={form.meal === item.value}
                  onClick={() => setField('meal', form.meal === item.value ? '' : item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="find-grid">
            <label className="field">
              <span className="field-label">Dish type</span>
              <select className="input select" value={form.type} onChange={(event) => setField('type', event.target.value)}>
                <option value="">Any dish type</option>
                {FIND_DISH_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Cuisine</span>
              <select className="input select" value={form.cuisine} onChange={(event) => setField('cuisine', event.target.value)}>
                <option value="">Any cuisine</option>
                {FIND_CUISINES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Total time</span>
              <select className="input select" value={form.time} onChange={(event) => setField('time', event.target.value)}>
                <option value="">Any time</option>
                {FIND_TIMES.map((item) => (
                  <option key={item.value} value={String(item.value)}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Cooking method</span>
              <select className="input select" value={form.method} onChange={(event) => setField('method', event.target.value)}>
                <option value="">Any method</option>
                {FIND_METHODS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Occasion</span>
              <select className="input select" value={form.occasion} onChange={(event) => setField('occasion', event.target.value)}>
                <option value="">Any occasion</option>
                {FIND_OCCASIONS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Servings</span>
              <select className="input select" value={form.servings} onChange={(event) => setField('servings', event.target.value)}>
                <option value="">Any servings</option>
                {FIND_SERVINGS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Effort</span>
              <select className="input select" value={form.effort} onChange={(event) => setField('effort', event.target.value)}>
                <option value="">Any effort</option>
                {FIND_EFFORT.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Only from a site <em>optional</em></span>
              <input
                className="input"
                value={form.site}
                onChange={(event) => setField('site', event.target.value)}
                placeholder="Allrecipes or bbcgoodfood.com"
                autoComplete="off"
                spellCheck={false}
                maxLength={120}
              />
            </label>
            <label className="field">
              <span className="field-label">More like a saved recipe <em>optional</em></span>
              <select className="input select" value={form.similar} onChange={(event) => setField('similar', event.target.value)}>
                <option value="">{data.recipes.length ? 'Any saved recipe' : 'No saved recipes yet'}</option>
                {similarMissing ? <option value={form.similar}>Saved recipe (not found)</option> : null}
                {data.recipes.map((recipe) => (
                  <option key={recipe.id} value={recipe.id}>{recipe.title}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="find-block">
            <h3>Diet &amp; nutrition</h3>
            <div className="find-chips" role="group" aria-label="Diet and nutrition">
              {FIND_DIETS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`filter-pill ${form.diet.includes(item.value) ? 'is-active' : ''}`}
                  aria-pressed={form.diet.includes(item.value)}
                  onClick={() => toggleDiet(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="find-grid find-grid-two">
            <div className="field">
              <label className="field-label" htmlFor="find-include">Ingredients to include</label>
              <input
                id="find-include"
                className="input"
                value={form.include}
                onChange={(event) => setField('include', event.target.value)}
                placeholder="chicken, garlic, lemon"
                autoComplete="off"
                maxLength={260}
              />
              <span className="field-hint">
                Separate with commas, up to 8. We add these words to the search and mark results that mention them.
              </span>
              {openShopping.length > 0 || pantry.length > 0 ? (
                <div className="find-pantry-buttons">
                  {openShopping.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => addNamesToInclude(openShopping.map((item) => item.name), 'shopping list')}
                    >
                      <ShoppingBasket size={14} aria-hidden="true" />
                      Add shopping list ({openShopping.length})
                    </button>
                  ) : null}
                  {pantry.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => addNamesToInclude(pantry.map((item) => item.name), 'pantry')}
                    >
                      <Package size={14} aria-hidden="true" />
                      Add pantry ({pantry.length})
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            <label className="field">
              <span className="field-label">Ingredients to avoid</span>
              <input
                className="input"
                value={form.exclude}
                onChange={(event) => setField('exclude', event.target.value)}
                placeholder="peanuts, mushrooms, cream"
                autoComplete="off"
                maxLength={260}
              />
              <span className="field-hint">
                Separate with commas, up to 8. We ask the search engine to leave them out and hide results that name them.
              </span>
            </label>
          </div>
        </div>

        {formError ? <p className="form-error find-form-error" role="alert">{formError}</p> : null}

        <div className="find-builder-foot">
          <span className="find-active-summary">
            {activeChoices > 0
              ? `${activeChoices} ${activeChoices === 1 ? 'choice' : 'choices'} set. Combine as many as you like.`
              : 'Start with a name, or combine any choices. All fields are optional.'}
          </span>
          <div className="find-foot-actions">
            {activeChoices > 0 || hasSearch ? (
              <button type="button" className="text-action" onClick={clearForm}>
                <X size={14} aria-hidden="true" />
                Clear choices
              </button>
            ) : null}
            <button type="submit" className="btn btn-primary" disabled={searchLoading}>
              {searchLoading ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
              {searchLoading ? 'Searching…' : 'Find recipes'}
            </button>
          </div>
        </div>
      </form>

      {!hasSearch ? (
        <section className="find-intro" aria-label="Ways to search the web">
          <h2>Ways to search</h2>
          <p>Pick one way or mix several. The search line above the results shows exactly what we asked the web.</p>
          <ul className="find-ways">
            {SEARCH_WAYS.map(([title, text]) => (
              <li key={title}>
                <Check size={15} aria-hidden="true" />
                <span><strong>{title}</strong>{text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="find-results" aria-label="Web recipe results">
          {searchLoading ? (
            <div className="find-loading" role="status">
              <p className="find-loading-note">Searching the web for recipes…</p>
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="find-skeleton" aria-hidden="true" />
              ))}
            </div>
          ) : null}

          {!searchLoading && searchError ? (
            <div className="find-error" role="alert">
              <h3>We could not search the web just now.</h3>
              <p>{searchError}</p>
              <div className="find-error-actions">
                <button type="button" className="btn btn-primary" onClick={() => setNonce((value) => value + 1)}>
                  <RotateCcw size={15} aria-hidden="true" />
                  Try again
                </button>
                <button type="button" className="btn btn-soft" onClick={clearForm}>Clear choices</button>
                <Link to="/import" className="text-action">Paste a recipe link instead</Link>
              </div>
            </div>
          ) : null}

          {!searchLoading && !searchError && response ? (
            <>
              <div className="find-results-head">
                <div>
                  <h2>
                    {response.total === 0
                      ? 'No recipes found'
                      : `${response.total.toLocaleString()} ${response.total === 1 ? 'recipe' : 'recipes'} ${response.source === 'sitemap' ? `from ${response.site}` : 'from the web'}`}
                  </h2>
                  {response.source === 'sitemap' ? (
                    <p className="find-query-line">
                      Site list: <code>{response.site}</code>
                    </p>
                  ) : (
                    <p className="find-query-line">
                      Search used: <code>{response.query}</code>
                    </p>
                  )}
                  <p className="find-provider-note">
                    {response.source === 'sitemap'
                      ? `List source: the website's public sitemap (the page list it gives search engines).${response.filters?.length ? ` Choices filter recipe names on the list: ${response.filters.join(', ')}.` : ''} Check each recipe before you save it.`
                      : `Search source: ${response.provider}.${response.site ? ` Showing recipes from ${response.site}.` : ''} Web results change often. Check each recipe before you save it.`}
                    {response.similarTo ? ` Looking for recipes like “${response.similarTo.title}”.` : ''}
                  </p>
                </div>
                <div className="find-results-actions">
                  {response.source === 'sitemap' ? (
                    <button
                      type="button"
                      className={`btn btn-soft btn-sm ${favoriteSiteSaved ? 'is-active' : ''}`}
                      onClick={() => toggleFavoriteSite(response.site)}
                      disabled={siteBusy}
                      aria-pressed={favoriteSiteSaved}
                    >
                      <Star size={14} aria-hidden="true" fill={favoriteSiteSaved ? 'currentColor' : 'none'} />
                      {siteBusy ? 'Saving…' : favoriteSiteSaved ? 'Saved site' : 'Save site'}
                    </button>
                  ) : null}
                  <button type="button" className="text-action" onClick={clearForm}>
                    <X size={14} aria-hidden="true" />
                    Clear choices
                  </button>
                </div>
              </div>

              {response.source === 'sitemap' && response.favoriteSite && response.newCount > 0 ? (
                <div className="find-new-banner" role="status">
                  <Star size={15} aria-hidden="true" />
                  <div>
                    <strong>
                      {response.newCount.toLocaleString()} new {response.newCount === 1 ? 'recipe' : 'recipes'} from {response.site} since your last visit.
                    </strong>
                    <span>New ones have a “New” tag.</span>
                  </div>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => markSiteSeen(response.site)} disabled={seenBusy}>
                    <Check size={14} aria-hidden="true" />
                    {seenBusy ? 'Saving…' : 'Mark as seen'}
                  </button>
                </div>
              ) : null}

              {response.results.length === 0 ? (
                <div className="find-empty">
                  <h3>No web results matched those choices.</h3>
                  <p>Try a shorter dish name, remove an ingredient, or clear a filter. Search engines also miss some words. A name alone often works best.</p>
                  <div className="find-error-actions">
                    <button type="button" className="btn btn-primary" onClick={clearForm}>Clear choices</button>
                    <span className="field-hint">Or pick a quick idea at the top of the form.</span>
                  </div>
                </div>
              ) : (
                <ol className="find-list">
                  {response.results.map((item, index) => {
                    const busy = importingUrl === item.url;
                    const failed = importError?.url === item.url;
                    return (
                      <li key={item.url} className={`find-result ${busy ? 'is-busy' : ''}`}>
                        <span className="find-result-rank" aria-hidden="true">{index + 1}</span>
                        <div className="find-result-main">
                          <div className="find-result-source">
                            <span className="find-domain-mark" aria-hidden="true">{item.domain.charAt(0).toUpperCase()}</span>
                            <span className="find-domain">{item.domain}</span>
                            {item.savedRecipeId ? (
                              <span className="find-saved-pill">
                                <Check size={12} aria-hidden="true" />
                                In your kitchen
                              </span>
                            ) : null}
                            {item.isNew ? (
                              <span className="find-new-pill">
                                <Sparkles size={12} aria-hidden="true" />
                                New
                              </span>
                            ) : null}
                          </div>
                          <h3 className="find-result-title">
                            <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
                          </h3>
                          <p className="find-result-snippet">
                            {item.snippet || (response.source === 'sitemap'
                              ? 'No summary yet. Import the recipe to read the ingredients and steps.'
                              : 'The search engine did not show a summary. Import the recipe to see its details.')}
                          </p>
                          {item.matchedIngredients.length > 0 || item.timeHint ? (
                            <div className="find-result-tags">
                              {item.matchedIngredients.slice(0, 5).map((name) => (
                                <span key={name} className="find-match-pill">Uses {name}</span>
                              ))}
                              {item.matchedIngredients.length > 5 ? (
                                <span className="find-match-pill">+{item.matchedIngredients.length - 5} more</span>
                              ) : null}
                              {item.timeHint ? (
                                <span className="find-time-pill" title="Time mentioned in the search result">
                                  <Clock size={12} aria-hidden="true" />
                                  {item.timeHint}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                          {failed ? (
                            <div className="find-import-error" role="alert">
                              <strong>We could not import that page.</strong>
                              <span>{importError.message}</span>
                              <div className="find-import-error-actions">
                                <Link className="btn btn-soft btn-sm" to={`/import?url=${encodeURIComponent(item.url)}`}>
                                  Open in Import page
                                </Link>
                                {importError.blocked ? (
                                  <span className="field-hint">
                                    The Import page has a browser bookmarklet and a Paste text tab for sites that block reading.
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </div>
                        <div className="find-result-actions">
                          {item.savedRecipeId ? (
                            <Link className="btn btn-soft btn-sm" to={`/recipes/${item.savedRecipeId}`}>Open saved recipe</Link>
                          ) : (
                            <>
                            <button
                              type="button"
                              className="btn btn-soft btn-sm"
                              onClick={() => openPreview(item)}
                              disabled={Boolean(importingUrl)}
                            >
                              <Eye size={15} aria-hidden="true" />
                              Look first
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleImport(item)}
                              disabled={Boolean(importingUrl)}
                            >
                              {busy ? (
                                <>
                                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                                  Reading…
                                </>
                              ) : (
                                <>
                                  <Download size={15} aria-hidden="true" />
                                  Import recipe
                                </>
                              )}
                            </button>
                            </>
                          )}
                          <a
                            className="btn btn-soft btn-sm"
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open page
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {response.hasMore ? (
                <div className="find-more">
                  <span className="field-hint">
                    Showing {response.results.length.toLocaleString()} of {response.total.toLocaleString()} recipes.
                  </span>
                  <button type="button" className="btn btn-soft" onClick={loadMore} disabled={moreLoading}>
                    {moreLoading ? (
                      <>
                        <LoaderCircle size={15} className="spin" aria-hidden="true" />
                        Loading…
                      </>
                    ) : (
                      'Show more recipes'
                    )}
                  </button>
                  {moreError ? (
                    <p className="find-more-error" role="alert">
                      {moreError}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="find-foot-note">
                <Info size={15} aria-hidden="true" />
                <span>
                  Import reads the page and makes a draft. Nothing is saved until you press “Save recipe”. Some sites block automatic reading; if that happens, use the bookmarklet or paste the text on the <Link to="/import">Import page</Link>.
                </span>
              </div>
            </>
          ) : null}
        </section>
      )}

      <RecipePreviewModal
        open={Boolean(preview)}
        onClose={() => {
          if (!previewSaving) setPreview(null);
        }}
        accent="#3f6b55"
        eyebrow={preview ? `From ${preview.item.domain}` : 'Web recipe'}
        title={preview?.item?.title || ''}
        loading={Boolean(preview?.loading)}
        loadingText={preview ? `Reading ${preview.item.title}…` : 'Reading the recipe…'}
        error={preview?.error || ''}
        recipe={preview?.recipe || null}
        notice={preview?.notice || ''}
        originalUrl={preview?.item?.url || ''}
        saving={previewSaving}
        onSave={savePreview}
        onRetry={retryPreview}
        onUsePaste={handlePreviewPaste}
      />
    </div>
  );
}
