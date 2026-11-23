'use client'

import '@/styles/desk-classes.css'
import { useState } from 'react'
import { ClassesContent, type ClassesShelf } from '@/surfaces/classes/ClassesContent'
import {
  PREVIEW_ARCHIVED_COVERS,
  PREVIEW_CLASS_COVERS,
  type ClassesPreviewState,
} from '@/surfaces/classes/fixtures'
import { ClassDialog } from '@/surfaces/classes/parts/ClassDialog'

export function ClassesPreview({ state }: { state: ClassesPreviewState }) {
  const [shelf, setShelf] = useState<ClassesShelf>(
    state === 'archived' ? 'archived' : 'active',
  )
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const baseItems =
    state === 'empty'
      ? []
      : shelf === 'archived'
        ? PREVIEW_ARCHIVED_COVERS
        : PREVIEW_CLASS_COVERS

  const filtered = search.trim()
    ? baseItems.filter((item) => {
        const q = search.trim().toLowerCase()
        return (
          item.classroom.name.toLowerCase().includes(q) ||
          (item.classroom.subject ?? '').toLowerCase().includes(q)
        )
      })
    : baseItems

  return (
    <>
      <ClassesContent
        shelf={shelf}
        onShelfChange={setShelf}
        search={search}
        onSearchChange={setSearch}
        status="ready"
        items={filtered}
        activeCount={state === 'empty' ? 0 : PREVIEW_CLASS_COVERS.length}
        archivedCount={state === 'empty' ? 0 : PREVIEW_ARCHIVED_COVERS.length}
        hasMore={false}
        loadingMore={false}
        onLoadMore={() => {}}
        onRetry={() => {}}
        onOpenCreate={() => setCreateOpen(true)}
      />
      <ClassDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
