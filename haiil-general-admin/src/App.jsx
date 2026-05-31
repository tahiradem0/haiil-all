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

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('haiil_admin_auth') === 'true';
  });
  const [theme, setTheme] = useState('light');
  const [activePage, setActivePage] = useState('Dashboard');
  const [prevPage, setPrevPage] = useState('Dashboard');

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const navigate = (page) => { setPrevPage(activePage); setActivePage(page); };

  const renderPage = () => {
    switch(activePage) {
      case 'Dashboard': return <Dashboard />;
      case 'Gym OS': return <GymOS />;
      case 'Users App': return <UsersApp onNavigate={navigate} />;
      case 'Marketplace': return <Marketplace />;
      case 'Food Hub': return <FoodDelivery />;
      case 'Gamification': return <Gamification />;
      case 'Content Hub': return <ContentAdmin />;
      case 'AI Vision': return <AIVisionLog />;
      case 'Hardware': return <Hardware />;
      case 'Operations': return <OperationsHub />;
      case 'Finance': return <FinancePage />;
      case 'Invoices': return <InvoiceManager />;
      case 'Settings': return <Settings />;
      case 'Notifications': return <NotificationsPage onBack={() => setActivePage(prevPage)} />;
      case 'Messaging': return <MessagingPage onBack={() => setActivePage(prevPage)} />;
      default: return <Dashboard />;
    }
  };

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
      <Sidebar theme={theme} setTheme={setTheme} activePage={activePage} setActivePage={setActivePage} onLogout={handleLogout} />
      <div className="main-content">
        <Header
          activePage={activePage}
          setActivePage={setActivePage}
          prevPage={prevPage}
          setPrevPage={setPrevPage}
        />
        {renderPage()}
      </div>
    </div>
  );
}

export default App;
