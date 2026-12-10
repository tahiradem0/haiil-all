import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { getActiveApiBase, getApiServers } from './apiFailover';
import { resolveExerciseGifUrl } from '../config/exerciseGifMap';

// Exercise GIFs are ~60-150 KB. Anything smaller is an error page / partial file.
const MIN_GIF_BYTES = 500;
const GIF_FILE_PREFIX = 'exercise_';
const inflight = new Map();

/** Extract the ExerciseDB id from a gifUrl, e.g. .../image/0025 -> 0025 */
export const parseExerciseGifId = (gifUrl) => {
  if (!gifUrl) return null;
  const match = String(gifUrl).match(/exercisedb\.io\/image\/([0-9a-zA-Z_-]+)/);
  return match ? match[1] : null;
};

const proxyUrlFor = (base, id) => `${base}/workout-ai/gif/${id}`;
const fileUriFor = (id) => `${FileSystem.documentDirectory}${GIF_FILE_PREFIX}${id}.gif`;

const isUsableFile = async (fileUri) => {
  try {
    const info = await FileSystem.getInfoAsync(fileUri, { size: true });
    return Boolean(info.exists && (info.size || 0) > MIN_GIF_BYTES);
  } catch (e) {
    return false;
  }
};

const looksLikeImage = (result) => {
  const contentType = result.headers?.['content-type'] || result.headers?.['Content-Type'] || '';
  return !contentType || /image\//i.test(contentType);
};

/**
 * Download a GIF once, then reuse the local file forever.
 * Tries every configured backend (primary + fallbacks) before giving up.
 */
const ensureCachedGif = async (id) => {
  if (Platform.OS === 'web' || !FileSystem.documentDirectory) return null;

  const fileUri = fileUriFor(id);
  if (await isUsableFile(fileUri)) return fileUri;
  if (inflight.has(id)) return inflight.get(id);
  // Remove partial/corrupt files so the retry starts from a clean slate.
  try { await FileSystem.deleteAsync(fileUri, { idempotent: true }); } catch (e) {}

  const task = (async () => {
    // Prefer the server the API is already talking to, then remaining fallbacks.
    const active = getActiveApiBase();
    const ordered = [active, ...getApiServers().filter((base) => base !== active)];
    for (const base of ordered) {
      try {
        const result = await FileSystem.downloadAsync(proxyUrlFor(base, id), fileUri);
        if (result.status === 200 && looksLikeImage(result) && (await isUsableFile(fileUri))) {
          return fileUri;
        }
      } catch (e) {
        // Try the next backend; a suspended/older server may 404 the GIF route.
      }
    }
    // Never keep a broken partial file that would block future retries.
    try { await FileSystem.deleteAsync(fileUri, { idempotent: true }); } catch (e) {}
    return null;
  })();

  inflight.set(id, task);
  try {
    return await task;
  } finally {
    inflight.delete(id);
  }
};

/**
 * Resolve the image URI for a workout exercise.
 * - Native: cached local file when available, otherwise the backend proxy URL.
 * - Web: backend proxy URL (the browser handles HTTP caching).
 */
export const getExerciseGifUri = async (exercise) => {
  const gifUrl = resolveExerciseGifUrl(exercise);
  const id = parseExerciseGifId(gifUrl);
  if (!id) return gifUrl || null;

  if (Platform.OS === 'web') return proxyUrlFor(getActiveApiBase(), id);

  const cached = await ensureCachedGif(id);
  if (cached) return cached;
  return proxyUrlFor(getActiveApiBase(), id);
};

/**
 * Warm the GIF cache ahead of time so exercise cards open instantly.
 * Downloads at most 3 GIFs concurrently to keep the connection responsive.
 */
export const prefetchExerciseGifs = (exercises) => {
  if (Platform.OS === 'web' || !Array.isArray(exercises) || exercises.length === 0) {
    return Promise.resolve();
  }

  const ids = [];
  const seen = new Set();
  const add = (url) => {
    const id = parseExerciseGifId(url);
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };

  for (const exercise of exercises) {
    add(resolveExerciseGifUrl(exercise));
    for (const alt of exercise?.alternatives || []) {
      add(resolveExerciseGifUrl(alt) || alt?.gif_url || alt?.media_url);
    }
  }

  let index = 0;
  const worker = async () => {
    while (index < ids.length) {
      const id = ids[index++];
      await ensureCachedGif(id).catch(() => null);
    }
  };

  return Promise.all([worker(), worker(), worker()]).then(() => undefined);
};
