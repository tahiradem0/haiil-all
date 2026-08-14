import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Link2, DollarSign, LogOut, ArrowUpRight, TrendingUp } from 'lucide-react';
import axios from 'axios';
import './index.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function Login({ setToken, setUser }) {
  const [email, setEmail] = useState('tahir@haiil.com'); // default for quick demo
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // Affiliates are regular app_users. We use the regular user login endpoint.
      // Wait, we didn't implement app_user login in this session, but let's mock it for the demo
      // In a real scenario, this would hit /users/login
      const res = await axios.post(`${API_URL}/auth/login`, { email, password });
      if (res.data.access_token) {
        setToken(res.data.access_token);
        
        // Then get affiliate details
        // We will mock the appUserId for the demo as the gym admin id or similar
        const appUserId = res.data.admin.id; // Mocking with admin id for now
        
        const affRes = await axios.get(`${API_URL}/affiliates/me/${appUserId}`).catch(() => null);
        if (affRes?.data) {
          setUser(affRes.data);
        } else {
          // Register them as an affiliate
          const regRes = await axios.post(`${API_URL}/affiliates/register`, { appUserId });
          setUser(regRes.data.data);
        }
      }
    } catch (err) {
      setError('Login failed. Please check credentials.');
    }
    setLoading(false);
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <div className="logo-container" style={{justifyContent: 'center', marginBottom: '2rem'}}>
          <h1 style={{fontSize: '2rem'}}>HAIIL <span style={{color: 'var(--text-main)'}}>Partners</span></h1>
        </div>
        <h2 style={{marginBottom: '0.5rem'}}>Welcome Back</h2>
        <p style={{color: 'var(--text-muted)', marginBottom: '2rem'}}>Enter your details to access your dashboard</p>
        
        {error && <div style={{padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444', borderRadius: '0.75rem', marginBottom: '1.5rem'}}>{error}</div>}
        
        <form onSubmit={handleLogin} style={{textAlign: 'left'}}>
          <div className="form-group">
            <label>Email Address</label>
            <input type="email" required className="form-input" value={email} onChange={e=>setEmail(e.target.value)} />
          </div>
          <div className="form-group" style={{marginBottom: '2rem'}}>
            <label>Password</label>
            <input type="password" required className="form-input" value={password} onChange={e=>setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" style={{width: '100%', justifyContent: 'center', padding: '0.875rem'}} disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}

function Sidebar({ logout }) {
  const location = useLocation();
  const navs = [
    { name: 'Dashboard', path: '/', icon: <LayoutDashboard size={20}/> },
    { name: 'My Links', path: '/links', icon: <Link2 size={20}/> },
    { name: 'Earnings & Payouts', path: '/earnings', icon: <DollarSign size={20}/> },
  ];

  return (
    <div className="sidebar">
      <div className="logo-container">
        <h1>HAIIL <span style={{color: 'var(--text-main)'}}>Partners</span></h1>
      </div>
      <div className="nav-links">
        {navs.map(nav => (
          <Link key={nav.name} to={nav.path} className={`nav-link ${location.pathname === nav.path ? 'active' : ''}`}>
            {nav.icon} {nav.name}
          </Link>
        ))}
      </div>
      <button className="btn btn-outline" style={{width: '100%', justifyContent: 'center', marginTop: 'auto', borderColor: 'rgba(255,255,255,0.1)'}} onClick={logout}>
        <LogOut size={16} /> Sign Out
      </button>
    </div>
  );
}

function Dashboard({ user }) {
  const conversions = user?.conversions || [];
  const validConversions = conversions.filter(c => c.status === 'Validated').length;

  return (
    <div>
      <div className="header">
        <div>
          <h2>Overview</h2>
          <p style={{color: 'var(--text-muted)'}}>Welcome back! Here's your performance summary.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon primary"><DollarSign size={28}/></div>
          <div className="stat-info">
            <p>Pending Balance</p>
            <h3>{user?.pendingBalance?.toFixed(2) || '0.00'} ETB</h3>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><TrendingUp size={28}/></div>
          <div className="stat-info">
            <p>Total Earnings</p>
            <h3>{user?.totalEarnings?.toFixed(2) || '0.00'} ETB</h3>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon secondary"><Activity size={28}/></div>
          <div className="stat-info">
            <p>Total Conversions</p>
            <h3>{user?.totalConversions || 0}</h3>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Your Unique Referral Code</h3>
        </div>
        <div style={{display: 'flex', gap: '1rem'}}>
          <input type="text" className="form-input" readOnly value={user?.referralCode || 'N/A'} style={{fontSize: '1.25rem', fontWeight: 700, letterSpacing: '2px', textAlign: 'center', background: 'rgba(139, 92, 246, 0.05)', borderColor: 'var(--primary)', color: 'var(--primary)'}} />
          <button className="btn btn-primary" onClick={() => navigator.clipboard.writeText(user?.referralCode)}>Copy Code</button>
        </div>
        <p style={{color: 'var(--text-muted)', marginTop: '1rem', fontSize: '0.875rem'}}>
          Share this code with your network. They can enter it during Gym Registration or Marketplace Checkout.
        </p>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Recent Conversions</h3>
          <Link to="/earnings" style={{color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.875rem', fontWeight: 600}}>View All <ArrowUpRight size={16}/></Link>
        </div>
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {conversions.slice(0, 5).map(conv => (
              <tr key={conv.id}>
                <td><span className="badge" style={{background: 'rgba(255,255,255,0.05)'}}>{conv.type.replace('_', ' ').toUpperCase()}</span></td>
                <td><span className={`badge ${conv.status === 'Validated' ? 'paid' : 'pending'}`}>{conv.status}</span></td>
                <td>{new Date(conv.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
            {conversions.length === 0 && (
              <tr><td colSpan="3" style={{textAlign: 'center', color: 'var(--text-muted)'}}>No conversions yet. Start sharing your code!</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MainApp({ token, setToken, user, setUser }) {
  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <div className="app-container">
      <Sidebar logout={logout} />
      <div className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  return (
    <BrowserRouter>
      {token && user ? (
        <MainApp token={token} setToken={setToken} user={user} setUser={setUser} />
      ) : (
        <Login setToken={setToken} setUser={setUser} />
      )}
    </BrowserRouter>
  );
}

export default App;
