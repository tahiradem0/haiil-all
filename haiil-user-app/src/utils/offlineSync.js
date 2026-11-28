import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchWithFailover } from './apiFailover';

const QUEUE_KEY = '@haiil_offline_sync_queue';
let flushInFlight = null;

export function isNetworkError(err) {
  if (!err) return false;
  if (err.isOffline) return true;
  const msg = String(err.message || err).toLowerCase();
  return (
    msg.includes('unreachable') ||
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('timeout') ||
    msg.includes('abort') ||
    msg.includes('connection')
  );
}

export async function readCache(key, fallback = null) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeCache(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch { }
}

export async function enqueueOfflineMutation(mutation) {
  try {
    const cur = (await readCache(QUEUE_KEY, [])) || [];
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      ...mutation,
    };

    // Collapse redundant identical updates (e.g. toggling same meal eaten item on same date)
    let next = cur;
    if (entry.type === 'nutrition_eaten' && entry.payload?.itemId) {
      next = cur.filter(
        q => !(q.type === 'nutrition_eaten' && q.payload?.itemId === entry.payload.itemId && q.payload?.date === entry.payload.date)
      );
    }
    next.push(entry);
    await writeCache(QUEUE_KEY, next);
    return next.length;
  } catch {
    return 0;
  }
}

export async function getOfflineQueueCount() {
  const cur = (await readCache(QUEUE_KEY, [])) || [];
  return Array.isArray(cur) ? cur.length : 0;
}

async function dispatchMutation(item) {
  if (item.type === 'workout_log') {
    const res = await fetchWithFailover('/workout-ai/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item.payload),
    });
    return res.ok;
  }
  if (item.type === 'nutrition_eaten') {
    const res = await fetchWithFailover('/nutrition/plan/eaten', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item.payload),
    });
    return res.ok;
  }
  if (item.type === 'hydration_log') {
    const contact = item.payload?.contact;
    if (!contact) return true;
    const res = await fetchWithFailover(`/members/hydration/log/${encodeURIComponent(contact)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount_ml: item.payload?.amount_ml || 250 }),
    });
    return res.ok;
  }
  if (item.type === 'nutrition_swap') {
    const res = await fetchWithFailover('/api/algorithm/swap', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item.payload),
    });
    return res.ok;
  }
  return true;
}

export async function flushOfflineQueue() {
  if (flushInFlight) return flushInFlight;
  flushInFlight = (async () => {
    const queue = (await readCache(QUEUE_KEY, [])) || [];
    if (!Array.isArray(queue) || queue.length === 0) return { synced: 0, remaining: 0 };

    const remaining = [];
    let synced = 0;

    for (const item of queue) {
      try {
        const ok = await dispatchMutation(item);
        if (ok) synced += 1;
        else remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }

    await writeCache(QUEUE_KEY, remaining);
    return { synced, remaining: remaining.length };
  })().finally(() => {
    flushInFlight = null;
  });

  return flushInFlight;
}
