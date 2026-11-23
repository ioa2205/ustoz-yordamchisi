// Explicitly invoked production smoke test. Creates ONLY one labelled test user;
// stores test credentials in a gitignored local file and never prints tokens.
import { randomBytes, randomUUID } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const backend = 'https://backend-production-6eb0.up.railway.app/api/v1'
const frontend = 'https://www.ustoz-yordamchisi.uz'
const stateFile = new URL('../.dev-logs/railway-idle-verification.json', import.meta.url)
const mode = process.argv[2]
const report = (result) => console.log(JSON.stringify({ at: new Date().toISOString(), ...result }))

function cookieHeader(jar) {
  return Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ')
}
function saveCookies(response, jar) {
  for (const line of response.headers.getSetCookie()) {
    const part = line.split(';')[0]
    const split = part.indexOf('=')
    const name = part.slice(0, split)
    const value = part.slice(split + 1)
    if (/max-age=0(?:;|$)/i.test(line)) delete jar[name]
    else jar[name] = value
  }
}

async function request(url, init = {}, jar) {
  const started = performance.now()
  const response = await fetch(url, {
    ...init,
    headers: { ...init.headers, ...(jar ? { cookie: cookieHeader(jar) } : {}) },
    redirect: 'manual',
    signal: AbortSignal.timeout(60_000),
  })
  if (jar) saveCookies(response, jar)
  const text = await response.text()
  let data
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  return { response, data, durationMs: Math.round(performance.now() - started) }
}

if (mode === 'create') {
  try {
    await readFile(stateFile)
    throw new Error('Verification state already exists; refuse to create another user')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const state = {
    email: `railway-idle-check+${randomUUID()}@test.local`,
    password: `IdleCheck!9${randomBytes(24).toString('base64url')}`,
    backendCookies: {},
    frontendCookies: {},
  }
  const registered = await request(
    `${backend}/auth/register`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: state.email,
        password: state.password,
        fullName: 'Railway Idle Verification',
      }),
    },
    state.backendCookies,
  )
  if (registered.response.status !== 201)
    throw new Error(`Test registration failed: ${registered.response.status}`)
  state.userId = registered.data.user.id
  state.accessToken = registered.data.accessToken
  state.refreshToken = registered.data.refreshToken
  state.createdAt = new Date().toISOString()
  await mkdir(new URL('../.dev-logs/', import.meta.url), { recursive: true })
  await writeFile(stateFile, JSON.stringify(state), { mode: 0o600 })

  const csrf = await request(`${frontend}/api/auth/csrf`, {}, state.frontendCookies)
  if (!csrf.data?.csrfToken) throw new Error(`Frontend CSRF unavailable: ${csrf.response.status}`)
  const login = await request(
    `${frontend}/api/auth/callback/credentials`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'X-Auth-Return-Redirect': '1',
      },
      body: new URLSearchParams({
        email: state.email,
        password: state.password,
        csrfToken: csrf.data.csrfToken,
        callbackUrl: `${frontend}/dashboard`,
      }),
    },
    state.frontendCookies,
  )
  await writeFile(stateFile, JSON.stringify(state), { mode: 0o600 })
  if (!Object.keys(state.frontendCookies).some((name) => name.includes('session-token'))) {
    throw new Error(`Frontend login did not create a session: ${login.response.status}`)
  }
  report({
    mode,
    createdTestUser: true,
    registration: registered.response.status,
    frontendLogin: login.response.status,
    savedAuthJsSession: true,
  })
} else if (mode === 'return') {
  const state = JSON.parse(await readFile(stateFile, 'utf8'))
  // This is the first request of a returning, already signed-in user. A refresh
  // failure is reported, never papered over with a second credentials login.
  const session = await request(`${frontend}/api/auth/session`, {}, state.frontendCookies)
  await writeFile(stateFile, JSON.stringify(state), { mode: 0o600 })
  const valid =
    session.response.status === 200 &&
    session.data?.user?.id === state.userId &&
    session.data?.accessToken &&
    !session.data?.error
  report({
    mode,
    savedSessionStatus: session.response.status,
    savedSessionValid: Boolean(valid),
    error: session.data?.error ?? null,
    durationMs: session.durationMs,
  })
  if (!valid) process.exitCode = 1
  else {
    state.accessToken = session.data.accessToken
    const me = await request(`${backend}/users/me`, {
      headers: { authorization: `Bearer ${state.accessToken}` },
    })
    const config = await request(`${backend}/runtime/config`)
    await writeFile(stateFile, JSON.stringify(state), { mode: 0o600 })
    report({
      existingBearerStatus: me.response.status,
      bearerMatchesTestUser: me.data?.id === state.userId || me.data?.user?.id === state.userId,
      bearerDurationMs: me.durationMs,
      runtime: config.data,
    })
    if (me.response.status !== 200) process.exitCode = 1
  }
} else if (mode === 'ready') {
  const result = await request(`${backend}/health/ready`)
  report({
    mode,
    status: result.response.status,
    durationMs: result.durationMs,
    checks: result.data?.checks,
  })
  if (result.response.status !== 200) process.exitCode = 1
} else {
  throw new Error(
    'Choose create, return, or ready. Cleanup is scoped separately to the labelled test user.',
  )
}
