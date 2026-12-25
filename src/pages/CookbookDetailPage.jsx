import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  BookMarked,
  Check,
  ChevronLeft,
  Copy,
  Download,
  Eye,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  X
} from 'lucide-react';
import { CookbookCover } from '../components/CookbookCard.jsx';
import RecipeCard from '../components/RecipeCard.jsx';
import Modal from '../components/Modal.jsx';
import CookbookModal from '../components/CookbookModal.jsx';
import PublishedRecipeCard from '../components/PublishedRecipeCard.jsx';
import RecipePreviewModal from '../components/RecipePreviewModal.jsx';
import { api } from '../api.js';
import { searchRecipes } from '../../shared/recipeSearch.js';
import {
  CATEGORY_META,
  copyText,
  fallbackImage,
  formatDuration,
  totalTime
} from '../lib/format.js';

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

export default function CookbookDetailPage() {
  const { id } = useParams();
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const cookbook = data.cookbooks.find((item) => item.id === id);

  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [selectedAdd, setSelectedAdd] = useState([]);
  const [savingAdd, setSavingAdd] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [savingSharedId, setSavingSharedId] = useState('');
  const [sharedPreview, setSharedPreview] = useState(null);
  const [published, setPublished] = useState({ loading: false, error: '', cookbook: null });
  const [pubPreview, setPubPreview] = useState(null);
  const [savingPub, setSavingPub] = useState(false);
  const [pubActionBusy, setPubActionBusy] = useState('');
  const [publishedRefreshing, setPublishedRefreshing] = useState(false);
  const publishedSourceId = cookbook?.publishedSource?.cookbookId || '';

  useEffect(() => {
    if (!publishedSourceId) {
      setPublished({ loading: false, error: '', cookbook: null });
      return undefined;
    }
    let active = true;
    setPublished({ loading: true, error: '', cookbook: null });
    api
      .publishedCookbook(publishedSourceId)
      .then((response) => {
        if (active) setPublished({ loading: false, error: '', cookbook: response.cookbook });
      })
      .catch((error) => {
        if (active) {
          setPublished({
            loading: false,
            error: error.message || 'Could not load the published cookbook right now.',
            cookbook: null
          });
        }
      });
    return () => {
      active = false;
    };
  }, [publishedSourceId]);

  const savedByUrl = useMemo(() => {
    const map = new Map();
    for (const recipe of data.recipes) {
      if (!recipe.readOnly && recipe.sourceUrl) map.set(urlKey(recipe.sourceUrl), recipe);
    }
    return map;
  }, [data.recipes]);

  const recipes = useMemo(() => {
    if (!cookbook) return [];
    return cookbook.recipeIds
      .map((recipeId) => data.recipes.find((recipe) => recipe.id === recipeId))
      .filter(Boolean);
  }, [cookbook, data.recipes]);

  const available = useMemo(() => {
    if (!cookbook) return [];
    const candidates = data.recipes.filter((recipe) => !cookbook.recipeIds.includes(recipe.id));
    return searchRecipes(candidates, addQuery).map((entry) => entry.item);
  }, [addQuery, cookbook, data.recipes]);

  if (!cookbook) {
    return (
      <div className="page">
        <div className="empty-state tall">
          <span className="empty-icon">
            <BookMarked size={30} />
          </span>
          <p className="eyebrow">Cookbook not found</p>
          <h1>This shelf is not in your kitchen.</h1>
          <p>It may have been removed, or the link may be out of date.</p>
          <Link to="/cookbooks" className="btn btn-primary">Back to cookbooks</Link>
        </div>
      </div>
    );
  }

  const openAddModal = () => {
    setAddQuery('');
    setSelectedAdd([]);
    setAddOpen(true);
  };

  const toggleAdd = (recipeId) =>
    setSelectedAdd((previous) =>
      previous.includes(recipeId) ? previous.filter((item) => item !== recipeId) : [...previous, recipeId]
    );

  const handleAddRecipes = async () => {
    if (!selectedAdd.length || savingAdd) return;
    setSavingAdd(true);
    try {
      await Promise.all(selectedAdd.map((recipeId) => api.addRecipeToCookbook(cookbook.id, recipeId)));
      await refresh();
      notify(
        `Added ${selectedAdd.length} ${selectedAdd.length === 1 ? 'recipe' : 'recipes'} to “${cookbook.title}”.`
      );
      setAddOpen(false);
    } catch (error) {
      notify(error.message || 'Could not add those recipes.', 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const handleSaveShared = async (recipe) => {
    if (savingSharedId) return;
    setSavingSharedId(recipe.id);
    try {
      const { recipe: saved, existing } = await api.saveSharedRecipe(recipe.id, cookbook.id);
      await refresh();
      notify(
        existing
          ? `“${saved.title}” is already in your kitchen. This cookbook now links to your own copy.`
          : `“${saved.title}” was saved to your kitchen and linked to this cookbook.`
      );
      setSharedPreview(null);
    } catch (error) {
      notify(error.message || 'Could not save that recipe to your kitchen.', 'error');
    } finally {
      setSavingSharedId('');
    }
  };

  const openPublishedPreview = async (item) => {
    if (!publishedSourceId) return;
    setPubPreview({ item, loading: true, error: '', recipe: null, notice: '', pastedText: '' });
    try {
      const response = await api.publishedRecipe(publishedSourceId, item.url);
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
      const response = await api.publishedRecipe(publishedSourceId, item.url);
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

  const refreshPublishedSource = async () => {
    if (!publishedSourceId || publishedRefreshing) return;
    setPublishedRefreshing(true);
    try {
      const current = published.cookbook?.page ?? 0;
      const count = published.cookbook?.pageCount ?? 1;
      const nextPage = count > 1 ? (current + 1) % count : 0;
      const response = await api.refreshPublishedCookbook(publishedSourceId, { page: nextPage });
      setPublished({ loading: false, error: '', cookbook: response.cookbook });
      if (response.cookbook.stale) {
        notify('The source site did not answer. Showing the recipes saved on this server.');
      } else if (count > 1) {
        notify(`Refreshed. Showing page ${response.cookbook.page + 1} of ${response.cookbook.pageCount}.`);
      } else {
        notify('Cookbook refreshed.');
      }
    } catch (error) {
      notify(error.message || 'Could not refresh recipes from this source.', 'error');
    } finally {
      setPublishedRefreshing(false);
    }
  };

  const savePublishedToCookbook = async () => {
    if (!pubPreview?.item || savingPub) return;
    setSavingPub(true);
    try {
      const { recipe: saved, existing } = await api.savePublishedRecipe(publishedSourceId, pubPreview.item.url, {
        text: pubPreview.pastedText || '',
        cookbookId: cookbook.id
      });
      await refresh();
      notify(
        existing
          ? `“${saved.title}” is already in your kitchen. This cookbook now links to your own copy.`
          : `“${saved.title}” was saved to your kitchen and added to this cookbook.`
      );
      setPubPreview(null);
    } catch (error) {
      notify(error.message || 'Could not save that recipe to your kitchen.', 'error');
    } finally {
      setSavingPub(false);
    }
  };

  const addPublishedToPlan = async ({ date, meal, servings }) => {
    if (!pubPreview?.item || !publishedSourceId || pubActionBusy) return;
    setPubActionBusy('plan');
    try {
      const { recipe: saved, duplicate } = await api.addPublishedToPlan(publishedSourceId, pubPreview.item.url, {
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
      setPubActionBusy('');
    }
  };

  const addPublishedToShopping = async () => {
    if (!pubPreview?.item || !publishedSourceId || !pubPreview.recipe || pubActionBusy) return;
    setPubActionBusy('shop');
    try {
      const servings = Number(pubPreview.recipe.baseServings) || 4;
      const result = await api.addPublishedToShopping(publishedSourceId, pubPreview.item.url, servings);
      await refresh();
      notify(
        `Added ${result.addedLines} ${result.addedLines === 1 ? 'ingredient' : 'ingredients'} from “${result.recipe.title}” to your shopping list.`
      );
      setPubPreview(null);
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your shopping list.', 'error');
    } finally {
      setPubActionBusy('');
    }
  };

  const handleRemoveRecipe = async (recipe) => {
    if (removingId) return;
    setRemovingId(recipe.id);
    try {
      await api.removeRecipeFromCookbook(cookbook.id, recipe.id);
      await refresh();
      notify(`“${recipe.title}” was removed from “${cookbook.title}”.`);
    } catch (error) {
      notify(error.message || 'Could not remove that recipe from the cookbook.', 'error');
    } finally {
      setRemovingId(null);
    }
  };

  const handleUpdateCookbook = async (payload) => {
    await api.updateCookbook(cookbook.id, payload);
    await refresh();
    notify('Cookbook details updated.');
    setEditOpen(false);
  };

  const openShare = async () => {
    if (!cookbook || shareBusy) return;
    setShareOpen(true);
    setShareUrl('');
    setShareCopied(false);
    setShareBusy(true);
    try {
      const { token } = await api.shareCookbook(cookbook.id);
      setShareUrl(`${window.location.origin}/share/cookbook/${token}`);
    } catch (error) {
      notify(error.message || 'Could not create a share link for this cookbook.', 'error');
      setShareOpen(false);
    } finally {
      setShareBusy(false);
    }
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    if (ok) {
      setShareCopied(true);
      notify('Cookbook link copied to your clipboard.');
      window.setTimeout(() => setShareCopied(false), 2200);
    } else {
      notify('Could not copy the link. Select it and copy it manually.', 'error');
    }
  };

  const shareDevice = async () => {
    if (!shareUrl || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: `${cookbook.title} — a cookbook from my mise`,
        text: `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} on this shelf.`,
        url: shareUrl
      });
    } catch (error) {
      if (error?.name !== 'AbortError') {
        notify('Could not open the share sheet. Copy the link instead.', 'error');
      }
    }
  };

  const handleDeleteCookbook = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await api.deleteCookbook(cookbook.id);
      await refresh();
      notify(`“${cookbook.title}” was removed from your shelf. Its recipes are still in your kitchen.`);
      setDeleteOpen(false);
      navigate('/cookbooks');
    } catch (error) {
      notify(error.message || 'Could not delete the cookbook.', 'error');
      setDeleting(false);
    }
  };

  return (
    <div className="page cookbook-detail-page">
      <div className="detail-topbar">
        <Link to="/cookbooks" className="back-link">
          <ChevronLeft size={17} aria-hidden="true" />
          All cookbooks
        </Link>
        <div className="detail-tools">
          <button type="button" className="icon-label-btn" onClick={() => setEditOpen(true)}>
            <Pencil size={15} aria-hidden="true" />
            Edit
          </button>
          <button type="button" className="icon-label-btn danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      <section className="cookbook-hero" style={{ '--cb-accent': cookbook.accent || '#c65f3c' }}>
        <div className="cookbook-hero-cover">
          <CookbookCover cookbook={cookbook} recipes={data.recipes} large />
        </div>
        <div className="cookbook-hero-info">
          <p className="eyebrow">
            {cookbook.copiedFrom
              ? `Cookbook from ${cookbook.copiedFrom.ownerName}`
              : cookbook.publishedSource
                ? `Cookbook from ${cookbook.publishedSource.author} · ${cookbook.publishedSource.sourceName}`
                : 'Cookbook'}
          </p>
          <h1>{cookbook.title}</h1>
          <p className="lede">{cookbook.description}</p>
          <div className="cookbook-hero-meta">
            <span>
              <BookMarked size={16} aria-hidden="true" />
              {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'} on this shelf
            </span>
          </div>
          <div className="detail-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={openAddModal}>
              <Plus size={18} aria-hidden="true" />
              Add recipes
            </button>
            <button type="button" className="btn btn-soft btn-lg" onClick={() => setEditOpen(true)}>
              <Pencil size={16} aria-hidden="true" />
              Edit cookbook
            </button>
            <button type="button" className="btn btn-soft btn-lg" onClick={openShare} disabled={shareBusy}>
              <Share2 size={16} aria-hidden="true" />
              {shareBusy ? 'Preparing link…' : 'Share cookbook'}
            </button>
          </div>
        </div>
      </section>

      {recipes.length > 0 ? (
        <>
          <div className="results-bar">
            <p>
              <strong>{recipes.length}</strong> {recipes.length === 1 ? 'recipe' : 'recipes'} in this cookbook
            </p>
            <button type="button" className="text-action" onClick={openAddModal}>
              <Plus size={14} aria-hidden="true" />
              Add more recipes
            </button>
          </div>
          <div className="recipe-grid">
            {recipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                action={
                  <div className="cookbook-card-actions">
                    {recipe.readOnly ? (
                      <>
                        <button
                          type="button"
                          className="text-action"
                          onClick={() => setSharedPreview(recipe)}
                        >
                          <Eye size={14} aria-hidden="true" />
                          Look first
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveShared(recipe)}
                          disabled={savingSharedId === recipe.id}
                        >
                          {savingSharedId === recipe.id ? (
                            <LoaderCircle size={14} className="spin" aria-hidden="true" />
                          ) : (
                            <Download size={14} aria-hidden="true" />
                          )}
                          {savingSharedId === recipe.id ? 'Saving…' : 'Save to my kitchen'}
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className="text-action remove-action"
                      onClick={() => handleRemoveRecipe(recipe)}
                      disabled={removingId === recipe.id}
                    >
                      <X size={14} aria-hidden="true" />
                      {removingId === recipe.id ? 'Removing…' : 'Remove from cookbook'}
                    </button>
                  </div>
                }
              />
            ))}
          </div>
        </>
      ) : cookbook.publishedSource ? null : (
        <div className="empty-state">
          <span className="empty-icon">
            <BookMarked size={30} />
          </span>
          <p className="eyebrow">A fresh shelf</p>
          <h2>This cookbook is waiting for its first recipe.</h2>
          <p>Pick favourites from your kitchen, or discover something new and add it straight to this cookbook.</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-primary" onClick={openAddModal}>
              <Plus size={16} aria-hidden="true" />
              Add recipes
            </button>
            <Link to="/discover" className="btn btn-soft">Browse Discover</Link>
          </div>
        </div>
      )}

      {cookbook.publishedSource ? (
        <section
          className="published-copy-section"
          aria-label={`Recipes from ${cookbook.publishedSource.sourceName}`}
        >
          <div className="results-bar published-bar">
            <p>
              <strong>{published.cookbook?.totalRecipes || 0}</strong>{' '}
              {(published.cookbook?.totalRecipes || 0) === 1 ? 'recipe' : 'recipes'} from{' '}
              <Link to={`/cookbooks/published/${cookbook.publishedSource.cookbookId}`} className="text-link">
                {cookbook.publishedSource.title}
              </Link>
              {published.cookbook?.pageCount > 1 ? (
                <span className="published-page-info">
                  {' '}
                  · Page {published.cookbook.page + 1} of {published.cookbook.pageCount}
                </span>
              ) : null}
              . Save any recipe you like and it will join this cookbook.
            </p>
            <div className="published-bar-tools">
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={refreshPublishedSource}
                disabled={publishedRefreshing || published.loading}
              >
                {publishedRefreshing ? (
                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                ) : (
                  <RefreshCw size={15} aria-hidden="true" />
                )}
                {publishedRefreshing ? 'Refreshing…' : 'Refresh recipes'}
              </button>
            </div>
          </div>
          {published.loading ? (
            <p className="side-empty community-shelf-note">
              <LoaderCircle size={16} className="spin" aria-hidden="true" /> Loading recipes from{' '}
              {cookbook.publishedSource.sourceName}…
            </p>
          ) : published.error ? (
            <p className="mini-empty">{published.error}</p>
          ) : (published.cookbook?.recipes || []).length === 0 ? (
            <p className="mini-empty">No recipes from this cookbook could be loaded right now. Try again later.</p>
          ) : (
            <div className="published-recipe-grid">
              {published.cookbook.recipes.map((item) => (
                <PublishedRecipeCard
                  key={item.url}
                  recipe={item}
                  saved={Boolean(savedByUrl.get(urlKey(item.url)))}
                  originalUrl={item.builtin ? '' : item.url}
                  onOpen={openPublishedPreview}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <Modal open={addOpen} onClose={() => !savingAdd && setAddOpen(false)} className="pick-modal widen" label="Add recipes to cookbook">
        <div className="modal-head">
          <span className="modal-icon"><Plus size={21} aria-hidden="true" /></span>
          <p className="eyebrow">{cookbook.title}</p>
          <h2>Add recipes to this cookbook.</h2>
          <p>Pick from your kitchen. You can choose more than one at a time.</p>
        </div>
        <label className="search-field compact">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search your recipes</span>
          <input
            value={addQuery}
            onChange={(event) => setAddQuery(event.target.value)}
            placeholder="Search your recipes…"
          />
        </label>
        {available.length > 0 ? (
          <div className="add-recipe-list">
            {available.map((recipe) => {
              const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
              const checked = selectedAdd.includes(recipe.id);
              return (
                <label key={recipe.id} className={`add-recipe-row ${checked ? 'is-checked' : ''}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleAdd(recipe.id)} />
                  <img
                    src={recipe.image || fallbackImage(recipe.category)}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = fallbackImage(recipe.category);
                    }}
                  />
                  <span className="add-recipe-text">
                    <strong>{recipe.title}</strong>
                    <span>
                      {meta.label} · {formatDuration(totalTime(recipe))} · Serves {recipe.baseServings}
                    </span>
                  </span>
                  <span className="add-recipe-check"><Check size={15} aria-hidden="true" /></span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className="mini-empty">
            {data.recipes.length === 0
              ? 'Your kitchen has no recipes yet. Import one or discover something new first.'
              : cookbook.recipeIds.length === data.recipes.length
                ? 'Every recipe in your kitchen is already in this cookbook.'
                : 'No recipes match that search.'}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setAddOpen(false)} disabled={savingAdd}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAddRecipes}
            disabled={!selectedAdd.length || savingAdd}
          >
            {savingAdd
              ? 'Adding…'
              : selectedAdd.length > 0
                ? `Add ${selectedAdd.length} ${selectedAdd.length === 1 ? 'recipe' : 'recipes'}`
                : 'Add recipes'}
          </button>
        </div>
      </Modal>

      <CookbookModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initial={cookbook}
        onSave={handleUpdateCookbook}
      />

      <Modal open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)} className="confirm-modal" label="Delete cookbook">
        <span className="modal-icon danger"><Trash2 size={21} aria-hidden="true" /></span>
        <h2>Delete this cookbook?</h2>
        <p>
          “{cookbook.title}” will be removed from your shelf. The recipes inside it will stay safe in your kitchen.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDeleteCookbook} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete cookbook'}
          </button>
        </div>
      </Modal>

      <Modal open={shareOpen} onClose={() => !shareBusy && setShareOpen(false)} className="share-modal" label="Share cookbook">
        <div className="modal-head">
          <span className="modal-icon"><Share2 size={21} aria-hidden="true" /></span>
          <p className="eyebrow">Share cookbook</p>
          <h2>Share this shelf.</h2>
          <p>Anyone with the link can read each recipe on “{cookbook.title}”. Your notes, cooking history, ratings and prices stay private.</p>
        </div>
        {shareBusy && !shareUrl ? (
          <div className="share-loading">Creating your share link…</div>
        ) : shareUrl ? (
          <>
            <div className="share-preview">
              <CookbookCover cookbook={cookbook} recipes={data.recipes} />
              <div>
                <strong>{cookbook.title}</strong>
                <span>{recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'}</span>
              </div>
            </div>
            <label className="field">
              <span className="field-label">Shareable link</span>
              <div className="share-link-row">
                <input
                  className="input"
                  readOnly
                  value={shareUrl}
                  onFocus={(event) => event.target.select()}
                  aria-label="Shareable link"
                />
                <button type="button" className="btn btn-primary" onClick={copyShareLink}>
                  {shareCopied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
                  {shareCopied ? 'Copied' : 'Copy link'}
                </button>
              </div>
            </label>
            <p className="share-note">The link stays the same when you edit the cookbook. Removing the cookbook turns the link off.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShareOpen(false)}>Done</button>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                <button type="button" className="btn btn-soft" onClick={shareDevice}>
                  <Share2 size={16} aria-hidden="true" />
                  Share via…
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <div className="share-loading">Preparing your link…</div>
        )}
      </Modal>

      <RecipePreviewModal
        open={Boolean(sharedPreview)}
        onClose={() => {
          if (savingSharedId !== sharedPreview?.id) setSharedPreview(null);
        }}
        accent={cookbook.accent || '#c65f3c'}
        eyebrow={sharedPreview?.sharedBy ? `Shared by ${sharedPreview.sharedBy}` : 'Shared recipe'}
        title={sharedPreview?.title || ''}
        recipe={sharedPreview}
        notice="You can read this recipe as it is. Save it to your kitchen to keep your own copy, add notes and plan it."
        originalUrl={sharedPreview?.sourceUrl || ''}
        saving={savingSharedId === sharedPreview?.id}
        onSave={sharedPreview ? () => handleSaveShared(sharedPreview) : undefined}
      />

      <RecipePreviewModal
        open={Boolean(pubPreview)}
        onClose={() => {
          if (!savingPub && !pubActionBusy) setPubPreview(null);
        }}
        accent={cookbook.publishedSource?.accent || cookbook.accent || '#c65f3c'}
        eyebrow={
          cookbook.publishedSource ? `From ${cookbook.publishedSource.sourceName}` : 'Published recipe'
        }
        title={pubPreview?.item?.title || ''}
        loading={Boolean(pubPreview?.loading)}
        loadingText={pubPreview ? `Reading ${pubPreview.item.title}…` : 'Reading the recipe…'}
        error={pubPreview?.error || ''}
        recipe={pubPreview?.recipe || null}
        notice={pubPreview?.notice || ''}
        originalUrl={pubPreview?.item?.builtin ? '' : pubPreview?.item?.url || ''}
        savedRecipe={
          pubPreview ? savedByUrl.get(urlKey(pubPreview.item.url)) || null : null
        }
        saving={savingPub}
        onSave={savePublishedToCookbook}
        onRetry={retryPublishedPreview}
        onUsePaste={pubPreview?.item?.builtin ? undefined : handlePublishedPaste}
        units={data.settings?.units === 'metric' ? 'metric' : 'original'}
        onAddToPlan={addPublishedToPlan}
        onAddToShopping={addPublishedToShopping}
        actionBusy={pubActionBusy}
      />
    </div>
  );
}
