import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Timer,
  UtensilsCrossed
} from 'lucide-react';
import { api } from '../api.js';
import { CATEGORY_META, fallbackImage, formatDuration, scaleAmount, totalTime } from '../lib/format.js';
import { formatConvertedQuantity } from '../lib/convert.js';

function parseStepSeconds(text) {
  const match = String(text || '').match(
    /(\d+(?:\.\d+)?)(?:\s*(?:–|-|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/i
  );
  if (!match) return 0;
  const first = Number(match[1]);
  const second = match[2] ? Number(match[2]) : first;
  const average = (first + second) / 2;
  const unit = match[3].toLowerCase();
  const multiplier = unit.startsWith('h') ? 3600 : unit.startsWith('m') ? 60 : 1;
  const seconds = Math.round(average * multiplier);
  return seconds >= 5 && seconds <= 7200 ? seconds : 0;
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [880, 1175].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.18, now + index * 0.28 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.28 + 0.26);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(now + index * 0.28);
      oscillator.stop(now + index * 0.28 + 0.3);
    });
    window.setTimeout(() => ctx.close?.().catch(() => {}), 1200);
  } catch {
    // Sound is a nice extra; the timer still shows "Time is up" when it cannot play.
  }
}

export default function CookingModePage({ data, refresh, notify }) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const recipe = data.recipes.find((item) => item.id === id);
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';
  const planId = searchParams.get('plan') || '';
  const planEntry = planId
    ? (data.mealPlan || []).find((entry) => entry.id === planId && entry.recipeId === recipe?.id) || null
    : null;
  const queryServings = Math.round(Number(searchParams.get('servings')));
  const initialServings = recipe
    ? Number.isFinite(queryServings) && queryServings > 0
      ? Math.min(100, queryServings)
      : Math.min(100, Math.max(1, planEntry?.servings || recipe.baseServings))
    : 4;

  const [stepIndex, setStepIndex] = useState(0);
  const [servings, setServings] = useState(initialServings);
  const [doneSteps, setDoneSteps] = useState(() => new Set());
  const [checkedIngredients, setCheckedIngredients] = useState(() => new Set());
  const [timerTotal, setTimerTotal] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);
  const [awake, setAwake] = useState(false);
  const [finish, setFinish] = useState(false);
  const [madeBusy, setMadeBusy] = useState(false);
  const [madeSaved, setMadeSaved] = useState(false);
  const [leftoverServings, setLeftoverServings] = useState('0');
  const [planBusy, setPlanBusy] = useState(false);
  const [planSaved, setPlanSaved] = useState(false);
  const wakeRef = useRef(null);

  const wakeSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const steps = recipe?.steps || [];
  const stepText = steps[stepIndex] || '';
  const safeServings = Math.min(100, Math.max(1, Math.round(Number(servings) || recipe?.baseServings || 4)));
  const factor = recipe ? safeServings / recipe.baseServings : 1;
  const meta = recipe ? CATEGORY_META[recipe.category] || CATEGORY_META.dinner : CATEGORY_META.dinner;

  useEffect(() => {
    setStepIndex(0);
    setServings(initialServings);
    setDoneSteps(new Set());
    setCheckedIngredients(new Set());
    setFinish(false);
    setMadeSaved(false);
    setMadeBusy(false);
    setLeftoverServings('0');
    setPlanBusy(false);
    setPlanSaved(false);
    // Only reset when the recipe or the planned servings change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, recipe?.baseServings, planId, queryServings]);

  useEffect(() => {
    if (!recipe) return;
    const duration = parseStepSeconds(stepText);
    setTimerTotal(duration);
    setSecondsLeft(duration);
    setTimerRunning(false);
    setTimerDone(false);
  }, [stepIndex, id, recipe?.id]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const interval = window.setInterval(() => {
      setSecondsLeft((previous) => {
        if (previous <= 1) {
          window.clearInterval(interval);
          setTimerRunning(false);
          setTimerDone(true);
          playChime();
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  useEffect(
    () => () => {
      wakeRef.current?.release?.().catch(() => {});
    },
    []
  );

  const toggleAwake = async () => {
    if (awake) {
      setAwake(false);
      wakeRef.current?.release?.().catch(() => {});
      wakeRef.current = null;
      return;
    }
    if (!wakeSupported) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeRef.current = sentinel;
      setAwake(true);
      sentinel.addEventListener('release', () => {
        if (wakeRef.current === sentinel) {
          wakeRef.current = null;
          setAwake(false);
        }
      });
    } catch {
      notify('This browser could not keep the screen on.', 'error');
    }
  };

  const startTimer = () => {
    if (secondsLeft <= 0) {
      const next = timerTotal || 300;
      setTimerTotal(next);
      setSecondsLeft(next);
    }
    setTimerDone(false);
    setTimerRunning(true);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerDone(false);
    setSecondsLeft(timerTotal);
  };

  const startQuickTimer = (seconds) => {
    setTimerTotal(seconds);
    setSecondsLeft(seconds);
    setTimerDone(false);
    setTimerRunning(true);
  };

  const toggleStepDone = () => {
    setDoneSteps((previous) => {
      const next = new Set(previous);
      if (next.has(stepIndex)) next.delete(stepIndex);
      else next.add(stepIndex);
      return next;
    });
  };

  const goNext = () => {
    setDoneSteps((previous) => new Set(previous).add(stepIndex));
    if (stepIndex >= steps.length - 1) setFinish(true);
    else setStepIndex((previous) => Math.min(steps.length - 1, previous + 1));
  };

  const toggleIngredient = (index) => {
    setCheckedIngredients((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleMade = async () => {
    if (madeBusy || !recipe || recipe.readOnly) return;
    setMadeBusy(true);
    try {
      await api.markCooked(recipe.id, {});
      await refresh();
      setMadeSaved(true);
      notify('Saved to your cooking history.');
    } catch (error) {
      notify(error.message || 'Could not save that you made this recipe.', 'error');
    } finally {
      setMadeBusy(false);
    }
  };

  const handlePlanCooked = async (event) => {
    event?.preventDefault();
    if (planBusy || !planEntry || !recipe) return;
    const leftover = leftoverServings === '' ? 0 : Number(leftoverServings);
    if (!Number.isFinite(leftover) || leftover < 0) return;
    setPlanBusy(true);
    try {
      await api.cookMealPlanEntry(planEntry.id, { leftoverServings: leftover });
      await refresh();
      setPlanSaved(true);
      notify('Saved to your meal plan and cooking history.');
    } catch (error) {
      notify(error.message || 'Could not save this cooked meal.', 'error');
    } finally {
      setPlanBusy(false);
    }
  };

  const ingredientRows = useMemo(() => {
    if (!recipe) return [];
    return recipe.ingredients.map((ingredient, index) => ({
      key: `${ingredient.name}-${index}`,
      index,
      quantity: formatConvertedQuantity(scaleAmount(ingredient.amount, factor), ingredient.unit, units),
      name: ingredient.name,
      note: ingredient.note
    }));
  }, [recipe, factor, units]);

  if (!recipe) {
    return (
      <div className="cook-mode cook-missing">
        <div className="cook-finish-card">
          <span className="cook-finish-icon"><UtensilsCrossed size={32} aria-hidden="true" /></span>
          <p className="eyebrow">Cooking mode</p>
          <h1>This recipe is not in your kitchen.</h1>
          <p>It may have been removed, or the link may be out of date.</p>
          <Link to="/recipes" className="btn btn-primary btn-lg">Back to my recipes</Link>
        </div>
      </div>
    );
  }

  if (finish) {
    return (
      <div className="cook-mode cook-finish">
        <div className="cook-finish-card">
          <span className="cook-finish-icon"><ChefHat size={34} aria-hidden="true" /></span>
          <p className="eyebrow">Cooking mode complete</p>
          <h1>You made {recipe.title}.</h1>
          <p>
            {recipe.readOnly
              ? 'We hope it was worth the wait.'
              : recipe.cookCount > 0
                ? `That makes ${recipe.cookCount} ${recipe.cookCount === 1 ? 'time' : 'times'} you have cooked this recipe.`
                : 'We hope it was worth the wait. Save it to your cooking history so you remember the next time.'}
          </p>
          {planEntry ? (
            <form className="cook-leftover-form" onSubmit={handlePlanCooked}>
              <label className="field">
                <span className="field-label">How many servings are left over?</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  max={planEntry.servings}
                  inputMode="numeric"
                  value={leftoverServings}
                  onChange={(event) => setLeftoverServings(event.target.value)}
                  disabled={planSaved}
                />
                <span className="field-hint">
                  You planned {planEntry.servings} {planEntry.servings === 1 ? 'serving' : 'servings'}. Leftovers are saved with your meal plan, so you know what is still in the fridge.
                </span>
              </label>
              {planSaved ? (
                <span className="cook-made-saved"><Check size={17} aria-hidden="true" /> Saved to your meal plan and cooking history.</span>
              ) : (
                <button type="submit" className="btn btn-primary btn-lg" disabled={planBusy}>
                  <HistoryIcon size={18} aria-hidden="true" />
                  {planBusy ? 'Saving…' : 'Save cooked meal & leftover servings'}
                </button>
              )}
            </form>
          ) : null}
          <div className="cook-finish-actions">
            {!planEntry && madeSaved ? (
              <span className="cook-made-saved"><Check size={17} aria-hidden="true" /> Saved to your cooking history.</span>
            ) : null}
            {!planEntry && !madeSaved && !recipe.readOnly ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={handleMade} disabled={madeBusy}>
                <HistoryIcon size={18} aria-hidden="true" />
                {madeBusy ? 'Saving…' : 'I made this'}
              </button>
            ) : null}
            {planEntry ? (
              <Link to="/plan" className="btn btn-soft btn-lg">Back to meal plan</Link>
            ) : (
              <Link to={`/recipes/${recipe.id}`} className="btn btn-soft btn-lg">Back to recipe</Link>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              onClick={() => {
                setFinish(false);
                setStepIndex(0);
              }}
            >
              Back to steps
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cook-mode">
      <header className="cook-topbar">
        <Link to={`/recipes/${recipe.id}`} className="cook-exit">
          <ChevronLeft size={18} aria-hidden="true" />
          Exit cooking
        </Link>
        <div className="cook-top-title">
          <span className="brand-mark" aria-hidden="true">m</span>
          <div>
            <strong>{recipe.title}</strong>
            <span>{meta.label} · {formatDuration(totalTime(recipe))}{planEntry ? ' · From your meal plan' : ''}</span>
          </div>
        </div>
        <div className="cook-top-actions">
          {wakeSupported ? (
            <button
              type="button"
              className={`cook-awake ${awake ? 'is-on' : ''}`}
              onClick={toggleAwake}
              aria-pressed={awake}
            >
              <Sun size={16} aria-hidden="true" />
              {awake ? 'Screen stays on' : 'Keep screen on'}
            </button>
          ) : null}
          <span className="cook-progress-pill">Step {stepIndex + 1} of {steps.length}</span>
        </div>
      </header>
      <div className="cook-progress" aria-hidden="true">
        <span style={{ width: `${((stepIndex + 1) / Math.max(1, steps.length)) * 100}%` }} />
      </div>

      <main className="cook-layout">
        <section className="cook-stage" aria-label="Current step">
          <div className="cook-step-dots" role="tablist" aria-label="Recipe steps">
            {steps.map((_, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === stepIndex}
                aria-label={`Go to step ${index + 1}`}
                className={`${index === stepIndex ? 'is-active' : ''} ${doneSteps.has(index) ? 'is-done' : ''}`}
                onClick={() => setStepIndex(index)}
              >
                {doneSteps.has(index) && index !== stepIndex ? <Check size={13} aria-hidden="true" /> : index + 1}
              </button>
            ))}
          </div>

          <div className="cook-step-card">
            <div className="cook-step-head">
              <p className="eyebrow">Step {stepIndex + 1}</p>
              <span className="cook-step-count">{stepIndex + 1} / {steps.length}</span>
            </div>
            <p className="cook-step-text">{stepText}</p>

            <div className="cook-timer">
              {timerTotal > 0 ? (
                <>
                  <div className={`cook-timer-clock ${timerDone ? 'is-done' : ''}`}>
                    <Timer size={24} aria-hidden="true" />
                    <span>{formatClock(secondsLeft)}</span>
                  </div>
                  <div className="cook-timer-actions">
                    {timerDone ? (
                      <span className="cook-timer-done">Time is up.</span>
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={() => (timerRunning ? setTimerRunning(false) : startTimer())}>
                        {timerRunning ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                        {timerRunning ? 'Pause' : secondsLeft < timerTotal ? 'Resume' : 'Start timer'}
                      </button>
                    )}
                    <button type="button" className="btn btn-soft" onClick={resetTimer}>
                      <RotateCcw size={15} aria-hidden="true" />
                      Reset
                    </button>
                  </div>
                </>
              ) : (
                <div className="cook-timer-empty">
                  <span><Timer size={18} aria-hidden="true" /> No timer in this step.</span>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => startQuickTimer(300)}>
                    <Play size={14} aria-hidden="true" />
                    Start a 5-minute timer
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="cook-nav">
            <button
              type="button"
              className="btn btn-soft btn-lg"
              onClick={() => setStepIndex((previous) => Math.max(0, previous - 1))}
              disabled={stepIndex === 0}
            >
              <ChevronLeft size={18} aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              className={`btn btn-ghost cook-done-toggle ${doneSteps.has(stepIndex) ? 'is-on' : ''}`}
              onClick={toggleStepDone}
              aria-pressed={doneSteps.has(stepIndex)}
            >
              <Check size={16} aria-hidden="true" />
              {doneSteps.has(stepIndex) ? 'Step done' : 'Mark step done'}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={goNext}>
              {stepIndex === steps.length - 1 ? (
                <>Finish cooking <Check size={18} aria-hidden="true" /></>
              ) : (
                <>Next step <ChevronRight size={18} aria-hidden="true" /></>
              )}
            </button>
          </div>
        </section>

        <aside className="cook-side">
          <section className="cook-side-card cook-ingredients">
            <div className="cook-side-head">
              <div>
                <p className="eyebrow">Ingredients</p>
                <h2>{safeServings} {safeServings === 1 ? 'serving' : 'servings'}</h2>
              </div>
              <div className="cook-servings">
                <button
                  type="button"
                  onClick={() => setServings(Math.max(1, safeServings - 1))}
                  disabled={safeServings <= 1}
                  aria-label="Fewer servings"
                >
                  <Minus size={15} aria-hidden="true" />
                </button>
                <span>{safeServings}</span>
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
            <p className="cook-side-hint">Tap an ingredient when it is in the bowl.</p>
            <ul className="cook-ing-list">
              {ingredientRows.map((row) => {
                const on = checkedIngredients.has(row.index);
                return (
                  <li key={row.key}>
                    <button
                      type="button"
                      className={`cook-ing ${on ? 'is-checked' : ''}`}
                      onClick={() => toggleIngredient(row.index)}
                      aria-pressed={on}
                    >
                      <span className="cook-ing-box">{on ? <Check size={13} aria-hidden="true" /> : null}</span>
                      <span>
                        {row.quantity ? <strong>{row.quantity} </strong> : null}
                        {row.name}
                        {row.note ? <em>, {row.note}</em> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {recipe.equipment?.length > 0 ? (
            <section className="cook-side-card">
              <p className="eyebrow">Tools &amp; cookware</p>
              <div className="cook-tools">
                {recipe.equipment.map((tool) => (
                  <span key={tool}>{tool}</span>
                ))}
              </div>
            </section>
          ) : null}

          <section className="cook-side-card cook-side-note">
            <img
              src={recipe.image || fallbackImage(recipe.category)}
              alt=""
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = fallbackImage(recipe.category);
              }}
            />
            <p>{recipe.description}</p>
          </section>
        </aside>
      </main>
    </div>
  );
}
