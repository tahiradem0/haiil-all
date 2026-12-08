#!/usr/bin/env node
/**
 * Post-deploy smoke test.
 *
 * Usage:
 *   node scripts/smoke.mjs
 *   API_URL=https://haiil-backend-2.onrender.com node scripts/smoke.mjs
 *
 * Exits non-zero if any critical security or availability check fails.
 */

const API_URL = (process.env.API_URL || 'https://haiil-backend-2.onrender.com').replace(/\/+$/, '');
const TIMEOUT_MS = 90000;

let failures = 0;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: controller.signal,
    });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { res, body };
  } finally {
    clearTimeout(timeout);
  }
}

function pass(name, detail) {
  console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
}

function fail(name, detail) {
  failures += 1;
  console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function expectStatus(name, path, allowed, options) {
  try {
    const { res } = await request(path, options);
    if (allowed.includes(res.status)) {
      pass(name, `HTTP ${res.status}`);
    } else {
      fail(name, `expected ${allowed.join('/')} but got HTTP ${res.status}`);
    }
  } catch (e) {
    fail(name, e.message);
  }
}

async function main() {
  console.log(`Smoke testing ${API_URL}\n`);

  // Availability
  try {
    const { res, body } = await request('/health');
    if (res.ok && body && body.database === 'up') {
      pass('health', `status=${body.status}`);
    } else {
      fail('health', `HTTP ${res.status} database=${body?.database}`);
    }
  } catch (e) {
    fail('health', e.message);
  }

  // Security: protected routes must reject anonymous callers.
  await expectStatus('admin dashboard requires auth', '/admin/dashboard', [401, 403]);
  await expectStatus('system equipment requires auth', '/admin/system-equipment', [401, 403]);
  await expectStatus('members list requires auth', '/members/gym/any-gym', [401, 403]);
  await expectStatus('active users requires device key', '/hardware/active-users?gymId=any-gym', [401, 403]);
  await expectStatus('unlock requires auth', '/hardware/trigger-unlock', [401, 403], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gymId: 'any-gym' }),
  });
  await expectStatus('device endpoint requires device key', '/hardware/door/validate-qr', [401, 403], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gymId: 'any-gym', qrPayload: 'test' }),
  });

  // OTP hardening: a missing/empty code must never verify.
  await expectStatus('OTP cannot be bypassed', '/members/verify', [400, 401, 403], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '+251000000000' }),
  });

  // Public marketplace catalog & gym directory should be reachable.
  await expectStatus('marketplace catalog is public', '/market/products', [200]);
  await expectStatus('public gym directory is reachable', '/admin/gyms/public', [200]);

  console.log('');
  if (failures > 0) {
    console.error(`${failures} smoke check(s) failed.`);
    process.exit(1);
  }
  console.log('All smoke checks passed.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
