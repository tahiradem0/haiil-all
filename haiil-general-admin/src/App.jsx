import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import GymOS from './pages/GymOS';
import Hardware from './pages/Hardware';
import UsersApp from './pages/UsersApp';
import Marketplace from './pages/Marketplace';
import ContentAdmin from './pages/ContentAdmin';
import Settings from './pages/Settings';
import NotificationsPage from './pages/NotificationsPage';
import MessagingPage from './pages/MessagingPage';
import OperationsHub from './pages/OperationsHub';
import FinancePage from './pages/FinancePage';
import FoodDelivery from './pages/FoodDelivery';
import Gamification from './pages/Gamification';
import AIVisionLog from './pages/AIVisionLog';
import InvoiceManager from './pages/InvoiceManager';
import Login from './pages/Login';
import GlobalActionModal from './components/GlobalActionModal';
import Orders from './pages/Orders';
import SystemEquipmentPage from './pages/SystemEquipmentPage';
import Affiliates from './pages/Affiliates';
import SurveyResults from './pages/SurveyResults';
import NutritionOrders from './pages/NutritionOrders';

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

function AppContent() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('haiil_admin_auth') === 'true';
  });
  const [theme, setTheme] = useState('light');

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const handleLogin = () => {
    localStorage.setItem('haiil_admin_auth', 'true');
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('haiil_admin_auth');
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="app-container">
      <GlobalActionModal />
      <Sidebar theme={theme} setTheme={setTheme} onLogout={handleLogout} />
      <div className="main-content">
        <Header />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/gym-os" element={<GymOS />} />
          <Route path="/users-app" element={<UsersApp />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/nutrition-orders" element={<NutritionOrders />} />
          <Route path="/food-hub" element={<FoodDelivery />} />
          <Route path="/gamification" element={<Gamification />} />
          <Route path="/survey-results" element={<SurveyResults />} />
          <Route path="/content-hub" element={<ContentAdmin />} />
          <Route path="/ai-vision" element={<AIVisionLog />} />
          <Route path="/hardware" element={<Hardware />} />
          <Route path="/operations" element={<OperationsHub />} />
          <Route path="/finance" element={<FinancePage />} />
          <Route path="/invoices" element={<InvoiceManager />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/messaging" element={<MessagingPage />} />
          <Route path="/system-equipment" element={<SystemEquipmentPage />} />
          <Route path="/affiliates" element={<Affiliates />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
