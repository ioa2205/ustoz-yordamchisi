import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(import.meta.url)

interface GoogleLoaderArgs {
  functionName: string
  data: Array<Record<string, unknown>>
  emitFontFile: (
    content: Buffer,
    ext: string,
    preload: boolean,
    isUsingSizeAdjust: boolean,
  ) => string
  isDev: boolean
  isServer: boolean
}

const nextFontGoogleFontLoader = require(
  'next/dist/compiled/@next/font/dist/google/loader.js',
).default as (args: GoogleLoaderArgs) => Promise<{ css: string }>

describe('next/font/google loader extensionless URL patch', () => {
  const originalEnv = process.env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES
  let tempDir: string | null = null

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES
    } else {
      process.env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES = originalEnv
    }
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true })
      tempDir = null
    }
  })

  it('handles extensionless Google Fonts URLs, query-string URLs, and magic-byte detection', async () => {
    tempDir = mkdtempSync(path.join(tmpdir(), 'next-font-patch-'))
    const mockFile = path.join(tempDir, 'mock-fonts.json')
    const cssUrl = 'https://fonts.googleapis.com/css2?family=Onest:wght@400&display=swap'

    const extensionlessUrl = 'https://fonts.gstatic.com/l/font?kit=abc123&skey=def456&v=v11'
    const standardWoff2Url = 'https://fonts.gstatic.com/s/onest/v11/standard.woff2'
    const queryTtfUrl = 'https://fonts.gstatic.com/s/onest/v11/legacy.ttf?v=1'
    const otfMagicUrl = 'OTTO-extensionless-mock'

    const mockCss = [
      '/* latin */',
      `@font-face { font-family: 'Onest'; src: url(${extensionlessUrl}) format('woff2'); }`,
      `@font-face { font-family: 'Onest'; src: url(${standardWoff2Url}) format('woff2'); }`,
      `@font-face { font-family: 'Onest'; src: url(${queryTtfUrl}) format('truetype'); }`,
      `@font-face { font-family: 'Onest'; src: url(${otfMagicUrl}) format('opentype'); }`,
    ].join('\n')

    writeFileSync(mockFile, JSON.stringify({ [cssUrl]: mockCss }), 'utf8')
    process.env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES = mockFile

    const emittedExts: string[] = []
    const emitFontFile = vi.fn(
      (_content: Buffer, ext: string, _preload: boolean, _isUsingSizeAdjust: boolean) => {
        emittedExts.push(ext)
        return `/_next/static/media/mock-${emittedExts.length}.${ext}`
      },
    )

    const result = await nextFontGoogleFontLoader({
      functionName: 'Onest',
      data: [{ weight: ['400'], subsets: ['latin'], display: 'swap' }],
      emitFontFile,
      isDev: false,
      isServer: false,
    })

    expect(emittedExts).toEqual(['woff2', 'woff2', 'ttf', 'otf'])
    expect(result.css).toContain('/_next/static/media/mock-1.woff2')
    expect(result.css).toContain('/_next/static/media/mock-2.woff2')
    expect(result.css).toContain('/_next/static/media/mock-3.ttf')
    expect(result.css).toContain('/_next/static/media/mock-4.otf')
    expect(result.css).not.toContain(extensionlessUrl)
  })
})
