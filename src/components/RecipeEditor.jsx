import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ImagePlus, LoaderCircle, Plus, Store, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { CATEGORY_META, fallbackImage, formatPrice } from '../lib/format.js';
import { resizeImageFile } from '../lib/image.js';
import StoreProductPicker from './StoreProductPicker.jsx';

const emptyIngredient = () => ({ amount: '', unit: '', name: '', note: '', key: Math.random().toString(36).slice(2) });
const emptyStep = () => ({ text: '', key: Math.random().toString(36).slice(2) });

function parseAmountInput(value) {
  if (value === '' || value === null || value === undefined) return null;
  const raw = String(value).trim().replace(',', '.');
  if (!raw) return null;
  const unicodeMap = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
  let total = 0;
  let rest = raw;
  let matched = false;
  const unicode = rest.match(/^(\d+)?\s*([¼½¾⅓⅔⅛])/);
  if (unicode) {
    total += Number(unicode[1] || 0) + unicodeMap[unicode[2]];
    rest = rest.slice(unicode[0].length).trim();
    matched = true;
  }
  const mixed = rest.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed && Number(mixed[3]) > 0) {
    total += Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
    matched = true;
    rest = '';
  }
  const fraction = rest.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction && Number(fraction[2]) > 0) {
    total += Number(fraction[1]) / Number(fraction[2]);
    matched = true;
    rest = '';
  }
  if (!matched) {
    if (rest === '') return total > 0 ? total : null;
    const number = Number(rest);
    return Number.isFinite(number) && number > 0 ? number : null;
  }
  if (rest === '') return total > 0 ? total : null;
  const extra = Number(rest);
  return Number.isFinite(extra) ? total + extra : total > 0 ? total : null;
}

function toInitialForm(initial) {
  return {
    title: initial?.title || '',
    description: initial?.description || '',
    category: initial?.category || 'dinner',
    image: initial?.image || '',
    prepTime: initial?.prepTime ?? 10,
    cookTime: initial?.cookTime ?? 20,
    baseServings: initial?.baseServings ?? 4,
    difficulty: initial?.difficulty || 'Easy',
    private: Boolean(initial?.private),
    ingredients:
      initial?.ingredients?.length > 0
        ? initial.ingredients.map((item) => ({
            amount: item.amount ?? '',
            unit: item.unit || '',
            name: item.name || '',
            note: item.note || '',
            product: item.product || null,
            key: Math.random().toString(36).slice(2)
          }))
        : [emptyIngredient()],
    steps:
      initial?.steps?.length > 0
        ? initial.steps.map((text) => ({ text, key: Math.random().toString(36).slice(2) }))
        : [emptyStep()],
    equipment: (initial?.equipment || []).join('\n'),
    tags: (initial?.tags || []).join(', ')
  };
}

// Picks up edits saved on this device after a reload, when a draft key is given.
function readEditorDraft(draftKey, initial) {
  if (!draftKey) return toInitialForm(initial);
  try {
    const raw = window.localStorage.getItem(draftKey);
    if (raw) {
      const saved = JSON.parse(raw);
      if (
        saved &&
        typeof saved === 'object' &&
        typeof saved.title === 'string' &&
        Array.isArray(saved.ingredients) &&
        saved.ingredients.length > 0 &&
        Array.isArray(saved.steps) &&
        saved.steps.length > 0
      ) {
        return {
          ...toInitialForm(initial),
          ...saved,
          ingredients: saved.ingredients.map((item) => ({
            ...emptyIngredient(),
            ...item,
            key: item?.key || Math.random().toString(36).slice(2)
          })),
          steps: saved.steps.map((item) => ({
            ...emptyStep(),
            ...item,
            key: item?.key || Math.random().toString(36).slice(2)
          }))
        };
      }
    }
  } catch {
    // A broken draft falls back to the recipe data.
  }
  return toInitialForm(initial);
}

export default function RecipeEditor({
  initial,
  mode = 'create',
  submitLabel = 'Save recipe',
  cookbooks = [],
  settings = null,
  showCookbooks = false,
  draftKey = '',
  onSave,
  onCancel
}) {
  const stores = settings?.stores || [];
  const activeStoreId = settings?.activeStoreId || '';
  const [form, setForm] = useState(() => readEditorDraft(draftKey, initial));

  useEffect(() => {
    if (!draftKey) return;
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(form));
    } catch {
      // A full storage quota should not block editing.
    }
  }, [draftKey, form]);
  const [selectedCookbooks, setSelectedCookbooks] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const photoInputRef = useRef(null);

  const filledIngredientCount = useMemo(
    () => form.ingredients.filter((item) => item.name.trim()).length,
    [form.ingredients]
  );
  const filledStepCount = useMemo(() => form.steps.filter((step) => step.text.trim()).length, [form.steps]);

  const updateField = (field, value) => setForm((previous) => ({ ...previous, [field]: value }));

  const handlePhotoFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setPhotoBusy(true);
    try {
      const dataUrl = await resizeImageFile(file, { maxSize: 1600, quality: 0.82 });
      const { url } = await api.uploadImage(dataUrl);
      updateField('image', url);
    } catch (error) {
      setPhotoError(error.message || 'Could not upload that photo. Try another image.');
    } finally {
      setPhotoBusy(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const updateIngredient = (index, field, value) =>
    setForm((previous) => ({
      ...previous,
      ingredients: previous.ingredients.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    }));

  const addIngredient = () =>
    setForm((previous) => ({ ...previous, ingredients: [...previous.ingredients, emptyIngredient()] }));

  const addStoreIngredient = (product) => {
    setForm((previous) => {
      const rows = previous.ingredients.map((item) => ({ ...item }));
      const last = rows[rows.length - 1];
      const row = {
        amount: '',
        unit: '',
        name: product.name.toLowerCase(),
        note: '',
        product,
        key: Math.random().toString(36).slice(2)
      };
      const lastEmpty = last && !last.name.trim() && !last.amount && !last.unit && !last.note && !last.product;
      if (lastEmpty) rows[rows.length - 1] = row;
      else rows.push(row);
      return { ...previous, ingredients: rows };
    });
  };

  const storeNameFor = (product) =>
    stores.find((store) => store.id === product.storeId)?.name || product.storeName || 'Store';

  const removeIngredient = (index) =>
    setForm((previous) => ({
      ...previous,
      ingredients:
        previous.ingredients.length === 1
          ? [emptyIngredient()]
          : previous.ingredients.filter((_, i) => i !== index)
    }));

  const updateStep = (index, value) =>
    setForm((previous) => ({
      ...previous,
      steps: previous.steps.map((step, i) => (i === index ? { ...step, text: value } : step))
    }));

  const addStep = () => setForm((previous) => ({ ...previous, steps: [...previous.steps, emptyStep()] }));

  const removeStep = (index) =>
    setForm((previous) => ({
      ...previous,
      steps: previous.steps.length === 1 ? [emptyStep()] : previous.steps.filter((_, i) => i !== index)
    }));

  const toggleCookbook = (id) =>
    setSelectedCookbooks((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    if (!form.title.trim()) {
      setError('Give the recipe a title before saving.');
      return;
    }
    const ingredients = form.ingredients
      .map((item) => ({
        amount: parseAmountInput(item.amount),
        unit: item.unit.trim().toLowerCase(),
        name: item.name.trim().toLowerCase(),
        note: item.note.trim(),
        product: item.product || null
      }))
      .filter((item) => item.name);
    if (!ingredients.length) {
      setError('Add at least one ingredient with a name.');
      return;
    }
    const steps = form.steps.map((step) => step.text.trim()).filter(Boolean);
    if (!steps.length) {
      setError('Add at least one method step.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      image: form.image.trim(),
      prepTime: Number(form.prepTime) || 0,
      cookTime: Number(form.cookTime) || 0,
      baseServings: Math.max(1, Math.round(Number(form.baseServings) || 4)),
      difficulty: form.difficulty,
      private: Boolean(form.private),
      ingredients,
      steps,
      equipment: form.equipment
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean),
      sourceType: initial?.sourceType || 'manual',
      sourceName: initial?.sourceName || 'Your kitchen',
      sourceUrl: initial?.sourceUrl || ''
    };

    setSaving(true);
    setError('');
    try {
      await onSave(payload, selectedCookbooks);
      if (draftKey) {
        try {
          window.localStorage.removeItem(draftKey);
        } catch {
          // Nothing to clear.
        }
      }
    } catch (err) {
      setError(err.message || 'Could not save the recipe. Please try again.');
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <form className="recipe-editor" onSubmit={handleSubmit} noValidate>
      <div className="editor-topbar">
        <div>
          <p className="eyebrow">Recipe editor</p>
          <h2>{mode === 'edit' ? 'Polish your recipe.' : 'Give it a quick check.'}</h2>
          <p className="muted">
            {mode === 'edit'
              ? 'Update anything that needs a tweak. Your ratings and share link stay the same.'
              : 'Edit any detail, then save it to your kitchen. You can always change it later.'}
          </p>
        </div>
        <div className="editor-top-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Check size={17} aria-hidden="true" />
            {saving ? 'Saving…' : submitLabel}
          </button>
        </div>
      </div>

      {error ? (
        <div className="form-error-banner" role="alert">
          {error}
        </div>
      ) : null}

      <div className="editor-grid">
        <div className="editor-main">
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-step">01</span>
              <div>
                <h3>The essentials</h3>
                <p>A strong title and a line about why you saved it.</p>
              </div>
            </div>
            <label className="field">
              <span className="field-label">Recipe title</span>
              <input
                className="input input-title"
                value={form.title}
                onChange={(event) => updateField('title', event.target.value)}
                placeholder="e.g. Sunday tomato galette"
                maxLength={160}
              />
            </label>
            <label className="field">
              <span className="field-label">Short description</span>
              <textarea
                className="input textarea"
                rows={3}
                value={form.description}
                onChange={(event) => updateField('description', event.target.value)}
                placeholder="What makes this recipe worth cooking?"
                maxLength={900}
              />
            </label>
            <label className="private-toggle">
              <input
                type="checkbox"
                checked={Boolean(form.private)}
                onChange={(event) => updateField('private', event.target.checked)}
              />
              <span>
                <strong>Keep this recipe private</strong>
                <span>Only you can see it. Leave it unchecked to show it to everyone on this server.</span>
              </span>
            </label>
            <div className="field">
              <span className="field-label">Meal</span>
              <div className="category-picker" role="group" aria-label="Meal category">
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    className={`category-option ${form.category === key ? 'is-active' : ''}`}
                    style={{ '--option-color': meta.color, '--option-soft': meta.soft }}
                    aria-pressed={form.category === key}
                    onClick={() => updateField('category', key)}
                  >
                    <span className="category-option-dot" />
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field photo-field">
              <span className="field-label">Recipe photo <em>optional</em></span>
              <div className="photo-editor-row">
                <div className="photo-editor-preview">
                  {form.image ? (
                    <img
                      src={form.image}
                      alt="Recipe photo preview"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = fallbackImage(form.category);
                      }}
                    />
                  ) : (
                    <span aria-hidden="true"><ImagePlus size={24} /></span>
                  )}
                </div>
                <div className="photo-editor-controls">
                  <div className="photo-editor-buttons">
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={photoBusy}
                    >
                      {photoBusy ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <ImagePlus size={15} aria-hidden="true" />}
                      {photoBusy ? 'Uploading…' : 'Upload photo'}
                    </button>
                    {form.image ? (
                      <button type="button" className="text-action" onClick={() => updateField('image', '')}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    onChange={handlePhotoFile}
                    aria-label="Upload a recipe photo"
                  />
                  <label className="field photo-link-field">
                    <span className="field-label">Or paste an image link</span>
                    <input
                      className="input"
                      type="url"
                      value={form.image.startsWith('/') ? '' : form.image}
                      onChange={(event) => updateField('image', event.target.value)}
                      placeholder="https://…"
                    />
                  </label>
                </div>
              </div>
              {photoError ? <p className="form-error" role="alert">{photoError}</p> : null}
              <span className="field-hint">Upload a photo from your device, or paste a link. Leave it empty for a ready-made cover.</span>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-head">
              <span className="form-step">02</span>
              <div>
                <h3>Ingredients</h3>
                <p>{filledIngredientCount} added. These amounts scale when you change servings.</p>
              </div>
            </div>
            <div className="ingredient-edit-head" aria-hidden="true">
              <span>Amount</span>
              <span>Unit</span>
              <span>Ingredient</span>
              <span>Note</span>
              <span />
            </div>
            <div className="ingredient-edit-list">
              {form.ingredients.map((item, index) => (
                <div className="ingredient-edit-item" key={item.key}>
                  <div className="ingredient-edit-row">
                    <input
                      className="input"
                      inputMode="decimal"
                      value={item.amount}
                      onChange={(event) => updateIngredient(index, 'amount', event.target.value)}
                      placeholder="1½"
                      aria-label={`Amount for ingredient ${index + 1}`}
                    />
                    <input
                      className="input"
                      value={item.unit}
                      onChange={(event) => updateIngredient(index, 'unit', event.target.value)}
                      placeholder="cup"
                      aria-label={`Unit for ingredient ${index + 1}`}
                    />
                    <input
                      className="input"
                      value={item.name}
                      onChange={(event) => updateIngredient(index, 'name', event.target.value)}
                      placeholder="Ingredient name"
                      aria-label={`Name for ingredient ${index + 1}`}
                    />
                    <input
                      className="input"
                      value={item.note}
                      onChange={(event) => updateIngredient(index, 'note', event.target.value)}
                      placeholder="chopped, optional…"
                      aria-label={`Note for ingredient ${index + 1}`}
                    />
                    <button
                      type="button"
                      className="icon-btn subtle"
                      onClick={() => removeIngredient(index)}
                      aria-label={`Remove ingredient ${index + 1}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {item.product ? (
                    <div className="ingredient-edit-product">
                      <Store size={14} aria-hidden="true" />
                      <span>
                        {storeNameFor(item.product)} ·{' '}
                        {[item.product.brand, item.product.name, item.product.size].filter(Boolean).join(' ')}
                        {item.product.price !== null && item.product.price !== undefined
                          ? ` · ${formatPrice(item.product.price)}`
                          : ''}
                      </span>
                      <button
                        type="button"
                        className="text-action"
                        onClick={() => updateIngredient(index, 'product', null)}
                      >
                        Remove link
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="ingredient-edit-actions">
              <button type="button" className="btn btn-soft btn-sm" onClick={addIngredient}>
                <Plus size={15} aria-hidden="true" />
                Add ingredient
              </button>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setPickerOpen(true)}>
                <Store size={15} aria-hidden="true" />
                Pick from a store
              </button>
            </div>
            <p className="field-hint">
              Pick a product from a store to link it to an ingredient. The shopping list then shows the exact product and its store price.
            </p>
          </section>

          <section className="form-card">
            <div className="form-card-head">
              <span className="form-step">03</span>
              <div>
                <h3>Method</h3>
                <p>{filledStepCount} {filledStepCount === 1 ? 'step' : 'steps'}. Keep each step short and clear.</p>
              </div>
            </div>
            <div className="step-edit-list">
              {form.steps.map((step, index) => (
                <div className="step-edit-row" key={step.key}>
                  <span className="step-edit-num" aria-hidden="true">{index + 1}</span>
                  <textarea
                    className="input textarea"
                    rows={2}
                    value={step.text}
                    onChange={(event) => updateStep(index, event.target.value)}
                    placeholder={index === 0 ? 'Preheat the oven to 400°F. Meanwhile, …' : 'Describe the next step…'}
                    aria-label={`Step ${index + 1}`}
                  />
                  <button
                    type="button"
                    className="icon-btn subtle"
                    onClick={() => removeStep(index)}
                    aria-label={`Remove step ${index + 1}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-soft btn-sm" onClick={addStep}>
              <Plus size={15} aria-hidden="true" />
              Add step
            </button>
          </section>
        </div>

        <aside className="editor-side">
          <section className="form-card">
            <div className="form-card-head compact">
              <span className="form-step">04</span>
              <div>
                <h3>At a glance</h3>
                <p>Times are in minutes.</p>
              </div>
            </div>
            <div className="two-col-fields">
              <label className="field">
                <span className="field-label">Prep time</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  max="1440"
                  value={form.prepTime}
                  onChange={(event) => updateField('prepTime', event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Cook time</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  max="1440"
                  value={form.cookTime}
                  onChange={(event) => updateField('cookTime', event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Base servings</span>
                <input
                  className="input"
                  type="number"
                  min="1"
                  max="100"
                  value={form.baseServings}
                  onChange={(event) => updateField('baseServings', event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Difficulty</span>
                <select
                  className="input select"
                  value={form.difficulty}
                  onChange={(event) => updateField('difficulty', event.target.value)}
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Advanced</option>
                </select>
              </label>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card-head compact">
              <span className="form-step">05</span>
              <div>
                <h3>Tools &amp; cookware</h3>
                <p>Pots, pans and tools you will need.</p>
              </div>
            </div>
            <label className="field">
              <span className="field-label sr-only">Tools and cookware, one per line</span>
              <textarea
                className="input textarea"
                rows={5}
                value={form.equipment}
                onChange={(event) => updateField('equipment', event.target.value)}
                placeholder={'Large skillet\nWooden spoon\nMeasuring cups'}
              />
              <span className="field-hint">One tool or pan per line.</span>
            </label>
          </section>

          <section className="form-card">
            <div className="form-card-head compact">
              <span className="form-step">06</span>
              <div>
                <h3>Tags</h3>
                <p>Help future you find this recipe.</p>
              </div>
            </div>
            <label className="field">
              <span className="field-label sr-only">Tags, separated by commas</span>
              <input
                className="input"
                value={form.tags}
                onChange={(event) => updateField('tags', event.target.value)}
                placeholder="weeknight, one-pan, vegetarian"
              />
              <span className="field-hint">Separate tags with commas.</span>
            </label>
          </section>

          {showCookbooks && cookbooks.length > 0 ? (
            <section className="form-card">
              <div className="form-card-head compact">
                <span className="form-step">07</span>
                <div>
                  <h3>Add to cookbooks</h3>
                  <p>Optional — pick as many as you like.</p>
                </div>
              </div>
              <div className="cookbook-checklist">
                {cookbooks.map((cookbook) => (
                  <label key={cookbook.id} className="cookbook-check">
                    <input
                      type="checkbox"
                      checked={selectedCookbooks.includes(cookbook.id)}
                      onChange={() => toggleCookbook(cookbook.id)}
                    />
                    <span className="cookbook-check-dot" style={{ background: cookbook.accent || '#c65f3c' }} />
                    <span className="cookbook-check-name">{cookbook.title}</span>
                    <span className="cookbook-check-count">{cookbook.recipeIds.length}</span>
                  </label>
                ))}
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      <div className="editor-bottom-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
          <Check size={18} aria-hidden="true" />
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>

      <StoreProductPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        stores={stores}
        activeStoreId={activeStoreId}
        onPick={addStoreIngredient}
      />
    </form>
  );
}
