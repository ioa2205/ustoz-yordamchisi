# Deploying Ustoz Yordamchisi to Railway

For reversible idle mode, real traffic findings, sleep/wake verification, and
rollback, see [Railway idle mode](railway-idle-investigation.md).

A from-scratch guide. It assumes you have **nothing set up yet** — no Supabase, no
Upstash, no servers. Railway gives you the database and cache, so you do **not** need
Supabase or any other Postgres/Redis provider.

> The repo originally shipped with Fly.io config (`fly.toml` files). You can ignore those
> for Railway — we reuse the existing **Dockerfiles**, which is all Railway needs.

---

## 1. What you are deploying

The app is a monorepo with three runnable services plus a database and a cache. On Railway
that becomes **one project with five components**:

| Railway component | What it is | Source | Public? |
| --- | --- | --- | --- |
| **Postgres** | Managed Postgres (replaces Supabase) | Railway plugin | no |
| **Redis** | Managed Redis (jobs + websockets; replaces Upstash) | Railway plugin | no |
| **backend** | NestJS API **+ background jobs in one process** | `backend/Dockerfile` | **yes** |
| **ai** | Python FastAPI service that calls Gemini | `ai-service/Dockerfile` | yes (token-protected) |
| **frontend** | Next.js web app | `frontend/Dockerfile` | **yes** |

Data flow: browser → **frontend** → **backend** → (**Postgres**, **Redis**, **ai**) → Gemini.

Two things that matter for Railway and are already handled by the Dockerfiles:

- **All three Dockerfiles build from the repository root** (they copy the whole pnpm
  workspace). So in Railway each service keeps **Root Directory = `/`** and you only point it
  at the right Dockerfile. *Do not* set the root directory to `backend/` etc. — the build will
  fail.
- The backend can run the web API **and** the job worker in a single container by setting
  `WORKER_MODE=both`. That's why we don't need a separate worker service to get started.

---

## 2. Accounts and keys to gather first

| Needed? | Service | Why | Where |
| --- | --- | --- | --- |
| **Required** | Railway account | hosting | <https://railway.app> (sign up with GitHub) |
| **Required** | Google **Gemini API key** | all AI features (lesson/quiz generation, ClassScribe) | <https://aistudio.google.com/app/apikey> |
| Recommended | **Cloudflare R2** | file uploads, avatars, ClassScribe recordings | <https://dash.cloudflare.com> → R2 |
| Optional | **Resend** | transactional email | <https://resend.com> |
| Optional | **Eskiz.uz** | SMS | <https://eskiz.uz> |
| Optional | **Google OAuth** | "Sign in with Google" + Calendar sync | Google Cloud Console |
| Optional | **Cloudflare Turnstile** | captcha on the public contact form | Cloudflare → Turnstile |
| Optional | **Sentry** | error tracking | <https://sentry.io> |

**The app boots and runs with only the Required items.** Everything Optional degrades
gracefully — those features just stay off until you add the keys.

> ⚠️ Without **R2**, file uploads fall back to a local-disk stand-in inside the container.
> On Railway that disk is **ephemeral** — uploaded files vanish on every redeploy. Fine for a
> first smoke test; set up R2 before real use. (R2 has a generous free tier.)

---

## 3. Generate your secrets (do this once)

You need several random secrets. Run these locally (Git Bash has `openssl`):

```bash
# Run each line; copy the output somewhere safe (you'll paste into Railway later)
echo "JWT_ACCESS_SECRET=$(openssl rand -hex 32)"
echo "JWT_REFRESH_SECRET=$(openssl rand -hex 32)"
echo "WS_TOKEN_SECRET=$(openssl rand -hex 32)"
echo "CSRF_SECRET=$(openssl rand -hex 32)"
echo "AI_INTERNAL_TOKEN=$(openssl rand -hex 32)"
echo "AUTH_SECRET=$(openssl rand -hex 32)"
echo "TOKEN_ENCRYPTION_KEY=$(openssl rand -base64 32)"   # only needed for Google Calendar
```

PowerShell equivalents (if you prefer):

```powershell
function New-Hex32 { -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) }) }
"JWT_ACCESS_SECRET=$(New-Hex32)"
"JWT_REFRESH_SECRET=$(New-Hex32)"
"WS_TOKEN_SECRET=$(New-Hex32)"
"CSRF_SECRET=$(New-Hex32)"
"AI_INTERNAL_TOKEN=$(New-Hex32)"
"AUTH_SECRET=$(New-Hex32)"
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
"TOKEN_ENCRYPTION_KEY=$([Convert]::ToBase64String($b))"
```

`AI_INTERNAL_TOKEN` is a shared secret — the **same value** goes on both the backend and the
ai service so they can authenticate each other.

---

## 4. Create the project and the databases

1. Railway → **New Project**.
2. **+ New → Database → Add PostgreSQL.** Wait until it's green.
3. **+ New → Database → Add Redis.** Wait until it's green.

That's your Supabase/Upstash replacement done. Railway exposes their connection strings as
**reference variables** you'll use below:

- `${{Postgres.DATABASE_URL}}`
- `${{Redis.REDIS_URL}}`

---

## 5. Deploy the **backend** service

1. **+ New → GitHub Repo → `ioa2205/ustoz-yordamchisi`.** (Authorize Railway for the repo if
   prompted.) Name the service **`backend`**.
2. Open the service → **Settings**:
   - **Root Directory**: `/` (leave at repo root — important).
   - **Build → Builder**: Dockerfile. Set **Dockerfile Path** = `backend/Dockerfile`
     (equivalently, add a variable `RAILWAY_DOCKERFILE_PATH=backend/Dockerfile`).
   - **Deploy → Pre-Deploy Command**: `node dist/release.js`
     — this runs `prisma migrate deploy` and checks Redis **before** each new version goes
     live, so your DB schema is always migrated automatically.
3. **Variables** tab — add these (use the *Raw Editor* to paste in bulk). Replace the
   `paste-…` values with the secrets you generated in step 3:

   ```
   NODE_ENV=production
   WORKER_MODE=both
   BACKEND_PORT=3001
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   DIRECT_URL=${{Postgres.DATABASE_URL}}
   REDIS_URL=${{Redis.REDIS_URL}}
   JWT_ACCESS_SECRET=paste-hex
   JWT_REFRESH_SECRET=paste-hex
   WS_TOKEN_SECRET=paste-hex
   CSRF_SECRET=paste-hex
   AI_INTERNAL_TOKEN=paste-hex
   AI_REQUEST_TIMEOUT_MS=60000
   ```

   > On Railway, Postgres has no separate connection pooler, so **`DIRECT_URL` and
   > `DATABASE_URL` are the same value**. Both are required by Prisma.

   We'll add the URL/CORS/AI_SERVICE_URL variables in step 8 once the domains exist.
4. **Settings → Networking → Generate Domain.** When Railway asks for the port, enter **3001**
   (the backend listens on `0.0.0.0:3001`). Copy the generated URL — call it
   **`BACKEND_URL`** (e.g. `https://backend-production-xxxx.up.railway.app`).
5. Set the health check: **Settings → Deploy → Healthcheck Path** = `/api/v1/health/ready`.

The first deploy may fail until the AI service and the cross-reference URLs exist — that's
expected. Continue to the next steps, then redeploy in step 8.

---

## 6. Deploy the **ai** service

1. **+ New → GitHub Repo → same repo.** Name it **`ai`**.
2. **Settings**:
   - **Root Directory**: `/`.
   - **Dockerfile Path**: `ai-service/Dockerfile`.
   - **Healthcheck Path**: `/v1/health/ready`.
3. **Variables**:

   ```
   ENVIRONMENT=production
   AI_INTERNAL_TOKEN=<same value you put on the backend>
   GEMINI_API_KEY=<your Gemini key>
   ```

   (Model names like `GEMINI_DEFAULT_MODEL` have sensible defaults; only set them to override.)
4. **Networking → Generate Domain**, port **8000**. Copy it — call it **`AI_URL`**.

   > The ai service is guarded by `AI_INTERNAL_TOKEN`, so a public domain is acceptable and is
   > the simplest setup. To keep it fully private instead, skip the domain and set the
   > backend's `AI_SERVICE_URL` to `http://${{ai.RAILWAY_PRIVATE_DOMAIN}}:8000` — but note
   > Railway private networking is IPv6 and uvicorn binds IPv4 by default, so the public-domain
   > route is the reliable beginner path.

---

## 7. Deploy the **frontend** service

> ⚠️ **Read this first.** Next.js bakes every `NEXT_PUBLIC_*` value into the build at
> **build time**, not runtime. The frontend Dockerfile already declares matching `ARG` lines,
> and Railway passes service variables to the Docker build as build args — so you must set
> these variables **before** the build, and **redeploy** whenever you change them.

1. **+ New → GitHub Repo → same repo.** Name it **`frontend`**.
2. **Settings**:
   - **Root Directory**: `/`.
   - **Dockerfile Path**: `frontend/Dockerfile`.
3. **Networking → Generate Domain** (Next.js respects Railway's `PORT`, so you can accept the
   auto-detected port). Copy it — call it **`FRONTEND_URL`**.
4. **Variables** (replace with your real URLs from steps 5–6 and the `FRONTEND_URL` you just
   generated):

   ```
   NODE_ENV=production
   NEXT_PUBLIC_ENV=production
   NEXT_PUBLIC_API_BASE_URL=<BACKEND_URL>/api/v1
   NEXT_PUBLIC_SOCKET_URL=<BACKEND_URL>
   NEXT_PUBLIC_SITE_URL=<FRONTEND_URL>
   AUTH_SECRET=paste-hex
   AUTH_URL=<FRONTEND_URL>
   ```

   Optional public extras: `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
   `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`.
5. Trigger a redeploy so the build picks up the `NEXT_PUBLIC_*` values.

---

## 8. Wire the cross-service URLs and redeploy the backend

Now that all three domains exist, go back to the **backend → Variables** and add:

```
BACKEND_PUBLIC_URL=<BACKEND_URL>
FRONTEND_PUBLIC_URL=<FRONTEND_URL>
CORS_ALLOWED_ORIGINS=<FRONTEND_URL>
AI_SERVICE_URL=<AI_URL>
```

Then **redeploy the backend**. The Pre-Deploy Command runs the database migrations
automatically on this deploy.

Add these too **only if** you use the matching optional service:

| Feature | Variables (on the backend) |
| --- | --- |
| File storage (R2) | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_PUBLIC`, `R2_BUCKET_PRIVATE`, `R2_PUBLIC_BASE_URL` |
| Email (Resend) | `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM` |
| SMS (Eskiz) | `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` |
| Google login + Calendar | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI=<BACKEND_URL>/api/v1/auth/google/callback`, `GOOGLE_CALENDAR_REDIRECT_URI=<BACKEND_URL>/api/v1/integrations/google-calendar/callback`, `TOKEN_ENCRYPTION_KEY` |
| Contact-form captcha | `TURNSTILE_SECRET_KEY` |
| Error tracking | `SENTRY_DSN` |

If you enable Google login, also add those two redirect URIs to your OAuth client in the
Google Cloud Console (**APIs & Services → Credentials → Authorized redirect URIs**).

---

## 9. Verify

1. **backend** → open `<BACKEND_URL>/api/v1/health/ready` → expect a healthy JSON response.
2. **ai** → open `<AI_URL>/v1/health/ready` → expect healthy.
3. **frontend** → open `<FRONTEND_URL>` → the site loads; sign up for an account.
4. In Railway, check the **backend** deploy logs: you should see
   `Running database migrations…` → `Release checks passed`.

### Making yourself an admin

There's no automated admin bootstrap. After signing up, promote your user in the database:
Railway → **Postgres → Data / Query** tab and run (use your email):

```sql
UPDATE "User" SET role = 'SUPERADMIN' WHERE email = 'you@example.com';
```

Then visit `<FRONTEND_URL>/admin`.

---

## 10. Common gotchas (read if something breaks)

- **Build fails immediately / "package.json not found"** → Root Directory isn't `/`. The
  Dockerfiles need the whole monorepo as build context. Fix: Root Directory = `/`, and set the
  Dockerfile Path instead.
- **Frontend loads but every API call 404s / hits localhost** → `NEXT_PUBLIC_API_BASE_URL`
  wasn't set at build time. Set it, then **redeploy** the frontend (it's baked in at build).
- **CORS errors in the browser** → `CORS_ALLOWED_ORIGINS` on the backend must equal the exact
  `FRONTEND_URL` (scheme + host, no trailing slash).
- **502 / "no open ports"** → the generated domain's port doesn't match the app. backend = 3001,
  ai = 8000, frontend = auto/`$PORT`.
- **Login works but AI generation never finishes** → either `WORKER_MODE` isn't `both` on the
  backend (jobs never get processed), or `GEMINI_API_KEY` is missing/invalid on the **ai**
  service, or `AI_INTERNAL_TOKEN` differs between backend and ai.
- **Uploaded files disappear after a deploy** → you haven't configured R2 (see step 2 warning).
- **Migrations didn't run** → confirm the backend's Pre-Deploy Command is `node dist/release.js`
  and that `DIRECT_URL` is set.

---

## 11. Scaling later (optional)

- **Dedicated worker**: when job volume grows, split jobs out. Add a 4th service from the same
  repo + `backend/Dockerfile`, set its **Custom Start Command** to `node dist/main.worker.js`,
  give it `WORKER_MODE=on` and the same DB/Redis/secret variables, **no public domain**. Then
  switch the API service to `WORKER_MODE=off`.
- **Custom domains**: add them under each public service's **Networking** settings, then update
  `BACKEND_PUBLIC_URL`, `FRONTEND_PUBLIC_URL`, `CORS_ALLOWED_ORIGINS`, `AUTH_URL`, the
  `NEXT_PUBLIC_*` URLs, and the Google redirect URIs to the new hostnames (and redeploy).
- **Cost**: 3 app services + Postgres + Redis will exceed Railway's small monthly trial credit;
  budget for the Hobby/Pro plan for an always-on deployment.

---

### Quick reference: required-to-boot variables

| Service | Must be set or the service won't start |
| --- | --- |
| backend | `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `BACKEND_PUBLIC_URL`, `FRONTEND_PUBLIC_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN` |
| ai | *(none strictly required, but set `AI_INTERNAL_TOKEN` + `GEMINI_API_KEY` or it can't do anything)* |
| frontend | `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_API_BASE_URL` (build-time) |
