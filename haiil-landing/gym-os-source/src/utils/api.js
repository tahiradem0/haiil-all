// Single source of truth for the Gym OS API base and auth headers.
// Set VITE_API_URL at build time; the Render host is only a safe default.
export const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://haiil-backend-2.onrender.com'
).replace(/\/+$/, '');

export function getAuthToken() {
  return (
    localStorage.getItem('haiil_jwt') ||
    localStorage.getItem('trainerToken') ||
    ''
  );
}

function buildHeaders(options) {
  const headers = new Headers(options.headers || {});
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

/**
 * Fetch against the canonical backend with a timeout and the current JWT.
 * Always sends the token so protected routes work; public routes ignore it.
 */
export async function apiFetch(path, options = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    return await fetch(url, {
      ...options,
      headers: buildHeaders(options),
      signal: options.signal || controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Backwards-compatible name used across Gym OS. Kept so existing imports and
 * call sites do not need to change.
 */
export async function fetchWithFailover(endpoint, options = {}) {
  return apiFetch(endpoint, options);
}
