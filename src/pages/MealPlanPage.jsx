import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  CalendarDays,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Minus,
  Plus,
  Search,
  Share2,
  ShoppingBasket,
  X
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { api } from '../api.js';
import { searchRecipes } from '../../shared/recipeSearch.js';
import {
  CATEGORY_META,
  copyText,
  fallbackImage,
  formatDuration,
  totalTime
} from '../lib/format.js';
import {
  MEAL_LABELS,
  MEAL_ORDER,
  addDays,
  dateKey,
  formatWeekRange,
  isSameDay,
  parseDateKey,
  startOfWeek,
  weekDays
} from '../lib/dates.js';

export default function MealPlanPage() {
  const { data, refresh, notify } = useOutletContext();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [picker, setPicker] = useState(null);
  const [query, setQuery] = useState('');
  const [addingId, setAddingId] = useState(null);
  const [busyEntry, setBusyEntry] = useState(null);
  const [clearingDay, setClearingDay] = useState(null);
  const [shoppingBusy, setShoppingBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const startKey = dateKey(weekStart);
  const endKey = dateKey(addDays(weekStart, 6));
  const todayKey = dateKey(new Date());
  const currentWeek = startKey === dateKey(startOfWeek(new Date()));

  const recipeById = useMemo(() => new Map(data.recipes.map((recipe) => [recipe.id, recipe])), [data.recipes]);
  const weekEntries = useMemo(
    () => (data.mealPlan || []).filter((entry) => entry.date >= startKey && entry.date <= endKey),
    [data.mealPlan, startKey, endKey]
  );

  const entriesFor = (dayKey, meal) =>
    weekEntries
      .filter((entry) => entry.date === dayKey && entry.meal === meal && recipeById.has(entry.recipeId))
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));

  const pickerRecipes = useMemo(
    () => searchRecipes(data.recipes, query).map((entry) => entry.item),
    [data.recipes, query]
  );

  const openPicker = (date, meal) => {
    setPicker({ date, meal });
    setQuery('');
  };

  const closePicker = () => {
    if (addingId) return;
    setPicker(null);
    setQuery('');
  };

  const handleAdd = async (recipe) => {
    if (!picker || addingId) return;
    setAddingId(recipe.id);
    try {
      await api.addMealPlanEntry({
        date: picker.date,
        meal: picker.meal,
        recipeId: recipe.id,
        servings: recipe.baseServings
      });
      await refresh();
      const dayLabel = parseDateKey(picker.date).toLocaleDateString('en-US', { weekday: 'long' });
      notify(`Added “${recipe.title}” to ${dayLabel} ${MEAL_LABELS[picker.meal].toLowerCase()}.`);
      setPicker(null);
      setQuery('');
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your plan.', 'error');
    } finally {
      setAddingId(null);
    }
  };

  const changeServings = async (entry, delta) => {
    if (busyEntry) return;
    const next = Math.min(100, Math.max(1, entry.servings + delta));
    if (next === entry.servings) return;
    setBusyEntry(entry.id);
    try {
      await api.updateMealPlanEntry(entry.id, { servings: next });
      await refresh();
    } catch (error) {
      notify(error.message || 'Could not change the servings.', 'error');
    } finally {
      setBusyEntry(null);
    }
  };

  const changeLeftovers = async (entry, delta) => {
    if (busyEntry) return;
    const current = Number(entry.leftoverServings) || 0;
    const next = Math.min(entry.servings, Math.max(0, current + delta));
    if (next === current) return;
    setBusyEntry(entry.id);
    try {
      await api.updateMealPlanEntry(entry.id, { leftoverServings: next });
      await refresh();
    } catch (error) {
      notify(error.message || 'Could not change the leftover servings.', 'error');
    } finally {
      setBusyEntry(null);
    }
  };

  const openShare = async () => {
    if (shareBusy) return;
    setShareOpen(true);
    setShareUrl('');
    setShareCopied(false);
    setShareBusy(true);
    try {
      const { token } = await api.sharePlan(startKey, endKey);
      setShareUrl(`${window.location.origin}/share/plan/${token}`);
    } catch (error) {
      notify(error.message || 'Could not create a share link for this week.', 'error');
      setShareOpen(false);
    } finally {
      setShareBusy(false);
    }
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    if (ok) {
      setShareCopied(true);
      notify('Meal plan link copied to your clipboard.');
      window.setTimeout(() => setShareCopied(false), 2200);
    } else {
      notify('Could not copy the link. Select it and copy it manually.', 'error');
    }
  };

  const shareDevice = async () => {
    if (!shareUrl || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: `Meal plan · ${formatWeekRange(weekStart)}`,
        text: 'Our meal plan for the week, from mise.',
        url: shareUrl
      });
    } catch (error) {
      if (error?.name !== 'AbortError') {
        notify('Could not open the share sheet. Copy the link instead.', 'error');
      }
    }
  };

  const removeEntry = async (entry) => {
    if (busyEntry) return;
    setBusyEntry(entry.id);
    try {
      await api.deleteMealPlanEntry(entry.id);
      await refresh();
      notify('Removed from your meal plan.');
    } catch (error) {
      notify(error.message || 'Could not remove that planned meal.', 'error');
    } finally {
      setBusyEntry(null);
    }
  };

  const clearDay = async (dayKey) => {
    if (clearingDay) return;
    const entries = weekEntries.filter((entry) => entry.date === dayKey);
    if (!entries.length) return;
    setClearingDay(dayKey);
    try {
      await Promise.all(entries.map((entry) => api.deleteMealPlanEntry(entry.id)));
      await refresh();
      notify('That day is clear.');
    } catch (error) {
      notify(error.message || 'Could not clear that day.', 'error');
    } finally {
      setClearingDay(null);
    }
  };

  const addWeekToShopping = async () => {
    if (shoppingBusy || !weekEntries.length) return;
    setShoppingBusy(true);
    try {
      const result = await api.addMealPlanToShopping(startKey, endKey);
      await refresh();
      const skipped = result.skippedCooked
        ? ` Skipped ${result.skippedCooked} ${result.skippedCooked === 1 ? 'meal' : 'meals'} already marked cooked.`
        : '';
      notify(
        `Added ${result.entriesAdded} planned ${result.entriesAdded === 1 ? 'meal' : 'meals'} (${result.addedLines} ${result.addedLines === 1 ? 'ingredient' : 'ingredients'}) to your shopping list.${skipped}`
      );
    } catch (error) {
      notify(error.message || 'Could not add the week to your shopping list.', 'error');
    } finally {
      setShoppingBusy(false);
    }
  };

  const pickerDayLabel = picker
    ? parseDateKey(picker.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    : '';

  return (
    <div className="page plan-page">
      <header className="page-heading plan-heading">
        <div>
          <p className="eyebrow">Meal plan</p>
          <h1>What are we eating <em>this week?</em></h1>
          <p className="lede">
            Give every day a little shape. Add recipes to breakfast, lunch or dinner, then send the whole week to your shopping list.
          </p>
        </div>
      </header>

      <div className="plan-toolbar">
        <div className="week-switcher">
          <button type="button" className="week-arrow" onClick={() => setWeekStart((prev) => addDays(prev, -7))} aria-label="Previous week">
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <div className="week-switcher-label">
            <strong>{formatWeekRange(weekStart)}</strong>
            <span>{weekEntries.length} {weekEntries.length === 1 ? 'meal' : 'meals'} planned</span>
          </div>
          <button type="button" className="week-arrow" onClick={() => setWeekStart((prev) => addDays(prev, 7))} aria-label="Next week">
            <ChevronRight size={19} aria-hidden="true" />
          </button>
          {!currentWeek ? (
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setWeekStart(startOfWeek(new Date()))}>
              This week
            </button>
          ) : null}
        </div>
        <div className="plan-toolbar-actions">
          <button type="button" className="btn btn-soft btn-lg" onClick={openShare} disabled={shareBusy}>
            <Share2 size={18} aria-hidden="true" />
            {shareBusy ? 'Preparing link…' : 'Share week'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={addWeekToShopping}
            disabled={!weekEntries.length || shoppingBusy}
          >
            <ShoppingBasket size={18} aria-hidden="true" />
            {shoppingBusy ? 'Adding to list…' : 'Add week to shopping list'}
          </button>
        </div>
      </div>

      <div className="plan-board">
        <div className="plan-board-head" aria-hidden="true">
          <span>Day</span>
          {MEAL_ORDER.map((meal) => (
            <span key={meal}>{MEAL_LABELS[meal]}</span>
          ))}
        </div>

        {days.map((day) => {
          const dayKey = dateKey(day);
          const today = isSameDay(day, new Date());
          const dayEntries = weekEntries.filter((entry) => entry.date === dayKey && recipeById.has(entry.recipeId));
          return (
            <div className={`plan-day ${today ? 'is-today' : ''}`} key={dayKey}>
              <div className="plan-day-label">
                <span className="plan-weekday">{day.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                <strong>{day.getDate()}</strong>
                <span className="plan-month">{day.toLocaleDateString('en-US', { month: 'short' })}</span>
                {today ? <em>Today</em> : null}
                {dayEntries.length > 0 ? (
                  <button
                    type="button"
                    className="plan-clear-day"
                    onClick={() => clearDay(dayKey)}
                    disabled={clearingDay === dayKey}
                  >
                    {clearingDay === dayKey ? 'Clearing…' : 'Clear day'}
                  </button>
                ) : null}
              </div>

              {MEAL_ORDER.map((meal) => (
                <div className={`plan-slot plan-slot-${meal}`} key={meal}>
                  <span className="plan-slot-label">{MEAL_LABELS[meal]}</span>
                  {entriesFor(dayKey, meal).map((entry) => {
                    const recipe = recipeById.get(entry.recipeId);
                    return (
                      <div className="plan-entry" key={entry.id}>
                        <Link to={`/recipes/${recipe.id}`} className="plan-entry-main">
                          <img
                            src={recipe.image || fallbackImage(recipe.category)}
                            alt=""
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.onerror = null;
                              event.currentTarget.src = fallbackImage(recipe.category);
                            }}
                          />
                          <span>
                            <strong>{recipe.title}</strong>
                            <em><Clock size={12} aria-hidden="true" /> {formatDuration(totalTime(recipe))}</em>
                          </span>
                        </Link>
                        <div className="plan-entry-foot">
                          <div className="plan-servings">
                            <button
                              type="button"
                              onClick={() => changeServings(entry, -1)}
                              disabled={busyEntry === entry.id || entry.servings <= 1}
                              aria-label={`Fewer servings for ${recipe.title}`}
                            >
                              <Minus size={13} aria-hidden="true" />
                            </button>
                            <span>{entry.servings} {entry.servings === 1 ? 'serving' : 'servings'}</span>
                            <button
                              type="button"
                              onClick={() => changeServings(entry, 1)}
                              disabled={busyEntry === entry.id || entry.servings >= 100}
                              aria-label={`More servings for ${recipe.title}`}
                            >
                              <Plus size={13} aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="icon-btn subtle"
                            onClick={() => removeEntry(entry)}
                            disabled={busyEntry === entry.id}
                            aria-label={`Remove ${recipe.title} from the plan`}
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
                        {entry.cookedAt ? (
                          <div className="plan-cooked">
                            <span className="plan-cooked-badge"><Check size={12} aria-hidden="true" /> Cooked</span>
                            <div className="plan-leftovers">
                              <button
                                type="button"
                                onClick={() => changeLeftovers(entry, -1)}
                                disabled={busyEntry === entry.id || (Number(entry.leftoverServings) || 0) <= 0}
                                aria-label={`Fewer leftover servings for ${recipe.title}`}
                              >
                                <Minus size={12} aria-hidden="true" />
                              </button>
                              <span>
                                {Number(entry.leftoverServings) || 0}{' '}
                                {(Number(entry.leftoverServings) || 0) === 1 ? 'serving' : 'servings'} left over
                              </span>
                              <button
                                type="button"
                                onClick={() => changeLeftovers(entry, 1)}
                                disabled={busyEntry === entry.id || (Number(entry.leftoverServings) || 0) >= entry.servings}
                                aria-label={`More leftover servings for ${recipe.title}`}
                              >
                                <Plus size={12} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <Link
                            to={`/recipes/${recipe.id}/cook?plan=${entry.id}&servings=${entry.servings}`}
                            className="plan-cook-link"
                          >
                            <ChefHat size={14} aria-hidden="true" />
                            Cook &amp; mark cooked
                          </Link>
                        )}
                      </div>
                    );
                  })}
                  <button type="button" className="plan-add-btn" onClick={() => openPicker(dayKey, meal)}>
                    <Plus size={15} aria-hidden="true" />
                    Add recipe
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <p className="plan-footnote">
        <CalendarDays size={15} aria-hidden="true" />
        Use − and + on a planned meal to change its servings. “Cook &amp; mark cooked” opens cooking mode at those servings, then asks how many servings are left over. Cooked meals are skipped when you add the week to your shopping list.
      </p>

      <Modal open={Boolean(picker)} onClose={closePicker} className="plan-picker-modal" label="Add recipe to meal plan">
        {picker ? (
          <>
            <div className="modal-head">
              <span className="modal-icon"><CalendarDays size={21} aria-hidden="true" /></span>
              <p className="eyebrow">Meal plan</p>
              <h2>Add to {pickerDayLabel} · {MEAL_LABELS[picker.meal].toLowerCase()}</h2>
              <p>Pick a recipe from your kitchen. You can change the servings on the plan after adding it.</p>
            </div>
            {data.recipes.length > 0 ? (
              <>
                <label className="search-field plan-picker-search">
                  <Search size={17} aria-hidden="true" />
                  <span className="sr-only">Search your recipes</span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search your recipes or ingredients…"
                    autoFocus
                  />
                  {query ? (
                    <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                      <X size={15} />
                    </button>
                  ) : null}
                </label>
                {pickerRecipes.length > 0 ? (
                  <div className="plan-picker-list">
                    {pickerRecipes.map((recipe) => {
                      const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
                      return (
                        <button
                          type="button"
                          className="plan-picker-row"
                          key={recipe.id}
                          onClick={() => handleAdd(recipe)}
                          disabled={Boolean(addingId)}
                        >
                          <img
                            src={recipe.image || fallbackImage(recipe.category)}
                            alt=""
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.onerror = null;
                              event.currentTarget.src = fallbackImage(recipe.category);
                            }}
                          />
                          <span className="plan-picker-text">
                            <strong>{recipe.title}</strong>
                            <em>{meta.label} · {formatDuration(totalTime(recipe))} · Serves {recipe.baseServings}</em>
                          </span>
                          <span className="plan-picker-add">
                            {addingId === recipe.id ? 'Adding…' : <Plus size={17} aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mini-empty">No recipes match “{query.trim()}”. Try another word.</p>
                )}
              </>
            ) : (
              <>
                <p className="mini-empty">Your kitchen has no recipes yet. Import one or add one from Discover first.</p>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={closePicker}>Cancel</button>
                  <Link to="/import" className="btn btn-primary" onClick={closePicker}>Import a recipe</Link>
                </div>
              </>
            )}
          </>
        ) : null}
      </Modal>

      <Modal open={shareOpen} onClose={() => !shareBusy && setShareOpen(false)} className="share-modal" label="Share meal plan">
        <div className="modal-head">
          <span className="modal-icon"><Share2 size={21} aria-hidden="true" /></span>
          <p className="eyebrow">Share meal plan</p>
          <h2>Share this week.</h2>
          <p>Anyone with the link can see the meals planned for {formatWeekRange(weekStart)}. Your notes, history, prices and leftovers stay private.</p>
        </div>
        {shareBusy && !shareUrl ? (
          <div className="share-loading">Creating your share link…</div>
        ) : shareUrl ? (
          <>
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
                <button type="button" className="btn btn-primary" onClick={copyShareLink}>
                  {shareCopied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
                  {shareCopied ? 'Copied' : 'Copy link'}
                </button>
              </div>
            </label>
            <p className="share-note">The link always shows the meals planned for this week. Changes you make to the plan appear in the link.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShareOpen(false)}>Done</button>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                <button type="button" className="btn btn-soft" onClick={shareDevice}>
                  <Share2 size={16} aria-hidden="true" />
                  Share via…
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <div className="share-loading">Preparing your link…</div>
        )}
      </Modal>
    </div>
  );
}
