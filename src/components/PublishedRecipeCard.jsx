import { useState } from 'react';
import { Check, ExternalLink, Sparkles } from 'lucide-react';

// One recipe card in a published cookbook, a published cookbook copy, or the all-cookbook search.
export default function PublishedRecipeCard({
  recipe,
  saved = false,
  isNew = false,
  kicker = '',
  originalUrl = '',
  onOpen
}) {
  const [badImage, setBadImage] = useState(false);
  const link = originalUrl || recipe.url;
  return (
    <article className={`published-recipe-card ${saved ? 'is-saved' : ''}`}>
      <button
        type="button"
        className="published-recipe-main"
        onClick={() => onOpen(recipe)}
        aria-label={`Look at ${recipe.title}`}
      >
        <span className="published-recipe-thumb">
          {recipe.image && !badImage ? (
            <img src={recipe.image} alt="" loading="lazy" onError={() => setBadImage(true)} />
          ) : (
            <span className="published-thumb-letter" aria-hidden="true">
              {(recipe.title || '?').charAt(0)}
            </span>
          )}
        </span>
        <span className="published-recipe-body">
          {kicker || recipe.category ? (
            <span className="published-recipe-kicker">{kicker || recipe.category}</span>
          ) : null}
          <span className="published-recipe-title">{recipe.title}</span>
          {recipe.description ? <span className="published-recipe-desc">{recipe.description}</span> : null}
        </span>
      </button>
      <div className="published-recipe-foot">
        {recipe.costPerServing ? (
          <span className="published-cost-badge" title="Rough supermarket estimate in US dollars">
            About ${Number(recipe.costPerServing).toFixed(2)} a serving
          </span>
        ) : null}
        {isNew ? (
          <span className="find-new-pill">
            <Sparkles size={12} aria-hidden="true" />
            New
          </span>
        ) : null}
        {saved ? (
          <span className="published-saved-badge">
            <Check size={13} aria-hidden="true" />
            In your kitchen
          </span>
        ) : null}
        {recipe.builtin ? (
          <span className="published-original-link">Simple recipe</span>
        ) : (
          <a className="published-original-link" href={link} target="_blank" rel="noopener noreferrer">
            Original page
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
