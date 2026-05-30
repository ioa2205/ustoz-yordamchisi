import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const messagesDir = path.join(root, 'messages')
const locales = ['ru', 'uz']

function flatten(value, prefix = '') {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) =>
      flatten(child, prefix ? `${prefix}.${key}` : key),
    )
  }
  return [prefix]
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}

let hasError = false
const namespaces = (await readdir(path.join(messagesDir, 'en')))
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.replace(/\.json$/, ''))

for (const namespace of namespaces) {
  const en = flatten(await readJson(path.join(messagesDir, 'en', `${namespace}.json`)))
  for (const locale of locales) {
    const target = flatten(await readJson(path.join(messagesDir, locale, `${namespace}.json`)))
    const targetSet = new Set(target)
    const missing = en.filter((key) => !targetSet.has(key))
    if (missing.length) {
      hasError = true
      console.error(`[${locale}/${namespace}] missing: ${missing.join(', ')}`)
    }
    const stale = target.filter((key) => !en.includes(key))
    if (stale.length) {
      console.warn(`[${locale}/${namespace}] stale: ${stale.join(', ')}`)
    }
  }
}

if (hasError) process.exit(1)
console.log('i18n: all locale keys are present.')
