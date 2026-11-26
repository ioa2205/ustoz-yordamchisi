'use client'

import { Button } from './Button'
import { Dialog } from './Dialog'
import type { ConfirmOptions } from './ConfirmProvider'

export function ConfirmDialog({
  request,
  onSettle,
}: {
  request: ConfirmOptions
  onSettle: (value: boolean) => void
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onSettle(false)
      }}
      size="sm"
      title={request.title}
      description={request.body}
      closeLabel={request.closeLabel ?? request.cancelLabel}
      footer={
        <>
          <Button tone="quiet" onClick={() => onSettle(false)}>
            {request.cancelLabel}
          </Button>
          <Button
            tone={request.tone === 'primary' ? 'primary' : 'danger-solid'}
            onClick={() => onSettle(true)}
          >
            {request.confirmLabel}
          </Button>
        </>
      }
    />
  )
}
