'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { EyeOff, Eye, ShieldCheck, Trash2 } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from '@app/ui'
import { Can } from '../auth/Can'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { adminApi } from '../api/client'
import { useContentAiFlags, useContentReports } from '../hooks'
import { Reveal } from '@/lib/motion'
import { AdminPageHeader } from '../components/AdminPageHeader'

export function ContentPageClient() {
  const t = useTranslations('admin')
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Reveal>
        <AdminPageHeader eyebrow={t('navGroups.product')} title={t('nav.content')} />
      </Reveal>
      <Tabs defaultValue="reports">
        <TabsList>
          <TabsTrigger value="reports">{t('content.reportsTab')}</TabsTrigger>
          <TabsTrigger value="ai-flags">{t('content.aiFlagsTab')}</TabsTrigger>
        </TabsList>
        <TabsContent value="reports">
          <ReportsList kind="reports" />
        </TabsContent>
        <TabsContent value="ai-flags">
          <ReportsList kind="ai-flags" />
        </TabsContent>
      </Tabs>

      <Can permission="content:moderate">
        <ModeratePostPanel />
      </Can>
    </div>
  )
}

function ReportsList({ kind }: { kind: 'reports' | 'ai-flags' }) {
  const t = useTranslations('admin')
  const reports = useContentReports()
  const aiFlags = useContentAiFlags()
  const query = kind === 'reports' ? reports : aiFlags

  if (query.isLoading) return <Skeleton className="mt-4 h-40 w-full rounded-xl" />

  const items = query.data?.data ?? []
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShieldCheck className="size-5" aria-hidden />}
        title={t('content.empty')}
        description={query.data?.note ?? undefined}
        className="mt-4"
      />
    )
  }
  return (
    <Card className="mt-4">
      <CardContent className="py-10 text-center">
        <p className="text-sm">{t('content.count', { n: items.length })}</p>
      </CardContent>
    </Card>
  )
}

type Action = 'hide' | 'unhide' | 'delete'

function ModeratePostPanel() {
  const t = useTranslations('admin')
  const [postId, setPostId] = useState('')
  const [action, setAction] = useState<Action | null>(null)

  const moderate = useMutation({
    mutationFn: ({ id, act }: { id: string; act: Action }) =>
      act === 'hide'
        ? adminApi.content.hidePost(id)
        : act === 'unhide'
          ? adminApi.content.unhidePost(id)
          : adminApi.content.deletePost(id),
    onSuccess: (post) => {
      toast.success(t('content.moderated', { status: post.status }))
      setPostId('')
    },
  })

  const labels: Record<Action, string> = {
    hide: t('content.hide'),
    unhide: t('content.unhide'),
    delete: t('content.delete'),
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t('content.moderatePost')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Label htmlFor="moderate-post-id">{t('content.postId')}</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="moderate-post-id"
            value={postId}
            onChange={(e) => setPostId(e.target.value)}
            className="min-w-48 flex-1"
          />
          <Button variant="outline" disabled={!postId.trim()} onClick={() => setAction('hide')}>
            <EyeOff className="mr-2 size-4" />
            {t('content.hide')}
          </Button>
          <Button variant="outline" disabled={!postId.trim()} onClick={() => setAction('unhide')}>
            <Eye className="mr-2 size-4" />
            {t('content.unhide')}
          </Button>
          <Button variant="destructive" disabled={!postId.trim()} onClick={() => setAction('delete')}>
            <Trash2 className="mr-2 size-4" />
            {t('content.delete')}
          </Button>
        </div>
      </CardContent>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => !o && setAction(null)}
        title={action ? labels[action] : ''}
        description={t('content.confirmModerate', { id: postId })}
        confirmLabel={action ? labels[action] : ''}
        variant={action === 'delete' ? 'destructive' : 'default'}
        onConfirm={async () => {
          if (action) await moderate.mutateAsync({ id: postId.trim(), act: action })
        }}
      />
    </Card>
  )
}
