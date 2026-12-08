import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Sun, Moon, Menu, CreditCard, ChevronRight } from 'lucide-react';
import { useGlobalState } from '../context/GlobalState';
import { API_BASE } from '../utils/api';

const PAGE_TITLES = {
  '/': { title: 'Overview', sub: 'Real-time ecosystem metrics and operational status' },
  '/gyms': { title: 'Gyms & OS', sub: 'Tenant gyms, door controls, equipment library, and requests' },
  '/gym-os': { title: 'Gyms & OS', sub: 'Tenant gyms, door controls, equipment library, and requests' },
  '/system-equipment': { title: 'Gyms & OS', sub: 'Equipment library and gym requests' },
  '/members': { title: 'Members & App', sub: 'Mobile app member directory and onboarding surveys' },
  '/users-app': { title: 'Members & App', sub: 'Mobile app member directory and onboarding surveys' },
  '/survey-results': { title: 'Members & App', sub: 'Onboarding and user feedback surveys' },
  '/marketplace': { title: 'Marketplace', sub: 'Product catalog, customer orders, and commerce analytics' },
  '/orders': { title: 'Marketplace', sub: 'Customer orders and fulfillment' },
  '/food-delivery': { title: 'Food Delivery', sub: 'Service availability switch, live meal orders, and GMV' },
  '/food-hub': { title: 'Food Delivery', sub: 'Service availability switch, live meal orders, and GMV' },
  '/nutrition-orders': { title: 'Food Delivery', sub: 'Service availability switch, live meal orders, and GMV' },
  '/finance': { title: 'Finance', sub: 'Revenue, expenses, profit & loss, and invoices' },
  '/invoices': { title: 'Finance', sub: 'Invoices and billing history' },
  '/growth': { title: 'Growth & Rewards', sub: 'Affiliate Chapa payouts, commission rules, and streaks' },
  '/affiliates': { title: 'Growth & Rewards', sub: 'Affiliate Chapa payouts and commission rules' },
  '/gamification': { title: 'Growth & Rewards', sub: 'Streak rules and reward deliveries' },
  '/settings': { title: 'Settings', sub: 'Chapa payment mode, service toggles, and platform fees' },
};

const Header = ({ theme, setTheme, onToggleMobileMenu }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { chapaMode } = useGlobalState();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);

  const meta = PAGE_TITLES[location.pathname] || PAGE_TITLES['/'];

  useEffect(() => {
    const loadAlerts = async () => {
      try {
        const [eqRes, mRes, fRes] = await Promise.all([
          fetch(`${API_BASE}/admin/equipment-requests`).catch(() => null),
          fetch(`${API_BASE}/market/orders`).catch(() => null),
          fetch(`${API_BASE}/nutrition/orders`).catch(() => null),
        ]);
        const list = [];
        if (eqRes?.ok) {
          const eqs = await eqRes.json();
          const pendingEq = (Array.isArray(eqs) ? eqs : []).filter((r) => r.status === 'Pending');
          if (pendingEq.length > 0) {
            list.push({
              id: 'eq',
              title: `${pendingEq.length} pending equipment request(s)`,
              sub: 'Approve or reject in Gyms & OS',
              path: '/gyms',
            });
          }
        }
        if (mRes?.ok) {
          const mOrders = await mRes.json();
          const pendingM = (Array.isArray(mOrders) ? mOrders : []).filter((o) => o.status !== 'Delivered');
          if (pendingM.length > 0) {
            list.push({
              id: 'mkt',
              title: `${pendingM.length} marketplace order(s) to fulfill`,
              sub: 'Manage fulfillment in Marketplace',
              path: '/marketplace',
            });
          }
        }
        if (fRes?.ok) {
          const fOrders = await fRes.json();
          const pendingF = (Array.isArray(fOrders) ? fOrders : []).filter(
            (o) => o.status === 'pending' || o.status === 'preparing',
          );
          if (pendingF.length > 0) {
            list.push({
              id: 'food',
              title: `${pendingF.length} active food order(s)`,
              sub: 'Manage kitchen status in Food Delivery',
              path: '/food-delivery',
            });
          }
        }
        setAlerts(list);
      } catch { }
    };
    loadAlerts();
    const timer = setInterval(loadAlerts, 60000);
    window.addEventListener('ordersUpdated', loadAlerts);
    return () => {
      clearInterval(timer);
      window.removeEventListener('ordersUpdated', loadAlerts);
    };
  }, []);

  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleMobileMenu}
          style={{ display: 'none' }}
          id="mobile-menu-btn"
        >
          <Menu size={16} />
        </button>
        <div>
          <div className="topbar-title">{meta.title}</div>
          <div className="topbar-sub">{meta.sub}</div>
        </div>
      </div>

      <div className="topbar-actions" style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => navigate('/settings')}
          className={`pill ${chapaMode === 'live' ? 'pill-ok' : 'pill-warn'}`}
          style={{ border: 'none', cursor: 'pointer', padding: '5px 11px' }}
          title="Configure Chapa Payment Mode"
        >
          <CreditCard size={12} />
          <span>Chapa: {chapaMode === 'live' ? 'Live Mode' : 'Test Mode'}</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setAlertsOpen((v) => !v)}
          title="Pending Actions"
        >
          <Bell size={15} />
          {alerts.length > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 6,
                right: 7,
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--warn)',
              }}
            />
          )}
        </button>

        {alertsOpen && (
          <>
            <div
              style={{ position: 'fixed', inset: 0, zIndex: 499 }}
              onClick={() => setAlertsOpen(false)}
            />
            <div
              className="surface"
              style={{
                position: 'absolute',
                top: 44,
                right: 0,
                width: 310,
                zIndex: 500,
                boxShadow: 'var(--shadow-lg)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 12.5,
                  fontWeight: 700,
                }}
              >
                Action Queue
              </div>
              {alerts.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  No pending requests or orders right now.
                </div>
              ) : (
                <div>
                  {alerts.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        navigate(a.path);
                      }}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        border: 'none',
                        borderBottom: '1px solid var(--border)',
                        background: 'transparent',
                        color: 'var(--text-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{a.title}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>{a.sub}</div>
                      </div>
                      <ChevronRight size={14} color="var(--text-tertiary)" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <style>{`
        @media (max-width: 820px) {
          #mobile-menu-btn { display: inline-flex !important; }
        }
      `}</style>
    </header>
  );
};

export default Header;
