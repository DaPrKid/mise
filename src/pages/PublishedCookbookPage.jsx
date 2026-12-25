import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  BookOpen,
  Check,
  ChevronLeft,
  Clock,
  Download,
  ExternalLink,
  Globe,
  LoaderCircle,
  RefreshCw,
  Search,
  Users
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { api } from '../api.js';
import { CATEGORY_META, formatAmount, formatDuration, totalTime } from '../lib/format.js';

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

export default function PublishedCookbookPage() {
  const { id } = useParams();
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, error: '', cookbook: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [previews, setPreviews] = useState({});
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [saving, setSaving] = useState(false);
  const [badImages, setBadImages] = useState({});

  useEffect(() => {
    let active = true;
    setState({ loading: true, error: '', cookbook: null });
    api
      .publishedCookbook(id)
      .then((response) => {
        if (active) setState({ loading: false, error: '', cookbook: response.cookbook });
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((recipe) =>
      `${recipe.title} ${recipe.category || ''} ${recipe.description || ''}`.toLowerCase().includes(q)
    );
  }, [recipes, query]);

  const openPreview = async (recipe) => {
    setSelected(recipe);
    setPreviewError('');
    if (previews[recipe.url]) return;
    setPreviewLoading(true);
    try {
      const response = await api.publishedRecipe(id, recipe.url);
      setPreviews((previous) => ({
        ...previous,
        [recipe.url]: { recipe: response.recipe, notice: response.notice || '' }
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
    setPreviewLoading(true);
    try {
      const response = await api.publishedRecipe(id, selected.url);
      setPreviews((previous) => ({
        ...previous,
        [selected.url]: { recipe: response.recipe, notice: response.notice || '' }
      }));
    } catch (error) {
      setPreviewError(error.message || 'Could not read that recipe right now. Try again, or open the original page.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (saving) return;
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
      const { recipe: saved, existing } = await api.savePublishedRecipe(id, selected.url);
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
  const categoryMeta = previewRecipe ? CATEGORY_META[previewRecipe.category] : null;
  const minutes = previewRecipe ? totalTime(previewRecipe) : 0;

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
              {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'}
            </span>
            <span>
              <Users size={16} aria-hidden="true" />
              {cookbook.author}
            </span>
            <a href={cookbook.sourceUrl} target="_blank" rel="noopener noreferrer" className="published-source-link">
              Visit {cookbook.sourceName}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <div className="results-bar published-bar">
        <p>
          <strong>{filtered.length}</strong> {filtered.length === 1 ? 'recipe' : 'recipes'} to look at. Nothing is saved
          until you choose it.
        </p>
        {recipes.length > 6 ? (
          <label className="search-field compact published-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search this cookbook</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search this cookbook…"
            />
          </label>
        ) : null}
      </div>

      {filtered.length > 0 ? (
        <div className="published-recipe-grid">
          {filtered.map((recipe) => {
            const saved = savedByUrl.get(urlKey(recipe.url));
            return (
              <article key={recipe.url} className={`published-recipe-card ${saved ? 'is-saved' : ''}`}>
                <button
                  type="button"
                  className="published-recipe-main"
                  onClick={() => openPreview(recipe)}
                  aria-label={`Look at ${recipe.title}`}
                >
                  <span className="published-recipe-thumb">
                    {recipe.image && !badImages[recipe.url] ? (
                      <img
                        src={recipe.image}
                        alt=""
                        loading="lazy"
                        onError={() => setBadImages((previous) => ({ ...previous, [recipe.url]: true }))}
                      />
                    ) : (
                      <span className="published-thumb-letter" aria-hidden="true">
                        {(recipe.title || '?').charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="published-recipe-body">
                    {recipe.category ? <span className="published-recipe-kicker">{recipe.category}</span> : null}
                    <span className="published-recipe-title">{recipe.title}</span>
                    {recipe.description ? <span className="published-recipe-desc">{recipe.description}</span> : null}
                  </span>
                </button>
                <div className="published-recipe-foot">
                  {saved ? (
                    <span className="published-saved-badge">
                      <Check size={13} aria-hidden="true" />
                      In your kitchen
                    </span>
                  ) : null}
                  <a
                    className="published-original-link"
                    href={recipe.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Original page
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
              </article>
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
          <p>Try a different word, or clear the search to see all recipes again.</p>
          <button type="button" className="btn btn-soft" onClick={() => setQuery('')}>
            Clear search
          </button>
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={closePreview}
        className="published-recipe-modal"
        label={selected ? `${selected.title} recipe` : 'Recipe'}
      >
        {selected ? (
          <>
            <div className="published-modal-hero" style={{ '--cb-accent': accent }}>
              {previewRecipe?.image ? (
                <img
                  src={previewRecipe.image}
                  alt=""
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <span className="published-modal-mark" aria-hidden="true">
                  <Globe size={38} />
                </span>
              )}
            </div>
            <div className="published-modal-body">
              {previewLoading && !previewRecipe ? (
                <div className="published-modal-state">
                  <LoaderCircle size={24} className="spin" aria-hidden="true" />
                  <h2>Reading the recipe from {cookbook.sourceName}…</h2>
                  <p>This can take a few seconds.</p>
                </div>
              ) : previewError && !previewRecipe ? (
                <div className="published-modal-state">
                  <span className="modal-icon">
                    <Globe size={21} aria-hidden="true" />
                  </span>
                  <h2>We could not read this recipe.</h2>
                  <p>{previewError}</p>
                  <div className="modal-actions">
                    <a
                      href={selected.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-soft"
                    >
                      <ExternalLink size={15} aria-hidden="true" />
                      Open original page
                    </a>
                    <button type="button" className="btn btn-primary" onClick={retryPreview}>
                      <RefreshCw size={15} aria-hidden="true" />
                      Try again
                    </button>
                  </div>
                </div>
              ) : previewRecipe ? (
                <>
                  <div className="published-modal-head">
                    <p className="eyebrow">From {cookbook.sourceName}</p>
                    <h2>{previewRecipe.title}</h2>
                    {previewRecipe.description ? <p>{previewRecipe.description}</p> : null}
                    <div className="published-modal-meta">
                      {minutes > 0 ? (
                        <span>
                          <Clock size={14} aria-hidden="true" />
                          {formatDuration(minutes)}
                        </span>
                      ) : null}
                      {previewRecipe.baseServings ? (
                        <span>
                          <Users size={14} aria-hidden="true" />
                          Serves {previewRecipe.baseServings}
                        </span>
                      ) : null}
                      {categoryMeta ? <span>{categoryMeta.label}</span> : null}
                    </div>
                  </div>

                  <section className="published-preview-section">
                    <h3>Ingredients</h3>
                    <ul className="ingredient-list">
                      {(previewRecipe.ingredients || []).map((ingredient, index) => {
                        const amount =
                          ingredient.amount !== null && ingredient.amount !== undefined && ingredient.amount !== ''
                            ? formatAmount(ingredient.amount)
                            : '';
                        const unit =
                          ingredient.unit && !['whole', 'item', 'items'].includes(String(ingredient.unit).toLowerCase())
                            ? String(ingredient.unit)
                            : '';
                        return (
                          <li key={`${ingredient.name}-${index}`}>
                            <span className="ing-bullet" aria-hidden="true" />
                            <div className="ing-text">
                              {amount ? <strong className="ing-amount">{amount}</strong> : null}
                              <span className="ing-name">{[unit, ingredient.name].filter(Boolean).join(' ')}</span>
                              {ingredient.note ? <span className="ing-note">, {ingredient.note}</span> : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>

                  <section className="published-preview-section">
                    <h3>Method</h3>
                    {(previewRecipe.steps || []).length > 0 ? (
                      <ol className="method-list">
                        {(previewRecipe.steps || []).map((step, index) => (
                          <li key={index}>
                            <span className="step-num" aria-hidden="true">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <p>{step}</p>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="community-shelf-note">
                        No method steps were found on the page. Open the original page to read them.
                      </p>
                    )}
                  </section>

                  {preview?.notice ? <p className="published-preview-note">{preview.notice}</p> : null}

                  <div className="modal-actions">
                    <a
                      href={selected.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost"
                    >
                      <ExternalLink size={15} aria-hidden="true" />
                      Open original page
                    </a>
                    {selectedSaved ? (
                      <Link
                        to={`/recipes/${selectedSaved.id}`}
                        className="btn btn-primary"
                        onClick={closePreview}
                      >
                        <BookOpen size={15} aria-hidden="true" />
                        Open your saved recipe
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? (
                          <LoaderCircle size={15} className="spin" aria-hidden="true" />
                        ) : (
                          <Download size={15} aria-hidden="true" />
                        )}
                        {saving ? 'Saving…' : 'Save to my kitchen'}
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
