# Phase 5 — AI Microservice (Python FastAPI)

> Token cost: **large** (~80–120k). Two services + a real-world Gemini integration; prompts are voluminous.

## Prerequisites
- Phases completed: 0–4.
- Required env vars: `GEMINI_API_KEY`, `GEMINI_DEFAULT_MODEL`, `GEMINI_REASONING_MODEL`, `GEMINI_IMAGE_MODEL`, `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN`, `AI_DAILY_BUDGET_USD`.
- Required services: ai-service running on `:8000`.

## Context for fresh session

The repo has a working NestJS backend (auth + users) and a Next.js frontend skeleton. The `ai-service/` folder has a stub FastAPI app from Phase 0 with only `/health`. Architecture reference: §6 (AI service contract). Legacy reference for prompts and behaviors: [`backend/services/gemini_service.py`](../backend/services/gemini_service.py) and [`backend/routers/ai.py`](../backend/routers/ai.py) in the old repo (do not import, just read).

This phase ports the AI logic out of the old `backend/services/gemini_service.py` into the new Python microservice. Every prompt is rewritten as a versioned template. The NestJS side gains an `ai-gateway` module that proxies requests with the internal shared-secret header. Cost tracking writes to `AiUsageEvent`.

## Goal
- The `ai-service` exposes the AI contract from architecture §6 — at minimum, the lesson-plan endpoints. The remaining endpoints (resource, presentation, rubric, assessment, analytics, transcription) are stubbed with TODO markers and a Zod-equivalent Pydantic schema each, ready for follow-on PRs.
- A NestJS `ai-gateway` module exposes `POST /api/v1/ai/lesson-plan` that calls the AI service, persists an `AiUsageEvent`, enforces a per-user daily budget, and returns the lesson plan to the caller.
- End-to-end test: an authenticated frontend user can `POST /api/v1/ai/lesson-plan` and get a real Gemini response back.

## Deliverables (checklist)

### AI service: framework
- [ ] [`ai-service/pyproject.toml`](../ai-service/pyproject.toml) — Python 3.12, deps: `fastapi`, `uvicorn[standard]`, `pydantic[email]`, `pydantic-settings`, `google-genai` (Gemini SDK), `httpx`, `orjson`, `structlog`, `python-jose[cryptography]`, `tenacity`, `prometheus-client`, `opentelemetry-instrumentation-fastapi` (stub install only; Phase 20 enables).
- [ ] Dev deps: `pytest`, `pytest-asyncio`, `respx` (httpx mocking), `ruff`, `mypy`.
- [ ] [`ai-service/Dockerfile`](../ai-service/Dockerfile) — multi-stage build. Builder installs deps; runtime uses `python:3.12-slim`, non-root user, copy `app/`. `CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]`.
- [ ] [`ai-service/app/main.py`](../ai-service/app/main.py) — FastAPI app, middleware order: request ID → shared-secret auth → logging → exception handler. Mount routers under `/v1/`.
- [ ] [`ai-service/app/config.py`](../ai-service/app/config.py) — `pydantic-settings` `Settings` class. Reads env once; fails fast on missing keys.

### Cross-cutting
- [ ] [`ai-service/app/middleware/shared_secret.py`](../ai-service/app/middleware/shared_secret.py) — checks `X-Internal-Token` against `AI_INTERNAL_TOKEN`. Constant-time compare. Exempt: `/v1/health`.
- [ ] [`ai-service/app/middleware/request_id.py`](../ai-service/app/middleware/request_id.py) — generates or propagates `x-request-id`; binds to structlog context.
- [ ] [`ai-service/app/middleware/exception_handler.py`](../ai-service/app/middleware/exception_handler.py) — normalizes to the same error envelope as NestJS. Codes: `AI_UPSTREAM_TIMEOUT`, `AI_RATE_LIMITED`, `AI_INVALID_OUTPUT`, `AI_CONTENT_FILTERED`, `AI_BUDGET_EXCEEDED`, `VALIDATION_ERROR`, `INTERNAL_ERROR`.
- [ ] [`ai-service/app/logging.py`](../ai-service/app/logging.py) — structlog JSON, fields: `request_id`, `endpoint`, `model`, `prompt_version`, `duration_ms`, `input_tokens`, `output_tokens`.

### Gemini client
- [ ] [`ai-service/app/services/gemini.py`](../ai-service/app/services/gemini.py) — `class GeminiClient` wrapping the SDK. Methods: `generate(model, contents, *, response_schema, system_instruction, max_output_tokens, temperature, cache_control)`. Internally:
  - **Retry**: `tenacity` `retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=0.2, max=2))`, retries on `429`, `503`, `httpx.TimeoutException`. Re-raises after exhaustion.
  - **Prompt caching**: passes `cache_control: 'ephemeral'` when supplied, surfaces cache hit ratio in `meta`.
  - **Cost estimation**: per-model price table (constants), computed from `usage_metadata.prompt_token_count` + `usage_metadata.candidates_token_count`. Returns `estimated_cost_usd: Decimal`.
  - **Content filter handling**: if Gemini returns `prompt_feedback.block_reason`, raise `AiContentFilteredError`.

### Prompt registry
- [ ] [`ai-service/app/services/prompts/registry.py`](../ai-service/app/services/prompts/registry.py) — maps `(feature, version) → render fn`. The active version per feature lives here.
- [ ] [`ai-service/app/services/prompts/lesson_plan/v1.py`](../ai-service/app/services/prompts/lesson_plan/v1.py) — `def render(input: LessonPlanInput) -> tuple[str, str]` returning `(system_instruction, user_prompt)`. **Port the prompt verbatim** from legacy `backend/services/gemini_service.py` `generate_lesson_plan` — keep it stable for cutover comparability.
- [ ] [`ai-service/app/services/prompts/lesson_plan/v2.py`](../ai-service/app/services/prompts/lesson_plan/v2.py) — improved version with explicit `language`, `gradeLevel`, `subject` injection at the top, JSON-mode output, examples. Mark v2 as the active version, keep v1 for reproducibility.
- [ ] Stub `v1.py` for: `refine_lesson`, `visual_board`, `resource`, `presentation`, `rubric`, `assess_work`, `batch_analysis`, `analyze_class`, `analyze_student`, `parent_message`, `morning_briefing`, `intervention_suggestions`, `learning_goals`, `teacher_summary`, `student_summary`. Each is a TODO returning `NotImplementedError` — the schema is defined, the prompt isn't. Phase 7+ fills these in alongside each feature's backend endpoint.

### Endpoints (lesson-plan only fully wired)
- [ ] [`ai-service/app/routers/lesson.py`](../ai-service/app/routers/lesson.py):
  - `POST /v1/lesson-plan` — blocking, returns the full lesson plan JSON + meta.
  - `POST /v1/lesson-plan/stream` — SSE stream of tokens (`event: token`), then `event: meta`, `event: done`. Use `EventSourceResponse` from `sse-starlette`.
  - `POST /v1/lesson-plan/refine` — accepts existing plan + user instruction, returns updated plan.
- [ ] [`ai-service/app/routers/health.py`](../ai-service/app/routers/health.py) — `/v1/health`, `/v1/health/live`, `/v1/health/ready`.
- [ ] [`ai-service/app/routers/usage.py`](../ai-service/app/routers/usage.py) — `POST /v1/usage/estimate` — pre-call estimate based on input token count.
- [ ] All other routers (`resource.py`, `assessment.py`, `analytics.py`, `transcription.py`) are stub files declaring the endpoints with `raise NotImplementedError("phase X")`. They exist so OpenAPI codegen sees the surface.

### Schemas
- [ ] [`ai-service/app/schemas/common.py`](../ai-service/app/schemas/common.py) — `Locale`, `ModelChoice`, `RequestMeta`, `ResponseMeta`, `AiError`.
- [ ] [`ai-service/app/schemas/lesson_plan.py`](../ai-service/app/schemas/lesson_plan.py) — `LessonPlanInput`, `LessonPlanOutput`, `RefineLessonInput`. Pydantic v2 models; `model_config = ConfigDict(json_schema_extra=...)` to render OpenAPI docs.

### Cost tracking
- [ ] [`ai-service/app/services/cost.py`](../ai-service/app/services/cost.py) — pricing table; one helper to compute USD from a `usage_metadata` object. Source of truth for prices. Document the source URL and the date checked.

### NestJS: ai-gateway module
- [ ] [`backend/src/modules/ai-gateway/ai-gateway.module.ts`](../backend/src/modules/ai-gateway/ai-gateway.module.ts), `ai-gateway.service.ts`, `ai-gateway.controller.ts`.
- [ ] `AiGatewayService.lessonPlan(userId, input)`:
  - Pre-flight: check user's daily AI cost via `AiUsageEvent` aggregate; reject with `AI_BUDGET_EXCEEDED` if over `AI_DAILY_BUDGET_USD`.
  - Call `AI_SERVICE_URL/v1/lesson-plan` with internal token + request ID.
  - On success: persist `AiUsageEvent` (`feature='lesson_plan'`, model, tokens, cost, durationMs, success=true, requestId).
  - On failure: persist `AiUsageEvent(success=false, errorCode)`; rethrow as `BusinessException`.
- [ ] `AiGatewayController` exposes `POST /api/v1/ai/lesson-plan` and `POST /api/v1/ai/lesson-plan/refine`. Throttled with the `ai` bucket from Phase 2.
- [ ] [`backend/src/modules/ai-gateway/ai-gateway.client.ts`](../backend/src/modules/ai-gateway/ai-gateway.client.ts) — typed httpx-equivalent client (using native `fetch`). Times out at 60 s default, configurable per call.

### SSE proxy
- [ ] `POST /api/v1/ai/lesson-plan/stream` opens an SSE pipe to the AI service and relays events to the client unchanged, prepending an initial `event: ack` with the NestJS-side request ID. The persisted `AiUsageEvent` is written when the `meta` frame is received.

### Tests
- [ ] [`ai-service/tests/test_lesson_plan.py`](../ai-service/tests/test_lesson_plan.py) — uses `respx` to mock the Gemini SDK's HTTP layer. Tests: happy path, retry on 503 (succeeds on second attempt), `AI_CONTENT_FILTERED`, JSON parse error → `AI_INVALID_OUTPUT`.
- [ ] [`ai-service/tests/test_shared_secret.py`](../ai-service/tests/test_shared_secret.py) — missing token → 401, wrong token → 401, exempt `/health` → 200.
- [ ] [`backend/test/ai-gateway/lesson-plan.e2e-spec.ts`](../backend/test/ai-gateway/lesson-plan.e2e-spec.ts) — mocks the AI service via `msw` (or a similar Node-side stub). Asserts: success persists `AiUsageEvent`; budget-exceeded blocks; AI failure persists failed event.

## Implementation guidance

- **Why a separate Python service**: §6 covers the rationale. Don't try to inline the AI calls into NestJS. The instant we add streaming, prompt caching, or transcription, Python wins decisively.
- **Prompt versioning**: every prompt file has a `VERSION = "lesson_plan/v2"` constant. The registry maps the feature name to the active version string. To roll back, change the registry; the old version stays callable for reproducibility.
- **Strict JSON mode**: use Gemini's `response_mime_type='application/json'` and a `response_schema` derived from the Pydantic output model. The legacy `parse_json_response()` regex hack is replaced with strict schema enforcement.
- **Streaming**: SSE works through Cloudflare and Fly's edge with no special config. WebSocket is unnecessary for AI streaming; reserve WS for ClassScribe (bi-directional audio).
- **Budget enforcement**: a simple `SELECT SUM(estimatedCostUsd) FROM AiUsageEvent WHERE userId=$1 AND createdAt > now() - interval '1 day'`. Add an index on `(userId, createdAt)` in Prisma (already there). For "instant" budget enforcement under burst, consider Redis-counter cache later (Phase 21); for now the SQL is fine.
- **Internal token rotation**: code reads two env vars `AI_INTERNAL_TOKEN` and `AI_INTERNAL_TOKEN_NEXT`. Both are accepted; the active one is sent. During rotation, set both, deploy AI service to accept both, then deploy backend to send the new, then drop the old.
- **Localization of AI output**: pass `language` into the prompt; do not post-translate. Gemini handles Uzbek/Russian directly.
- **Image generation** in `visual_board`: returns a public URL (Gemini hosts) and a base64 buffer for the FE. Phase 11 (files) moves these to R2.

## Success criteria (verification commands)

```bash
# AI service standalone
cd ai-service
docker build -t teacher-ai .
docker run --rm -e GEMINI_API_KEY=$GEMINI_API_KEY -e AI_INTERNAL_TOKEN=dev-only -p 8000:8000 teacher-ai &
sleep 4
curl -s http://localhost:8000/v1/health  # {"status":"ok"}

# Direct call with shared secret
curl -s -X POST http://localhost:8000/v1/lesson-plan \
  -H "x-internal-token: dev-only" -H "content-type: application/json" \
  -d '{"userId":"01HJX","language":"en","input":{"subject":"Math","gradeLevel":"5","topic":"fractions","durationMinutes":45},"options":{"model":"auto"}}' | jq

# Backend gateway
pnpm --filter backend dev &
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login -H 'content-type: application/json' -d '{"email":"t@example.com","password":"GoodPass!2345"}' | jq -r .accessToken)
curl -s -X POST http://localhost:3001/api/v1/ai/lesson-plan \
  -H "Authorization: Bearer $ACCESS" -H 'content-type: application/json' \
  -d '{"subject":"Math","gradeLevel":"5","topic":"fractions"}' | jq

# AiUsageEvent persisted
docker compose -f infrastructure/docker-compose.yml exec postgres \
  psql -U postgres -d teacher_assistant -c "SELECT feature, model, success, \"estimatedCostUsd\" FROM \"AiUsageEvent\" ORDER BY \"createdAt\" DESC LIMIT 5;"

# Tests
pnpm --filter backend test
cd ai-service && pytest && cd ..
```

## Anti-goals (do NOT do in this phase)

- Do not implement non-lesson-plan AI features beyond stubs. Phases 7–10 fill them in alongside their domain endpoints.
- Do not store the AI service response anywhere except `AiUsageEvent` + the eventual `LessonPlan` row (the latter is Phase 7).
- Do not add a job queue around AI calls. Phase 6 adds BullMQ; Phase 7 starts queuing.
- Do not add Sentry or OTel SDK config beyond installation. Phase 20.
- Do not implement transcription. Phase 10.
- Do not enable Gemini's "tools" / function-calling. Not needed for v1.

## Trade-offs

- **Sync over HTTP** between NestJS and Python is the simplest IPC. We accept a 1 ms hop overhead each way; we don't get a queue's resilience for free. Phase 6 changes this for long-lived calls.
- **Python "another language" cost**: yes, contributors need Python too. The team is small; the cost is bearable; the SDK benefits dominate.
- **Prompt versioning by file path** is brittle if someone deletes a file. Snapshot prompts in `AiUsageEvent.promptVersion` so we can reconstruct what ran even if a file is later deleted.

## Handoff to next phase

After this phase:
- The AI microservice is deployable and tested.
- The backend can request a lesson plan and the result is persisted to `AiUsageEvent`.
- Budget enforcement works.
- All other AI endpoints have schema + stub.

Phase 6 picks up here and adds BullMQ on the backend: long-running AI tasks become queued jobs with status streams, dead-letter queues, and observability hooks.
