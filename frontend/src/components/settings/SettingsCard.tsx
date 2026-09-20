import { useId, type ReactNode } from 'react'
import { cx } from '@/components/ua/cx'

/**
 * One sheet of settings: a title, one grey line, then its fields or rows.
 * `index` staggers the entrance when a section shows several.
 */
export function SettingsCard({
  title,
  sub,
  actions,
  index = 0,
  className,
  children,
}: {
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  index?: number
  className?: string | undefined
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      className={cx('ua-card ua-in', className)}
      style={{ ['--i' as string]: index }}
      aria-labelledby={id}
    >
      <div className="ua-card-head">
        <div>
          <h2 id={id} className="ua-card-title">
            {title}
          </h2>
          {sub ? <p className="ua-card-sub">{sub}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}
