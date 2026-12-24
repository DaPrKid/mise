import { Link } from 'react-router-dom';
import { Clock, Lock, Star, Users } from 'lucide-react';
import Stars from './Stars.jsx';
import {
  CATEGORY_META,
  fallbackImage,
  formatDuration,
  formatRating,
  getAverageRating,
  totalTime
} from '../lib/format.js';

function handleImageError(event, category) {
  event.currentTarget.onerror = null;
  event.currentTarget.src = fallbackImage(category);
}

export default function RecipeCard({ recipe, action = null, compact = false }) {
  const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
  const rating = getAverageRating(recipe);
  return (
    <article className={`recipe-card ${compact ? 'is-compact' : ''}`}>
      <Link to={`/recipes/${recipe.id}`} className="recipe-card-media" aria-label={`Open ${recipe.title}`}>
        <img
          src={recipe.image || fallbackImage(recipe.category)}
          alt={recipe.title}
          loading="lazy"
          onError={(event) => handleImageError(event, recipe.category)}
        />
        <span className="badge" style={{ '--badge-color': meta.color, '--badge-soft': meta.soft }}>
          {meta.label}
        </span>
        <span className="rating-pill" title={rating ? `${rating.toFixed(1)} out of 5` : 'Not rated yet'}>
          {recipe.ratingCount ? (
            <>
              <Star size={12} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
              {formatRating(recipe)}
            </>
          ) : (
            'New'
          )}
        </span>
      </Link>
      <div className="recipe-card-body">
        <Link to={`/recipes/${recipe.id}`} className="recipe-card-title">
          <h3>{recipe.title}</h3>
        </Link>
        {recipe.readOnly ? (
          <span className="share-tag">
            <Users size={12} aria-hidden="true" />
            Shared by {recipe.sharedBy}
          </span>
        ) : recipe.private ? (
          <span className="share-tag is-private">
            <Lock size={12} aria-hidden="true" />
            Private
          </span>
        ) : null}
        <div className="recipe-card-meta">
          <span>
            <Clock size={14} aria-hidden="true" />
            {formatDuration(totalTime(recipe))}
          </span>
          <span>
            <Users size={14} aria-hidden="true" />
            Serves {recipe.baseServings}
          </span>
        </div>
        {action ? <div className="recipe-card-action">{action}</div> : null}
      </div>
    </article>
  );
}

export function RecipeCardSkeleton() {
  return (
    <div className="recipe-card skeleton-card" aria-hidden="true">
      <div className="skeleton skeleton-media" />
      <div className="recipe-card-body">
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  );
}

export { Stars };
