/**
 * Fail-fast environment validation for the Haiil backend.
 *
 * This runs once during bootstrap (see main.ts) before the Nest application is
 * created. It never prints secret values — only the names of the variables that
 * are missing, weak, or malformed.
 *
 * In development weak values are reported as warnings so local work is not
 * blocked. In production they are hard errors: the process refuses to start
 * rather than run with insecure defaults.
 */

export type EnvLike = Record<string, string | undefined>;

export interface EnvValidationResult {
  errors: string[];
  warnings: string[];
}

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

const PLACEHOLDER = /(replace[-_]?with|change[-_]?me|your[-_<]|example\.com|<[^>]+>|dummy|sample)/i;

export function isProduction(env: EnvLike = process.env): boolean {
  return String(env.NODE_ENV || '').toLowerCase() === 'production';
}

function value(env: EnvLike, key: string): string {
  return String(env[key] ?? '').trim();
}

function isPlaceholder(v: string): boolean {
  return PLACEHOLDER.test(v);
}

function isWeakPassword(v: string): boolean {
  return WEAK_PASSWORDS.has(v.toLowerCase());
}

function checkUrl(
  errors: string[],
  warnings: string[],
  name: string,
  raw: string,
  prod: boolean,
  requireHttps: boolean,
) {
  if (!raw) return;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    errors.push(`${name} is not a valid URL`);
    return;
  }
  const isLocal = ['localhost', '127.0.0.1'].includes(parsed.hostname);
  if (prod && (requireHttps || !isLocal) && parsed.protocol !== 'https:') {
    errors.push(`${name} must use https in production`);
  } else if (!prod && parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    warnings.push(`${name} should be an http(s) URL`);
  }
}

function parseOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function collectEnvIssues(env: EnvLike = process.env): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const prod = isProduction(env);

  // --- Required core configuration -----------------------------------------
  const databaseUrl = value(env, 'DATABASE_URL');
  if (!databaseUrl) {
    errors.push('DATABASE_URL is required');
  } else if (!/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    errors.push('DATABASE_URL must be a postgres:// or postgresql:// connection string');
  } else if (prod && !/sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl)) {
    errors.push('DATABASE_URL must set sslmode=require (or stronger) in production');
  }

  const jwtSecret = value(env, 'JWT_SECRET');
  if (!jwtSecret) {
    errors.push('JWT_SECRET is required');
  } else if (jwtSecret.length < 32) {
    (prod ? errors : warnings).push('JWT_SECRET must be at least 32 characters');
  } else if (isPlaceholder(jwtSecret)) {
    (prod ? errors : warnings).push('JWT_SECRET still contains a placeholder value');
  }

  const superEmail = value(env, 'SUPERADMIN_EMAIL');
  if (!superEmail) {
    errors.push('SUPERADMIN_EMAIL is required');
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(superEmail)) {
    errors.push('SUPERADMIN_EMAIL is not a valid email address');
  }

  const superPassword = value(env, 'SUPERADMIN_PASSWORD');
  if (!superPassword) {
    errors.push('SUPERADMIN_PASSWORD is required');
  } else {
    if (prod && superPassword.length < 12) {
      errors.push('SUPERADMIN_PASSWORD must be at least 12 characters in production');
    }
    if (isWeakPassword(superPassword)) {
      (prod ? errors : warnings).push('SUPERADMIN_PASSWORD is a well-known weak password');
    }
    if (isPlaceholder(superPassword)) {
      (prod ? errors : warnings).push('SUPERADMIN_PASSWORD still contains a placeholder value');
    }
    if (superEmail && superPassword.toLowerCase() === superEmail.toLowerCase()) {
      (prod ? errors : warnings).push('SUPERADMIN_PASSWORD must not equal SUPERADMIN_EMAIL');
    }
  }

  const deviceKey = value(env, 'DEVICE_API_KEY');
  if (!deviceKey) {
    errors.push('DEVICE_API_KEY is required');
  } else if (deviceKey.length < 16) {
    (prod ? errors : warnings).push('DEVICE_API_KEY must be at least 16 characters');
  } else if (isPlaceholder(deviceKey)) {
    (prod ? errors : warnings).push('DEVICE_API_KEY still contains a placeholder value');
  }

  // --- URLs / CORS ----------------------------------------------------------
  const originsRaw = value(env, 'ALLOWED_ORIGINS');
  if (prod && !originsRaw) {
    errors.push('ALLOWED_ORIGINS is required in production');
  }
  if (originsRaw) {
    const origins = parseOrigins(originsRaw);
    if (prod && origins.includes('*')) {
      warnings.push('ALLOWED_ORIGINS contains "*" — consider restricting origins to explicit domains');
    }
    for (const origin of origins) {
      if (origin === '*') continue;
      checkUrl(errors, warnings, 'ALLOWED_ORIGINS entry', origin, prod, false);
    }
  }

  checkUrl(errors, warnings, 'BACKEND_PUBLIC_URL', value(env, 'BACKEND_PUBLIC_URL'), prod, true);
  if (prod && !value(env, 'BACKEND_PUBLIC_URL')) {
    errors.push('BACKEND_PUBLIC_URL is required in production (payment callbacks depend on it)');
  }
  checkUrl(errors, warnings, 'FRONTEND_URL_GYM_OS', value(env, 'FRONTEND_URL_GYM_OS'), prod, true);
  checkUrl(
    errors,
    warnings,
    'FRONTEND_URL_MARKETPLACE',
    value(env, 'FRONTEND_URL_MARKETPLACE'),
    prod,
    true,
  );

  const port = value(env, 'PORT');
  if (port && !/^\d+$/.test(port)) {
    errors.push('PORT must be a numeric value');
  }

  // --- Optional integrations (validated only when present) ------------------
  const cloudinary = [
    value(env, 'CLOUDINARY_CLOUD_NAME'),
    value(env, 'CLOUDINARY_API_KEY'),
    value(env, 'CLOUDINARY_API_SECRET'),
  ];
  const cloudinaryConfigured = cloudinary.filter(Boolean).length;
  if (cloudinaryConfigured > 0 && cloudinaryConfigured < 3) {
    errors.push(
      'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must all be set together',
    );
  }

  const chapaSecret = value(env, 'CHAPA_SECRET_KEY');
  if (chapaSecret && !chapaSecret.startsWith('CHASECK-')) {
    warnings.push('CHAPA_SECRET_KEY does not look like a Chapa secret key (CHASECK-...)');
  }
  const chapaLive = value(env, 'CHAPA_LIVE_SECRET_KEY');
  if (chapaLive && !chapaLive.startsWith('CHASECK-')) {
    warnings.push('CHAPA_LIVE_SECRET_KEY does not look like a Chapa secret key (CHASECK-...)');
  }
  if (prod && chapaSecret && chapaLive && chapaSecret === chapaLive) {
    errors.push('CHAPA_SECRET_KEY and CHAPA_LIVE_SECRET_KEY must not be the same value');
  }

  // DeepSeek is optional: without a key the nutrition engine uses its
  // deterministic meal assembler and never calls the network.
  const deepSeekKey = value(env, 'DEEPSEEK_API_KEY');
  if (deepSeekKey && isPlaceholder(deepSeekKey)) {
    warnings.push('DEEPSEEK_API_KEY still contains a placeholder value');
  }
  checkUrl(errors, warnings, 'DEEPSEEK_API_URL', value(env, 'DEEPSEEK_API_URL'), prod, true);

  return { errors, warnings };
}

/**
 * Throws (rather than exits) so the caller controls logging/exit behaviour.
 */
export function assertValidEnv(env: EnvLike = process.env): void {
  const { errors } = collectEnvIssues(env);
  if (errors.length > 0) {
    const detail = errors.map((issue) => `  - ${issue}`).join('\n');
    throw new Error(
      `Invalid environment configuration. Refusing to start:\n${detail}\n` +
        'Fix the variables above (values are never printed) and restart.',
    );
  }
}

export function logEnvWarnings(env: EnvLike = process.env, log = console.warn): void {
  const { warnings } = collectEnvIssues(env);
  for (const warning of warnings) {
    log(`[env] warning: ${warning}`);
  }
}
