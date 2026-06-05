const [command, target, ...rest] = process.argv.slice(2);
const dryRun = rest.includes("--dry-run");
const zoneId = required("CLOUDFLARE_ZONE_ID");
const records = configuredRecords();

if (command === "show") {
  await show();
} else if (command === "verify") {
  await verify(requiredTarget(target));
} else if (command === "apply") {
  await apply(requiredTarget(target));
} else {
  usage();
  process.exitCode = 2;
}

async function show() {
  for (const configured of records) {
    const actual = await getRecord(configured.id);
    console.log(
      `${actual.name} id=${actual.id} type=${actual.type} content=${actual.content} proxied=${actual.proxied} ttl=${formatTtl(actual.ttl)}`,
    );
  }
}

async function apply(targetName) {
  for (const configured of records) {
    const desired = desiredRecord(configured, targetName);
    if (dryRun) {
      console.log(
        `[dns] would update ${configured.id}: ${JSON.stringify(desired)}`,
      );
      continue;
    }
    await cloudflare(`/zones/${zoneId}/dns_records/${configured.id}`, {
      method: "PATCH",
      body: JSON.stringify(desired),
    });
    console.log(`[dns] updated ${desired.name} -> ${desired.content}`);
  }
  if (!dryRun) await verify(targetName);
}

async function verify(targetName) {
  for (const configured of records) {
    const expected = desiredRecord(configured, targetName);
    const actual = await getRecord(configured.id);
    const mismatches = [];
    for (const key of ["name", "type", "content", "proxied", "ttl"]) {
      if (actual[key] !== expected[key]) {
        mismatches.push(
          `${key}: expected ${expected[key]}, got ${actual[key]}`,
        );
      }
    }
    if (mismatches.length) {
      throw new Error(
        `[dns] ${configured.id} failed verification: ${mismatches.join("; ")}`,
      );
    }
    console.log(
      `[dns] verified ${actual.name} -> ${actual.content} (${formatTtl(actual.ttl)})`,
    );
  }
}

async function getRecord(id) {
  return cloudflare(`/zones/${zoneId}/dns_records/${id}`);
}

function desiredRecord(configured, targetName) {
  return {
    type: configured.type,
    name: configured.name,
    content:
      targetName === "new" ? configured.newContent : configured.legacyContent,
    proxied: configured.proxied,
    // Cloudflare proxied records use ttl=1 for Auto, currently 300 seconds.
    ttl: 1,
  };
}

async function cloudflare(path, init = {}) {
  const token = required("CLOUDFLARE_API_TOKEN");
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json();
  if (!response.ok || !body.success) {
    throw new Error(
      `Cloudflare API ${response.status}: ${JSON.stringify(body.errors ?? body)}`,
    );
  }
  return body.result;
}

function configuredRecords() {
  const raw = required("CLOUDFLARE_DNS_RECORDS_JSON");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("CLOUDFLARE_DNS_RECORDS_JSON must be valid JSON");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(
      "CLOUDFLARE_DNS_RECORDS_JSON must be a non-empty JSON array",
    );
  }
  return parsed.map((record, index) => {
    if (!record || typeof record !== "object") {
      throw new Error(
        `CLOUDFLARE_DNS_RECORDS_JSON[${index}] must be an object`,
      );
    }
    for (const key of ["id", "name", "type", "legacyContent", "newContent"]) {
      if (typeof record[key] !== "string" || record[key].length === 0) {
        throw new Error(
          `CLOUDFLARE_DNS_RECORDS_JSON[${index}].${key} is required`,
        );
      }
    }
    if (!["A", "AAAA", "CNAME"].includes(record.type)) {
      throw new Error(
        `CLOUDFLARE_DNS_RECORDS_JSON[${index}].type must be A, AAAA, or CNAME`,
      );
    }
    return {
      id: record.id,
      name: record.name,
      type: record.type,
      legacyContent: record.legacyContent,
      newContent: record.newContent,
      proxied: record.proxied !== false,
    };
  });
}

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function requiredTarget(value) {
  if (value !== "new" && value !== "legacy") {
    usage();
    throw new Error('target must be "new" or "legacy"');
  }
  return value;
}

function formatTtl(ttl) {
  return ttl === 1 ? "Auto" : `${ttl}s`;
}

function usage() {
  console.error(`Usage:
  pnpm dns:cutover show
  pnpm dns:cutover verify <new|legacy>
  pnpm dns:cutover apply <new|legacy> [--dry-run]`);
}
