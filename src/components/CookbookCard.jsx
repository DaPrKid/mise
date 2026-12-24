import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export function CookbookCover({ cookbook, recipes, large = false }) {
  const items = (cookbook.recipeIds || [])
    .map((id) => recipes.find((recipe) => recipe.id === id))
    .filter(Boolean);
  const images = items.slice(0, 3);
  const countClass = `count-${Math.min(images.length, 3)}`;
  return (
    <div
      className={`cookbook-cover ${countClass} ${large ? 'is-large' : ''} ${items.length === 0 ? 'is-empty' : ''}`}
      style={{ '--cb-accent': cookbook.accent || '#c65f3c' }}
    >
      <span className="cover-glow" aria-hidden="true" />
      {images.length > 0 ? (
        <div className="cover-mosaic">
          {images.map((recipe, index) => (
            <img
              key={recipe.id}
              src={recipe.image}
              alt=""
              loading="lazy"
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = '/images/rigatoni-fennel-sausage.jpg';
              }}
              style={{ '--tile-index': index }}
            />
          ))}
        </div>
      ) : (
        <div className="cover-blank">
          <BookOpen size={large ? 44 : 32} strokeWidth={1.4} aria-hidden="true" />
          <span>Recipes coming soon</span>
        </div>
      )}
      <span className="cover-count">
        {items.length} {items.length === 1 ? 'recipe' : 'recipes'}
      </span>
    </div>
  );
}

export default function CookbookCard({ cookbook, recipes }) {
  return (
    <Link to={`/cookbooks/${cookbook.id}`} className="cookbook-card">
      <CookbookCover cookbook={cookbook} recipes={recipes} />
      <div className="cookbook-card-info">
        <h3>{cookbook.title}</h3>
        <p>{cookbook.description}</p>
      </div>
    </Link>
  );
}
