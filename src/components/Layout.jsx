import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowUpRight,
  BookMarked,
  BookOpen,
  CalendarDays,
  ChefHat,
  Compass,
  Globe,
  House,
  LogOut,
  Plus,
  Settings,
  ShoppingBasket,
  Sparkles,
  Users,
  WifiOff
} from 'lucide-react';
import { isPantryItem, pantryKeySet } from '../lib/pantry.js';

const primaryNav = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/find', label: 'Find recipes', icon: Globe },
  { to: '/recipes', label: 'My recipes', icon: BookOpen, countKey: 'recipes' },
  { to: '/plan', label: 'Meal plan', icon: CalendarDays, countKey: 'plan' },
  { to: '/cookbooks', label: 'Cookbooks', icon: BookMarked, countKey: 'cookbooks' },
  { to: '/shopping', label: 'Shopping list', icon: ShoppingBasket, countKey: 'shopping' }
];

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="mise home">
      <span className="brand-mark" aria-hidden="true">
        m
      </span>
      <span className="brand-name">
        mise<span>.</span>
      </span>
    </Link>
  );
}

export default function Layout({ data, refresh, notify, onLogout }) {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      refresh().catch(() => {});
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [refresh]);
  const showOffline = !online || Boolean(data.offline);
  const pantryKeys = pantryKeySet(data.pantry || []);
  const openShoppingCount = data.shopping.filter((item) => {
    if (item.checked) return false;
    return data.pantry?.length ? !isPantryItem(item, pantryKeys) : true;
  }).length;
  const counts = {
    recipes: data.recipes.length,
    plan: data.mealPlan?.length || 0,
    cookbooks: data.cookbooks.length,
    shopping: openShoppingCount
  };
  const user = data.user;
  const initial = (user?.name || 'Your kitchen').trim().charAt(0).toUpperCase() || 'M';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Brand />
          <p className="brand-tagline">your everyday cookbook</p>
        </div>

        <nav className="side-nav" aria-label="Main navigation">
          <p className="side-label">Kitchen</p>
          {primaryNav.map(({ to, label, icon: Icon, end, countKey }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
              {countKey === 'shopping' ? (
                counts.shopping > 0 ? (
                  <span className="side-count accent">{counts.shopping}</span>
                ) : null
              ) : countKey ? (
                counts[countKey] > 0 ? <span className="side-count">{counts[countKey]}</span> : null
              ) : null}
            </NavLink>
          ))}
          {user?.role === 'admin' ? (
            <>
              <p className="side-label side-label-admin">Admin</p>
              <NavLink
                to="/people"
                className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}
              >
                <Users size={19} strokeWidth={1.8} aria-hidden="true" />
                <span>People</span>
              </NavLink>
            </>
          ) : null}
        </nav>

        <div className="sidebar-shelf">
          <div className="shelf-head">
            <span>Cookbooks</span>
            <Link to="/cookbooks" aria-label="View all cookbooks">
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          {data.cookbooks.slice(0, 4).map((cookbook) => (
            <Link key={cookbook.id} to={`/cookbooks/${cookbook.id}`} className="shelf-link">
              <span className="shelf-dot" style={{ background: cookbook.accent || '#c65f3c' }} />
              <span>{cookbook.title}</span>
              <span className="shelf-count">{cookbook.recipeIds.length}</span>
            </Link>
          ))}
          {data.cookbooks.length === 0 ? <p className="shelf-empty">No cookbooks yet.</p> : null}
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-cta">
            <span className="cta-spark" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <p className="cta-title">Found a recipe worth keeping?</p>
            <p className="cta-copy">Save it from any link, video or bit of text.</p>
            <Link to="/import" className="btn btn-light btn-sm btn-block">
              <Plus size={15} aria-hidden="true" />
              Import recipe
            </Link>
          </div>
          <div className="side-profile">
            <Link to="/settings" className="profile-main" aria-label="Account and settings">
              <span className="profile-avatar" aria-hidden="true">
                {initial || <ChefHat size={18} />}
              </span>
              <div>
                <strong>{user?.name || 'Your kitchen'}</strong>
                <span>Account &amp; settings</span>
              </div>
            </Link>
            <button type="button" className="profile-logout" onClick={onLogout} aria-label="Log out" title="Log out">
              <LogOut size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="mobile-topbar">
        <Brand />
        <div className="mobile-top-actions">
          <Link to="/plan" className="mobile-icon-btn" aria-label="Meal plan">
            <CalendarDays size={20} />
          </Link>
          <Link to="/shopping" className="mobile-icon-btn" aria-label={`Shopping list, ${openShoppingCount} items`}>
            <ShoppingBasket size={20} />
            {openShoppingCount > 0 ? <span className="mobile-count">{openShoppingCount}</span> : null}
          </Link>
          {user?.role === 'admin' ? (
            <Link to="/people" className="mobile-icon-btn" aria-label="People">
              <Users size={20} />
            </Link>
          ) : null}
          <Link to="/import" className="btn btn-primary btn-sm">
            <Plus size={15} aria-hidden="true" />
            Import
          </Link>
        </div>
      </div>

      <main className="main-area">
        {showOffline ? (
          <div className="offline-banner" role="status">
            <WifiOff size={17} aria-hidden="true" />
            <div>
              <strong>You are offline.</strong>
              <span>Saved recipes, your plan and your last shopping list are still here. Changes need a connection.</span>
            </div>
          </div>
        ) : null}
        <Outlet context={{ data, refresh, notify, onLogout }} />
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {primaryNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
          >
            <span className="mobile-nav-icon">
              <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              {to === '/shopping' && openShoppingCount > 0 ? <i>{openShoppingCount}</i> : null}
            </span>
            <span>
              {label === 'Shopping list'
                ? 'Shopping'
                : label === 'My recipes'
                  ? 'Recipes'
                  : label === 'Meal plan'
                    ? 'Plan'
                    : label === 'Find recipes'
                      ? 'Find'
                      : label}
            </span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
