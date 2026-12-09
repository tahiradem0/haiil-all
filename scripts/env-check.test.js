'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const guards = [
  ['nutrition-admin', require('../haiil-nutrition-admin/server/env-check')],
  ['exercise-admin', require('../haiil-exercise-admin/server/env-check')],
];

const ENV_KEYS = [
  'NODE_ENV',
  'SESSION_SECRET',
  'ADMIN_PASSWORD',
  'SUPERADMIN_PASSWORD',
  'ADMIN_USERNAME',
  'SUPERADMIN_EMAIL',
  'ALLOWED_ORIGINS',
  'FRONTEND_URL',
  'DATABASE_URL',
];

function withEnv(overrides, fn) {
  const saved = {};
  for (const key of ENV_KEYS) saved[key] = process.env[key];

  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, overrides);

  try {
    return fn();
  } finally {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

const strong = {
  NODE_ENV: 'production',
  SESSION_SECRET: 'a'.repeat(64),
  ADMIN_USERNAME: 'admin@haiil.pro.et',
  ADMIN_PASSWORD: 'a-very-strong-password',
  ALLOWED_ORIGINS: 'https://haiil.pro.et',
  FRONTEND_URL: 'https://haiil.pro.et',
  DATABASE_URL: 'postgresql://user:password@host/db?sslmode=require',
};

for (const [name, guard] of guards) {
  test(`${name}: accepts a strong production configuration`, () => {
    withEnv(strong, () => {
      assert.doesNotThrow(() => guard.assertProductionConfig());
    });
  });

  test(`${name}: refuses a weak admin password in production`, () => {
    withEnv({ ...strong, ADMIN_PASSWORD: 'superadminpassword' }, () => {
      assert.throws(() => guard.assertProductionConfig(), /weak password/i);
    });
  });

  test(`${name}: refuses a short session secret in production`, () => {
    withEnv({ ...strong, SESSION_SECRET: 'short' }, () => {
      assert.throws(() => guard.assertProductionConfig(), /SESSION_SECRET/);
    });
  });

  test(`${name}: refuses wildcard CORS in production`, () => {
    withEnv({ ...strong, ALLOWED_ORIGINS: '*' }, () => {
      assert.throws(() => guard.assertProductionConfig(), /must not contain "\*"/);
    });
  });

  test(`${name}: refuses a non-HTTPS frontend URL in production`, () => {
    withEnv({ ...strong, FRONTEND_URL: 'http://haiil.pro.et' }, () => {
      assert.throws(() => guard.assertProductionConfig(), /https/);
    });
  });

  test(`${name}: does not throw in development with weak values`, () => {
    withEnv(
      {
        NODE_ENV: 'development',
        SESSION_SECRET: 'short',
        ADMIN_PASSWORD: '123',
        DATABASE_URL: 'postgresql://localhost/db',
      },
      () => {
        assert.doesNotThrow(() => guard.assertProductionConfig());
      },
    );
  });
}
