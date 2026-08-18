import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import HaiilLogo from '../components/HaiilLogo';
import {
  LayoutDashboard, Server, Smartphone, ShoppingBag, Database, Package,
  Cpu, Settings, Users, LogOut, Truck, DollarSign, Utensils, Award, Eye, Receipt, Dumbbell, FileText
} from 'lucide-react';

const Sidebar = ({ theme, setTheme, onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [pendingOrdersCount, setPendingOrdersCount] = React.useState(0);

  React.useEffect(() => {
    const fetchPendingOrders = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/market/orders`);
        if (res.ok) {
          const data = await res.json();
          const pending = data.filter(o => o.status !== 'Delivered').length;
          setPendingOrdersCount(pending);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchPendingOrders();
    // Refresh every minute
    const interval = setInterval(fetchPendingOrders, 60000);
    window.addEventListener('ordersUpdated', fetchPendingOrders);
    
    return () => {
      clearInterval(interval);
      window.removeEventListener('ordersUpdated', fetchPendingOrders);
    };
  }, []);

  const navItems = [
    { name: 'Dashboard',    path: '/',               icon: <LayoutDashboard size={20} /> },
    { name: 'Gym OS',       path: '/gym-os',         icon: <Server size={20} /> },
    { name: 'Users App',    path: '/users-app',      icon: <Smartphone size={20} /> },
    { name: 'Marketplace',  path: '/marketplace',    icon: <ShoppingBag size={20} /> },
    { name: 'Orders',       path: '/orders',         icon: <Package size={20} />,      badge: pendingOrdersCount > 0 ? pendingOrdersCount.toString() : null },
    { name: 'Affiliates',   path: '/affiliates',     icon: <Users size={20} /> },
    { name: 'Food Hub',     path: '/food-hub',       icon: <Utensils size={20} /> },
    { name: 'Nutrition Orders', path: '/nutrition-orders', icon: <Package size={20} /> },
    { name: 'Gamification', path: '/gamification',   icon: <Award size={20} /> },
    { name: 'Survey Results', path: '/survey-results', icon: <FileText size={20} /> },
    { name: 'Content Hub',  path: '/content-hub',    icon: <Database size={20} /> },
    { name: 'System Equipment', path: '/system-equipment',icon: <Dumbbell size={20} /> },
    { name: 'AI Vision',    path: '/ai-vision',      icon: <Eye size={20} /> },
    { name: 'Hardware',     path: '/hardware',       icon: <Cpu size={20} /> },
    { name: 'Operations',   path: '/operations',     icon: <Truck size={20} /> },
    { name: 'Finance',      path: '/finance',        icon: <DollarSign size={20} /> },
    { name: 'Invoices',     path: '/invoices',       icon: <Receipt size={20} /> },
    { name: 'Settings',     path: '/settings',       icon: <Settings size={20} /> },
  ];

  return (
    <div className="sidebar">
      <div className="sidebar-logo" style={{ paddingLeft: 6, marginBottom: 36 }}>
        <HaiilLogo size={36} showWordmark={true} light={false} />
      </div>

      <div className="nav-menu">
        {navItems.map((item) => (
          <div
            key={item.name}
            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
          >
            <div className="nav-item-content">
              {item.icon}
              <span>{item.name}</span>
            </div>
            {item.badge && <span className="badge">{item.badge}</span>}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="user-profile">
          <img src="https://ui-avatars.com/api/?name=Tahir+Adem&background=6D28D9&color=fff" alt="Profile" />
          <div className="user-info">
            <h4>Tahir Adem</h4>
            <p>Super Admin</p>
          </div>
        </div>

        <div className="theme-toggle" style={{ marginBottom: 12 }}>
          <button className={`theme-btn ${theme === 'light' ? 'active' : ''}`} onClick={() => setTheme('light')}>Light</button>
          <button className={`theme-btn ${theme === 'dark'  ? 'active' : ''}`} onClick={() => setTheme('dark')}>Dark</button>
        </div>

        <button 
          onClick={onLogout}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 12,
            background: 'var(--bg-card)',
            color: '#EF4444',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <LogOut size={16} /> Logout
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
