'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from '@app/ui'
import { usePermissionMutations } from '../hooks'
import { PERMISSION_KEYS } from '../api/types'

const EXPIRES_HOURS = [1, 6, 12, 24] as const

export function NewGrantDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('admin')
  const { createGrant } = usePermissionMutations()
  const [granteeId, setGranteeId] = useState('')
  const [permissionKey, setPermissionKey] = useState<string>(PERMISSION_KEYS[0])
  const [hours, setHours] = useState<number>(1)
  const [reason, setReason] = useState('')

  const canSubmit = granteeId.trim() && reason.trim().length >= 10 && !createGrant.isPending

  const submit = () => {
    const expiresAt = new Date(Date.now() + hours * 3_600_000).toISOString()
    createGrant.mutate(
      { granteeId: granteeId.trim(), permissionKey, expiresAt, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t('permissionsPage.grantCreated'))
          onOpenChange(false)
          setGranteeId('')
          setReason('')
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('permissionsPage.newGrant')}</DialogTitle>
          <DialogDescription>{t('permissionsPage.newGrantDescription')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="grant-grantee">{t('permissionsPage.grantee')}</Label>
            <Input
              id="grant-grantee"
              value={granteeId}
              onChange={(e) => setGranteeId(e.target.value)}
              placeholder={t('permissionsPage.granteePlaceholder')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('permissionsPage.permission')}</Label>
            <Select value={permissionKey} onValueChange={setPermissionKey}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERMISSION_KEYS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {k}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t('permissionsPage.expiresIn')}</Label>
            <Select value={String(hours)} onValueChange={(v) => setHours(Number(v))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPIRES_HOURS.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {t('permissionsPage.hours', { h })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="grant-reason">{t('actions.reasonLabel')}</Label>
            <Textarea
              id="grant-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('actions.cancel')}
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {t('permissionsPage.createGrant')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
