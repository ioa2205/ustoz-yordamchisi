'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Bookmark, Check, Plus } from 'lucide-react'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Label,
  toast,
} from '@app/ui'
import { qk } from '@/lib/query/keys'
import { adminApi } from '../api/client'
import { useSavedViews } from '../hooks'

interface SavedViewsMenuProps {
  kind: string
  currentFilter: Record<string, unknown>
  onLoad: (filter: Record<string, unknown>) => void
}

/**
 * Shared saved-views dropdown for filterable admin lists (users, audit, …).
 * Lists views for `kind`, loads one into the caller's filter state, and saves
 * the current filter as a new (optionally shared) view.
 */
export function SavedViewsMenu({ kind, currentFilter, onLoad }: SavedViewsMenuProps) {
  const t = useTranslations('admin')
  const qc = useQueryClient()
  const views = useSavedViews(kind)
  const [saveOpen, setSaveOpen] = useState(false)
  const [name, setName] = useState('')
  const [shared, setShared] = useState(false)

  const create = useMutation({
    mutationFn: () =>
      adminApi.savedViews.create({ kind, name: name.trim(), filterJson: currentFilter, isShared: shared }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.admin.savedViews(kind) })
      toast.success(t('savedViews.saved'))
      setSaveOpen(false)
      setName('')
      setShared(false)
    },
  })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <Bookmark className="mr-2 size-4" />
            {t('savedViews.label')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel>{t('savedViews.label')}</DropdownMenuLabel>
          {(views.data ?? []).length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">{t('savedViews.empty')}</p>
          ) : (
            (views.data ?? []).map((v) => (
              <DropdownMenuItem
                key={v.id}
                onSelect={() => onLoad((v.filterJson ?? {}) as Record<string, unknown>)}
              >
                <Check className="mr-2 size-3.5 opacity-0" />
                <span className="truncate">{v.name}</span>
                {v.isShared && (
                  <span className="ml-auto text-[10px] text-muted-foreground">
                    {t('savedViews.shared')}
                  </span>
                )}
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setSaveOpen(true)}>
            <Plus className="mr-2 size-4" />
            {t('savedViews.saveCurrent')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('savedViews.saveTitle')}</DialogTitle>
            <DialogDescription>{t('savedViews.saveDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="saved-view-name">{t('savedViews.name')}</Label>
              <Input
                id="saved-view-name"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={shared} onCheckedChange={(v) => setShared(v === true)} />
              {t('savedViews.shareToggle')}
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button
              onClick={() => create.mutate()}
              disabled={name.trim().length === 0 || create.isPending}
            >
              {t('savedViews.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
