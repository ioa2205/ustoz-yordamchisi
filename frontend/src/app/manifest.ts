import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ustoz Yordamchisi',
    short_name: 'Ustoz',
    description: 'Lesson plans, teaching materials and class records in one place.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fff9ef',
    theme_color: '#0a1a30',
    icons: [
      { src: '/icon-192.png?v=2', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon.svg?v=2', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  }
}
