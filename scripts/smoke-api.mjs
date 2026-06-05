const apiUrl = required("SMOKE_API_URL").replace(/\/$/, "");
const email = required("SMOKE_EMAIL");
const password = required("SMOKE_PASSWORD");
const expectRelease = process.env.SMOKE_EXPECT_RELEASE;
const generateLesson = process.env.SMOKE_GENERATE_LESSON === "true";

const readyStartedAt = performance.now();
const ready = await fetch(`${apiUrl}/health/ready`, {
  signal: AbortSignal.timeout(1_000),
});
const readyMs = Math.round(performance.now() - readyStartedAt);

if (!ready.ok) {
  throw new Error(`Readiness probe failed: HTTP ${ready.status}`);
}
if (readyMs > 1_000) {
  throw new Error(`Readiness probe exceeded 1s: ${readyMs}ms`);
}
const readyBody = await ready.json();
if (expectRelease && readyBody.version !== expectRelease) {
  throw new Error(
    `Readiness probe served release ${readyBody.version ?? "unknown"}, expected ${expectRelease}`,
  );
}

const login = await fetch(`${apiUrl}/auth/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email, password }),
  signal: AbortSignal.timeout(5_000),
});

if (!login.ok) {
  throw new Error(`Smoke login failed: HTTP ${login.status}`);
}

const body = await login.json();
if (
  typeof body.accessToken !== "string" ||
  body.accessToken.split(".").length !== 3
) {
  throw new Error("Smoke login did not return a JWT accessToken");
}
const authorization = `Bearer ${body.accessToken}`;

const me = await fetch(`${apiUrl}/auth/me`, {
  headers: { authorization },
  signal: AbortSignal.timeout(5_000),
});
if (!me.ok) {
  throw new Error(`Smoke /auth/me failed: HTTP ${me.status}`);
}

if (generateLesson) {
  await smokeLessonGeneration(apiUrl, authorization);
}

console.log(
  `Smoke API passed (readiness ${readyMs}ms${generateLesson ? ", lesson generation completed" : ""})`,
);

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

async function smokeLessonGeneration(apiUrl, authorization) {
  const response = await fetch(`${apiUrl}/lessons/generate`, {
    method: "POST",
    headers: {
      authorization,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      language: "uz",
      input: {
        subject: "Matematika",
        gradeLevel: "5",
        topic: "Cutover smoke test",
        durationMinutes: 15,
      },
      options: { model: "flash" },
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) {
    throw new Error(
      `Smoke lesson generation enqueue failed: HTTP ${response.status}`,
    );
  }
  const queued = await response.json();
  if (typeof queued.jobId !== "string") {
    throw new Error("Smoke lesson generation did not return a jobId");
  }

  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    await sleep(2_000);
    const job = await fetch(`${apiUrl}/jobs/${queued.jobId}`, {
      headers: { authorization },
      signal: AbortSignal.timeout(5_000),
    });
    if (!job.ok)
      throw new Error(`Smoke lesson job lookup failed: HTTP ${job.status}`);
    const status = await job.json();
    if (status.status === "completed") {
      if (typeof status.result?.lessonPlanId !== "string") {
        throw new Error(
          "Smoke lesson job completed without a persisted lessonPlanId",
        );
      }
      return;
    }
    if (status.status === "failed") {
      throw new Error(
        `Smoke lesson job failed: ${status.error ?? "unknown error"}`,
      );
    }
  }
  throw new Error("Smoke lesson job did not complete within 90 seconds");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
