import { afterEach, describe, expect, it } from 'vitest'
import { buildContentSecurityPolicy, securityHeaderName } from '@/lib/security'

const originalNodeEnv = process.env.NODE_ENV
const originalReportOnly = process.env.CSP_REPORT_ONLY

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv
  if (originalReportOnly === undefined) delete process.env.CSP_REPORT_ONLY
  else process.env.CSP_REPORT_ONLY = originalReportOnly
})

describe('frontend CSP', () => {
  it('binds scripts to a request nonce and blocks framing and objects', () => {
    process.env.NODE_ENV = 'production'
    const csp = buildContentSecurityPolicy('test-nonce')
    expect(csp).toContain("script-src 'self' 'nonce-test-nonce' 'strict-dynamic'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain('upgrade-insecure-requests')
  })

  it('switches to report-only during staged rollout', () => {
    process.env.CSP_REPORT_ONLY = 'true'
    expect(securityHeaderName()).toBe('Content-Security-Policy-Report-Only')
    process.env.CSP_REPORT_ONLY = 'false'
    expect(securityHeaderName()).toBe('Content-Security-Policy')
  })
})
