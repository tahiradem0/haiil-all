import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { GlobalProvider } from './context/GlobalState.jsx'

const originalFetch = window.fetch;
window.fetch = async (...args) => {
  try {
    return await originalFetch(...args);
  } catch (error) {
    const url = args[0];
    if (typeof url === 'string' && url.includes('http://localhost:4000')) {
      console.warn('Local backend failed, falling back to Render...');
      const fallbackUrl = url.replace('http://localhost:4000', 'https://haiil-backend-2.onrender.com');
      return originalFetch(fallbackUrl, args[1]);
    }
    throw error;
  }
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GlobalProvider>
      <App />
    </GlobalProvider>
  </React.StrictMode>,
)
