import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Building2, Users, ShoppingBag, Utensils,
  DollarSign, Award, Settings, LogOut, Sun, Moon,
} from 'lucide-react';
import HaiilLogo from './HaiilLogo';
import { API_BASE } from '../utils/api';

const NAV_ITEMS = [
  { key: 'overview', label: 'Overview', path: '/', match: ['/'], icon: LayoutDashboard },
  { key: 'gyms', label: 'Gyms & OS', path: '/gyms', match: ['/gyms', '/gym-os', '/system-equipment', '/hardware'], icon: Building2 },
  { key: 'members', label: 'Members & App', path: '/members', match: ['/members', '/users-app', '/survey-results'], icon: Users },
  { key: 'marketplace', label: 'Marketplace', path: '/marketplace', match: ['/marketplace', '/orders'], icon: ShoppingBag },
  { key: 'food', label: 'Food Delivery', path: '/food-delivery', match: ['/food-delivery', '/food-hub', '/nutrition-orders'], icon: Utensils },
  { key: 'finance', label: 'Finance', path: '/finance', match: ['/finance', '/invoices'], icon: DollarSign },
  { key: 'growth', label: 'Growth & Rewards', path: '/growth', match: ['/growth', '/affiliates', '/gamification'], icon: Award },
  { key: 'settings', label: 'Settings', path: '/settings', match: ['/settings'], icon: Settings },
];

const Sidebar = ({ theme, setTheme, onLogout, mobileOpen, onCloseMobile }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [counts, setCounts] = useState({ market: 0, food: 0 });

  useEffect(() => {
    const loadCounts = async () => {
      try {
        const [mRes, fRes] = await Promise.all([
          fetch(`${API_BASE}/market/orders`).catch(() => null),
          fetch(`${API_BASE}/nutrition/orders`).catch(() => null),
        ]);
        const marketData = mRes?.ok ? await mRes.json() : [];
        const foodData = fRes?.ok ? await fRes.json() : [];
        setCounts({
          market: Array.isArray(marketData) ? marketData.filter((o) => o.status !== 'Delivered').length : 0,
          food: Array.isArray(foodData) ? foodData.filter((o) => o.status === 'pending' || o.status === 'preparing').length : 0,
        });
      } catch { }
    };
    loadCounts();
    const timer = setInterval(loadCounts, 60000);
    window.addEventListener('ordersUpdated', loadCounts);
    return () => {
      clearInterval(timer);
      window.removeEventListener('ordersUpdated', loadCounts);
    };
  }, []);

  const go = (path) => {
    navigate(path);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.45)',
            zIndex: 850,
          }}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <HaiilLogo size={28} />
        </div>

        <nav className="nav-menu">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match.includes(location.pathname);
            const badge =
              item.key === 'marketplace' && counts.market > 0
                ? counts.market
                : item.key === 'food' && counts.food > 0
                  ? counts.food
                  : null;
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => go(item.path)}
              >
                <span className="nav-item-left">
                  <Icon size={16} />
                  <span>{item.label}</span>
                </span>
                {badge !== null && <span className="nav-badge tabular">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-user-row">
            <div className="admin-avatar">TA</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                Tahir Adem
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Super Admin</div>
            </div>
          </div>

          <div className="theme-switch">
            <button
              type="button"
              className={`theme-switch-btn ${theme === 'light' ? 'active' : ''}`}
              onClick={() => setTheme('light')}
            >
              <Sun size={13} />
              <span>Light</span>
            </button>
            <button
              type="button"
              className={`theme-switch-btn ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
            >
              <Moon size={13} />
              <span>Dark</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
