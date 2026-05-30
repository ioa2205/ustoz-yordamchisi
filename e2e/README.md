# E2E — golden paths + performance smoke

Playwright golden-path suite and k6/Lighthouse performance smoke for Phase 19.
This package uses a **real backend + frontend** with external services mocked at
the stack boundary (the ai-service runs in `ENVIRONMENT=test`, which returns
deterministic canned output; Google OAuth is mocked per-spec).

## 1. Bring up the backing stack (isolated ports)

```bash
docker compose -f infrastructure/docker-compose.test.yml up -d
# Postgres :55432 (db ustoz_test), Redis :56379, ai-service :18000 (test mode)
```

## 2. Migrate + seed deterministic accounts

```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:55432/ustoz_test
export DIRECT_URL=$DATABASE_URL
pnpm --filter backend db:migrate:deploy
pnpm --filter backend db:seed:e2e   # superadmin@/support@/teacher@ustoz.test — Password123!
```

## 3. Run backend + frontend against the test stack

```bash
# backend on :3001
DATABASE_URL=postgresql://postgres:postgres@localhost:55432/ustoz_test \
DIRECT_URL=$DATABASE_URL \
REDIS_URL=redis://localhost:56379/0 \
AI_SERVICE_URL=http://localhost:18000 \
NODE_ENV=test \
pnpm --filter backend start

# frontend on :3000 (point NEXT_PUBLIC api + server api at :3001)
pnpm --filter frontend dev
```

## 4. Run the suites

```bash
pnpm --filter e2e install:browsers   # once
pnpm --filter e2e test               # golden paths
pnpm --filter e2e perf:smoke         # k6 (needs k6 installed)
pnpm --filter e2e perf:lighthouse    # Lighthouse (needs Chrome)
```

## Golden paths covered (`tests/`)

1. Register → onboard → dashboard
2. Generate lesson plan
3. Refine lesson plan (AI diff → accept)
4. Create classroom + enroll 3 students
5. Enter grades (bulk paste + edit reason modal)
6. Take attendance (verified via API)
7. ClassScribe end-to-end (mocked AI)
8. Connect Google Calendar (mocked OAuth)
9. Logout → forgot password → reset → login
10. Admin moderates a contact message (unread → read)

Accounts and base URLs are configurable via `E2E_BASE_URL`, `E2E_API_URL`,
`E2E_EMAIL`, `E2E_PASSWORD`.
