import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { Check, CircleAlert, RotateCcw, UtensilsCrossed, X } from 'lucide-react';
import { api, clearOfflineCache } from './api.js';
import Layout from './components/Layout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import DiscoverPage from './pages/DiscoverPage.jsx';
import FindPage from './pages/FindPage.jsx';
import RecipesPage from './pages/RecipesPage.jsx';
import RecipeDetailPage from './pages/RecipeDetailPage.jsx';
import EditRecipePage from './pages/EditRecipePage.jsx';
import ImportPage from './pages/ImportPage.jsx';
import CookbooksPage from './pages/CookbooksPage.jsx';
import CookbookDetailPage from './pages/CookbookDetailPage.jsx';
import PublishedCookbookPage from './pages/PublishedCookbookPage.jsx';
import ShoppingPage from './pages/ShoppingPage.jsx';
import SharedRecipePage from './pages/SharedRecipePage.jsx';
import SharedCookbookPage from './pages/SharedCookbookPage.jsx';
import SharedPlanPage from './pages/SharedPlanPage.jsx';
import MealPlanPage from './pages/MealPlanPage.jsx';
import CookingModePage from './pages/CookingModePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import PeoplePage from './pages/PeoplePage.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function Splash() {
  return (
    <div className="splash-screen">
      <div className="splash-mark" aria-hidden="true">m</div>
      <p className="splash-name">mise<span>.</span></p>
      <p className="splash-text">Warming up your kitchen…</p>
    </div>
  );
}

function ErrorScreen({ message, onRetry }) {
  return (
    <div className="splash-screen">
      <div className="splash-icon" aria-hidden="true"><CircleAlert size={28} /></div>
      <p className="splash-name">The kitchen is quiet.</p>
      <p className="splash-text">{message}</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        <RotateCcw size={16} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="page">
      <div className="empty-state tall">
        <span className="empty-icon"><UtensilsCrossed size={30} /></span>
        <p className="eyebrow">404</p>
        <h1>This page is not on the menu.</h1>
        <p>The link may have changed, or the page has been packed away.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const isSharePage = location.pathname.startsWith('/share/');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!isSharePage);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { user } = await api.me();
      if (!user) {
        setData(null);
        return;
      }
      const state = await api.getState();
      setData(state);
    } catch (error) {
      setLoadError(error.message || 'Could not load your kitchen.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSharePage) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    (async () => {
      try {
        const { user } = await api.me();
        if (!active) return;
        if (!user) {
          setLoading(false);
          return;
        }
        const state = await api.getState();
        if (active) setData(state);
      } catch (error) {
        if (active) setLoadError(error.message || 'Could not load your kitchen.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isSharePage]);

  useEffect(() => {
    const onUnauthorized = () => {
      setData(null);
      setLoadError('');
    };
    window.addEventListener('mise:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mise:unauthorized', onUnauthorized);
  }, []);

  const refresh = useCallback(async () => {
    const state = await api.getState();
    setData(state);
    return state;
  }, []);

  const handleAuthed = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const state = await api.getState();
      setData(state);
    } catch (error) {
      setLoadError(error.message || 'Could not load your kitchen.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear the screen even if the server already forgot the session.
    }
    clearOfflineCache();
    setData(null);
    setLoadError('');
  }, []);

  const notify = useCallback((message, tone = 'success') => {
    setToast({ message, tone, key: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  let content;
  if (isSharePage) {
    content = (
      <Routes>
        <Route path="/share/cookbook/:token" element={<SharedCookbookPage />} />
        <Route path="/share/plan/:token" element={<SharedPlanPage />} />
        <Route path="/share/:token" element={<SharedRecipePage />} />
      </Routes>
    );
  } else if (loading) {
    content = <Splash />;
  } else if (loadError && !data) {
    content = <ErrorScreen message={loadError} onRetry={loadInitial} />;
  } else if (!data) {
    content = <AuthPage onAuthed={handleAuthed} />;
  } else {
    content = (
      <Routes>
        <Route
          path="/recipes/:id/cook"
          element={<CookingModePage data={data} refresh={refresh} notify={notify} />}
        />
        <Route element={<Layout data={data} refresh={refresh} notify={notify} onLogout={handleLogout} />}>
          <Route index element={<HomePage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/find" element={<FindPage />} />
          <Route path="/recipes" element={<RecipesPage />} />
          <Route path="/recipes/:id" element={<RecipeDetailPage />} />
          <Route path="/recipes/:id/edit" element={<EditRecipePage />} />
          <Route path="/plan" element={<MealPlanPage />} />
          <Route path="/cookbooks" element={<CookbooksPage />} />
          <Route path="/cookbooks/published/:id" element={<PublishedCookbookPage />} />
          <Route path="/cookbooks/:id" element={<CookbookDetailPage />} />
          <Route path="/shopping" element={<ShoppingPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    );
  }

  return (
    <>
      <ScrollToTop />
      {content}
      {toast ? (
        <div className={`toast toast-${toast.tone}`} role="status" aria-live="polite" key={toast.key}>
          <span className="toast-icon" aria-hidden="true">
            {toast.tone === 'error' ? <CircleAlert size={18} /> : <Check size={18} />}
          </span>
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss message">
            <X size={16} />
          </button>
        </div>
      ) : null}
    </>
  );
}
