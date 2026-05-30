import { ImageResponse } from 'next/og'

/**
 * Dynamic OpenGraph image (1200×630). Pages pass `?title=` from their
 * metadata; everything else is brand chrome. Uses system fonts only so it
 * never reaches the network at build or request time.
 */
export function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const title = (searchParams.get('title') ?? 'AI teaching assistant for Uzbek educators').slice(0, 140)

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '72px',
              height: '72px',
              borderRadius: '18px',
              background: '#2563eb',
            }}
          >
            <svg width="44" height="44" viewBox="0 0 28 28" fill="none">
              <path d="M8 9.2c0 0 2.2-1.1 6 1v9.6c-3.8-2.1-6-1-6-1V9.2Z" fill="#ffffff" fillOpacity="0.85" />
              <path d="M20 9.2c0 0-2.2-1.1-6 1v9.6c3.8-2.1 6-1 6-1V9.2Z" fill="#ffffff" />
            </svg>
          </div>
          <span style={{ fontSize: '34px', fontWeight: 600 }}>Ustoz Yordamchisi</span>
        </div>

        <div
          style={{
            display: 'flex',
            fontSize: '64px',
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: '-0.02em',
            maxWidth: '960px',
          }}
        >
          {title}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', color: '#93c5fd', fontSize: '28px' }}>
          <span style={{ display: 'flex', width: '14px', height: '14px', borderRadius: '999px', background: '#3b82f6' }} />
          ustozyordamchisi.uz
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  )
}
