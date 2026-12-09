'use strict';

/**
 * Production configuration guard for the Haiil Nutrition Admin server.
 *
 * Fails fast on insecure defaults (weak admin password, short/placeholder
 * session secret, wildcard CORS, non-HTTPS public URLs). Secret values are
 * never logged — only variable names and the reason.
 */

const WEAK_PASSWORDS = new Set([
  '123',
  '1234',
  '12345',
  '123456',
  '12345678',
  'password',
  'password1',
  'password123',
  'admin',
  'admin123',
  'superadmin',
  'superadminpassword',
  'changeme',
  'change-me',
  'letmein',
  'test',
  'test123',
  'qwerty',
]);

const PLACEHOLDER = /(replace[-_]?with|change[-_]?me|your[-_<]|example\.com|<[^>]+>|dummy|sample|super_secret)/i;

function assertProductionConfig() {
  const isProduction = process.env.NODE_ENV === 'production';
  const errors = [];
  const warnings = [];

  const sessionSecret = process.env.SESSION_SECRET || '';
  if (isProduction) {
    if (!sessionSecret) {
      errors.push('SESSION_SECRET is required in production');
    } else if (sessionSecret.length < 32) {
      errors.push('SESSION_SECRET must be at least 32 characters');
    } else if (WEAK_PASSWORDS.has(sessionSecret.toLowerCase()) || PLACEHOLDER.test(sessionSecret)) {
      errors.push('SESSION_SECRET is weak or a placeholder value');
    }
  } else if (sessionSecret && sessionSecret.length < 32) {
    warnings.push('SESSION_SECRET should be at least 32 characters');
  }

  const adminPassword = process.env.ADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD || '';
  const adminUser = process.env.ADMIN_USERNAME || process.env.SUPERADMIN_EMAIL || '';
  if (isProduction) {
    if (!adminPassword) {
      errors.push('ADMIN_PASSWORD (or SUPERADMIN_PASSWORD) is required in production');
    } else {
      if (adminPassword.length < 12) {
        errors.push('ADMIN_PASSWORD must be at least 12 characters in production');
      }
      if (WEAK_PASSWORDS.has(adminPassword.toLowerCase()) || PLACEHOLDER.test(adminPassword)) {
        errors.push('ADMIN_PASSWORD is a well-known weak password or placeholder');
      }
      if (adminUser && adminPassword.toLowerCase() === adminUser.toLowerCase()) {
        errors.push('ADMIN_PASSWORD must not equal the admin username/email');
      }
    }
    if (!adminUser) {
      errors.push('ADMIN_USERNAME (or SUPERADMIN_EMAIL) is required in production');
    }
  }

  const origins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (isProduction) {
    if (origins.length === 0) {
      errors.push('ALLOWED_ORIGINS is required in production');
    }
    if (origins.includes('*')) {
      errors.push('ALLOWED_ORIGINS must not contain "*" in production');
    }
    for (const origin of origins) {
      try {
        if (new URL(origin).protocol !== 'https:') {
          errors.push(`ALLOWED_ORIGINS entry must use https in production: ${origin}`);
        }
      } catch {
        errors.push(`ALLOWED_ORIGINS contains an invalid URL: ${origin}`);
      }
    }

    const frontendUrl = process.env.FRONTEND_URL || '';
    if (!frontendUrl) {
      errors.push('FRONTEND_URL is required in production');
    } else {
      try {
        if (new URL(frontendUrl).protocol !== 'https:') {
          errors.push('FRONTEND_URL must use https in production');
        }
      } catch {
        errors.push('FRONTEND_URL is not a valid URL');
      }
    }
  }

  if (!process.env.DATABASE_URL) {
    errors.push('DATABASE_URL is required');
  }

  for (const warning of warnings) {
    console.warn(`[env] warning: ${warning}`);
  }

  if (errors.length > 0) {
    const detail = errors.map((issue) => `  - ${issue}`).join('\n');
    throw new Error(
      `Invalid environment configuration. Refusing to start:\n${detail}\n` +
        'Fix the variables above (values are never printed) and restart.',
    );
  }

  return { isProduction, warnings };
}

module.exports = { assertProductionConfig };
