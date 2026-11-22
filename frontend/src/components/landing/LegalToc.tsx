'use client'

import { useEffect, useState } from 'react'

/**
 * "On this page" for the legal documents. Marks the section being read with
 * `aria-current`; without JS it is a plain list of anchor links.
 */
export function LegalToc({ label, items }: { label: string; items: { id: string; title: string }[] }) {
  const [current, setCurrent] = useState<string | null>(null)

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const nodes = items
      .map((item) => document.getElementById(item.id))
      .filter((node): node is HTMLElement => node !== null)
    const seen = new Map<string, boolean>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting)
        const first = items.find((item) => seen.get(item.id))
        if (first) setCurrent(first.id)
      },
      { rootMargin: '-96px 0px -55% 0px' },
    )
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [items])

  return (
    <nav className="lp-toc" aria-label={label}>
      <p className="lp-toc-h">{label}</p>
      <ol>
        {items.map((item, i) => (
          <li key={item.id}>
            <a href={`#${item.id}`} aria-current={current === item.id ? 'location' : undefined}>
              <span className="lp-num">{String(i + 1).padStart(2, '0')}</span>
              {item.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
