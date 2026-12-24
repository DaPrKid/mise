import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ChefHat,
  CircleAlert,
  Clock,
  CookingPot,
  Flame,
  Minus,
  Plus,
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
  scaleAmount,
  sourceLabel
} from '../lib/format.js';

export default function SharedRecipePage() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, error: '', recipe: null });

  useEffect(() => {
    let active = true;
    setState({ loading: true, error: '', recipe: null });
    api
      .getSharedRecipe(token)
      .then((response) => {
        if (active) setState({ loading: false, error: '', recipe: response.recipe });
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error.status === 404 ? 'This shared recipe link is no longer available.' : error.message || 'Could not open the shared recipe.',
            recipe: null
          });
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  const { loading, error, recipe } = state;

  return (
    <div className="share-page">
      <header className="share-topbar">
        <Link to="/" className="brand" aria-label="mise home">
          <span className="brand-mark" aria-hidden="true">m</span>
          <span className="brand-name">mise<span>.</span></span>
        </Link>
        <span className="share-topbar-note">
          <Share2 size={14} aria-hidden="true" />
          Shared recipe
        </span>
      </header>

      {loading ? (
        <div className="share-loading-page">
          <span className="share-loader" aria-hidden="true" />
          <p>Opening the shared recipe…</p>
        </div>
      ) : error || !recipe ? (
        <main className="share-error-wrap">
          <div className="share-error-card">
            <span className="modal-icon danger"><CircleAlert size={23} aria-hidden="true" /></span>
            <p className="eyebrow">Link not available</p>
            <h1>We could not open this recipe.</h1>
            <p>{error || 'The link may have expired, or the recipe was removed.'}</p>
            <Link to="/" className="btn btn-primary">
              Open mise
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </main>
      ) : (
        <SharedRecipe recipe={recipe} />
      )}
    </div>
  );
}

function SharedRecipe({ recipe }) {
  const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
  const avg = getAverageRating(recipe);
  const [servings, setServings] = useState(recipe.baseServings || 4);
  const safeServings = Math.min(100, Math.max(1, Math.round(Number(servings) || recipe.baseServings)));
  const factor = safeServings / (recipe.baseServings || 1);

  useEffect(() => {
    document.title = `${recipe.title} · shared on mise`;
    return () => {
      document.title = 'mise — your everyday cookbook';
    };
  }, [recipe.title]);

  return (
    <main className="share-main">
      <article className="share-card">
        <div className="share-hero">
          <div className="share-photo">
            <img
              src={recipe.image || fallbackImage(recipe.category)}
              alt={recipe.title}
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = fallbackImage(recipe.category);
              }}
            />
            <span className="badge" style={{ '--badge-color': meta.color, '--badge-soft': meta.soft }}>
              {meta.label}
            </span>
          </div>
          <div className="share-intro">
            <p className="eyebrow">
              Shared from mise ·{' '}
              {recipe.sourceUrl ? (
                <a className="source-link" href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">{sourceLabel(recipe)}</a>
              ) : (
                sourceLabel(recipe)
              )}
            </p>
            <h1>{recipe.title}</h1>
            <p className="share-desc">{recipe.description}</p>
            <div className="detail-facts">
              <div className="fact">
                <span className="fact-icon"><Clock size={17} aria-hidden="true" /></span>
                <div>
                  <strong>{formatDuration(recipe.prepTime)}</strong>
                  <span>Prep time</span>
                </div>
              </div>
              <div className="fact">
                <span className="fact-icon"><Flame size={17} aria-hidden="true" /></span>
                <div>
                  <strong>{formatDuration(recipe.cookTime)}</strong>
                  <span>Cook time</span>
                </div>
              </div>
              <div className="fact">
                <span className="fact-icon"><Users size={17} aria-hidden="true" /></span>
                <div>
                  <strong>{recipe.baseServings}</strong>
                  <span>Servings</span>
                </div>
              </div>
              <div className="fact">
                <span className="fact-icon"><ChefHat size={17} aria-hidden="true" /></span>
                <div>
                  <strong>{recipe.difficulty}</strong>
                  <span>Difficulty</span>
                </div>
              </div>
            </div>
            <div className="rating-summary share-rating">
              <Stars value={avg} size={18} />
              <strong>{avg ? avg.toFixed(1) : 'New'}</strong>
              {recipe.ratingCount ? (
                <span>({recipe.ratingCount} {recipe.ratingCount === 1 ? 'rating' : 'ratings'})</span>
              ) : (
                <span>Not rated yet</span>
              )}
            </div>
            {recipe.tags?.length > 0 ? (
              <div className="detail-tags">
                {recipe.tags.map((tag) => (
                  <span className="tag" key={tag}>{tag}</span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="share-body">
          <section className="share-panel share-ingredients">
            <div className="section-heading share-scale-head">
              <div>
                <p className="eyebrow">What you need</p>
                <h2>Ingredients</h2>
              </div>
              <div className="share-servings" role="group" aria-label="Scale servings">
                <button
                  type="button"
                  onClick={() => setServings(Math.max(1, safeServings - 1))}
                  disabled={safeServings <= 1}
                  aria-label="Fewer servings"
                >
                  <Minus size={15} aria-hidden="true" />
                </button>
                <span>
                  <strong>{safeServings}</strong> {safeServings === 1 ? 'serving' : 'servings'}
                </span>
                <button
                  type="button"
                  onClick={() => setServings(Math.min(100, safeServings + 1))}
                  disabled={safeServings >= 100}
                  aria-label="More servings"
                >
                  <Plus size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            {factor !== 1 ? (
              <p className="share-scale-note">Amounts are scaled for {safeServings} {safeServings === 1 ? 'serving' : 'servings'} from the original {recipe.baseServings}. Customize your own copy in mise.</p>
            ) : null}
            <ul className="ingredient-list">
              {recipe.ingredients.map((ingredient, index) => {
                const quantity = formatQuantity(scaleAmount(ingredient.amount, factor), ingredient.unit);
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
          </section>

          <section className="share-panel share-method">
            <div className="section-heading">
              <div>
                <p className="eyebrow">How to make it</p>
                <h2>Method</h2>
              </div>
              <span className="method-count">
                {recipe.steps.length} {recipe.steps.length === 1 ? 'step' : 'steps'}
              </span>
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

        {recipe.equipment?.length > 0 ? (
          <section className="share-panel share-tools">
            <div className="side-card-head">
              <span className="side-icon"><CookingPot size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Tools &amp; cookware</p>
                <h3>Pots, pans &amp; tools</h3>
              </div>
            </div>
            <div className="share-tool-chips">
              {recipe.equipment.map((tool) => (
                <span className="share-tool-chip" key={tool}>
                  <CookingPot size={15} aria-hidden="true" />
                  {tool}
                </span>
              ))}
            </div>
          </section>
        ) : null}
      </article>

      <section className="share-cta">
        <div>
          <p className="eyebrow">Your turn to cook</p>
          <h2>Keep the recipes you love in one place.</h2>
          <p>mise is your everyday cookbook. Import recipes from anywhere, scale servings, build shopping lists and share the good ones.</p>
        </div>
        <Link to="/" className="btn btn-light btn-lg">
          Open mise
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
      <footer className="share-footer">Shared with mise · your everyday cookbook</footer>
    </main>
  );
}
