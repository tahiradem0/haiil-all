import AsyncStorage from '@react-native-async-storage/async-storage';

// Canonical production API. Override at build time with EXPO_PUBLIC_API_URL.
// Accepts a comma-separated list so a build can define its own primary/backups.
const PROD_FALLBACKS = [
  'https://haiil-backend-2.onrender.com',
  'https://haiil-backend.onrender.com',
];

const parseApiList = (raw) =>
  String(raw || '')
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const PROD_SERVERS = Array.from(
  new Set([...parseApiList(process.env.EXPO_PUBLIC_API_URL), ...PROD_FALLBACKS]),
);

// Local development is opt-in only; a production build never talks to localhost.
const DEV_API = (
  process.env.EXPO_PUBLIC_DEV_API_URL || 'http://localhost:4000'
).replace(/\/+$/, '');

const IS_DEV = typeof __DEV__ !== 'undefined' ? __DEV__ : false;
const SERVERS =
  IS_DEV && DEV_API && !PROD_SERVERS.includes(DEV_API)
    ? [DEV_API, ...PROD_SERVERS]
    : PROD_SERVERS;

const REQUEST_TIMEOUT_MS = 60000;
const AUTH_EXEMPT_401 = ['/members/verify', '/members/verify-pin', '/members/set-pin', '/members/request-otp'];
let onUnauthorizedHandler = null;

export const setUnauthorizedHandler = (fn) => {
  onUnauthorizedHandler = typeof fn === 'function' ? fn : null;
};

// Last server that answered successfully. Media URLs (GIF proxies, etc.) use
// the same host that the API is currently talking to.
let preferredIndex = 0;

export const getActiveApiBase = () => SERVERS[preferredIndex] || SERVERS[0];
export const getApiServers = () => SERVERS.slice();

async function withAuthHeader(options) {
  const headers = { ...(options.headers || {}) };
  try {
    const token = await AsyncStorage.getItem('haiil_member_jwt');
    if (token && !headers.Authorization && !headers.authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch (e) {
    // Storage unavailable; continue unauthenticated.
  }
  return { ...options, headers };
}

async function fetchWithTimeout(url, options) {
  // Respect a caller-supplied signal; otherwise add our own timeout.
  if (options.signal) {
    return fetch(url, options);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export const fetchWithFailover = async (endpoint, options = {}) => {
  const requestOptions = await withAuthHeader(options || {});

  // In development always start with the local API. A previously failed
  // request (e.g. an old 500) can persist a production index and then serve
  // stale auth data/PINs, which makes local testing look broken.
  let activeIndex = 0;
  if (!IS_DEV) {
    try {
      const saved = await AsyncStorage.getItem('activeServerIndex');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (Number.isInteger(parsed) && parsed >= 0 && parsed < SERVERS.length) {
          activeIndex = parsed;
        }
      }
    } catch (e) {}
  }

  let last404Response = null;

  for (let i = 0; i < SERVERS.length; i++) {
    const serverIndex = (activeIndex + i) % SERVERS.length;
    const url = SERVERS[serverIndex] + endpoint;

    try {
      const res = await fetchWithTimeout(url, requestOptions);
      if (res.ok) {
        preferredIndex = serverIndex;
        if (serverIndex !== activeIndex) {
          AsyncStorage.setItem('activeServerIndex', serverIndex.toString()).catch(() => {});
        }
        return res;
      }
      if (res.status === 404) {
        last404Response = res;
        continue; // Try next server in case the route lives there
      }
      if (res.status === 401) {
        const isAuthEndpoint = AUTH_EXEMPT_401.some((p) => endpoint.startsWith(p));
        if (!isAuthEndpoint) {
          await AsyncStorage.multiRemove(['haiil_member_jwt', '@haiil_auth_state']).catch(() => {});
          if (onUnauthorizedHandler) onUnauthorizedHandler();
        }
        return res;
      }
      if (res.status >= 400 && res.status < 500) {
        return res;
      }
    } catch (e) {
      // Server unreachable or timed out; try the next one.
    }
  }

  if (last404Response) {
    return last404Response;
  }

  const offlineErr = new Error('All backend servers are unreachable or suspended.');
  offlineErr.isOffline = true;
  throw offlineErr;
};
