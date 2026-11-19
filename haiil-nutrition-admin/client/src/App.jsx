import { useState, useEffect, createContext, useContext, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { api } from './api';
import ErrorBoundary from './components/ErrorBoundary';
import { useDarkMode } from './components/DarkModeToggle';
import './index.css';

// Toast context
const ToastCtx = createContext();
export const useToast = () => useContext(ToastCtx);

// Auth context
const AuthCtx = createContext();
export const useAuth = () => useContext(AuthCtx);

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const show = (msg, type = 'info') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// SVG Logo component
export function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#lg)" />
      <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Lazy-loaded pages
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const SimulatorPage = lazy(() => import('./pages/SimulatorPage'));
const FoodsPage = lazy(() => import('./pages/FoodsPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const RecipesPage = lazy(() => import('./pages/RecipesPage'));
const AllergensTagsPage = lazy(() => import('./pages/AllergensTagsPage'));
const MealsPage = lazy(() => import('./pages/MealsPage'));
const CombosPage = lazy(() => import('./pages/CombosPage'));
const InteractionsPage = lazy(() => import('./pages/InteractionsPage'));
const SubstitutionsPage = lazy(() => import('./pages/SubstitutionsPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

// Non-lazy layout components (needed immediately)
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';

function PageLoader() {
  return (
    <div className="page-loading">
      <div className="spinner"></div>
    </div>
  );
}

function AuthenticatedApp({ auth, handleLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useDarkMode();

  return (
    <AuthCtx.Provider value={{ username: auth, logout: handleLogout }}>
      <BrowserRouter>
        <div className="app-layout">
          <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
          <div className="app-main">
            <TopBar onMenuToggle={() => setMobileOpen(o => !o)} dark={dark} setDark={setDark} />
            <div className="page-content">
              <ErrorBoundary>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/simulator" element={<SimulatorPage />} />
                    <Route path="/foods" element={<FoodsPage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/recipes" element={<RecipesPage />} />
                    <Route path="/allergens" element={<AllergensTagsPage />} />
                    <Route path="/meals" element={<MealsPage />} />
                    <Route path="/combos" element={<CombosPage />} />
                    <Route path="/interactions" element={<InteractionsPage />} />
                    <Route path="/substitutions" element={<SubstitutionsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/guide" element={<GuidePage />} />
                    <Route path="*" element={<Dashboard />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </div>
          </div>
        </div>
      </BrowserRouter>
    </AuthCtx.Provider>
  );
}

export default function App() {
  const [auth, setAuth] = useState(null);

  useEffect(() => {
    api.checkAuth().then(r => setAuth(r.authenticated ? r.username : false)).catch(() => setAuth(false));
  }, []);

  const handleLogin = (username) => { setAuth(username); };
  const handleLogout = () => { api.logout().then(() => setAuth(false)); };

  if (auth === null) return <div className="page-loading"><div className="spinner"></div></div>;
  if (auth === false) return (
    <ToastProvider>
      <ErrorBoundary>
        <Suspense fallback={<PageLoader />}>
          <Login onLogin={handleLogin} />
        </Suspense>
      </ErrorBoundary>
    </ToastProvider>
  );

  return (
    <ToastProvider>
      <AuthenticatedApp auth={auth} handleLogout={handleLogout} />
    </ToastProvider>
  );
}
