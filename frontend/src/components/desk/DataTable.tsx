import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

export interface DataTableColumn<T> {
  key: string
  header: ReactNode
  align?: 'left' | 'right' | 'center' | undefined
  render: (row: T) => ReactNode
  className?: string | undefined
}

/** Zebra-striped table with sticky header, zero lines, and a keyboard-focusable scroll region. */
export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  regionLabel,
  caption,
  className,
}: {
  rows: T[]
  columns: Array<DataTableColumn<T>>
  getRowKey: (row: T, index: number) => string
  regionLabel: string
  caption?: string | undefined
  className?: string | undefined
}) {
  return (
    <div className={cx('yd-table-wrap', className)} role="region" aria-label={regionLabel} tabIndex={0}>
      <table className="yd-table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={col.className}
                style={col.align ? { textAlign: col.align } : undefined}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={getRowKey(row, rowIndex)}>
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={col.className}
                  style={col.align ? { textAlign: col.align } : undefined}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
