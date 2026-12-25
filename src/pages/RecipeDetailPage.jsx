import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  ChefHat,
  ChevronLeft,
  Clock,
  CookingPot,
  Copy,
  Download,
  ExternalLink,
  Flame,
  History as HistoryIcon,
  Link2,
  LoaderCircle,
  Lock,
  Minus,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  ShoppingBasket,
  Star,
  StickyNote,
  Trash2,
  Users,
  Utensils,
  X
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import PrintRecipe from '../components/PrintRecipe.jsx';
import RecipeCard from '../components/RecipeCard.jsx';
import Stars, { RatingInput } from '../components/Stars.jsx';
import { api } from '../api.js';
import {
  CATEGORY_META,
  copyText,
  fallbackImage,
  formatDuration,
  formatFactor,
  formatPrice,
  formatRating,
  getAverageRating,
  scaleAmount,
  sourceLabel,
  totalTime
} from '../lib/format.js';
import { formatConvertedQuantity } from '../lib/convert.js';
import { dateKey, formatCookedDate } from '../lib/dates.js';

const PLANNER_MEALS = ['breakfast', 'lunch', 'dinner'];
const plannerMealFor = (recipe) => (PLANNER_MEALS.includes(recipe?.category) ? recipe.category : 'dinner');

function ToolIcon({ name }) {
  const n = String(name).toLowerCase();
  let Icon = Utensils;
  if (/oven|bake|grill|flame|air fryer|toaster|broil/.test(n)) Icon = Flame;
  else if (/pot|pan|skillet|wok|saucepan|dish|sheet|griddle|dutch|tray/.test(n)) Icon = CookingPot;
  else if (/bowl|whisk|spoon|spatula|tongs|ladle|brush|rolling|colander|sieve|measuring|scale|thermometer|blender|processor|jar|container/.test(n)) {
    Icon = ChefHat;
  } else if (/knife|cut|board|grater|slicer|scissor|peeler/.test(n)) Icon = Utensils;
  return <Icon size={17} strokeWidth={1.7} aria-hidden="true" />;
}

export default function RecipeDetailPage() {
  const { id } = useParams();
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const recipe = data.recipes.find((item) => item.id === id);

  const [servings, setServings] = useState(recipe?.baseServings || 4);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [visibilityBusy, setVisibilityBusy] = useState(false);
  const [savingShared, setSavingShared] = useState(false);
  const [addingList, setAddingList] = useState(false);
  const [listFlash, setListFlash] = useState(false);
  const flashTimer = useRef(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareBusy, setShareBusy] = useState(false);
  const [copyDone, setCopyDone] = useState(false);

  const [cookbookOpen, setCookbookOpen] = useState(false);
  const [pickedCookbooks, setPickedCookbooks] = useState([]);
  const [savingCookbooks, setSavingCookbooks] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [unitsBusy, setUnitsBusy] = useState(false);
  const [notes, setNotes] = useState(recipe?.notes || '');
  const [notesBusy, setNotesBusy] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planDate, setPlanDate] = useState(() => dateKey(new Date()));
  const [planMeal, setPlanMeal] = useState(() => plannerMealFor(recipe));
  const [planBusy, setPlanBusy] = useState(false);
  const [madeOpen, setMadeOpen] = useState(false);
  const [madeDate, setMadeDate] = useState(() => dateKey(new Date()));
  const [madeNote, setMadeNote] = useState('');
  const [madeBusy, setMadeBusy] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(null);

  useEffect(() => {
    setServings(recipe?.baseServings || 4);
    setListFlash(false);
    window.clearTimeout(flashTimer.current);
  }, [id, recipe?.baseServings]);

  useEffect(() => {
    setNotes(recipe?.notes || '');
    setPlanMeal(plannerMealFor(recipe));
    setPlanDate(dateKey(new Date()));
    setMadeNote('');
    setMadeDate(dateKey(new Date()));
  }, [id, recipe?.category]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  const related = useMemo(() => {
    if (!recipe) return [];
    const sameCategory = data.recipes
      .filter((item) => item.id !== recipe.id && item.category === recipe.category)
      .sort((a, b) => getAverageRating(b) - getAverageRating(a));
    const others = data.recipes
      .filter((item) => item.id !== recipe.id && item.category !== recipe.category)
      .sort((a, b) => getAverageRating(b) - getAverageRating(a));
    return [...sameCategory, ...others].slice(0, 3);
  }, [data.recipes, recipe]);

  if (!recipe) {
    return (
      <div className="page">
        <div className="empty-state tall">
          <span className="empty-icon">
            <Utensils size={30} />
          </span>
          <p className="eyebrow">Recipe not found</p>
          <h1>This recipe has left the kitchen.</h1>
          <p>It may have been deleted, or the link may be out of date.</p>
          <div className="empty-actions">
            <Link to="/recipes" className="btn btn-primary">Back to my recipes</Link>
            <Link to="/discover" className="btn btn-soft">Browse Discover</Link>
          </div>
        </div>
      </div>
    );
  }

  const readOnly = Boolean(recipe.readOnly);
  const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';
  const safeServings = Math.min(100, Math.max(1, Math.round(Number(servings) || recipe.baseServings)));
  const factor = safeServings / recipe.baseServings;
  const scaled = factor !== 1;
  const avg = getAverageRating(recipe);
  const memberCookbooks = data.cookbooks.filter((cookbook) => cookbook.recipeIds.includes(recipe.id));
  const memberCookbookIds = new Set(memberCookbooks.map((cookbook) => cookbook.id));

  const changeServings = (value) => {
    if (value === '') {
      setServings('');
      return;
    }
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return;
    setServings(Math.min(100, Math.max(1, n)));
  };

  const stepServings = (delta) => {
    changeServings(Math.min(100, Math.max(1, safeServings + delta)));
  };

  const handleSaveShared = async () => {
    if (savingShared || !readOnly) return;
    setSavingShared(true);
    try {
      const { recipe: saved, existing } = await api.saveSharedRecipe(recipe.id);
      await refresh();
      notify(
        existing
          ? `“${saved.title}” is already in your kitchen. Opening your saved copy.`
          : `“${saved.title}” was saved to your kitchen.`
      );
      navigate(`/recipes/${saved.id}`);
    } catch (error) {
      notify(error.message || 'Could not save that recipe to your kitchen.', 'error');
    } finally {
      setSavingShared(false);
    }
  };

  const handleRate = async (rating) => {
    if (ratingBusy) return;
    setRatingBusy(true);
    const hadRating = Boolean(recipe.userRating);
    try {
      await api.rateRecipe(recipe.id, rating);
      await refresh();
      notify(hadRating ? 'Your rating was updated.' : 'Thanks for rating this recipe.');
    } catch (error) {
      notify(error.message || 'Could not save your rating.', 'error');
    } finally {
      setRatingBusy(false);
    }
  };

  const handleToggleVisibility = async () => {
    if (visibilityBusy || readOnly) return;
    setVisibilityBusy(true);
    const wasPrivate = Boolean(recipe.private);
    try {
      await api.setRecipePrivate(recipe.id, !wasPrivate);
      await refresh();
      notify(wasPrivate ? 'This recipe is now shared with everyone.' : 'This recipe is now private. Only you can see it.');
    } catch (error) {
      notify(error.message || 'Could not change who can see this recipe.', 'error');
    } finally {
      setVisibilityBusy(false);
    }
  };

  const handleAddToShopping = async () => {
    if (addingList) return;
    setAddingList(true);
    try {
      const result = await api.addRecipeToShopping(recipe.id, safeServings);
      await refresh();
      setListFlash(true);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setListFlash(false), 2600);
      notify(
        `Added ${result.addedLines} ${result.addedLines === 1 ? 'ingredient' : 'ingredients'} for ${safeServings} ${safeServings === 1 ? 'serving' : 'servings'} to your shopping list.`
      );
    } catch (error) {
      notify(error.message || 'Could not add the ingredients to your shopping list.', 'error');
    } finally {
      setAddingList(false);
    }
  };

  const openShare = async () => {
    setShareOpen(true);
    setCopyDone(false);
    if (shareUrl) return;
    setShareBusy(true);
    try {
      const { token } = await api.shareRecipe(recipe.id);
      setShareUrl(`${window.location.origin}/share/${token}`);
    } catch (error) {
      notify(error.message || 'Could not create a share link.', 'error');
      setShareOpen(false);
    } finally {
      setShareBusy(false);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopyDone(true);
      notify('Share link copied to your clipboard.');
      window.setTimeout(() => setCopyDone(false), 2200);
    } else {
      notify('Could not copy the link. Select it and copy it manually.', 'error');
    }
  };

  const handleDeviceShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: recipe.title,
          text: `${recipe.title} — a recipe from my mise cookbook.`,
          url: shareUrl
        });
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        notify('Could not open the share sheet. Copy the link instead.', 'error');
      }
    }
  };

  const openCookbookPicker = () => {
    setPickedCookbooks(memberCookbooks.map((cookbook) => cookbook.id));
    setCookbookOpen(true);
  };

  const togglePickedCookbook = (cookbookId) =>
    setPickedCookbooks((previous) =>
      previous.includes(cookbookId)
        ? previous.filter((item) => item !== cookbookId)
        : [...previous, cookbookId]
    );

  const saveCookbooks = async () => {
    const picked = new Set(pickedCookbooks);
    const toAdd = pickedCookbooks.filter((cookbookId) => !memberCookbookIds.has(cookbookId));
    const toRemove = memberCookbooks
      .map((cookbook) => cookbook.id)
      .filter((cookbookId) => !picked.has(cookbookId));
    if (toAdd.length === 0 && toRemove.length === 0) {
      setCookbookOpen(false);
      return;
    }
    setSavingCookbooks(true);
    try {
      await Promise.all([
        ...toAdd.map((cookbookId) => api.addRecipeToCookbook(cookbookId, recipe.id)),
        ...toRemove.map((cookbookId) => api.removeRecipeFromCookbook(cookbookId, recipe.id))
      ]);
      await refresh();
      notify('Cookbook shelves updated.');
      setCookbookOpen(false);
    } catch (error) {
      notify(error.message || 'Could not update your cookbooks.', 'error');
    } finally {
      setSavingCookbooks(false);
    }
  };

  const toggleUnits = async () => {
    if (unitsBusy) return;
    const next = units === 'metric' ? 'original' : 'metric';
    setUnitsBusy(true);
    try {
      await api.updateSettings({ units: next });
      await refresh();
      notify(next === 'metric' ? 'Showing ingredients in metric units.' : 'Showing ingredients in original units.');
    } catch (error) {
      notify(error.message || 'Could not change the unit display.', 'error');
    } finally {
      setUnitsBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    if (notesBusy) return;
    setNotesBusy(true);
    try {
      const result = await api.updateRecipeNotes(recipe.id, notes);
      setNotes(result.recipe.notes || '');
      await refresh();
      notify('Your private note was saved.');
    } catch (error) {
      notify(error.message || 'Could not save your note.', 'error');
    } finally {
      setNotesBusy(false);
    }
  };

  const handleAddToPlan = async () => {
    if (planBusy) return;
    setPlanBusy(true);
    try {
      await api.addMealPlanEntry({
        date: planDate,
        meal: planMeal,
        recipeId: recipe.id,
        servings: safeServings
      });
      await refresh();
      setPlanOpen(false);
      notify(`Added to your meal plan for ${new Date(`${planDate}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}.`);
    } catch (error) {
      notify(error.message || 'Could not add this recipe to your meal plan.', 'error');
    } finally {
      setPlanBusy(false);
    }
  };

  const handleLogMade = async () => {
    if (madeBusy) return;
    setMadeBusy(true);
    try {
      await api.markCooked(recipe.id, { date: madeDate, note: madeNote.trim() });
      await refresh();
      setMadeOpen(false);
      setMadeNote('');
      notify('Saved to your cooking history.');
    } catch (error) {
      notify(error.message || 'Could not save that you made this recipe.', 'error');
    } finally {
      setMadeBusy(false);
    }
  };

  const handleDeleteHistory = async (entryId) => {
    if (historyBusy) return;
    setHistoryBusy(entryId);
    try {
      await api.deleteHistoryEntry(recipe.id, entryId);
      await refresh();
      notify('History entry removed.');
    } catch (error) {
      notify(error.message || 'Could not remove that history entry.', 'error');
    } finally {
      setHistoryBusy(null);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await api.deleteRecipe(recipe.id);
      await refresh();
      notify(`“${recipe.title}” was removed from your kitchen.`);
      setDeleteOpen(false);
      navigate('/recipes');
    } catch (error) {
      notify(error.message || 'Could not delete the recipe.', 'error');
      setDeleting(false);
    }
  };

  return (
    <div className="page recipe-detail-page">
      <div className="detail-topbar">
        <Link to="/recipes" className="back-link">
          <ChevronLeft size={17} aria-hidden="true" />
          All recipes
        </Link>
        {readOnly ? (
          <span className="shared-readonly-pill">
            <Users size={14} aria-hidden="true" />
            Shared by {recipe.sharedBy}
          </span>
        ) : (
          <div className="detail-tools">
            <Link to={`/recipes/${recipe.id}/edit`} className="icon-label-btn">
              <Pencil size={15} aria-hidden="true" />
              Edit
            </Link>
            <button type="button" className="icon-label-btn danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={15} aria-hidden="true" />
              Delete
            </button>
          </div>
        )}
      </div>

      <article className="detail-hero">
        <div className="detail-photo">
          <img
            src={recipe.image || fallbackImage(recipe.category)}
            alt={recipe.title}
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = fallbackImage(recipe.category);
            }}
          />
          <span className="badge detail-photo-badge" style={{ '--badge-color': meta.color, '--badge-soft': meta.soft }}>
            {meta.label}
          </span>
          <span className="detail-photo-rating">
            <Star size={13} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
            {formatRating(recipe)}
          </span>
        </div>

        <div className="detail-intro">
          <div className="detail-kicker">
            <span className="detail-source">
              {recipe.sourceUrl ? (
                <a href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">From {sourceLabel(recipe)}</a>
              ) : (
                <>From {sourceLabel(recipe)}</>
              )}
            </span>
            {recipe.cookCount > 0 ? (
              <span className="made-tag">
                <HistoryIcon size={13} aria-hidden="true" />
                Made {recipe.cookCount} {recipe.cookCount === 1 ? 'time' : 'times'}
              </span>
            ) : null}
          </div>
          <h1>{recipe.title}</h1>
          <p className="detail-desc">{recipe.description}</p>
          {Number(recipe.estimatedCost?.perServing) > 0 ? (
            <p className="detail-cost-note">
              Rough cost: about ${Number(recipe.estimatedCost.perServing).toFixed(2)} a serving (US dollars).
            </p>
          ) : null}
          {readOnly ? (
            <p className="visibility-note">
              <Users size={14} aria-hidden="true" />
              Shared by {recipe.sharedBy}. You can cook it, plan it and add it to your lists. Only {recipe.sharedBy} can edit or remove it.
            </p>
          ) : (
            <p className={`visibility-note ${recipe.private ? 'is-private' : ''}`}>
              {recipe.private ? <Lock size={14} aria-hidden="true" /> : <Users size={14} aria-hidden="true" />}
              <span>
                {recipe.private
                  ? 'Private — only you can see this recipe.'
                  : 'Shared — everyone on this server can see this recipe.'}
              </span>
              <button
                type="button"
                className="text-action"
                onClick={handleToggleVisibility}
                disabled={visibilityBusy}
              >
                {visibilityBusy ? 'Saving…' : recipe.private ? 'Share with everyone' : 'Make private'}
              </button>
            </p>
          )}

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
                <span>Base servings</span>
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

          <div className="rating-block">
            <div className="rating-summary">
              <Stars value={avg} size={18} />
              <strong>{avg ? avg.toFixed(1) : 'Not rated yet'}</strong>
              {recipe.ratingCount ? <span>({recipe.ratingCount} {recipe.ratingCount === 1 ? 'rating' : 'ratings'})</span> : null}
            </div>
            {!readOnly ? (
              <div className="rating-action">
                <span>{recipe.userRating ? 'Your rating' : 'Tap to rate'}</span>
                <RatingInput value={recipe.userRating} onChange={handleRate} disabled={ratingBusy} />
              </div>
            ) : null}
          </div>

          <div className="detail-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={handleAddToShopping} disabled={addingList}>
              {listFlash ? <Check size={18} aria-hidden="true" /> : <ShoppingBasket size={18} aria-hidden="true" />}
              {addingList
                ? 'Adding to list…'
                : listFlash
                  ? 'Added to shopping list'
                  : `Add to shopping list · ${safeServings} ${safeServings === 1 ? 'serving' : 'servings'}`}
            </button>
            <Link to={`/recipes/${recipe.id}/cook?servings=${safeServings}`} className="btn btn-dark btn-lg">
              <ChefHat size={18} aria-hidden="true" />
              Start cooking
            </Link>
            <button type="button" className="btn btn-soft btn-lg" onClick={() => setPlanOpen(true)}>
              <CalendarDays size={17} aria-hidden="true" />
              Add to plan
            </button>
            <button
              type="button"
              className="btn btn-soft btn-lg"
              onClick={() => window.print()}
              title="Choose “Save as PDF” in the print window to keep a PDF copy."
            >
              <Printer size={17} aria-hidden="true" />
              Print / PDF
            </button>
            {!readOnly ? (
              <button type="button" className="btn btn-soft btn-lg" onClick={openShare}>
                <Share2 size={17} aria-hidden="true" />
                Share
              </button>
            ) : null}
            <button type="button" className="btn btn-soft btn-lg" onClick={openCookbookPicker}>
              <BookMarked size={17} aria-hidden="true" />
              {memberCookbooks.length ? 'Saved in cookbooks' : 'Add to cookbook'}
            </button>
            {readOnly ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={handleSaveShared} disabled={savingShared}>
                {savingShared ? (
                  <LoaderCircle size={17} className="spin" aria-hidden="true" />
                ) : (
                  <Download size={17} aria-hidden="true" />
                )}
                {savingShared ? 'Saving…' : 'Save to my kitchen'}
              </button>
            ) : null}
          </div>

          {recipe.tags.length > 0 ? (
            <div className="detail-tags">
              {recipe.tags.map((tag) => (
                <span className="tag" key={tag}>{tag}</span>
              ))}
            </div>
          ) : null}
        </div>
      </article>

      <div className="detail-body">
        <div className="detail-main">
          <section className="ingredients-block">
            <div className="section-heading">
              <div>
                <p className="eyebrow">What you need</p>
                <h2>Ingredients</h2>
              </div>
              <div className="ing-head-tools">
                <button
                  type="button"
                  className="unit-toggle"
                  onClick={toggleUnits}
                  disabled={unitsBusy}
                  title="Switch ingredient units"
                >
                  {units === 'metric' ? 'Show original units' : 'Show metric'}
                </button>
                <span className="scale-pill">
                  {scaled ? `${formatFactor(factor)}× batch` : `Serves ${recipe.baseServings}`}
                </span>
              </div>
            </div>
            <p className="scale-note" aria-live="polite">
              {scaled
                ? `Scaled for ${safeServings} ${safeServings === 1 ? 'serving' : 'servings'} — amounts update automatically.`
                : 'These amounts make the original number of servings. Change the servings to scale them.'}
            </p>
            <ul className="ingredient-list">
              {recipe.ingredients.map((ingredient, index) => {
                const amount = scaleAmount(ingredient.amount, factor);
                const quantity = amount !== null ? formatConvertedQuantity(amount, ingredient.unit, units) : '';
                return (
                  <li key={`${ingredient.name}-${index}`}>
                    <span className="ing-bullet" aria-hidden="true" />
                    <div className="ing-text">
                      {quantity ? (
                        <strong className="ing-amount" key={`${safeServings}-${index}`}>
                          {quantity}
                        </strong>
                      ) : null}
                      <span className="ing-name">{ingredient.name}</span>
                      {ingredient.note ? <span className="ing-note">, {ingredient.note}</span> : null}
                      {ingredient.product ? (
                        <span className="ing-product">
                          {ingredient.product.storeName || 'Store'} ·{' '}
                          {[ingredient.product.brand, ingredient.product.name, ingredient.product.size].filter(Boolean).join(' ')}
                          {ingredient.product.price !== null && ingredient.product.price !== undefined
                            ? ` · ${formatPrice(ingredient.product.price)}`
                            : ''}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="method-block">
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

        <aside className="detail-side">
          <section className="side-card scaler-card">
            <div className="side-card-head">
              <span className="side-icon"><Users size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Adjust quantity</p>
                <h3>How many servings?</h3>
              </div>
            </div>
            <p className="scaler-hint">Pick a number and every ingredient amount follows along.</p>
            <div className="serving-stepper">
              <button
                type="button"
                onClick={() => stepServings(-1)}
                disabled={safeServings <= 1}
                aria-label="Decrease servings"
              >
                <Minus size={19} aria-hidden="true" />
              </button>
              <label className="stepper-value">
                <span className="sr-only">Number of servings</span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  inputMode="numeric"
                  value={servings}
                  onChange={(event) => changeServings(event.target.value)}
                  onBlur={() => {
                    if (servings === '' || !Number.isFinite(Number(servings))) setServings(recipe.baseServings);
                  }}
                />
                <span>{safeServings === 1 ? 'serving' : 'servings'}</span>
              </label>
              <button
                type="button"
                onClick={() => stepServings(1)}
                disabled={safeServings >= 100}
                aria-label="Increase servings"
              >
                <Plus size={19} aria-hidden="true" />
              </button>
            </div>
            <div className="scaler-foot">
              <span>{scaled ? `${formatFactor(factor)}× the original recipe` : 'Original recipe amounts'}</span>
              {scaled ? (
                <button type="button" className="text-action" onClick={() => changeServings(recipe.baseServings)}>
                  <RotateCcw size={13} aria-hidden="true" />
                  Reset
                </button>
              ) : null}
            </div>
          </section>

          <section className="side-card tools-panel">
            <div className="side-card-head">
              <span className="side-icon"><CookingPot size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Tools &amp; cookware</p>
                <h3>Pots, pans &amp; tools</h3>
              </div>
            </div>
            {recipe.equipment.length > 0 ? (
              <ul className="tool-list">
                {recipe.equipment.map((tool) => (
                  <li key={tool}>
                    <span className="tool-icon"><ToolIcon name={tool} /></span>
                    <span>{tool}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="side-empty">No tools or cookware listed yet. Add them from the edit page.</p>
            )}
          </section>

          {!readOnly ? (
          <section className="side-card notes-card">
            <div className="side-card-head">
              <span className="side-icon"><StickyNote size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Private notes</p>
                <h3>Your notes</h3>
              </div>
            </div>
            <textarea
              className="input textarea notes-input"
              rows={5}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Tweak the salt? Swap an ingredient? Keep it here."
              aria-label="Private notes for this recipe"
              maxLength={4000}
            />
            <div className="notes-foot">
              <span>{notes.length}/4000</span>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={handleSaveNotes}
                disabled={notesBusy || notes === (recipe.notes || '')}
              >
                <Check size={14} aria-hidden="true" />
                {notesBusy ? 'Saving…' : 'Save note'}
              </button>
            </div>
          </section>
          ) : null}

          {!readOnly ? (
          <section className="side-card history-card">
            <div className="side-card-head">
              <span className="side-icon"><HistoryIcon size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Cooking history</p>
                <h3>Made it?</h3>
              </div>
            </div>
            {recipe.cookCount > 0 ? (
              <p className="history-summary">
                Cooked {recipe.cookCount} {recipe.cookCount === 1 ? 'time' : 'times'}
                {recipe.lastCookedAt ? ` · last on ${formatCookedDate(recipe.lastCookedAt)}` : ''}
              </p>
            ) : (
              <p className="side-empty">Cooked this? Log it so you remember what you changed.</p>
            )}
            {recipe.history?.length > 0 ? (
              <ul className="history-list">
                {recipe.history.slice(0, 4).map((entry) => (
                  <li key={entry.id}>
                    <div>
                      <strong>{formatCookedDate(entry.cookedAt)}</strong>
                      {entry.note ? <span>{entry.note}</span> : null}
                    </div>
                    <button
                      type="button"
                      className="icon-btn subtle"
                      onClick={() => handleDeleteHistory(entry.id)}
                      disabled={historyBusy === entry.id}
                      aria-label={`Remove history entry from ${formatCookedDate(entry.cookedAt)}`}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <button
              type="button"
              className="btn btn-soft btn-sm btn-block"
              onClick={() => {
                setMadeDate(dateKey(new Date()));
                setMadeNote('');
                setMadeOpen(true);
              }}
            >
              <HistoryIcon size={14} aria-hidden="true" />
              I made this
            </button>
          </section>
          ) : null}

          <section className="side-card cookbook-panel">
            <div className="side-card-head">
              <span className="side-icon"><BookMarked size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Cookbooks</p>
                <h3>On your shelves</h3>
              </div>
            </div>
            {memberCookbooks.length > 0 ? (
              <div className="cookbook-chips">
                {memberCookbooks.map((cookbook) => (
                  <Link
                    key={cookbook.id}
                    to={`/cookbooks/${cookbook.id}`}
                    className="cookbook-chip"
                    style={{ '--chip': cookbook.accent || '#c65f3c' }}
                  >
                    <span />
                    {cookbook.title}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="side-empty">Not in a cookbook yet. Add it to a shelf so it is easy to find.</p>
            )}
            <button type="button" className="btn btn-soft btn-sm btn-block" onClick={openCookbookPicker}>
              <Pencil size={14} aria-hidden="true" />
              {memberCookbooks.length ? 'Edit cookbooks' : 'Add to a cookbook'}
            </button>
          </section>

          {recipe.sourceUrl ? (
            <a className="side-card source-card" href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">
              <span className="side-icon"><Link2 size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Original source</p>
                <strong>View on {recipe.sourceName || 'the web'}</strong>
              </div>
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          ) : null}
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="related-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Keep cooking</p>
              <h2>You might also like.</h2>
            </div>
            <Link to="/discover" className="text-link">
              <BookOpen size={15} aria-hidden="true" />
              Find more in Discover
            </Link>
          </div>
          <div className="recipe-grid">
            {related.map((item) => (
              <RecipeCard key={item.id} recipe={item} />
            ))}
          </div>
        </section>
      ) : null}

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} className="share-modal" label="Share recipe">
        <div className="modal-head">
          <span className="modal-icon"><Share2 size={21} aria-hidden="true" /></span>
          <p className="eyebrow">Share recipe</p>
          <h2>Pass it on.</h2>
          <p>Anyone with this link can view the recipe, ingredients and method.</p>
        </div>
        {shareBusy ? (
          <div className="share-loading">Creating your share link…</div>
        ) : shareUrl ? (
          <>
            <div className="share-preview">
              <img src={recipe.image || fallbackImage(recipe.category)} alt="" />
              <div>
                <strong>{recipe.title}</strong>
                <span>
                  {meta.label} · Serves {recipe.baseServings} · {formatDuration(totalTime(recipe))}
                </span>
              </div>
            </div>
            <label className="field">
              <span className="field-label">Shareable link</span>
              <div className="share-link-row">
                <input
                  className="input"
                  readOnly
                  value={shareUrl}
                  onFocus={(event) => event.target.select()}
                  aria-label="Shareable link"
                />
                <button type="button" className="btn btn-primary" onClick={handleCopyLink}>
                  {copyDone ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
                  {copyDone ? 'Copied' : 'Copy link'}
                </button>
              </div>
            </label>
            <p className="share-note">The link stays the same when you edit the recipe. Removing the recipe turns the link off.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShareOpen(false)}>Done</button>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                <button type="button" className="btn btn-soft" onClick={handleDeviceShare}>
                  <Share2 size={16} aria-hidden="true" />
                  Share via…
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <p className="share-loading">Preparing your link…</p>
        )}
      </Modal>

      <Modal open={cookbookOpen} onClose={() => !savingCookbooks && setCookbookOpen(false)} className="pick-modal" label="Choose cookbooks">
        <div className="modal-head">
          <span className="modal-icon"><BookMarked size={21} aria-hidden="true" /></span>
          <p className="eyebrow">Cookbooks</p>
          <h2>Where should it live?</h2>
          <p>Pick the shelves this recipe belongs on. You can change this any time.</p>
        </div>
        {data.cookbooks.length > 0 ? (
          <>
            <div className="cookbook-pick-list">
              {data.cookbooks.map((cookbook) => (
                <label key={cookbook.id} className={`cookbook-pick ${pickedCookbooks.includes(cookbook.id) ? 'is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={pickedCookbooks.includes(cookbook.id)}
                    onChange={() => togglePickedCookbook(cookbook.id)}
                  />
                  <span className="cookbook-pick-dot" style={{ background: cookbook.accent || '#c65f3c' }} />
                  <span className="cookbook-pick-text">
                    <strong>{cookbook.title}</strong>
                    <span>{cookbook.recipeIds.length} {cookbook.recipeIds.length === 1 ? 'recipe' : 'recipes'}</span>
                  </span>
                  <span className="cookbook-pick-check"><Check size={14} aria-hidden="true" /></span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setCookbookOpen(false)} disabled={savingCookbooks}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={saveCookbooks} disabled={savingCookbooks}>
                {savingCookbooks ? 'Saving…' : 'Save shelves'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mini-empty">You do not have any cookbooks yet. Create one to start sorting your recipes.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setCookbookOpen(false)}>Cancel</button>
              <Link to="/cookbooks" className="btn btn-primary" onClick={() => setCookbookOpen(false)}>
                Go to cookbooks
              </Link>
            </div>
          </>
        )}
      </Modal>

      <Modal open={planOpen} onClose={() => !planBusy && setPlanOpen(false)} className="plan-quick-modal" label="Add recipe to meal plan">
        <div className="modal-head">
          <span className="modal-icon"><CalendarDays size={21} aria-hidden="true" /></span>
          <p className="eyebrow">Meal plan</p>
          <h2>When will you cook it?</h2>
          <p>“{recipe.title}” will be saved for {safeServings} {safeServings === 1 ? 'serving' : 'servings'}.</p>
        </div>
        <div className="two-col-fields">
          <label className="field">
            <span className="field-label">Day</span>
            <input
              className="input"
              type="date"
              value={planDate}
              min={dateKey(new Date())}
              onChange={(event) => setPlanDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Meal</span>
            <select className="input select" value={planMeal} onChange={(event) => setPlanMeal(event.target.value)}>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
            </select>
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setPlanOpen(false)} disabled={planBusy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleAddToPlan} disabled={planBusy || !planDate}>
            {planBusy ? 'Adding…' : 'Add to meal plan'}
          </button>
        </div>
      </Modal>

      <Modal open={madeOpen} onClose={() => !madeBusy && setMadeOpen(false)} className="made-modal" label="Log that you made this recipe">
        <div className="modal-head">
          <span className="modal-icon"><HistoryIcon size={21} aria-hidden="true" /></span>
          <p className="eyebrow">Cooking history</p>
          <h2>I made this.</h2>
          <p>Save the date and a private note about what you changed or would do again.</p>
        </div>
        <label className="field">
          <span className="field-label">Day</span>
          <input
            className="input"
            type="date"
            value={madeDate}
            max={dateKey(new Date())}
            onChange={(event) => setMadeDate(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Note <em>optional</em></span>
          <textarea
            className="input textarea"
            rows={3}
            value={madeNote}
            onChange={(event) => setMadeNote(event.target.value)}
            placeholder="Used less salt, doubled the sauce…"
            maxLength={500}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setMadeOpen(false)} disabled={madeBusy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleLogMade} disabled={madeBusy}>
            {madeBusy ? 'Saving…' : 'Save to history'}
          </button>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)} className="confirm-modal" label="Remove recipe">
        <span className="modal-icon danger"><Trash2 size={21} aria-hidden="true" /></span>
        <h2>Remove this recipe?</h2>
        <p>
          “{recipe.title}” will be removed from your recipes, cookbooks and meal plan. Items already on your shopping list will stay.
          This cannot be undone.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Removing…' : 'Remove recipe'}
          </button>
        </div>
      </Modal>

      <PrintRecipe recipe={recipe} servings={safeServings} units={units} />
    </div>
  );
}
