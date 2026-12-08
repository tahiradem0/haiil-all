import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, ShieldCheck, Sun, Moon, AlertCircle } from 'lucide-react';
import HaiilLogo from '../components/HaiilLogo';
import { API_BASE } from '../utils/api';

const Login = ({ onLogin, theme = 'light', setTheme }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Enter both admin email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/super-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.access_token) {
        localStorage.setItem('super_admin_token', data.access_token);
        onLogin();
      } else {
        setError(data.message || 'Invalid admin credentials.');
      }
    } catch {
      setError('Cannot reach backend server. Ensure port 4000 is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-canvas)',
        padding: 24,
        position: 'relative',
      }}
    >
      {setTheme && (
        <button
          type="button"
          className="icon-btn"
          style={{ position: 'absolute', top: 24, right: 24 }}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      )}

      <div
        className="surface"
        style={{
          width: '100%',
          maxWidth: 400,
          padding: '36px 32px',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 28 }}>
          <HaiilLogo size={32} />
          <h1
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)',
              marginTop: 20,
              marginBottom: 4,
            }}
          >
            Command Center
          </h1>
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <ShieldCheck size={14} color="var(--ok)" />
            Super Admin Access
          </p>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--danger-bg)',
              color: 'var(--danger)',
              fontSize: 12.5,
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label className="field-label">Admin Email</label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={15}
                color="var(--text-tertiary)"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="email"
                className="input"
                style={{ paddingLeft: 36 }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@haiil.com"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={15}
                color="var(--text-tertiary)"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="password"
                className="input"
                style={{ paddingLeft: 36 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{ width: '100%', padding: '11px 16px', marginTop: 6 }}
          >
            {loading ? (
              <div className="spinner" style={{ width: 16, height: 16, borderTopColor: 'var(--accent-fg)' }} />
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
