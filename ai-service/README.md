# ai-service

FastAPI microservice that fronts the Gemini API for the Teacher Assistant.

## Local dev

```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate    (Git Bash: source .venv/Scripts/activate)
# macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000
```

Smoke test:

```bash
curl http://localhost:8000/health   # {"status":"ok"}
```

This service is intentionally **not** a pnpm workspace. Real wiring (Gemini
client, queues, auth shared-secret) lands in Phase 5.
