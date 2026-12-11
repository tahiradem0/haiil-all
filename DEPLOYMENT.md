# Production Deployment Runbook

This document covers deploying the Haiil ecosystem safely. It intentionally
contains **no secret values**.

## 1. Rotate credentials first (do this before anything else)

A live Neon database password was committed in `haiil-backend/seed-user-pg.js`
(commit `56cbb5c`). The working-tree file has been fixed, but **history still
contains it**. Treat every credential that has ever been in a `.env` file on a
shared machine as compromised.

Rotate, in this order:

| Credential | Where |
| --- | --- |
| Neon database password (`neondb_owner`) | Neon dashboard → Roles → reset password |
| Chapa live secret/public/encryption keys | Chapa dashboard |
| Cloudinary API secret | Cloudinary console |
| Resend API key | Resend dashboard |
| AfroMessage API key | AfroMessage dashboard |
| Gemini API key | Google AI Studio |
| RapidAPI key | RapidAPI dashboard |
| `JWT_SECRET` | generate with `openssl rand -hex 32` |
| `SUPERADMIN_PASSWORD` (backend) | use a 16+ char random password |
| Admin `ADMIN_PASSWORD` (nutrition + exercise) | use a 16+ char random password |
| `SESSION_SECRET` (nutrition + exercise) | generate with `openssl rand -hex 32` |

After rotating, update the values only in the hosting provider's environment
settings, never in a committed file.

### Purge the leaked value from git history

Removing the file from the working tree is not enough. Use `git filter-repo`
(or BFG) on a **fresh clone**, then force-push and have every collaborator
re-clone. This is destructive; coordinate first.

```bash
git clone --mirror <repo-url> haiil-clean.git
cd haiil-clean.git
git filter-repo --path haiil-backend/seed-user-pg.js --invert-paths
git push --force
```

## 2. Environment variables

The backend validates its environment at boot (`src/config/env.validation.ts`).
In production it refuses to start when required variables are missing, weak, or
insecure (short JWT secret, weak superadmin password, wildcard CORS, non-HTTPS
URLs, database URL without `sslmode=require`).

Required:

- `DATABASE_URL` (must include `sslmode=require`)
- `JWT_SECRET` (32+ characters)
- `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD` (12+ characters, not a known weak password)
- `DEVICE_API_KEY` (16+ characters)
- `ALLOWED_ORIGINS` (comma-separated, no `*`)
- `BACKEND_PUBLIC_URL` (https)

Optional integrations: Cloudinary, Gemini, DeepSeek, RapidAPI, Resend,
AfroMessage, Chapa, frontend URLs. See `haiil-backend/.env.example`.

`DEEPSEEK_API_KEY` is optional. Without it the nutrition engine uses its
deterministic meal assembler; see `haiil-backend/NUTRITION_AI_V2.md`.

The nutrition and exercise admin servers apply the same production guard via
`server/env-check.js` (strong `SESSION_SECRET`, strong admin password, explicit
HTTPS CORS allowlist).

## 3. Backend deployment

### Render (blueprint)

`render.yaml` defines a Docker-based web service with health check `/health`.
Set the `sync: false` variables in the Render dashboard. Connect the repo and
apply the blueprint.

### Any Docker host

```bash
docker build -t haiil-backend ./haiil-backend
docker run -p 4000:4000 --env-file .env haiil-backend
```

The image runs as a non-root user, sets `NODE_ENV=production`, and ships a
health check against `/health`.

### Manual

```bash
cd haiil-backend
npm ci
npm run build
NODE_ENV=production npm run start:prod
```

## 4. Frontend deployment

Each Vite app builds to static assets. Set `VITE_API_URL` at build time (CI
already passes `https://haiil-backend-2.onrender.com`):

- `haiil-general-admin` → Vercel
- `haiil-landing/gym-os-source` → Vercel
- `haiil-landing/marketplace-source` → Vercel
- `haiil-landing/affiliate-portal-source` → Vercel
- `haiil-landing/survey-source` → Vercel
- `haiil-nutrition-admin/client` → Vercel
- `haiil-exercise-admin/client` → Vercel

Do not commit build output (`assets/`, `dist/`) to the repository.

## 5. Database migrations

`haiil-backend/prisma/` currently has a schema but no `migrations/` directory.
Before relying on production schema changes:

```bash
cd haiil-backend
npx prisma migrate dev --name init   # create the baseline locally
npx prisma migrate deploy            # apply in CI/CD against the database
```

Add `npx prisma migrate deploy` to the deploy workflow once migrations exist.

## 6. CI/CD

- `secret-scan` fails the build if a credential-looking value is tracked.
- `backend` builds and runs unit tests.
- `docker-build` proves the production image builds.
- `deploy.yml` calls `RENDER_DEPLOY_HOOK_URL` after a successful `main` build
  (skipped automatically if the secret is not configured).

Add these repository secrets: `RENDER_DEPLOY_HOOK_URL`.

## 7. Post-deploy verification

```bash
curl -fsS https://<backend-host>/health
# {"status":"ok","database":"up","missingEnv":[], ...}
```

Then verify login, member check-in, nutrition plan generation, and a Chapa test
payment against the deployed environment.
