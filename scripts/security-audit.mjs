import { readFile, readdir } from 'node:fs/promises'

const backendSrc = new URL('../backend/src/', import.meta.url)

await assertControllerBodiesUseZod()
await assertDockerImagesPinned()
console.log('Security audit passed.')

async function assertControllerBodiesUseZod() {
  const files = await walk(backendSrc)
  const failures = []
  for (const file of files.filter((url) => url.pathname.endsWith('.controller.ts'))) {
    const lines = (await readFile(file, 'utf8')).split(/\r?\n/)
    lines.forEach((line, index) => {
      if (/^\s*@Body\(/.test(line) && !line.includes('new ZodValidationPipe')) {
        failures.push(`${file.pathname}:${index + 1}: ${line.trim()}`)
      }
    })
  }
  if (failures.length) {
    throw new Error(`Controller bodies without ZodValidationPipe:\n${failures.join('\n')}`)
  }
}

async function assertDockerImagesPinned() {
  const lock = JSON.parse(await readFile(new URL('../infrastructure/docker-images.lock.json', import.meta.url), 'utf8'))
  const sourceFiles = [
    'backend/Dockerfile',
    'ai-service/Dockerfile',
    'infrastructure/docker-compose.yml',
    'infrastructure/docker-compose.test.yml',
    '.github/workflows/ci.yml',
  ]
  const contents = await Promise.all(
    sourceFiles.map(async (file) => ({
      file,
      text: await readFile(new URL(`../${file}`, import.meta.url), 'utf8'),
    })),
  )
  const all = contents.map(({ text }) => text).join('\n')
  for (const image of lock.images) {
    if (!all.includes(image.reference)) {
      throw new Error(`Pinned image missing from source files: ${image.reference}`)
    }
  }
  for (const { file, text } of contents) {
    for (const match of text.matchAll(/^\s*(?:FROM|image:)\s+([^\s]+)/gm)) {
      const ref = match[1]
      if (!ref || ref.startsWith('${') || (!ref.includes(':') && !ref.includes('/'))) continue
      if (!ref.includes('@sha256:')) throw new Error(`${file}: unpinned image reference ${ref}`)
    }
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const out = []
  for (const entry of entries) {
    const url = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, dir)
    if (entry.isDirectory()) out.push(...(await walk(url)))
    else out.push(url)
  }
  return out
}
