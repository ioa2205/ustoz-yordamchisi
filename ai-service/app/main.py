from fastapi import FastAPI

app = FastAPI(title="Ustoz Yordamchisi AI Service", version="0.0.0")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
