import { isIP } from 'node:net'

const PRIVATE_IPV4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
]

export function assertSafeOutboundUrl(raw: string, allowedHosts: readonly string[]): URL {
  const url = new URL(raw)
  if (url.protocol !== 'https:') throw new Error('Outbound URL must use HTTPS')
  const hostname = url.hostname.toLowerCase()
  if (!allowedHosts.map((host) => host.toLowerCase()).includes(hostname)) {
    throw new Error('Outbound URL host is not allowlisted')
  }
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
    throw new Error('Outbound URL must not target localhost')
  }
  if (isPrivateIp(hostname)) throw new Error('Outbound URL must not target a private address')
  return url
}

function isPrivateIp(hostname: string): boolean {
  const ipVersion = isIP(hostname)
  if (ipVersion === 4) return PRIVATE_IPV4.some((pattern) => pattern.test(hostname))
  if (ipVersion === 6) {
    const normalized = hostname.toLowerCase()
    return normalized === '::1' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:')
  }
  return false
}
