import {
  collectEnvIssues,
  assertValidEnv,
} from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/haiil?sslmode=require',
  JWT_SECRET: 'a'.repeat(64),
  SUPERADMIN_EMAIL: 'admin@haiil.pro.et',
  SUPERADMIN_PASSWORD: 'a-very-strong-password',
  DEVICE_API_KEY: 'b'.repeat(32),
  ALLOWED_ORIGINS: 'https://haiil.pro.et',
  BACKEND_PUBLIC_URL: 'https://api.haiil.pro.et',
};

describe('environment validation', () => {
  it('accepts a complete production configuration', () => {
    const result = collectEnvIssues({ ...base, NODE_ENV: 'production' });
    expect(result.errors).toEqual([]);
  });

  it('rejects a weak superadmin password in production', () => {
    const result = collectEnvIssues({
      ...base,
      NODE_ENV: 'production',
      SUPERADMIN_PASSWORD: '123',
    });
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('SUPERADMIN_PASSWORD is a well-known weak password'),
      ]),
    );
  });

  it('warns on wildcard CORS in production without failing startup', () => {
    const result = collectEnvIssues({
      ...base,
      NODE_ENV: 'production',
      ALLOWED_ORIGINS: '*',
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('ALLOWED_ORIGINS contains "*"')]),
    );
  });

  it('rejects a short JWT secret in production', () => {
    const result = collectEnvIssues({
      ...base,
      NODE_ENV: 'production',
      JWT_SECRET: 'short',
    });
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('JWT_SECRET must be at least 32')]),
    );
  });

  it('requires sslmode for a production database URL', () => {
    const result = collectEnvIssues({
      ...base,
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/haiil',
    });
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('sslmode=require')]),
    );
  });

  it('only warns about weak values in development', () => {
    const result = collectEnvIssues({
      ...base,
      NODE_ENV: 'development',
      SUPERADMIN_PASSWORD: '123',
      JWT_SECRET: 'short',
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('reports missing required variables', () => {
    const result = collectEnvIssues({ NODE_ENV: 'production' });
    expect(result.errors).toEqual(
      expect.arrayContaining([
        'DATABASE_URL is required',
        'JWT_SECRET is required',
        'SUPERADMIN_EMAIL is required',
        'SUPERADMIN_PASSWORD is required',
        'DEVICE_API_KEY is required',
        'BACKEND_PUBLIC_URL is required in production (payment callbacks depend on it)',
      ]),
    );
  });

  it('throws from assertValidEnv when the configuration is invalid', () => {
    expect(() =>
      assertValidEnv({ ...base, NODE_ENV: 'production', DEVICE_API_KEY: '' }),
    ).toThrow(/Invalid environment configuration/);
  });
});
