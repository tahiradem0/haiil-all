import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { GlobalProvider } from './context/GlobalState.jsx'

const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://haiil-backend-2.onrender.com'
).replace(/\/+$/, '');

const originalFetch = window.fetch.bind(window);

// Attach the super-admin JWT to every API call and never let a production
// build fall back to localhost.
window.fetch = async (input, init = {}) => {
  let url = typeof input === 'string' ? input : input?.url;

  if (typeof url === 'string' && url.startsWith('http://localhost:4000')) {
    url = url.replace('http://localhost:4000', API_BASE);
  }

  const isApiCall =
    typeof url === 'string' &&
    (url.startsWith(API_BASE) || url.startsWith('/'));

  const headers = new Headers(
    init.headers || (typeof input !== 'string' ? input?.headers : undefined),
  );
  const token = localStorage.getItem('super_admin_token');
  if (isApiCall && token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await originalFetch(url, { ...init, headers });
  if (
    res.status === 401 &&
    typeof url === 'string' &&
    !url.includes('/admin/super-login')
  ) {
    const hadSession = Boolean(token) || localStorage.getItem('haiil_admin_auth') === 'true';
    localStorage.removeItem('haiil_admin_auth');
    localStorage.removeItem('super_admin_token');
    if (hadSession) {
      window.dispatchEvent(new Event('haiil-admin-unauthorized'));
    }
  }
  return res;
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GlobalProvider>
      <App />
    </GlobalProvider>
  </React.StrictMode>,
)
