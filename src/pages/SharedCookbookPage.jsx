import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  ChefHat,
  ChevronDown,
  CircleAlert,
  Clock,
  CookingPot,
  Flame,
  Share2,
  Users
} from 'lucide-react';
import Stars from '../components/Stars.jsx';
import { api } from '../api.js';
import {
  CATEGORY_META,
  fallbackImage,
  formatDuration,
  formatQuantity,
  getAverageRating,
  sourceLabel,
  totalTime
} from '../lib/format.js';

export default function SharedCookbookPage() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, error: '', cookbook: null, recipes: [] });

  useEffect(() => {
    let active = true;
    setState({ loading: true, error: '', cookbook: null, recipes: [] });
    api
      .getSharedCookbook(token)
      .then((response) => {
        if (active) setState({ loading: false, error: '', cookbook: response.cookbook, recipes: response.recipes || [] });
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error.status === 404 ? 'This shared cookbook link is no longer available.' : error.message || 'Could not open the shared cookbook.',
            cookbook: null,
            recipes: []
          });
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  const { loading, error, cookbook, recipes } = state;

  useEffect(() => {
    if (!cookbook) return undefined;
    document.title = `${cookbook.title} · shared on mise`;
    return () => {
      document.title = 'mise — your everyday cookbook';
    };
  }, [cookbook]);

  return (
    <div className="share-page shared-cookbook-page">
      <header className="share-topbar">
        <Link to="/" className="brand" aria-label="mise home">
          <span className="brand-mark" aria-hidden="true">m</span>
          <span className="brand-name">mise<span>.</span></span>
        </Link>
        <span className="share-topbar-note">
          <Share2 size={14} aria-hidden="true" />
          Shared cookbook
        </span>
      </header>

      {loading ? (
        <div className="share-loading-page">
          <span className="share-loader" aria-hidden="true" />
          <p>Opening the shared cookbook…</p>
        </div>
      ) : error || !cookbook ? (
        <main className="share-error-wrap">
          <div className="share-error-card">
            <span className="modal-icon danger"><CircleAlert size={23} aria-hidden="true" /></span>
            <p className="eyebrow">Link not available</p>
            <h1>We could not open this cookbook.</h1>
            <p>{error || 'The link may have expired, or the cookbook was removed.'}</p>
            <Link to="/" className="btn btn-primary">
              Open mise
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </main>
      ) : (
        <main className="share-main">
          <section className="share-card shared-cookbook-hero" style={{ '--cb-accent': cookbook.accent || '#c65f3c' }}>
            <div className="shared-cookbook-head">
              <span className="shared-cookbook-icon" aria-hidden="true"><BookMarked size={26} /></span>
              <p className="eyebrow">A cookbook shared from mise</p>
              <h1>{cookbook.title}</h1>
              <p className="share-desc">{cookbook.description}</p>
              <p className="shared-cookbook-count">
                {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'} on this shelf · View-only
              </p>
            </div>
          </section>

          {recipes.length === 0 ? (
            <div className="empty-state">
              <p className="eyebrow">An empty shelf</p>
              <h2>No recipes are on this shelf yet.</h2>
            </div>
          ) : (
            <div className="shared-recipe-list">
              {recipes.map((recipe) => (
                <SharedCookbookRecipe key={recipe.id} recipe={recipe} />
              ))}
            </div>
          )}

          <section className="share-cta">
            <div>
              <p className="eyebrow">Your turn to cook</p>
              <h2>Start a shelf of your own.</h2>
              <p>mise is your everyday cookbook. Import recipes from anywhere, plan the week, scale servings and share the good ones.</p>
            </div>
            <Link to="/" className="btn btn-light btn-lg">
              Open mise
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
          <footer className="share-footer">Shared with mise · your everyday cookbook</footer>
        </main>
      )}
    </div>
  );
}

function SharedCookbookRecipe({ recipe }) {
  const [open, setOpen] = useState(false);
  const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
  const avg = getAverageRating(recipe);

  return (
    <article className="share-card shared-recipe-card">
      <div className="shared-recipe-top">
        <div className="shared-recipe-photo">
          <img
            src={recipe.image || fallbackImage(recipe.category)}
            alt={recipe.title}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = fallbackImage(recipe.category);
            }}
          />
          <span className="badge" style={{ '--badge-color': meta.color, '--badge-soft': meta.soft }}>
            {meta.label}
          </span>
        </div>
        <div className="shared-recipe-info">
          <p className="eyebrow">
            From{' '}
            {recipe.sourceUrl ? (
              <a className="source-link" href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">{sourceLabel(recipe)}</a>
            ) : (
              sourceLabel(recipe)
            )}
          </p>
          <h2>{recipe.title}</h2>
          <p className="shared-recipe-desc">{recipe.description}</p>
          <div className="shared-recipe-meta">
            <span><Clock size={15} aria-hidden="true" /> {formatDuration(totalTime(recipe))}</span>
            <span><Users size={15} aria-hidden="true" /> Serves {recipe.baseServings}</span>
            <span><ChefHat size={15} aria-hidden="true" /> {recipe.difficulty}</span>
            {recipe.ratingCount > 0 ? (
              <span className="shared-recipe-rating"><Stars value={avg} size={14} /> {avg.toFixed(1)}</span>
            ) : null}
          </div>
          {recipe.tags?.length > 0 ? (
            <div className="detail-tags">
              {recipe.tags.map((tag) => (
                <span className="tag" key={tag}>{tag}</span>
              ))}
            </div>
          ) : null}
          <button type="button" className="btn btn-soft" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
            {open ? 'Hide recipe' : 'Show ingredients & method'}
            <ChevronDown size={16} aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
          </button>
        </div>
      </div>

      {open ? (
        <div className="share-body shared-recipe-body">
          <section className="share-panel share-ingredients">
            <div className="section-heading">
              <div>
                <p className="eyebrow">What you need</p>
                <h2>Ingredients</h2>
              </div>
              <span className="scale-pill">Serves {recipe.baseServings}</span>
            </div>
            <ul className="ingredient-list">
              {recipe.ingredients.map((ingredient, index) => {
                const quantity = formatQuantity(ingredient.amount, ingredient.unit);
                return (
                  <li key={`${ingredient.name}-${index}`}>
                    <span className="ing-bullet" aria-hidden="true" />
                    <div className="ing-text">
                      {quantity ? <strong className="ing-amount">{quantity}</strong> : null}
                      <span className="ing-name">{ingredient.name}</span>
                      {ingredient.note ? <span className="ing-note">, {ingredient.note}</span> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {recipe.equipment?.length > 0 ? (
              <div className="shared-tools-inline">
                <h3>Tools &amp; cookware</h3>
                <div className="share-tool-chips">
                  {recipe.equipment.map((tool) => (
                    <span className="share-tool-chip" key={tool}>
                      <CookingPot size={15} aria-hidden="true" />
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
          <section className="share-panel share-method">
            <div className="section-heading">
              <div>
                <p className="eyebrow">How to make it</p>
                <h2>Method</h2>
              </div>
              <span className="method-count">{recipe.steps.length} {recipe.steps.length === 1 ? 'step' : 'steps'}</span>
            </div>
            <ol className="method-list">
              {recipe.steps.map((step, index) => (
                <li key={index}>
                  <span className="step-num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : null}
    </article>
  );
}
