import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, CircleAlert, Clock, Share2, Users } from 'lucide-react';
import { api } from '../api.js';
import {
  CATEGORY_META,
  fallbackImage,
  formatDuration,
  formatQuantity,
  scaleAmount,
  totalTime
} from '../lib/format.js';
import {
  MEAL_LABELS,
  MEAL_ORDER,
  addDays,
  dateKey,
  formatWeekRange,
  parseDateKey
} from '../lib/dates.js';

function daysBetween(startKey, endKey) {
  const start = parseDateKey(startKey);
  const days = [];
  for (let i = 0; i < 31; i += 1) {
    const day = addDays(start, i);
    const key = dateKey(day);
    if (key > endKey) break;
    days.push(day);
  }
  return days;
}

export default function SharedPlanPage() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, error: '', plan: null, entries: [] });

  useEffect(() => {
    let active = true;
    setState({ loading: true, error: '', plan: null, entries: [] });
    api
      .getSharedPlan(token)
      .then((response) => {
        if (active) setState({ loading: false, error: '', plan: response.plan, entries: response.entries || [] });
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error.status === 404 ? 'This shared meal plan link is no longer available.' : error.message || 'Could not open the shared meal plan.',
            plan: null,
            entries: []
          });
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  const { loading, error, plan, entries } = state;

  const days = useMemo(() => (plan ? daysBetween(plan.start, plan.end) : []), [plan]);
  const entriesFor = (dayKey, meal) =>
    entries.filter((entry) => entry.date === dayKey && entry.meal === meal);

  useEffect(() => {
    if (!plan) return undefined;
    document.title = 'Meal plan · shared on mise';
    return () => {
      document.title = 'mise — your everyday cookbook';
    };
  }, [plan]);

  const rangeLabel = plan ? formatWeekRange(parseDateKey(plan.start)) : '';

  return (
    <div className="share-page shared-plan-page">
      <header className="share-topbar">
        <Link to="/" className="brand" aria-label="mise home">
          <span className="brand-mark" aria-hidden="true">m</span>
          <span className="brand-name">mise<span>.</span></span>
        </Link>
        <span className="share-topbar-note">
          <Share2 size={14} aria-hidden="true" />
          Shared meal plan
        </span>
      </header>

      {loading ? (
        <div className="share-loading-page">
          <span className="share-loader" aria-hidden="true" />
          <p>Opening the shared meal plan…</p>
        </div>
      ) : error || !plan ? (
        <main className="share-error-wrap">
          <div className="share-error-card">
            <span className="modal-icon danger"><CircleAlert size={23} aria-hidden="true" /></span>
            <p className="eyebrow">Link not available</p>
            <h1>We could not open this meal plan.</h1>
            <p>{error || 'The link may have expired, or the plan was removed.'}</p>
            <Link to="/" className="btn btn-primary">
              Open mise
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </main>
      ) : (
        <main className="share-main">
          <section className="share-card shared-plan-head">
            <span className="shared-cookbook-icon" aria-hidden="true"><CalendarDays size={26} /></span>
            <p className="eyebrow">A meal plan shared from mise</p>
            <h1>What we are eating this week.</h1>
            <p className="share-desc">
              {rangeLabel} · {entries.length} {entries.length === 1 ? 'meal' : 'meals'} planned
            </p>
            <p className="shared-plan-note">Servings are shown as planned. Open any meal to see its ingredients and method.</p>
          </section>

          {entries.length === 0 ? (
            <div className="empty-state">
              <p className="eyebrow">An empty week</p>
              <h2>No meals are planned for this week yet.</h2>
            </div>
          ) : (
            <div className="shared-plan-days">
              {days.map((day) => {
                const dayKey = dateKey(day);
                const dayEntries = entries.filter((entry) => entry.date === dayKey);
                const hasMeals = dayEntries.length > 0;
                return (
                  <section className={`share-card shared-plan-day ${hasMeals ? '' : 'is-empty'}`} key={dayKey}>
                    <div className="shared-plan-day-head">
                      <span className="shared-plan-weekday">{day.toLocaleDateString('en-US', { weekday: 'long' })}</span>
                      <strong>{day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</strong>
                    </div>
                    {!hasMeals ? (
                      <p className="shared-plan-empty">No meals planned.</p>
                    ) : (
                      <div className="shared-plan-slots">
                        {MEAL_ORDER.map((meal) => {
                          const mealEntries = entriesFor(dayKey, meal);
                          if (!mealEntries.length) return null;
                          return (
                            <div className="shared-plan-slot" key={meal}>
                              <span className="shared-plan-meal-label">{MEAL_LABELS[meal]}</span>
                              {mealEntries.map((entry, index) => (
                                <SharedPlanRecipe key={`${meal}-${index}`} entry={entry} />
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          <section className="share-cta">
            <div>
              <p className="eyebrow">Plan your own week</p>
              <h2>Good meals start with a simple plan.</h2>
              <p>mise keeps your recipes, weekly plan and shopping list together. Import recipes, scale servings and share the week with your household.</p>
            </div>
            <Link to="/" className="btn btn-light btn-lg">
              Open mise
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
          <footer className="share-footer">Shared with mise · your everyday cookbook</footer>
        </main>
      )}
    </div>
  );
}

function SharedPlanRecipe({ entry }) {
  const { recipe, servings } = entry;
  const meta = CATEGORY_META[recipe.category] || CATEGORY_META.dinner;
  const factor = recipe.baseServings ? servings / recipe.baseServings : 1;

  return (
    <details className="shared-plan-recipe">
      <summary>
        <img
          src={recipe.image || fallbackImage(recipe.category)}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = fallbackImage(recipe.category);
          }}
        />
        <span className="shared-plan-recipe-text">
          <strong>{recipe.title}</strong>
          <em>
            {meta.label} · <Clock size={12} aria-hidden="true" /> {formatDuration(totalTime(recipe))} ·{' '}
            <Users size={12} aria-hidden="true" /> {servings} {servings === 1 ? 'serving' : 'servings'}
          </em>
        </span>
        <span className="shared-plan-recipe-more">Recipe</span>
      </summary>
      <div className="shared-plan-recipe-body">
        <p className="shared-plan-recipe-desc">{recipe.description}</p>
        <div className="shared-plan-columns">
          <div>
            <h4>Ingredients for {servings} {servings === 1 ? 'serving' : 'servings'}</h4>
            <ul>
              {recipe.ingredients.map((ingredient, index) => {
                const quantity = formatQuantity(scaleAmount(ingredient.amount, factor), ingredient.unit);
                return (
                  <li key={`${ingredient.name}-${index}`}>
                    {quantity ? <strong>{quantity} </strong> : null}
                    {ingredient.name}
                    {ingredient.note ? `, ${ingredient.note}` : ''}
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <h4>Method</h4>
            <ol>
              {recipe.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </details>
  );
}
