import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { assertValidEnv, logEnvWarnings } from './config/env.validation';

async function bootstrap() {
  // Validate configuration before creating the app so misconfiguration fails
  // fast and loudly instead of surfacing as a runtime error later.
  logEnvWarnings();
  assertValidEnv();

  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.enableShutdownHooks();
  const httpAdapter = app.getHttpAdapter();
  const instance = httpAdapter?.getInstance?.();
  if (instance?.set) {
    // Respect X-Forwarded-For behind Render/reverse proxies for per-IP rate limiting.
    instance.set('trust proxy', 1);
  }
  if (instance?.disable) {
    instance.disable('x-powered-by');
  }
  
  // Security — allow cross-origin resource loading (e.g. proxied workout GIFs / media)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  
  // CORS: explicit allowlist. "*" is tolerated for local tooling but never
  // reflects arbitrary origins together with credentials.
  const defaultOrigins = [
    'https://haiil.pro.et',
    'https://www.haiil.pro.et',
    'https://haiil-gym-os.vercel.app',
  ];
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const allowedOrigins = configured.length > 0 ? configured : defaultOrigins;

  const isProd = process.env.NODE_ENV === 'production';
  app.enableCors({
    origin: (origin, callback) => {
      // Native apps and server-to-server calls have no Origin header.
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  });

  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true, limit: '50mb' }));
  await app.listen(process.env.PORT ?? 4000, '0.0.0.0');
}
bootstrap();
