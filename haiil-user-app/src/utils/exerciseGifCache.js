import { Platform, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { getActiveApiBase, getApiServers } from './apiFailover';
import { gifIdForExerciseName } from '../config/exerciseGifMap';
import { EXERCISE_GIF_MANIFEST } from '../config/exerciseGifManifest';

/**
 * Exercise GIF cache (GIF-only media pipeline).
 *
 * - The 89 known ExerciseDB animations are bundled in the app
 *   (`assets/exercise-gifs` + generated `exerciseGifManifest.js`), so they
 *   resolve synchronously with zero network traffic.
 * - A remote, versioned manifest (`GET /workout-ai/gifs/manifest`) adds new
 *   animations without shipping a new binary. New GIFs are downloaded from the
 *   backend proxy into a persistent, hash-verified, LRU-capped cache.
 * - Downloads are atomic (temp file -> validate hash -> rename), retried, and
 *   the cache is backfilled in the background.
 */

// Exercise GIFs are ~60-150 KB. Anything smaller is an error page / partial file.
const MIN_GIF_BYTES = 500;
const INDEX_KEY = '@haiil_exercise_gif_cache_v1';
const GIF_DIR_NAME = 'exercise-gifs/';
const MANIFEST_REFRESH_MS = 24 * 60 * 60 * 1000;
const MANIFEST_RETRY_MS = 5 * 60 * 1000;
const MANIFEST_TIMEOUT_MS = 8000;
const MAX_CACHED_FILES = 60;
const MAX_CACHED_BYTES = 24 * 1024 * 1024;
const DOWNLOAD_RETRIES = 2;
const RETRY_DELAY_MS = 300;
const PERSIST_DEBOUNCE_MS = 150;

const BUNDLED_IDS = Object.keys(EXERCISE_GIF_MANIFEST.entries || {});
const bundledIdSet = new Set(BUNDLED_IDS);
const inflight = new Map();
const bundledUriCache = new Map();
const decodedBytesCache = new Map();

let index = { version: 1, files: {}, remoteManifest: null };
let hydrated = false;
let hydratePromise = null;
let persistTimer = null;
let lastManifestAttempt = 0;
let backfillStarted = false;
let lastServerIndex = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ── SHA-256 (pure JS so no extra native dependency is required) ─────────────
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

const sha256Hex = (bytes) => {
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = bytes.length;
  const paddedLen = ((len + 9 + 63) >> 6) << 6;
  const data = new Uint8Array(paddedLen);
  data.set(bytes);
  data[len] = 0x80;
  const bitLen = len * 8;
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  data[paddedLen - 8] = (hi >>> 24) & 0xff;
  data[paddedLen - 7] = (hi >>> 16) & 0xff;
  data[paddedLen - 6] = (hi >>> 8) & 0xff;
  data[paddedLen - 5] = hi & 0xff;
  data[paddedLen - 4] = (lo >>> 24) & 0xff;
  data[paddedLen - 3] = (lo >>> 16) & 0xff;
  data[paddedLen - 2] = (lo >>> 8) & 0xff;
  data[paddedLen - 1] = lo & 0xff;

  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = ((data[j] << 24) | (data[j + 1] << 16) | (data[j + 2] << 8) | data[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H).map((x) => x.toString(16).padStart(8, '0')).join('');
};

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const base64ToBytes = (b64) => {
  const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  let pad = 0;
  if (clean.endsWith('==')) pad = 2;
  else if (clean.endsWith('=')) pad = 1;
  const outLen = Math.floor((clean.length * 3) / 4) - pad;
  const out = new Uint8Array(Math.max(outLen, 0));
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = B64_CHARS.indexOf(clean[i]);
    const c2 = B64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) continue;
    const n = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (p < outLen) out[p++] = (n >> 16) & 255;
    if (p < outLen) out[p++] = (n >> 8) & 255;
    if (p < outLen) out[p++] = n & 255;
  }
  return out;
};

const isGifBytes = (bytes) =>
  bytes.length > MIN_GIF_BYTES &&
  bytes[0] === 0x47 && // G
  bytes[1] === 0x49 && // I
  bytes[2] === 0x46 && // F
  bytes[3] === 0x38 && // 8
  (bytes[4] === 0x37 || bytes[4] === 0x39) && // 7 / 9
  bytes[5] === 0x61; // a

// ── Paths / URLs ────────────────────────────────────────────────────────────
const gifDirUri = () =>
  Platform.OS !== 'web' && FileSystem.documentDirectory
    ? `${FileSystem.documentDirectory}${GIF_DIR_NAME}`
    : null;

const fileUriFor = (id) => `${gifDirUri() || ''}${id}.gif`;
const tmpUriFor = (id) => `${fileUriFor(id)}.part`;
const proxyUrlFor = (base, id) => `${base.replace(/\/+$/, '')}/workout-ai/gif/${encodeURIComponent(id)}`;

/** Extract the ExerciseDB id from a gifUrl, e.g. .../image/0025 -> 0025 */
export const parseExerciseGifId = (gifUrl) => {
  if (!gifUrl) return null;
  const raw = String(gifUrl);
  const match =
    raw.match(/exercisedb\.io\/image\/([0-9a-zA-Z_-]+)/) ||
    raw.match(/\/workout-ai\/(?:gif|image)\/([0-9a-zA-Z_-]+)/) ||
    raw.match(/[?&]exerciseId=([0-9a-zA-Z_-]+)/) ||
    raw.match(/[?&]id=([0-9a-zA-Z_-]+)/);
  return match ? match[1] : null;
};

const isVideoUrl = (url) => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url || ''));

const bundledUriFor = (id) => {
  if (bundledUriCache.has(id)) return bundledUriCache.get(id);
  const entry = EXERCISE_GIF_MANIFEST.entries?.[id];
  if (!entry?.asset) return null;
  let uri = null;
  try {
    uri = Image.resolveAssetSource(entry.asset)?.uri || null;
  } catch (e) {
    uri = null;
  }
  if (uri) bundledUriCache.set(id, uri);
  return uri;
};

const remoteNames = () => index.remoteManifest?.names || {};
const remoteEntries = () => index.remoteManifest?.entries || {};
const expectedMetaFor = (id) => {
  const remote = remoteEntries()[id];
  if (remote) return remote;
  const bundled = EXERCISE_GIF_MANIFEST.entries?.[id];
  if (bundled) return bundled;
  return null;
};

// ── Persistent index ────────────────────────────────────────────────────────
const hydrate = () => {
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(INDEX_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          index = {
            version: 1,
            files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
            remoteManifest: parsed.remoteManifest && typeof parsed.remoteManifest === 'object'
              ? parsed.remoteManifest
              : null,
          };
        }
      }
    } catch (e) {
      index = { version: 1, files: {}, remoteManifest: null };
    }
    hydrated = true;
    return index;
  })();
  return hydratePromise;
};

const persistNow = () => {
  if (!hydrated) return;
  AsyncStorage.setItem(INDEX_KEY, JSON.stringify(index)).catch(() => {});
};

const persistIndex = () => {
  if (!hydrated) return;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    persistNow();
  }, PERSIST_DEBOUNCE_MS);
};

// Hydrate as early as possible. Synchronous lookups use the in-memory index and
// are refreshed automatically once storage resolves.
hydrate().catch(() => {});

const ensureDir = async () => {
  const dir = gifDirUri();
  if (!dir) return false;
  try {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    return true;
  } catch (e) {
    return false;
  }
};

const isUsableFile = async (uri) => {
  try {
    const info = await FileSystem.getInfoAsync(uri, { size: true });
    return Boolean(info.exists && (info.size || 0) > MIN_GIF_BYTES);
  } catch (e) {
    return false;
  }
};

const readFileBytes = async (uri) => {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType?.Base64 || 'base64',
  });
  return base64ToBytes(base64);
};

const looksLikeImage = (result) => {
  const contentType = result.headers?.['content-type'] || result.headers?.['Content-Type'] || '';
  return !contentType || /image\//i.test(contentType);
};

const serversInOrder = () => {
  const servers = getApiServers();
  const active = getActiveApiBase();
  if (!servers.length) return active ? [active] : [];
  // Keep the currently preferred base first, then rotate through the rest.
  const ordered = [active, ...servers.filter((base) => base !== active)];
  if (lastServerIndex > 0 && lastServerIndex < ordered.length) {
    return [...ordered.slice(lastServerIndex), ...ordered.slice(0, lastServerIndex)];
  }
  return ordered;
};

const candidateUrlsFor = (id) => {
  const urls = [];
  const remoteUrl = remoteEntries()[id]?.url;
  if (remoteUrl && /^https?:\/\//i.test(remoteUrl) && !isVideoUrl(remoteUrl)) {
    urls.push(remoteUrl);
  }
  for (const base of serversInOrder()) {
    const url = proxyUrlFor(base, id);
    if (!urls.includes(url)) urls.push(url);
  }
  return urls;
};

const evictIfNeeded = async () => {
  const entries = Object.entries(index.files || {});
  let totalBytes = entries.reduce((sum, [, meta]) => sum + (Number(meta?.bytes) || 0), 0);
  let count = entries.length;
  if (count <= MAX_CACHED_FILES && totalBytes <= MAX_CACHED_BYTES) return;

  const byAge = entries.sort((a, b) => (Number(a[1]?.lastAccess) || 0) - (Number(b[1]?.lastAccess) || 0));
  for (const [id, meta] of byAge) {
    if (count <= MAX_CACHED_FILES && totalBytes <= MAX_CACHED_BYTES) break;
    try {
      await FileSystem.deleteAsync(fileUriFor(id), { idempotent: true });
    } catch (e) {}
    delete index.files[id];
    count -= 1;
    totalBytes -= Number(meta?.bytes) || 0;
  }
  persistIndex();
};

const validateDownloadedFile = async (tmpUri, id) => {
  const info = await FileSystem.getInfoAsync(tmpUri, { size: true });
  if (!info.exists || (info.size || 0) <= MIN_GIF_BYTES) return null;
  let bytes;
  try {
    bytes = await readFileBytes(tmpUri);
  } catch (e) {
    return null;
  }
  if (!isGifBytes(bytes)) return null;
  const sha256 = sha256Hex(bytes);
  const expected = expectedMetaFor(id);
  if (expected?.sha256 && expected.sha256 !== sha256) return null;
  if (expected?.bytes && Number(expected.bytes) !== bytes.length) return null;
  return { sha256, bytes: bytes.length };
};

const downloadFrom = async (url, id) => {
  const tmpUri = tmpUriFor(id);
  try {
    await FileSystem.deleteAsync(tmpUri, { idempotent: true });
  } catch (e) {}
  let result;
  try {
    result = await FileSystem.downloadAsync(url, tmpUri);
  } catch (e) {
    try { await FileSystem.deleteAsync(tmpUri, { idempotent: true }); } catch (e2) {}
    return null;
  }
  if (!result || result.status !== 200 || !looksLikeImage(result)) {
    try { await FileSystem.deleteAsync(tmpUri, { idempotent: true }); } catch (e) {}
    return null;
  }
  const meta = await validateDownloadedFile(tmpUri, id);
  if (!meta) {
    try { await FileSystem.deleteAsync(tmpUri, { idempotent: true }); } catch (e) {}
    return null;
  }
  const finalUri = fileUriFor(id);
  try {
    await FileSystem.deleteAsync(finalUri, { idempotent: true });
    await FileSystem.moveAsync({ from: tmpUri, to: finalUri });
  } catch (e) {
    try { await FileSystem.deleteAsync(tmpUri, { idempotent: true }); } catch (e2) {}
    return null;
  }
  index.files[id] = {
    sha256: meta.sha256,
    bytes: meta.bytes,
    lastAccess: Date.now(),
    url,
  };
  persistIndex();
  await evictIfNeeded();
  return finalUri;
};

/**
 * Download a non-bundled GIF once into the persistent cache.
 * Atomic: temp file -> validate GIF header/size/sha256 -> move into place.
 * Retries across configured backend servers and attempts.
 */
const ensureCachedGif = async (id) => {
  if (!id) return null;
  if (bundledIdSet.has(id)) return bundledUriFor(id);
  if (Platform.OS === 'web' || !gifDirUri()) return null;

  await hydrate().catch(() => {});
  const finalUri = fileUriFor(id);

  if (await isUsableFile(finalUri)) {
    const existing = index.files[id];
    if (existing) {
      // The file was hash-verified atomically at download time. On reuse only
      // confirm it still exists at the recorded size.
      try {
        const info = await FileSystem.getInfoAsync(finalUri, { size: true });
        const sizeOk = Boolean(info.exists) && (!existing.bytes || Number(info.size) === Number(existing.bytes));
        if (sizeOk) {
          existing.lastAccess = Date.now();
          persistIndex();
          return finalUri;
        }
      } catch (e) {}
      try { await FileSystem.deleteAsync(finalUri, { idempotent: true }); } catch (e) {}
      delete index.files[id];
      persistIndex();
    } else {
      // Adopt a file left over from an older cache layout after full validation.
      const meta = await validateDownloadedFile(finalUri, id);
      if (meta) {
        index.files[id] = {
          sha256: meta.sha256,
          bytes: meta.bytes,
          lastAccess: Date.now(),
          url: null,
        };
        persistIndex();
        return finalUri;
      }
      try { await FileSystem.deleteAsync(finalUri, { idempotent: true }); } catch (e) {}
    }
  } else if (index.files[id]) {
    delete index.files[id];
    persistIndex();
  }

  if (inflight.has(id)) return inflight.get(id);

  const task = (async () => {
    if (!(await ensureDir())) return null;
    const urls = candidateUrlsFor(id);
    for (let attempt = 0; attempt < DOWNLOAD_RETRIES; attempt++) {
      for (const url of urls) {
        const uri = await downloadFrom(url, id);
        if (uri) {
          lastServerIndex = 0;
          return uri;
        }
      }
      if (attempt < DOWNLOAD_RETRIES - 1) await sleep(RETRY_DELAY_MS * (attempt + 1));
    }
    try { await FileSystem.deleteAsync(tmpUriFor(id), { idempotent: true }); } catch (e) {}
    return null;
  })();

  inflight.set(id, task);
  try {
    return await task;
  } finally {
    inflight.delete(id);
  }
};

// ── Exercise / GIF resolution ───────────────────────────────────────────────
const extractCustomUri = (exercise) => {
  const candidate = exercise?.gifUrl || exercise?.gif_url || exercise?.mediaUrl || exercise?.media_url;
  if (!candidate) return null;
  const raw = String(candidate);
  if (exercise?.mediaType === 'video' || isVideoUrl(raw)) return null;
  if (parseExerciseGifId(raw)) return null;
  return raw;
};

/**
 * Resolve an exercise to { id, customUri } synchronously using the bundled
 * manifest + any remote manifest already fetched from the backend.
 */
export const resolveExerciseGif = (exercise) => {
  if (!exercise) return { id: null, customUri: null };
  const rawUrl = exercise.gifUrl || exercise.gif_url || exercise.mediaUrl || exercise.media_url;
  const isVideoExercise = exercise.mediaType === 'video' || isVideoUrl(rawUrl);
  if (rawUrl && !isVideoExercise) {
    const parsedId = parseExerciseGifId(rawUrl);
    if (parsedId) return { id: parsedId, customUri: null };
  }
  if (rawUrl && !isVideoExercise && !parseExerciseGifId(rawUrl)) {
    return { id: null, customUri: String(rawUrl) };
  }
  const name = exercise.name || exercise.exerciseName;
  const localId = gifIdForExerciseName(name);
  if (localId) return { id: localId, customUri: null };
  const remoteId = name ? remoteNames()[name] : null;
  if (remoteId) return { id: String(remoteId), customUri: null };
  return { id: null, customUri: null };
};

export const resolveExerciseGifId = (exercise) => resolveExerciseGif(exercise).id;

/** Synchronous lookup for bundled/cached GIFs (no network, no promises). */
export const getExerciseGifSourceSync = (exercise) => {
  const { id, customUri } = resolveExerciseGif(exercise);
  if (id) {
    if (bundledIdSet.has(id)) {
      const uri = bundledUriFor(id);
      return {
        id,
        uri,
        kind: uri ? 'bundled' : 'none',
        isBundled: true,
        isCustom: false,
      };
    }
    const cached = index.files?.[id];
    if (cached) {
      return {
        id,
        uri: fileUriFor(id),
        kind: 'cached',
        isBundled: false,
        isCustom: false,
      };
    }
    return { id, uri: null, kind: 'pending', isBundled: false, isCustom: false };
  }
  if (customUri) {
    return { id: null, uri: customUri, kind: 'custom', isBundled: false, isCustom: true };
  }
  return { id: null, uri: null, kind: 'none', isBundled: false, isCustom: false };
};

export const getBundledExerciseGif = (exerciseOrId) => {
  const id = typeof exerciseOrId === 'string' ? exerciseOrId : resolveExerciseGifId(exerciseOrId);
  if (!id || !bundledIdSet.has(id)) return null;
  const uri = bundledUriFor(id);
  if (!uri) return null;
  const meta = EXERCISE_GIF_MANIFEST.entries[id] || {};
  return { id, uri, sha256: meta.sha256, bytes: meta.bytes };
};

// ── Remote versioned manifest ──────────────────────────────────────────────
export const refreshExerciseGifManifest = async ({ force = false } = {}) => {
  await hydrate().catch(() => {});
  const current = index.remoteManifest;
  const now = Date.now();
  if (!force && current?.fetchedAt && now - current.fetchedAt < MANIFEST_REFRESH_MS) return current;
  if (!force && lastManifestAttempt && now - lastManifestAttempt < MANIFEST_RETRY_MS) return current;
  lastManifestAttempt = now;

  const base = getActiveApiBase();
  if (!base) return current;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), MANIFEST_TIMEOUT_MS) : null;
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/workout-ai/gifs/manifest`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!res.ok) return current;
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== 'object') return current;
    const names = data.names && typeof data.names === 'object' ? data.names : {};
    const entries = data.entries && typeof data.entries === 'object' ? data.entries : {};
    if (current?.version === data.version && current?.fetchedAt) {
      const merged = {
        ...current,
        names: { ...current.names, ...names },
        entries: { ...(current.entries || {}), ...entries },
        fetchedAt: now,
      };
      index.remoteManifest = merged;
      persistIndex();
      return merged;
    }
    const next = {
      version: String(data.version || ''),
      generatedAt: data.generatedAt || null,
      names,
      entries,
      fetchedAt: now,
    };
    index.remoteManifest = next;
    persistIndex();
    return next;
  } catch (e) {
    return current;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/** Background download of remote-only manifest GIFs not yet in the cache. */
export const backfillExerciseGifCache = async ({ limit = 8, force = false } = {}) => {
  if (Platform.OS === 'web' || !gifDirUri()) return [];
  await hydrate().catch(() => {});
  const manifest = await refreshExerciseGifManifest({ force });
  if (!manifest) return [];
  const ids = Object.keys(manifest.entries || {})
    .filter((id) => !bundledIdSet.has(id) && !index.files?.[id])
    .slice(0, Math.max(0, limit));
  const done = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < ids.length) {
      const id = ids[cursor++];
      const uri = await ensureCachedGif(id).catch(() => null);
      if (uri) done.push(id);
    }
  };
  await Promise.all([worker(), worker()]);
  return done;
};

// ── Public API (kept compatible with existing callers) ─────────────────────
/**
 * Resolve the image URI for a workout exercise.
 * - Bundled GIFs resolve synchronously to their local asset URI.
 * - Remote-only GIFs use the persistent cache, then fall back to the proxy URL.
 * - Custom non-ExerciseDB GIF URLs are passed through (video files ignored).
 */
export const getExerciseGifUri = async (exercise) => {
  const sync = getExerciseGifSourceSync(exercise);
  if (sync.kind === 'bundled' || sync.kind === 'custom') return sync.uri;
  if (!sync.id) return null;

  if (Platform.OS === 'web') return proxyUrlFor(getActiveApiBase(), sync.id);

  const cached = await ensureCachedGif(sync.id);
  if (cached) return cached;
  return proxyUrlFor(getActiveApiBase(), sync.id);
};

/** Async source resolver returning metadata alongside the URI. */
export const resolveExerciseGifSource = async (exercise) => {
  const sync = getExerciseGifSourceSync(exercise);
  if (sync.kind === 'bundled' || sync.kind === 'custom' || sync.kind === 'cached') return sync;
  if (!sync.id) return sync;
  const uri = await getExerciseGifUri(exercise);
  if (!uri) return sync;
  return {
    ...sync,
    uri,
    kind: sync.kind === 'pending' && !String(uri).startsWith('http') ? 'cached' : sync.kind,
  };
};

/**
 * Warm the GIF cache ahead of time so exercise cards open instantly.
 * Bundled GIFs need no network; remote-only GIFs are downloaded with at most
 * 3 concurrent transfers and automatic retries.
 */
export const prefetchExerciseGifs = (exercises) => {
  if (!Array.isArray(exercises) || exercises.length === 0) return Promise.resolve();

  const manifestPromise = refreshExerciseGifManifest().catch(() => null);

  const ids = [];
  const seen = new Set();
  let needsManifest = false;
  const addExercise = (ex) => {
    if (!ex) return;
    const resolved = resolveExerciseGif(ex);
    if (resolved.id) {
      if (!seen.has(resolved.id)) {
        seen.add(resolved.id);
        ids.push(resolved.id);
      }
    } else if (!resolved.customUri) {
      needsManifest = true;
    }
  };

  for (const exercise of exercises) {
    addExercise(exercise);
    for (const alt of exercise?.alternatives || []) addExercise(alt);
  }

  if (Platform.OS === 'web' || !gifDirUri()) {
    return manifestPromise.then(() => undefined);
  }

  return manifestPromise.then(async () => {
    if (needsManifest) {
      // Re-resolve names that arrived in the remote manifest.
      for (const exercise of exercises) {
        addExercise(exercise);
        for (const alt of exercise?.alternatives || []) addExercise(alt);
      }
    }
    const remoteIds = ids.filter((id) => !bundledIdSet.has(id));
    if (remoteIds.length === 0) return undefined;

    let cursor = 0;
    const worker = async () => {
      while (cursor < remoteIds.length) {
        const id = remoteIds[cursor++];
        await ensureCachedGif(id).catch(() => null);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (!backfillStarted) {
      backfillStarted = true;
      setTimeout(() => { backfillExerciseGifCache().catch(() => {}); }, 1500);
    }
    return undefined;
  });
};
