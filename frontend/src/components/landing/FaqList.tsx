import { Icon } from './kit'

/** Questions as native disclosures; the first one starts open. */
export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="lp-faq">
      {items.map((item, i) => (
        <details key={item.q} open={i === 0}>
          <summary>
            {item.q}
            <span className="lp-pm" aria-hidden="true">
              <Icon name="plus" />
            </span>
          </summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  )
}
