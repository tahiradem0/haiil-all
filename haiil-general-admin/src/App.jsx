import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import GymOS from './pages/GymOS';
import UsersApp from './pages/UsersApp';
import Marketplace from './pages/Marketplace';
import FoodDelivery from './pages/FoodDelivery';
import FinancePage from './pages/FinancePage';
import GrowthRewards from './pages/GrowthRewards';
import Settings from './pages/Settings';
import Login from './pages/Login';

function AppContent() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return (
      localStorage.getItem('haiil_admin_auth') === 'true' &&
      Boolean(localStorage.getItem('super_admin_token'))
    );
  });

  const [theme, setThemeState] = useState(() => {
    return localStorage.getItem('haiil_admin_theme') || 'light';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const setTheme = (nextTheme) => {
    const clean = nextTheme === 'dark' ? 'dark' : 'light';
    setThemeState(clean);
    localStorage.setItem('haiil_admin_theme', clean);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onUnauthorized = () => {
      localStorage.removeItem('haiil_admin_auth');
      localStorage.removeItem('super_admin_token');
      setIsAuthenticated(false);
    };
    window.addEventListener('haiil-admin-unauthorized', onUnauthorized);
    return () => window.removeEventListener('haiil-admin-unauthorized', onUnauthorized);
  }, []);

  const handleLogin = () => {
    localStorage.setItem('haiil_admin_auth', 'true');
    setIsAuthenticated(true);
    window.dispatchEvent(new Event('haiil-admin-login'));
  };

  const handleLogout = () => {
    localStorage.removeItem('haiil_admin_auth');
    localStorage.removeItem('super_admin_token');
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} theme={theme} setTheme={setTheme} />;
  }

  return (
    <div className="shell">
      <Sidebar
        theme={theme}
        setTheme={setTheme}
        onLogout={handleLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="main-area">
        <Header
          theme={theme}
          setTheme={setTheme}
          onToggleMobileMenu={() => setMobileOpen((v) => !v)}
        />
        <main className="page-scroll">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/gyms" element={<GymOS initialTab="overview" />} />
            <Route path="/gym-os" element={<GymOS initialTab="overview" />} />
            <Route path="/system-equipment" element={<GymOS initialTab="equipment" />} />
            <Route path="/members" element={<UsersApp initialTab="users" />} />
            <Route path="/users-app" element={<UsersApp initialTab="users" />} />
            <Route path="/survey-results" element={<UsersApp initialTab="surveys" />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/orders" element={<Marketplace />} />
            <Route path="/food-delivery" element={<FoodDelivery />} />
            <Route path="/food-hub" element={<FoodDelivery />} />
            <Route path="/nutrition-orders" element={<FoodDelivery />} />
            <Route path="/finance" element={<FinancePage initialTab="overview" />} />
            <Route path="/invoices" element={<FinancePage initialTab="invoices" />} />
            <Route path="/growth" element={<GrowthRewards initialSection="affiliates" />} />
            <Route path="/affiliates" element={<GrowthRewards initialSection="affiliates" />} />
            <Route path="/gamification" element={<GrowthRewards initialSection="gamification" />} />
            <Route path="/settings" element={<Settings theme={theme} setTheme={setTheme} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
