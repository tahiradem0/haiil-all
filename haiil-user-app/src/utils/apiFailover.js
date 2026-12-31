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
const ACTIVE_SERVER_KEY = 'activeServerIndex';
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

const withAuthHeader = async (options) => {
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
};

/**
 * Single fetch wrapper with a hard timeout. Respects a caller-supplied signal
 * (e.g. screen unmount) and always clears its timer.
 */
const fetchWithTimeout = async (url, options) => {
  const externalSignal = options?.signal;
  if (externalSignal?.aborted) {
    const aborted = new Error('Request aborted');
    aborted.isAborted = true;
    throw aborted;
  }
  if (typeof AbortController === 'undefined') {
    return fetch(url, options);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const abortFromCaller = () => controller.abort();
  if (externalSignal?.addEventListener) {
    externalSignal.addEventListener('abort', abortFromCaller);
  }

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (e) {
    if (timedOut) {
      const timeoutErr = new Error('Request timed out');
      timeoutErr.isTimeout = true;
      throw timeoutErr;
    }
    if (externalSignal?.aborted) {
      const aborted = new Error('Request aborted');
      aborted.isAborted = true;
      throw aborted;
    }
    throw e;
  } finally {
    clearTimeout(timeout);
    if (externalSignal?.removeEventListener) {
      externalSignal.removeEventListener('abort', abortFromCaller);
    }
  }
};

const readActiveServerIndex = async () => {
  // In development always start with the local API. A previously failed
  // request (e.g. an old 500) can persist a production index and then serve
  // stale auth data/PINs, which makes local testing look broken.
  if (IS_DEV) return 0;
  try {
    const saved = await AsyncStorage.getItem(ACTIVE_SERVER_KEY);
    const parsed = parseInt(saved, 10);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < SERVERS.length) {
      return parsed;
    }
  } catch (e) {
    // Ignore storage failures and fall back to the primary server.
  }
  return 0;
};

const markServerHealthy = (serverIndex) => {
  preferredIndex = serverIndex;
  if (IS_DEV) return;
  AsyncStorage.setItem(ACTIVE_SERVER_KEY, serverIndex.toString()).catch(() => {});
};

const handleUnauthorized = async (endpoint) => {
  const isAuthEndpoint = AUTH_EXEMPT_401.some((p) => endpoint.startsWith(p));
  if (isAuthEndpoint) return;
  await AsyncStorage.multiRemove(['haiil_member_jwt', '@haiil_auth_state']).catch(() => {});
  if (onUnauthorizedHandler) onUnauthorizedHandler();
};

/**
 * Fetch an API endpoint with auth injection, timeout and automatic failover
 * across configured servers. Never prefixes the path: callers pass the real
 * route (e.g. `/nutrition/plan/swap`).
 */
export const fetchWithFailover = async (endpoint, options = {}) => {
  const requestOptions = await withAuthHeader(options || {});
  const activeIndex = await readActiveServerIndex();
  let last404Response = null;

  for (let i = 0; i < SERVERS.length; i++) {
    const serverIndex = (activeIndex + i) % SERVERS.length;
    const url = SERVERS[serverIndex] + endpoint;

    try {
      const res = await fetchWithTimeout(url, requestOptions);
      if (res.ok) {
        markServerHealthy(serverIndex);
        return res;
      }
      if (res.status === 404) {
        last404Response = res;
        continue; // Try next server in case the route lives there
      }
      if (res.status === 401) {
        await handleUnauthorized(endpoint);
        return res;
      }
      if (res.status >= 400 && res.status < 500) {
        return res;
      }
      // 5xx: fall through and try the next server.
    } catch (e) {
      if (e?.isAborted) throw e;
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
