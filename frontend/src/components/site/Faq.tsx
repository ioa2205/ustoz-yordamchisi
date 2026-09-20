'use client'

import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'

export type FaqEntry = { q: string; a: string }

/**
 * Disclosure list. Built on buttons + `aria-expanded`/`aria-controls` rather
 * than `<details>`, because the smooth open relies on animating
 * `grid-template-rows: 0fr → 1fr`, and a closed `<details>` has no box to
 * animate. The panel stays in the DOM and is hidden with `visibility`, so it is
 * correctly skipped by assistive tech and by find-in-page.
 *
 * The collapsed panel is taken out of the a11y tree and out of tab order with
 * `visibility: hidden`, applied on a delay in CSS so the closing animation is
 * still visible. The first question opens by default: an accordion that is
 * entirely closed reads as an empty page.
 */
export function Faq({
  items,
  defaultOpen = 0,
}: {
  items: FaqEntry[]
  defaultOpen?: number | undefined
}) {
  const [open, setOpen] = useState<number | null>(defaultOpen)
  const base = useId()

  return (
    <div className="uy-faq">
      {items.map((item, index) => {
        const expanded = open === index
        const panelId = `${base}-panel-${index}`
        const buttonId = `${base}-button-${index}`
        return (
          <div className="uy-faq-item" key={item.q}>
            <h3>
              <button
                type="button"
                id={buttonId}
                className="uy-faq-q"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : index)}
              >
                {item.q}
                <ChevronDown size={19} aria-hidden="true" />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className="uy-faq-a"
              data-open={expanded}
            >
              <div>
                <p>{item.a}</p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
