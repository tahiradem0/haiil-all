import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { API_BASE } from '../utils/api';

const GlobalContext = createContext();

export const useGlobalState = () => useContext(GlobalContext);

export const GlobalProvider = ({ children }) => {
  const [gyms, setGyms] = useState([]);
  const [users, setUsers] = useState([]);
  const [chapaMode, setChapaMode] = useState('test');
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  const executeAction = useCallback(
    (title, desc = '') => {
      notify(desc ? `${title}: ${desc}` : title, 'success');
    },
    [notify],
  );

  const fetchPaymentMode = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/payment-mode`);
      if (res.ok) {
        const data = await res.json();
        setChapaMode(data?.mode === 'live' ? 'live' : 'test');
      }
    } catch { }
  }, []);

  const fetchAdminData = useCallback(async () => {
    await fetchPaymentMode();
    const token = localStorage.getItem('super_admin_token');
    if (!token) return;
    try {
      const gymsRes = await fetch(`${API_BASE}/admin/gyms`);
      if (gymsRes.ok) {
        const data = await gymsRes.json();
        setGyms(
          (Array.isArray(data) ? data : []).map((g) => ({
            id: g.id,
            name: g.gymName,
            location: g.address || 'Unknown',
            users: g._count?.members || 0,
            status: g.hasPaid ? 'active' : 'pending',
            plan: g.subscriptionTier || 'Basic',
          })),
        );
      }
    } catch (err) {
      console.error('Failed to fetch admin data', err);
    }
  }, [fetchPaymentMode]);

  useEffect(() => {
    fetchAdminData();
    const onLogin = () => fetchAdminData();
    const onChapaUpdate = () => fetchPaymentMode();
    window.addEventListener('haiil-admin-login', onLogin);
    window.addEventListener('chapaModeUpdated', onChapaUpdate);
    return () => {
      window.removeEventListener('haiil-admin-login', onLogin);
      window.removeEventListener('chapaModeUpdated', onChapaUpdate);
    };
  }, [fetchAdminData, fetchPaymentMode]);

  return (
    <GlobalContext.Provider
      value={{
        gyms,
        setGyms,
        users,
        setUsers,
        chapaMode,
        setChapaMode,
        notify,
        executeAction,
        refreshAdmin: fetchAdminData,
      }}
    >
      {children}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            padding: '11px 16px',
            borderRadius: 12,
            background: 'var(--accent-bg)',
            color: 'var(--accent-fg)',
            fontSize: 13,
            fontWeight: 600,
            boxShadow: 'var(--shadow-lg)',
            border: '1px solid var(--border-strong)',
          }}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={16} color="var(--danger)" />
          ) : (
            <CheckCircle2 size={16} color="var(--ok)" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </GlobalContext.Provider>
  );
};
