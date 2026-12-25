import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Download,
  ExternalLink,
  Globe,
  LoaderCircle,
  RefreshCw,
  ShoppingBasket,
  Users
} from 'lucide-react';
import Modal from './Modal.jsx';
import { CATEGORY_META, formatAmount, formatDuration, totalTime } from '../lib/format.js';
import { convertAmount } from '../lib/convert.js';

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Shows one recipe before saving. It works for web recipes and for recipes from another kitchen.
// When a site blocks reading, people can paste the recipe text and finish the import inside the same box.
export default function RecipePreviewModal({
  open,
  onClose,
  label,
  accent = '#c65f3c',
  eyebrow,
  title,
  loading = false,
  loadingText = 'Reading the recipe…',
  error = '',
  recipe = null,
  notice = '',
  originalUrl = '',
  savedRecipe = null,
  saving = false,
  saveLabel = 'Save to my kitchen',
  savingLabel = 'Saving…',
  openSavedLabel = 'Open your saved recipe',
  onSave,
  onRetry,
  onUsePaste,
  previewNote = '',
  units = 'original',
  onAddToPlan,
  onAddToShopping,
  actionBusy = ''
}) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteBusy, setPasteBusy] = useState(false);
  const [pasteError, setPasteError] = useState('');
  const [planOpen, setPlanOpen] = useState(false);
  const [planDate, setPlanDate] = useState(() => localDateKey());
  const [planMeal, setPlanMeal] = useState('dinner');
  const [servings, setServings] = useState(4);

  useEffect(() => {
    if (!open) {
      setPasteOpen(false);
      setPasteText('');
      setPasteError('');
      setPasteBusy(false);
      setPlanOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setPlanOpen(false);
    setPlanDate(localDateKey());
    setPlanMeal(['breakfast', 'lunch', 'dinner'].includes(recipe?.category) ? recipe.category : 'dinner');
    setServings(Number(recipe?.baseServings) || 4);
  }, [open, recipe?.title, recipe?.category, recipe?.baseServings]);

  const canPaste = Boolean(onUsePaste);
  const categoryMeta = recipe ? CATEGORY_META[recipe.category] : null;
  const minutes = recipe ? totalTime(recipe) : 0;
  const costPerServing = Number(recipe?.estimatedCost?.perServing) || 0;
  const baseServings = Number(recipe?.baseServings) || 0;
  const safeServings = Math.min(100, Math.max(1, Number(servings) || baseServings || 4));
  const scale = baseServings > 0 ? safeServings / baseServings : 1;
  const scaledCost = costPerServing > 0 ? costPerServing * safeServings : 0;
  const pasteBoxVisible = canPaste && (pasteOpen || (Boolean(error) && !recipe));

  const submitPaste = async () => {
    if (!onUsePaste || pasteBusy) return;
    if (pasteText.trim().length < 20) {
      setPasteError('Paste the recipe text with ingredients and steps first.');
      return;
    }
    setPasteBusy(true);
    setPasteError('');
    try {
      await onUsePaste(pasteText.trim());
      setPasteOpen(false);
    } catch (pasteProblem) {
      setPasteError(pasteProblem.message || 'We could not read that text. Check that it has ingredients and steps.');
    } finally {
      setPasteBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="published-recipe-modal"
      label={label || (recipe?.title ? `${recipe.title} recipe` : 'Recipe')}
    >
      <div className="published-modal-hero" style={{ '--cb-accent': accent }}>
        {recipe?.image ? (
          <img
            src={recipe.image}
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
        {loading && !recipe ? (
          <div className="published-modal-state">
            <LoaderCircle size={24} className="spin" aria-hidden="true" />
            <h2>{loadingText}</h2>
            <p>This can take a few seconds.</p>
          </div>
        ) : error && !recipe ? (
          <div className="published-modal-state">
            <span className="modal-icon">
              <Globe size={21} aria-hidden="true" />
            </span>
            <h2>We could not read this recipe.</h2>
            <p>{error}</p>
            <div className="modal-actions">
              {originalUrl ? (
                <a href={originalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-soft">
                  <ExternalLink size={15} aria-hidden="true" />
                  Open original page
                </a>
              ) : null}
              {onRetry ? (
                <button type="button" className="btn btn-primary" onClick={onRetry} disabled={pasteBusy}>
                  <RefreshCw size={15} aria-hidden="true" />
                  Try again
                </button>
              ) : null}
            </div>
            {canPaste ? (
              <p className="published-paste-hint">
                Or copy the ingredients and method from that page, then paste them below. You can save the recipe
                without leaving this box.
              </p>
            ) : null}
          </div>
        ) : recipe ? (
          <>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <div className="published-modal-head">
              {eyebrow ? null : <p className="eyebrow">Recipe preview</p>}
              <h2>{recipe.title || title}</h2>
              {recipe.description ? <p>{recipe.description}</p> : null}
              <div className="published-modal-meta">
                {minutes > 0 ? (
                  <span>
                    <Clock size={14} aria-hidden="true" />
                    {formatDuration(minutes)}
                  </span>
                ) : null}
                {baseServings > 0 ? (
                  <span className="preview-servings">
                    <Users size={14} aria-hidden="true" />
                    Serves
                    <button
                      type="button"
                      className="preview-servings-btn"
                      onClick={() => setServings((value) => Math.max(1, safeServings - 1))}
                      disabled={safeServings <= 1}
                      aria-label="Fewer servings"
                    >
                      −
                    </button>
                    <strong aria-live="polite">{safeServings}</strong>
                    <button
                      type="button"
                      className="preview-servings-btn"
                      onClick={() => setServings((value) => Math.min(100, safeServings + 1))}
                      disabled={safeServings >= 100}
                      aria-label="More servings"
                    >
                      +
                    </button>
                  </span>
                ) : null}
                {categoryMeta ? <span>{categoryMeta.label}</span> : null}
                {costPerServing > 0 ? (
                  <span title="Rough supermarket estimate in US dollars">
                    About ${costPerServing.toFixed(2)} a serving · ${scaledCost.toFixed(2)} for {safeServings}{' '}
                    {safeServings === 1 ? 'serving' : 'servings'}
                  </span>
                ) : null}
              </div>
            </div>

            <section className="published-preview-section">
              <h3>Ingredients</h3>
              <ul className="ingredient-list">
                {(recipe.ingredients || []).map((ingredient, index) => {
                  const rawAmount = ingredient.amount;
                  const scaledAmount =
                    rawAmount !== null && rawAmount !== undefined && rawAmount !== '' && Number.isFinite(Number(rawAmount))
                      ? Math.round(Number(rawAmount) * scale * 100) / 100
                      : rawAmount;
                  const shown =
                    units === 'metric'
                      ? convertAmount(scaledAmount, ingredient.unit, 'metric')
                      : { amount: scaledAmount, unit: ingredient.unit };
                  const amount =
                    shown.amount !== null && shown.amount !== undefined && shown.amount !== ''
                      ? formatAmount(shown.amount)
                      : '';
                  const unit =
                    shown.unit && !['whole', 'item', 'items'].includes(String(shown.unit).toLowerCase())
                      ? String(shown.unit)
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
              {(recipe.steps || []).length > 0 ? (
                <ol className="method-list">
                  {(recipe.steps || []).map((step, index) => (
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

            {notice ? <p className="published-preview-note">{notice}</p> : null}

            <div className="modal-actions">
              {originalUrl ? (
                <a href={originalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
                  <ExternalLink size={15} aria-hidden="true" />
                  Open original page
                </a>
              ) : null}
              {canPaste && !pasteOpen ? (
                <button type="button" className="text-action" onClick={() => setPasteOpen(true)}>
                  Use pasted text instead
                </button>
              ) : null}
              {onAddToShopping ? (
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => onAddToShopping(safeServings)}
                  disabled={actionBusy === 'shop' || saving}
                >
                  {actionBusy === 'shop' ? (
                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  ) : (
                    <ShoppingBasket size={15} aria-hidden="true" />
                  )}
                  {actionBusy === 'shop' ? 'Adding to list…' : 'Add to shopping list'}
                </button>
              ) : null}
              {onAddToPlan ? (
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => setPlanOpen((value) => !value)}
                  disabled={actionBusy === 'plan' || saving}
                  aria-expanded={planOpen}
                >
                  <CalendarDays size={15} aria-hidden="true" />
                  Add to meal plan
                </button>
              ) : null}
              {savedRecipe ? (
                <Link to={`/recipes/${savedRecipe.id}`} className="btn btn-primary" onClick={onClose}>
                  <BookOpen size={15} aria-hidden="true" />
                  {openSavedLabel}
                </Link>
              ) : onSave ? (
                <button type="button" className="btn btn-primary" onClick={onSave} disabled={saving}>
                  {saving ? (
                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  ) : (
                    <Download size={15} aria-hidden="true" />
                  )}
                  {saving ? savingLabel : saveLabel}
                </button>
              ) : null}
            </div>

            {planOpen && onAddToPlan ? (
              <div className="published-plan-box">
                <h3>Add to your meal plan</h3>
                <p>
                  This saves “{recipe.title || title}” to your kitchen if it is not there yet, then adds it to your
                  plan.
                </p>
                <div className="published-plan-fields">
                  <label>
                    <span>Day</span>
                    <input
                      type="date"
                      className="input"
                      value={planDate}
                      onChange={(event) => setPlanDate(event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Meal</span>
                    <select
                      className="input select"
                      value={planMeal}
                      onChange={(event) => setPlanMeal(event.target.value)}
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="dinner">Dinner</option>
                    </select>
                  </label>
                  <label>
                    <span>Servings</span>
                    <input
                      type="number"
                      className="input"
                      min="1"
                      max="500"
                      value={safeServings}
                      onChange={(event) => setServings(event.target.value)}
                    />
                  </label>
                </div>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setPlanOpen(false)}
                    disabled={actionBusy === 'plan'}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      onAddToPlan({ date: planDate, meal: planMeal, servings: safeServings })
                    }
                    disabled={actionBusy === 'plan' || !planDate}
                  >
                    {actionBusy === 'plan' ? (
                      <LoaderCircle size={15} className="spin" aria-hidden="true" />
                    ) : (
                      <Check size={15} aria-hidden="true" />
                    )}
                    {actionBusy === 'plan' ? 'Adding…' : 'Add to plan'}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        ) : !loading && !canPaste ? (
          <div className="published-modal-state">
            <span className="modal-icon">
              <Globe size={21} aria-hidden="true" />
            </span>
            <h2>{title || 'Recipe preview'}</h2>
            {previewNote ? <p>{previewNote}</p> : null}
          </div>
        ) : null}

        {pasteBoxVisible ? (
          <div className="published-paste-box">
            <h3>Paste the recipe text</h3>
            <p>
              Copy the ingredients and method from the original page, then paste them here. Add the words
              “Ingredients” and “Instructions” so mise can split the text.
            </p>
            <textarea
              className="input published-paste-input"
              rows={8}
              value={pasteText}
              onChange={(event) => {
                setPasteText(event.target.value);
                setPasteError('');
              }}
              placeholder={'Ingredients\n2 eggs\n1 cup flour\n\nInstructions\nMix everything and bake it.'}
              aria-label="Recipe text"
            />
            {pasteError ? (
              <p className="form-error" role="alert">
                {pasteError}
              </p>
            ) : null}
            <div className="modal-actions">
              {pasteOpen && recipe ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setPasteOpen(false)}
                  disabled={pasteBusy}
                >
                  Cancel
                </button>
              ) : null}
              <button type="button" className="btn btn-primary" onClick={submitPaste} disabled={pasteBusy}>
                {pasteBusy ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : null}
                {pasteBusy ? 'Reading text…' : 'Read pasted text'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
