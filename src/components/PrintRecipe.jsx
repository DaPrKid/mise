import { formatConvertedQuantity } from '../lib/convert.js';
import { CATEGORY_META, fallbackImage, formatDuration, scaleAmount, sourceLabel, totalTime } from '../lib/format.js';

export default function PrintRecipe({ recipe, servings, units = 'original' }) {
  const safeServings = Math.min(100, Math.max(1, Math.round(Number(servings) || recipe.baseServings)));
  const factor = safeServings / recipe.baseServings;
  const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
  const scaledLine =
    factor === 1
      ? `${recipe.baseServings} ${recipe.baseServings === 1 ? 'serving' : 'servings'}`
      : `${safeServings} ${safeServings === 1 ? 'serving' : 'servings'} (scaled from ${recipe.baseServings})`;

  return (
    <div className="print-sheet" aria-hidden="true">
      <header className="print-head">
        <div className="print-title-block">
          <p className="print-eyebrow">mise · {meta.label} · {formatDuration(totalTime(recipe))}</p>
          <h1>{recipe.title}</h1>
          <p className="print-desc">{recipe.description}</p>
          <p className="print-meta">
            Prep {formatDuration(recipe.prepTime)} · Cook {formatDuration(recipe.cookTime)} · {scaledLine} · {recipe.difficulty}
            {units === 'metric' ? ' · Metric units' : ''}
          </p>
        </div>
        <img
          className="print-photo"
          src={recipe.image || fallbackImage(recipe.category)}
          alt=""
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = fallbackImage(recipe.category);
          }}
        />
      </header>

      <div className="print-columns">
        <section className="print-ingredients">
          <h2>Ingredients</h2>
          <ul>
            {recipe.ingredients.map((ingredient, index) => {
              const quantity = formatConvertedQuantity(scaleAmount(ingredient.amount, factor), ingredient.unit, units);
              return (
                <li key={`${ingredient.name}-${index}`}>
                  {quantity ? <strong>{quantity} </strong> : null}
                  {ingredient.name}
                  {ingredient.note ? `, ${ingredient.note}` : ''}
                </li>
              );
            })}
          </ul>
          {recipe.equipment?.length > 0 ? (
            <>
              <h2>Tools &amp; cookware</h2>
              <ul className="print-tools">
                {recipe.equipment.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </>
          ) : null}
        </section>

        <section className="print-method">
          <h2>Method</h2>
          <ol>
            {recipe.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      </div>

      <footer className="print-foot">
        From{' '}
        {recipe.sourceUrl ? (
          <a href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">{sourceLabel(recipe)}</a>
        ) : (
          sourceLabel(recipe)
        )}
        {recipe.sourceUrl ? (
          <> · <a href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">{recipe.sourceUrl}</a></>
        ) : null} · Saved in mise
      </footer>
    </div>
  );
}
