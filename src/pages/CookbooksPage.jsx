import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  CircleAlert,
  Download,
  Globe,
  LoaderCircle,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users
} from 'lucide-react';
import CookbookCard, { CookbookCover } from '../components/CookbookCard.jsx';
import CookbookModal from '../components/CookbookModal.jsx';
import PublishedRecipeCard from '../components/PublishedRecipeCard.jsx';
import RecipePreviewModal from '../components/RecipePreviewModal.jsx';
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

function followsMap(list) {
  const map = {};
  for (const item of Array.isArray(list) ? list : []) map[item.id] = item;
  return map;
}

const EMPTY_SEARCH = { loading: false, error: '', results: [], total: 0, shown: 0, scanned: 0, totalCookbooks: 0, failed: [] };

function formatHealthTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function CookbooksPage() {
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [community, setCommunity] = useState({ loading: true, error: '', cookbooks: [] });
  const [published, setPublished] = useState({ loading: true, error: '', cookbooks: [] });
  const [publishedTags, setPublishedTags] = useState([]);
  const [healthSnapshot, setHealthSnapshot] = useState(null);
  const [follows, setFollows] = useState({});
  const [showAllPublished, setShowAllPublished] = useState(false);
  const [addingId, setAddingId] = useState('');
  const [addingPublishedId, setAddingPublishedId] = useState('');
  const [followBusyId, setFollowBusyId] = useState('');
  const [pubQuery, setPubQuery] = useState('');
  const [pubTag, setPubTag] = useState('');
  const [pubHideSaved, setPubHideSaved] = useState(false);
  const [pubSearch, setPubSearch] = useState(EMPTY_SEARCH);
  const [pubPreview, setPubPreview] = useState(null);
  const [savingPreview, setSavingPreview] = useState(false);
  const [previewActionBusy, setPreviewActionBusy] = useState('');

  useEffect(() => {
    let active = true;
    api
      .communityCookbooks()
      .then((response) => {
        if (active) setCommunity({ loading: false, error: '', cookbooks: response.cookbooks || [] });
      })
      .catch((error) => {
        if (active) {
          setCommunity({
            loading: false,
            error: error.message || 'Could not load cookbooks from other people just now.',
            cookbooks: []
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    api
      .publishedCookbooks()
      .then((response) => {
        if (active) {
          setPublished({ loading: false, error: '', cookbooks: response.cookbooks || [] });
          setPublishedTags(response.tags || []);
          setHealthSnapshot(response.healthSnapshot || null);
        }
      })
      .catch((error) => {
        if (active) {
          setPublished({
            loading: false,
            error: error.message || 'Could not load published cookbooks just now.',
            cookbooks: []
          });
        }
      });
    api
      .publishedFollows()
      .then((response) => {
        if (active) setFollows(followsMap(response.follows));
      })
      .catch(() => {
        // Follow counts are extra. The cookbook list still works without them.
      });
    return () => {
      active = false;
    };
  }, []);

  const savedByUrl = useMemo(() => {
    const map = new Map();
    for (const recipe of data.recipes) {
      if (!recipe.readOnly && recipe.sourceUrl) map.set(urlKey(recipe.sourceUrl), recipe);
    }
    return map;
  }, [data.recipes]);

  const trimmedPubQuery = pubQuery.trim();
  const searchingPublished = Boolean(trimmedPubQuery || pubHideSaved);

  useEffect(() => {
    if (!searchingPublished) {
      setPubSearch(EMPTY_SEARCH);
      return undefined;
    }
    let active = true;
    setPubSearch((previous) => ({ ...previous, loading: true, error: '' }));
    const timer = window.setTimeout(() => {
      api
        .searchPublished({ q: trimmedPubQuery, tag: pubTag, hideSaved: pubHideSaved })
        .then((response) => {
          if (!active) return;
          setPubSearch({
            loading: false,
            error: '',
            results: response.results || [],
            total: response.total || 0,
            shown: response.shown || 0,
            scanned: response.scanned || 0,
            totalCookbooks: response.totalCookbooks || 0,
            failed: response.failed || []
          });
        })
        .catch((error) => {
          if (active) {
            setPubSearch({ ...EMPTY_SEARCH, error: error.message || 'Could not search the cookbooks just now.' });
          }
        });
    }, 320);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchingPublished, trimmedPubQuery, pubTag, pubHideSaved]);

  const handleCreate = async (payload) => {
    const { cookbook } = await api.createCookbook(payload);
    await refresh();
    notify(`“${cookbook.title}” is on your shelf.`);
    setModalOpen(false);
    navigate(`/cookbooks/${cookbook.id}`);
  };

  const ownCopyFor = (item) =>
    data.cookbooks.find(
      (cookbook) =>
        cookbook.copiedFrom &&
        cookbook.copiedFrom.cookbookId === item.id &&
        cookbook.copiedFrom.ownerName === item.ownerName
    );

  const ownPublishedCopyFor = (item) =>
    data.cookbooks.find((cookbook) => cookbook.publishedSource?.cookbookId === item.id);

  const handleAddCommunity = async (item) => {
    if (addingId) return;
    setAddingId(item.id);
    try {
      const { cookbook } = await api.addCommunityCookbook(item.id);
      await refresh();
      notify(`“${item.title}” from ${item.ownerName} is now on your shelf. Save any recipe you like from it.`);
      navigate(`/cookbooks/${cookbook.id}`);
    } catch (error) {
      notify(error.message || 'Could not add that cookbook to your shelf.', 'error');
      setAddingId('');
    }
  };

  const handleAddPublished = async (item) => {
    if (addingPublishedId) return;
    setAddingPublishedId(item.id);
    try {
      const { cookbook, existing } = await api.addPublishedCookbook(item.id);
      await refresh();
      notify(
        existing
          ? `“${cookbook.title}” is already on your shelf. Opening your copy.`
          : `“${cookbook.title}” is on your shelf. Save recipes from it as you like them.`
      );
      navigate(`/cookbooks/${cookbook.id}`);
    } catch (error) {
      notify(error.message || 'Could not add that cookbook to your shelf.', 'error');
      setAddingPublishedId('');
    }
  };

  const handleFollowPublished = async (item) => {
    if (followBusyId) return;
    setFollowBusyId(item.id);
    try {
      const followedNow = Boolean(follows[item.id] || item.followed);
      const response = followedNow
        ? await api.unfollowPublishedCookbook(item.id)
        : await api.followPublishedCookbook(item.id);
      setFollows(followsMap(response.follows));
      setPublished((previous) => ({
        ...previous,
        cookbooks: previous.cookbooks.map((cookbook) =>
          cookbook.id === item.id ? { ...cookbook, followed: !followedNow } : cookbook
        )
      }));
      await refresh();
      notify(
        followedNow
          ? `Stopped following ${item.title}.`
          : `Following ${item.title}. New recipes will get a “New” tag.`
      );
    } catch (error) {
      notify(error.message || 'Could not update this cookbook just now.', 'error');
    } finally {
      setFollowBusyId('');
    }
  };

  const openPublishedPreview = async (item) => {
    setPubPreview({ item, loading: true, error: '', recipe: null, notice: '', pastedText: '' });
    try {
      const response = await api.publishedRecipe(item.cookbookId, item.url);
      setPubPreview((previous) =>
        previous && previous.item.url === item.url
          ? { ...previous, loading: false, recipe: response.recipe, notice: response.notice || '' }
          : previous
      );
    } catch (error) {
      setPubPreview((previous) =>
        previous && previous.item.url === item.url
          ? {
              ...previous,
              loading: false,
              error: error.message || 'Could not read that recipe right now. Try again, or open the original page.'
            }
          : previous
      );
    }
  };

  const retryPublishedPreview = async () => {
    if (!pubPreview?.item) return;
    const { item } = pubPreview;
    setPubPreview((previous) => ({ ...previous, loading: true, error: '' }));
    try {
      const response = await api.publishedRecipe(item.cookbookId, item.url);
      setPubPreview((previous) =>
        previous && previous.item.url === item.url
          ? { ...previous, loading: false, recipe: response.recipe, notice: response.notice || '' }
          : previous
      );
    } catch (error) {
      setPubPreview((previous) =>
        previous && previous.item.url === item.url
          ? { ...previous, loading: false, error: error.message || 'Could not read that recipe right now.' }
          : previous
      );
    }
  };

  const handlePublishedPaste = async (text) => {
    if (!pubPreview?.item) return;
    const { item } = pubPreview;
    const response = await api.importPaste(text, item.url);
    setPubPreview((previous) =>
      previous && previous.item.url === item.url
        ? {
            ...previous,
            error: '',
            recipe: { ...response.draft, title: item.title },
            notice: response.notice || 'Recipe read from your pasted text. Check it before saving.',
            pastedText: text
          }
        : previous
    );
  };

  const previewRecipeForPlan = pubPreview?.recipe || null;

  const addPreviewToPlan = async ({ date, meal, servings }) => {
    if (!pubPreview?.item || previewActionBusy) return;
    const { item } = pubPreview;
    setPreviewActionBusy('plan');
    try {
      const { recipe: saved, duplicate } = await api.addPublishedToPlan(item.cookbookId, item.url, {
        date,
        meal,
        servings
      });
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
      setPubPreview(null);
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your meal plan.', 'error');
    } finally {
      setPreviewActionBusy('');
    }
  };

  const addPreviewToShopping = async () => {
    if (!pubPreview?.item || !previewRecipeForPlan || previewActionBusy) return;
    const { item } = pubPreview;
    setPreviewActionBusy('shop');
    try {
      const servings = Number(previewRecipeForPlan.baseServings) || 4;
      const result = await api.addPublishedToShopping(item.cookbookId, item.url, servings);
      await refresh();
      notify(
        `Added ${result.addedLines} ${result.addedLines === 1 ? 'ingredient' : 'ingredients'} from “${result.recipe.title}” to your shopping list.`
      );
      setPubPreview(null);
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your shopping list.', 'error');
    } finally {
      setPreviewActionBusy('');
    }
  };

  const savePublishedPreview = async () => {
    if (!pubPreview?.item || savingPreview) return;
    const { item, pastedText } = pubPreview;
    setSavingPreview(true);
    try {
      const { recipe: saved, existing } = await api.savePublishedRecipe(item.cookbookId, item.url, {
        text: pastedText || ''
      });
      await refresh();
      notify(
        existing
          ? `“${saved.title}” is already in your kitchen. Opening your saved copy.`
          : `“${saved.title}” was saved to your kitchen.`
      );
      setPubPreview(null);
      navigate(`/recipes/${saved.id}`);
    } catch (error) {
      notify(error.message || 'Could not save that recipe to your kitchen.', 'error');
    } finally {
      setSavingPreview(false);
    }
  };

  const visibleCookbooks = pubTag
    ? published.cookbooks.filter((item) => (item.tags || []).includes(pubTag))
    : published.cookbooks;
  const shownCookbooks = showAllPublished || pubTag ? visibleCookbooks : visibleCookbooks.slice(0, 8);
  const previewSaved = pubPreview ? savedByUrl.get(urlKey(pubPreview.item.url)) : null;
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';

  return (
    <div className="page cookbooks-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Your shelf</p>
          <h1>Cookbooks</h1>
          <p className="lede">
            Little collections for the way you cook. Sort recipes into shelves, or look through published cookbooks from cooks and bakers around the world.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => setModalOpen(true)}>
          <Plus size={18} aria-hidden="true" />
          New cookbook
        </button>
      </header>

      {data.cookbooks.length > 0 ? (
        <>
          <div className="results-bar">
            <p>
              <strong>{data.cookbooks.length}</strong> {data.cookbooks.length === 1 ? 'cookbook' : 'cookbooks'} on your shelf
            </p>
          </div>
          <div className="cookbook-grid">
            {data.cookbooks.map((cookbook) => (
              <CookbookCard key={cookbook.id} cookbook={cookbook} recipes={data.recipes} />
            ))}
            <button type="button" className="cookbook-add-card" onClick={() => setModalOpen(true)}>
              <span className="cookbook-add-icon">
                <Plus size={26} />
              </span>
              <strong>Start another cookbook</strong>
              <span>A new shelf for a new mood.</span>
            </button>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">
            <BookMarked size={30} />
          </span>
          <p className="eyebrow">A blank shelf</p>
          <h2>Make your first cookbook.</h2>
          <p>Give it a name and a cover colour, then start filling it with recipes you love.</p>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            New cookbook
          </button>
        </div>
      )}

      <section className="community-shelf published-shelf" aria-label="Published cookbooks from cooks and bakers around the world">
        <div className="community-shelf-head">
          <p className="eyebrow">Published cookbooks</p>
          <h2>Cookbooks from cooks and bakers around the world.</h2>
          <p className="community-shelf-note">
            Recipe collections published on cooks' own sites and on BBC Food. Filter the cookbooks by type of food, such as Mexican, Chinese, Korean, Indian, Italian, Greek, BBQ or baking. Follow a cookbook to catch new recipes, add one to your shelf, or open it to look at its recipes. Inside a cookbook, filter its recipes by type of food and press Refresh recipes to see a different set. Save any recipe you like to your kitchen.
          </p>
          {healthSnapshot ? (
            <p className={`published-health-line ${healthSnapshot.failed ? 'has-failures' : ''}`}>
              {healthSnapshot.failed
                ? `${healthSnapshot.failed} of ${healthSnapshot.total} cookbook sources had a problem at the last check.`
                : `All ${healthSnapshot.total} cookbook sources answered at the last check.`}
              {formatHealthTime(healthSnapshot.checkedAt) ? ` Sources checked ${formatHealthTime(healthSnapshot.checkedAt)}.` : ''}
            </p>
          ) : null}
        </div>
        {published.loading ? (
          <p className="side-empty community-shelf-note">
            <LoaderCircle size={15} className="spin" aria-hidden="true" /> Looking through published cookbooks…
          </p>
        ) : published.error ? (
          <p className="mini-empty">{published.error}</p>
        ) : published.cookbooks.length === 0 ? (
          <p className="mini-empty">No published cookbooks are ready right now. Try again later.</p>
        ) : (
          <>
            <div className="published-tools">
              <label className="search-field published-all-search">
                <Search size={17} aria-hidden="true" />
                <span className="sr-only">Search all published cookbooks</span>
                <input
                  value={pubQuery}
                  onChange={(event) => setPubQuery(event.target.value)}
                  placeholder={`Search all ${published.cookbooks.length} cookbooks for a dish or ingredient…`}
                />
              </label>
            </div>
            <div className="published-filter-panel published-cookbook-filter" role="group" aria-label="Filter published cookbooks">
              {publishedTags.length > 0 ? (
                <label className="published-filter-field" htmlFor="published-food-filter">
                  <span className="published-filter-label">
                    <SlidersHorizontal size={15} aria-hidden="true" />
                    Filter by type of food
                  </span>
                  <select
                    id="published-food-filter"
                    className="input select published-type-select"
                    value={pubTag}
                    onChange={(event) => setPubTag(event.target.value)}
                  >
                    <option value="">All types of food</option>
                    {publishedTags.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="published-hide-saved">
                <input
                  type="checkbox"
                  checked={pubHideSaved}
                  onChange={(event) => setPubHideSaved(event.target.checked)}
                />
                Not in my kitchen yet
              </label>
            </div>
            {pubTag && !searchingPublished ? (
              <p className="published-filter-note">
                Showing {visibleCookbooks.length} {visibleCookbooks.length === 1 ? 'cookbook' : 'cookbooks'} for “{pubTag}”.
                <button type="button" className="text-action" onClick={() => setPubTag('')}>
                  Clear filter
                </button>
              </p>
            ) : null}
            {searchingPublished ? (
              <div className="published-search-results">
                {pubSearch.loading ? (
                  <p className="side-empty community-shelf-note">
                    <LoaderCircle size={15} className="spin" aria-hidden="true" /> Searching every published cookbook…
                  </p>
                ) : pubSearch.error ? (
                  <p className="mini-empty">{pubSearch.error}</p>
                ) : pubSearch.results.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">
                      <Search size={26} aria-hidden="true" />
                    </span>
                    <p className="eyebrow">No matches</p>
                    <h2>
                      {pubSummaryLine(pubSearch, trimmedPubQuery, pubTag, pubHideSaved)}
                    </h2>
                    <p>Try a shorter word, remove the type of food filter, or turn off “Not in my kitchen yet”.</p>
                    <button
                      type="button"
                      className="btn btn-soft"
                      onClick={() => {
                        setPubQuery('');
                        setPubHideSaved(false);
                        setPubTag('');
                      }}
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="results-bar">
                      <p>
                        {pubSummaryLine(pubSearch, trimmedPubQuery, pubTag, pubHideSaved)}
                        {pubSearch.failed?.length ? (
                          <span className="field-hint">
                            {' '}
                            {pubSearch.failed.length} cookbook{pubSearch.failed.length === 1 ? '' : 's'} could not be
                            checked right now.
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="published-recipe-grid">
                      {pubSearch.results.map((item) => (
                        <PublishedRecipeCard
                          key={`${item.cookbookId}-${item.url}`}
                          recipe={item}
                          kicker={item.cookbookTitle}
                          saved={Boolean(savedByUrl.get(urlKey(item.url)) || item.saved)}
                          originalUrl={item.url}
                          onOpen={() => openPublishedPreview(item)}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="cookbook-grid community-grid">
                  {shownCookbooks.map((item) => {
                    const follow = follows[item.id];
                    const ownCopy = ownPublishedCopyFor(item);
                    const busyFollow = followBusyId === item.id;
                    const busyAdd = addingPublishedId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="community-cookbook-card published-cookbook-card"
                      >
                        <Link to={`/cookbooks/published/${item.id}`} className="published-card-link">
                          <div className="published-cover" style={{ '--cb-accent': item.accent || '#c65f3c' }}>
                            <span className="published-cover-source">{item.sourceName}</span>
                            <strong>{item.author}</strong>
                          </div>
                          <div className="cookbook-card-info">
                            <span className="community-owner">
                              <Globe size={13} aria-hidden="true" />
                              {item.sourceName}
                              {follow?.newCount > 0 ? (
                                <span className="find-new-pill">
                                  <Sparkles size={12} aria-hidden="true" />
                                  {follow.newCount} new
                                </span>
                              ) : null}
                            </span>
                            <h3>{item.title}</h3>
                            <p>{item.description}</p>
                            {item.health && item.health.ok === false ? (
                              <div className="published-health-badge-wrap">
                                <span className="published-health-badge">
                                  <CircleAlert size={12} aria-hidden="true" />
                                  Source is down
                                </span>
                                {item.health.error ? (
                                  <span className="published-health-error">{item.health.error}</span>
                                ) : null}
                              </div>
                            ) : null}
                            {item.tags?.length ? (
                              <span className="published-card-tags">
                                {item.tags.slice(0, 3).map((tag) => (
                                  <span key={tag}>{tag}</span>
                                ))}
                              </span>
                            ) : null}
                          </div>
                        </Link>
                        <div className="published-card-actions">
                          <Link to={`/cookbooks/published/${item.id}`} className="btn btn-soft btn-sm">
                            <BookOpen size={15} aria-hidden="true" />
                            Open
                          </Link>
                          <button
                            type="button"
                            className={`btn btn-soft btn-sm ${follow || item.followed ? 'is-active' : ''}`}
                            onClick={() => handleFollowPublished(item)}
                            disabled={busyFollow}
                            aria-pressed={Boolean(follow || item.followed)}
                          >
                            {busyFollow ? (
                              <LoaderCircle size={15} className="spin" aria-hidden="true" />
                            ) : (
                              <Star size={15} aria-hidden="true" fill={follow || item.followed ? 'currentColor' : 'none'} />
                            )}
                            {follow || item.followed ? 'Following' : 'Follow'}
                          </button>
                          {ownCopy ? (
                            <Link to={`/cookbooks/${ownCopy.id}`} className="btn btn-soft btn-sm">
                              <BookMarked size={15} aria-hidden="true" />
                              Open your copy
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleAddPublished(item)}
                              disabled={Boolean(addingPublishedId)}
                            >
                              {busyAdd ? (
                                <LoaderCircle size={15} className="spin" aria-hidden="true" />
                              ) : (
                                <Download size={15} aria-hidden="true" />
                              )}
                              {busyAdd ? 'Adding…' : 'Add to my shelf'}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
                {visibleCookbooks.length > 8 && !pubTag ? (
                  <button
                    type="button"
                    className="btn btn-soft published-more"
                    onClick={() => setShowAllPublished((value) => !value)}
                  >
                    <ChevronDown size={16} aria-hidden="true" className={showAllPublished ? 'flip' : ''} />
                    {showAllPublished
                      ? 'Show fewer cookbooks'
                      : `Show all ${visibleCookbooks.length} cookbooks`}
                  </button>
                ) : null}
              </>
            )}
          </>
        )}
      </section>

      <section className="community-shelf" aria-label="Cookbooks from other cooks">
        <div className="community-shelf-head">
          <p className="eyebrow">From other cooks</p>
          <h2>Cookbooks people have made.</h2>
          <p className="community-shelf-note">
            Add one to your shelf and browse it like your own. When you find a recipe you like, save it to your kitchen to keep it, cook it and plan it.
          </p>
        </div>
        {community.loading ? (
          <p className="side-empty community-shelf-note">
            <LoaderCircle size={15} className="spin" aria-hidden="true" /> Looking for cookbooks from other people…
          </p>
        ) : community.error ? (
          <p className="mini-empty">{community.error}</p>
        ) : community.cookbooks.length === 0 ? (
          <p className="mini-empty">
            No cookbooks from other people yet. When someone shares a recipe in a cookbook, that cookbook shows here.
          </p>
        ) : (
          <div className="cookbook-grid community-grid">
            {community.cookbooks.map((item) => {
              const ownCopy = ownCopyFor(item);
              const busy = addingId === item.id;
              return (
                <article key={item.id} className="community-cookbook-card">
                  <CookbookCover cookbook={item} recipes={data.recipes} />
                  <div className="cookbook-card-info">
                    <span className="community-owner">
                      <Users size={13} aria-hidden="true" />
                      {item.ownerName}
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                  {ownCopy ? (
                    <Link to={`/cookbooks/${ownCopy.id}`} className="btn btn-soft btn-sm">
                      <BookMarked size={15} aria-hidden="true" />
                      Open your copy
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAddCommunity(item)}
                      disabled={Boolean(addingId)}
                    >
                      {busy ? (
                        <LoaderCircle size={15} className="spin" aria-hidden="true" />
                      ) : (
                        <Download size={15} aria-hidden="true" />
                      )}
                      {busy ? 'Adding…' : 'Add to my shelf'}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="shelf-tip">
        <div>
          <p className="eyebrow">Good to know</p>
          <h3>One recipe can live on more than one shelf.</h3>
        </div>
        <p>
          Add a recipe to several cookbooks from its page, or pick cookbooks when you import or discover something new.
          Removing it from a cookbook never deletes the recipe itself.
        </p>
        <Link to="/recipes" className="text-link">Browse my recipes</Link>
      </section>

      <RecipePreviewModal
        open={Boolean(pubPreview)}
        onClose={() => {
          if (!savingPreview && !previewActionBusy) setPubPreview(null);
        }}
        accent={pubPreview?.item?.accent || '#c65f3c'}
        eyebrow={pubPreview ? `From ${pubPreview.item.cookbookTitle}` : ''}
        title={pubPreview?.item?.title || ''}
        loading={Boolean(pubPreview?.loading)}
        loadingText={pubPreview ? `Reading ${pubPreview.item.title}…` : 'Reading the recipe…'}
        error={pubPreview?.error || ''}
        recipe={pubPreview?.recipe || null}
        notice={pubPreview?.notice || ''}
        originalUrl={pubPreview?.item?.builtin ? '' : pubPreview?.item?.url || ''}
        savedRecipe={previewSaved || null}
        saving={savingPreview}
        onSave={savePublishedPreview}
        onRetry={retryPublishedPreview}
        onUsePaste={pubPreview?.item?.builtin ? undefined : handlePublishedPaste}
        units={units}
        onAddToPlan={addPreviewToPlan}
        onAddToShopping={addPreviewToShopping}
        actionBusy={previewActionBusy}
      />

      <CookbookModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={handleCreate} />
    </div>
  );
}

function pubSummaryLine(search, query, tag, hideSaved) {
  const base = query
    ? `“${query}”`
    : tag
      ? `${tag} recipes`
      : 'Recipes';
  const bits = [];
  if (tag && query) bits.push(`in ${tag}`);
  if (hideSaved) bits.push('not in your kitchen yet');
  const suffix = bits.length ? ` ${bits.join(', ')}` : '';
  if (search.loading) return `Searching for ${base}${suffix}…`;
  if (search.total > 0) {
    return `${search.total.toLocaleString()} ${search.total === 1 ? 'recipe' : 'recipes'} for ${base}${suffix} across ${search.scanned || search.totalCookbooks} cookbooks.${search.shown < search.total ? ` Showing the first ${search.shown}.` : ''}`;
  }
  return `No recipes found for ${base}${suffix}.`;
}
