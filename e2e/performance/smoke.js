// k6 load smoke test (Phase 19).
//
//   k6 run e2e/performance/smoke.js
//   k6 run -e VUS=50 -e DURATION=1m -e API_URL=http://localhost:3001 e2e/performance/smoke.js
//
// Hits /api/v1/health, /auth/login and /lessons with 50 VUs for 1 minute and
// asserts p95 < 500 ms for health + login (Phase 19 success criterion).
//
// NOTE: run the backend with NODE_ENV=test (or the throttler will 429 the
// hammering login). With 50 VUs the argon2 password verify is the dominant
// cost on /login — if p95 trips, that is a real signal to tune argon2 params or
// add a verify cache, not a flaky test.
import http from 'k6/http'
import { check, sleep, group } from 'k6'
import { Trend } from 'k6/metrics'

const API = __ENV.API_URL || 'http://localhost:3001'
const EMAIL = __ENV.E2E_EMAIL || 'teacher@ustoz.test'
const PASSWORD = __ENV.E2E_PASSWORD || 'Password123!'

const healthDuration = new Trend('health_duration', true)
const loginDuration = new Trend('login_duration', true)
const lessonsDuration = new Trend('lessons_duration', true)

export const options = {
  scenarios: {
    smoke: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS || 50),
      duration: __ENV.DURATION || '1m',
    },
  },
  thresholds: {
    health_duration: ['p(95)<500'],
    login_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
}

export default function () {
  group('health', () => {
    const res = http.get(`${API}/api/v1/health`)
    healthDuration.add(res.timings.duration)
    check(res, { 'health 200': (r) => r.status === 200 })
  })

  let token
  group('login', () => {
    const res = http.post(
      `${API}/api/v1/auth/login`,
      JSON.stringify({ email: EMAIL, password: PASSWORD }),
      { headers: { 'Content-Type': 'application/json' } },
    )
    loginDuration.add(res.timings.duration)
    check(res, { 'login 200/201': (r) => r.status === 200 || r.status === 201 })
    try {
      token = res.json('accessToken')
    } catch {
      token = undefined
    }
  })

  group('lessons', () => {
    const params = token ? { headers: { Authorization: `Bearer ${token}` } } : {}
    const res = http.get(`${API}/api/v1/lessons`, params)
    lessonsDuration.add(res.timings.duration)
    // 401 is acceptable if login was throttled this iteration; we just want the
    // route + gateway to stay responsive under load.
    check(res, { 'lessons reachable': (r) => r.status === 200 || r.status === 401 })
  })

  sleep(1)
}
