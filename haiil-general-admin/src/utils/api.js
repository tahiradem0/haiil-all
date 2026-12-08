export const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://haiil-backend-2.onrender.com'
).replace(/\/+$/, '');

export async function apiRequest(path, options = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, options);
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const msg = (data && typeof data === 'object' && (data.message || data.error)) || `Request failed (${res.status})`;
    throw new Error(Array.isArray(msg) ? msg.join(', ') : String(msg));
  }
  return data;
}

export function formatNumber(n) {
  const num = Number(n || 0);
  return Number.isFinite(num) ? num.toLocaleString() : '0';
}

export function formatCompact(val) {
  const n = Number(val || 0);
  if (!Number.isFinite(n) || n === 0) return '0';
  if (Math.abs(n) < 1000) return Math.round(n).toLocaleString();
  return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
}
