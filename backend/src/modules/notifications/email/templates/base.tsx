import React from 'react'

export interface EmailTemplateProps {
  preview: string
  title: string
  body: string
  cta?: string | undefined
  url?: string | undefined
}

export function BaseEmail({ preview, title, body, cta, url }: EmailTemplateProps) {
  return (
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title}</title>
      </head>
      <body style={{ margin: 0, padding: 0, backgroundColor: '#f6f7f9', fontFamily: 'Arial, sans-serif' }}>
        <div style={{ display: 'none', overflow: 'hidden', lineHeight: '1px', opacity: 0 }}>{preview}</div>
        <main style={{ maxWidth: 560, margin: '0 auto', padding: '32px 20px' }}>
          <section style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 28 }}>
            <p style={{ margin: '0 0 18px', color: '#2563eb', fontWeight: 700 }}>Ustoz Yordamchisi</p>
            <h1 style={{ margin: '0 0 16px', color: '#111827', fontSize: 24, lineHeight: '32px' }}>{title}</h1>
            <p style={{ margin: '0 0 24px', color: '#374151', fontSize: 16, lineHeight: '24px' }}>{body}</p>
            {cta && url ? (
              <a
                href={url}
                style={{
                  display: 'inline-block',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  padding: '12px 18px',
                  borderRadius: 6,
                  textDecoration: 'none',
                  fontWeight: 700,
                }}
              >
                {cta}
              </a>
            ) : null}
          </section>
        </main>
      </body>
    </html>
  )
}
