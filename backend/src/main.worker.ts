import { initOtel, initSentry } from "@app/observability";

process.env.WORKER_MODE ??= "on";

initOtel({ serviceName: "backend-worker" });
initSentry({ serviceName: "backend-worker" });

import("./main.worker.bootstrap.js")
  .then(({ bootstrap }) => bootstrap())
  .catch((err) => {
    const isEnvErr = (err as { name?: string })?.name === "EnvValidationError";
    // eslint-disable-next-line no-console
    console.error(
      JSON.stringify({
        level: "fatal",
        msg: isEnvErr
          ? "Invalid environment configuration"
          : "Worker bootstrap failed",
        err: err instanceof Error ? err.message : String(err),
        ...(isEnvErr ? { issues: (err as { issues?: unknown }).issues } : {}),
      }),
    );
    process.exit(1);
  });
