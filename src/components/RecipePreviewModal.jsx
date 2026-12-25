import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  Download,
  ExternalLink,
  Globe,
  LoaderCircle,
  RefreshCw,
  Users
} from 'lucide-react';
import Modal from './Modal.jsx';
import { CATEGORY_META, formatAmount, formatDuration, totalTime } from '../lib/format.js';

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
  previewNote = ''
}) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteBusy, setPasteBusy] = useState(false);
  const [pasteError, setPasteError] = useState('');

  useEffect(() => {
    if (!open) {
      setPasteOpen(false);
      setPasteText('');
      setPasteError('');
      setPasteBusy(false);
    }
  }, [open]);

  const canPaste = Boolean(onUsePaste);
  const categoryMeta = recipe ? CATEGORY_META[recipe.category] : null;
  const minutes = recipe ? totalTime(recipe) : 0;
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
                {recipe.baseServings ? (
                  <span>
                    <Users size={14} aria-hidden="true" />
                    Serves {recipe.baseServings}
                  </span>
                ) : null}
                {categoryMeta ? <span>{categoryMeta.label}</span> : null}
              </div>
            </div>

            <section className="published-preview-section">
              <h3>Ingredients</h3>
              <ul className="ingredient-list">
                {(recipe.ingredients || []).map((ingredient, index) => {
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
