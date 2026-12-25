import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  CakeSlice,
  CalendarDays,
  Coffee,
  Cookie,
  CupSoda,
  Plus,
  Salad,
  ShoppingBasket,
  Sparkles,
  Star,
  UtensilsCrossed
} from 'lucide-react';
import RecipeCard from '../components/RecipeCard.jsx';
import CookbookCard from '../components/CookbookCard.jsx';
import { api } from '../api.js';
import {
  CATEGORY_META,
  formatDuration,
  formatRating,
  getAverageRating,
  todayLabel,
  totalTime
} from '../lib/format.js';
import { formatConvertedQuantity } from '../lib/convert.js';
import { isPantryItem, pantryKeySet } from '../lib/pantry.js';

const CATEGORY_ICONS = {
  breakfast: Coffee,
  lunch: Salad,
  dinner: UtensilsCrossed,
  dessert: CakeSlice,
  snack: Cookie,
  drink: CupSoda
};

export default function HomePage() {
  const { data } = useOutletContext();
  const { recipes, cookbooks, shopping } = data;
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';
  const pantryKeys = pantryKeySet(data.pantry || []);
  const openItems = shopping.filter((item) => !item.checked && !isPantryItem(item, pantryKeys));
  const [followsWithNew, setFollowsWithNew] = useState([]);

  // New recipes in followed cookbooks are extra information. The home page still works if this call fails.
  useEffect(() => {
    let active = true;
    api
      .publishedFollows()
      .then((response) => {
        if (!active) return;
        const fresh = (response.follows || []).filter((item) => Number(item.newCount) > 0);
        setFollowsWithNew(fresh);
      })
      .catch(() => {
        // Ignore. Offline or a server problem should not change the home page.
      });
    return () => {
      active = false;
    };
  }, []);

  const totalNewRecipes = followsWithNew.reduce((sum, item) => sum + Number(item.newCount || 0), 0);

  const featured =
    recipes.find((recipe) => recipe.catalogId === 'lemon-herb-chicken') ||
    [...recipes].sort((a, b) => getAverageRating(b) - getAverageRating(a))[0] ||
    null;

  const sortedByDate = [...recipes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  let recent = sortedByDate.filter((recipe) => recipe.id !== featured?.id).slice(0, 4);
  if (recent.length === 0) recent = sortedByDate.slice(0, 4);

  const categoryCounts = Object.keys(CATEGORY_META).reduce((counts, key) => {
    counts[key] = recipes.filter((recipe) => recipe.category === key).length;
    return counts;
  }, {});

  return (
    <div className="page home-page">
      <header className="page-heading home-heading">
        <div>
          <p className="eyebrow">{todayLabel()}</p>
          <h1>
            What are we cooking <em>today?</em>
          </h1>
          <p className="lede">
            {recipes.length > 0
              ? `You have ${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} saved across ${cookbooks.length} ${cookbooks.length === 1 ? 'cookbook' : 'cookbooks'}. Pick up where you left off, or find something new.`
              : 'Your kitchen is ready. Import a recipe from anywhere, or browse Discover for something new.'}
          </p>
        </div>
        <div className="home-head-actions">
          <Link to="/plan" className="btn btn-soft btn-lg">
            <CalendarDays size={18} aria-hidden="true" />
            Plan the week
          </Link>
          <Link to="/import" className="btn btn-primary btn-lg home-import-btn">
            <Plus size={18} aria-hidden="true" />
            Import a recipe
          </Link>
        </div>
      </header>

      {featured ? (
        <section className="hero-grid" aria-label="Featured recipe">
          <Link to={`/recipes/${featured.id}`} className="featured-card">
            <img src={featured.image} alt={featured.title} className="featured-image" />
            <div className="featured-shade" aria-hidden="true" />
            <div className="featured-top">
              <span className="featured-kicker">
                <Sparkles size={14} aria-hidden="true" />
                Recipe of the day
              </span>
              <span className="featured-rating">
                <Star size={13} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                {formatRating(featured)}
              </span>
            </div>
            <div className="featured-content">
              <p className="featured-meta">
                {CATEGORY_META[featured.category]?.label} · {formatDuration(totalTime(featured))} · Serves {featured.baseServings}
              </p>
              <h2>{featured.title}</h2>
              <p className="featured-desc">{featured.description}</p>
              <span className="btn btn-light featured-cta">
                Cook this recipe
                <ArrowRight size={17} aria-hidden="true" />
              </span>
            </div>
          </Link>

          <div className="hero-side">
            <Link to="/cookbooks" className="hero-shelf">
              <div className="hero-panel-top">
                <span className="icon-chip light">
                  <BookMarked size={19} aria-hidden="true" />
                </span>
                <ArrowUpRight size={20} aria-hidden="true" />
              </div>
              <div>
                <p className="hero-panel-label">Cookbook shelf</p>
                <h3>
                  {cookbooks.length} {cookbooks.length === 1 ? 'cookbook' : 'cookbooks'}, {recipes.length}{' '}
                  {recipes.length === 1 ? 'recipe' : 'recipes'}.
                </h3>
                <p className="hero-panel-copy">Everything you have saved, sorted your way.</p>
              </div>
              <span className="hero-panel-link">
                Open cookbooks
                <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>

            <div className="hero-shop">
              <div className="hero-shop-head">
                <div>
                  <p className="hero-panel-label">On your list</p>
                  <h3>
                    {openItems.length > 0
                      ? `${openItems.length} ${openItems.length === 1 ? 'item' : 'items'} to pick up`
                      : 'Nothing to buy yet'}
                  </h3>
                </div>
                <span className="icon-chip soft">
                  <ShoppingBasket size={19} aria-hidden="true" />
                </span>
              </div>
              {openItems.length > 0 ? (
                <ul className="hero-shop-list">
                  {openItems.slice(0, 3).map((item) => (
                    <li key={item.id}>
                      <span className="hero-shop-dot" />
                      <span className="hero-shop-qty">{formatConvertedQuantity(item.amount, item.unit, units)}</span>
                      {item.name}
                    </li>
                  ))}
                  {openItems.length > 3 ? (
                    <li className="hero-shop-more">+ {openItems.length - 3} more</li>
                  ) : null}
                </ul>
              ) : (
                <p className="hero-shop-empty">Open a recipe and add its ingredients in one tap.</p>
              )}
              <Link to="/shopping" className="text-link">
                Open shopping list
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="welcome-hero">
          <span className="welcome-art" aria-hidden="true">
            <UtensilsCrossed size={34} />
          </span>
          <p className="eyebrow">A fresh page</p>
          <h2>Your first recipe is the beginning of a very good cookbook.</h2>
          <p>Paste a recipe, share a website link, or pull one from a cooking video. We will sort the ingredients, method and cookware for you.</p>
          <div className="welcome-actions">
            <Link to="/import" className="btn btn-primary btn-lg">
              <Plus size={18} aria-hidden="true" />
              Import a recipe
            </Link>
            <Link to="/discover" className="btn btn-soft btn-lg">
              Browse Discover
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {followsWithNew.length > 0 ? (
        <section className="home-section" aria-label="New recipes in cookbooks you follow">
          <Link
            to={followsWithNew.length === 1 ? `/cookbooks/published/${followsWithNew[0].id}` : '/cookbooks'}
            className="home-follows-card"
          >
            <span className="icon-chip soft home-follows-icon">
              <Sparkles size={20} aria-hidden="true" />
            </span>
            <div className="home-follows-copy">
              <p className="hero-panel-label">New from cookbooks you follow</p>
              <h3>
                {totalNewRecipes} new {totalNewRecipes === 1 ? 'recipe' : 'recipes'} to look at.
              </h3>
              <ul className="home-follows-list">
                {followsWithNew.map((item) => (
                  <li key={item.id}>
                    <strong>{item.title}</strong>
                    <span>{item.newCount} new</span>
                  </li>
                ))}
              </ul>
              <p className="hero-panel-copy">Open your cookbooks to see them.</p>
            </div>
            <span className="hero-panel-link home-follows-link">
              Open cookbooks
              <ArrowRight size={16} aria-hidden="true" />
            </span>
          </Link>
        </section>
      ) : null}

      <section className="home-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Browse by meal</p>
            <h2>Pick your moment.</h2>
          </div>
        </div>
        <div className="category-grid">
          {Object.entries(CATEGORY_META).map(([key, meta]) => {
            const Icon = CATEGORY_ICONS[key];
            const count = categoryCounts[key];
            return (
              <Link
                key={key}
                to={`/recipes?category=${key}`}
                className={`category-card category-${key}`}
                style={{ '--cat-soft': meta.soft, '--cat-color': meta.color }}
              >
                <div className="category-card-text">
                  <span className="category-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <p className="category-tagline">{meta.tagline}</p>
                  <h3>{meta.label}</h3>
                  <p className="category-count">
                    {count} {count === 1 ? 'recipe' : 'recipes'}
                  </p>
                </div>
                <div className="category-card-visual">
                  <img src={meta.image} alt="" loading="lazy" />
                  <span className="category-arrow">
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {cookbooks.length > 0 ? (
        <section className="home-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Your cookbooks</p>
              <h2>A shelf for every mood.</h2>
            </div>
            <Link to="/cookbooks" className="text-link">
              View all cookbooks
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="cookbook-grid home-cookbook-grid">
            {cookbooks.slice(0, 3).map((cookbook) => (
              <CookbookCard key={cookbook.id} cookbook={cookbook} recipes={recipes} />
            ))}
          </div>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section className="home-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Recently saved</p>
              <h2>Back to something good.</h2>
            </div>
            <Link to="/recipes" className="text-link">
              All my recipes
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="recipe-grid">
            {recent.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="discover-banner">
        <div className="discover-banner-art" aria-hidden="true">
          <span>
            <Salad size={26} />
          </span>
          <span>
            <Coffee size={24} />
          </span>
          <span>
            <UtensilsCrossed size={26} />
          </span>
        </div>
        <div className="discover-banner-copy">
          <p className="eyebrow">The discover shelf</p>
          <h2>Not sure what to cook? Go looking.</h2>
          <p>Search our built-in collection by dish, ingredient or mealtime, then add the ones you love to your kitchen.</p>
        </div>
        <Link to="/discover" className="btn btn-dark btn-lg">
          Explore Discover
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
