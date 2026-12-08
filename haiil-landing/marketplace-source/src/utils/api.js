// Canonical Marketplace API base. Set VITE_API_URL at build time.
export const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://haiil-backend-2.onrender.com'
).replace(/\/+$/, '');

/**
 * Fetch against the canonical backend with a timeout.
 * Marketplace checkout is guest-friendly, so no bearer token is required.
 */
export async function fetchWithFailover(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    return await fetch(url, {
      ...options,
      signal: options.signal || controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}
