'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@app/ui'

const MIN_REASON = 10

interface ReasonRequiredActionProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Short human description of what will happen. */
  description?: string
  /** The target being acted on, e.g. an email — shown emphasized. */
  target?: string
  confirmLabel: string
  /** Pass the typed reason to the backend mutation. Throw to keep dialog open. */
  onConfirm: (reason: string) => Promise<void> | void
  /** Visual weight. Destructive paints the confirm button red. */
  variant?: 'default' | 'destructive'
  /** Require the "I understand this is audit-logged" checkbox. Default true. */
  requireAck?: boolean
}

/**
 * Centralized reason-required confirmation used by every audited admin action
 * (suspend, force-logout, schedule-delete, …). Replaces native confirm(): a
 * focus-trapped modal with a ≥10-char reason and an explicit "logged" ack. The
 * primary button stays disabled until both pass.
 */
export function ReasonRequiredAction({
  open,
  onOpenChange,
  title,
  description,
  target,
  confirmLabel,
  onConfirm,
  variant = 'destructive',
  requireAck = true,
}: ReasonRequiredActionProps) {
  const t = useTranslations('admin')
  const [reason, setReason] = useState('')
  const [ack, setAck] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!open) {
      setReason('')
      setAck(false)
      setPending(false)
    }
  }, [open])

  const reasonOk = reason.trim().length >= MIN_REASON
  const canSubmit = reasonOk && (!requireAck || ack) && !pending

  async function handleConfirm() {
    if (!canSubmit) return
    setPending(true)
    try {
      await onConfirm(reason.trim())
      onOpenChange(false)
    } catch {
      // Mutation surfaced its own toast; keep the dialog open to retry.
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (pending ? null : onOpenChange(o))}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {(description || target) && (
            <DialogDescription>
              {description}{' '}
              {target && <span className="font-medium text-foreground">{target}</span>}
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="reason-required">{t('actions.reasonLabel')}</Label>
            <Textarea
              id="reason-required"
              autoFocus
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('actions.reasonPlaceholder')}
              aria-invalid={reason.length > 0 && !reasonOk}
            />
            <p className="text-xs text-muted-foreground">
              {t('actions.reasonHint', { min: MIN_REASON })}
            </p>
          </div>

          {requireAck && (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={ack}
                onCheckedChange={(v) => setAck(v === true)}
                aria-label={t('actions.ackLabel')}
              />
              <span>{t('actions.ackLabel')}</span>
            </label>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {t('actions.cancel')}
          </Button>
          <Button
            variant={variant === 'destructive' ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={!canSubmit}
          >
            {pending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
