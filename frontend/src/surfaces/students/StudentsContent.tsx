'use client'

import { Plus, SearchX, Upload, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Card,
  Empty,
  LoadingRows,
  Problem,
  SearchBox,
  Select,
} from '@/components/desk'
import type { WidgetStatus } from '@/components/dashboard/model'
import type { EnrichedStudent, StudentSort } from './students-model'
import { StudentDrawer, type StudentDrawerData } from './parts/StudentDrawer'
import { StudentRow } from './parts/StudentRow'

export interface StudentsContentProps {
  classroomId: string
  search: string
  onSearchChange: (value: string) => void
  sort: StudentSort
  onSortChange: (sort: StudentSort) => void
  status: WidgetStatus
  rows: EnrichedStudent[]
  hasMore: boolean
  loadingMore: boolean
  onLoadMore: () => void
  onRetry: () => void
  onOpenAdd: () => void
  onOpenBulk: () => void
  onRemoveStudent: (item: EnrichedStudent) => void
  selectedStudentId: string | null
  onSelectStudent: (studentId: string | null) => void
  drawerData: StudentDrawerData | null
  isPhone: boolean
  addingNote: boolean
  onAddNote: (body: string) => Promise<void> | void
}

export function StudentsContent({
  classroomId,
  search,
  onSearchChange,
  sort,
  onSortChange,
  status,
  rows,
  hasMore,
  loadingMore,
  onLoadMore,
  onRetry,
  onOpenAdd,
  onOpenBulk,
  onRemoveStudent,
  selectedStudentId,
  onSelectStudent,
  drawerData,
  isPhone,
  addingNote,
  onAddNote,
}: StudentsContentProps) {
  const t = useTranslations('app')
  const trimmedSearch = search.trim()

  let body
  if (status === 'loading') {
    body = (
      <Card>
        <LoadingRows rows={5} label={t('common.loading')} />
      </Card>
    )
  } else if (status === 'error') {
    body = (
      <Card>
        <Problem
          title={t('students.errorTitle')}
          retryLabel={t('common.retry')}
          onRetry={onRetry}
        />
      </Card>
    )
  } else if (rows.length === 0) {
    if (trimmedSearch) {
      body = (
        <Card>
          <Empty
            icon={<SearchX size={22} strokeWidth={1.75} />}
            title={t('students.noResultsTitle')}
            body={t('students.noResultsBody')}
            action={
              <Button tone="quiet" onClick={() => onSearchChange('')}>
                {t('kit.clearSearch')}
              </Button>
            }
          />
        </Card>
      )
    } else {
      body = (
        <Card>
          <Empty
            icon={<Users size={22} strokeWidth={1.75} />}
            title={t('students.emptyTitle')}
            body={t('students.emptyBody')}
            action={
              <Button
                tone="primary"
                icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={onOpenAdd}
              >
                {t('students.add')}
              </Button>
            }
          />
        </Card>
      )
    }
  } else {
    body = (
      <Card className="yd-students-card">
        <div className="yd-students-head" aria-hidden="true">
          <span>{t('students.colStudent')}</span>
          <span>{t('students.colAttendance')}</span>
          <span>{t('students.colAverage')}</span>
          <span>{t('students.colRisk')}</span>
          <span />
        </div>
        <ul className="yd-students-list">
          {rows.map((item) => (
            <StudentRow
              key={item.student.id}
              classroomId={classroomId}
              item={item}
              onOpenDrawer={(studentId) => onSelectStudent(studentId)}
              onRemove={onRemoveStudent}
            />
          ))}
        </ul>
        {hasMore ? (
          <div className="yd-students-loadmore">
            <Button tone="quiet" loading={loadingMore} onClick={onLoadMore}>
              {t('students.loadMore')}
            </Button>
          </div>
        ) : null}
      </Card>
    )
  }

  return (
    <>
      <div className="yd-students-toolbar">
        <div className="yd-students-controls">
          <SearchBox
            value={search}
            onChange={onSearchChange}
            placeholder={t('students.searchPlaceholder')}
            clearLabel={t('kit.clearSearch')}
          />
          <Select
            className="yd-students-sort"
            aria-label={t('students.sortLabel')}
            value={sort}
            onChange={(event) => onSortChange(event.target.value as StudentSort)}
          >
            <option value="name">{t('students.sortName')}</option>
            <option value="attendance">{t('students.sortAttendance')}</option>
            <option value="average">{t('students.sortAverage')}</option>
            <option value="risk">{t('students.sortRisk')}</option>
          </Select>
        </div>

        <div className="yd-students-actions">
          <Button
            tone="quiet"
            icon={<Upload size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenBulk}
          >
            {t('students.bulkAdd')}
          </Button>
          <Button
            tone="primary"
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenAdd}
          >
            {t('students.add')}
          </Button>
        </div>
      </div>

      <div aria-busy={status === 'loading' || undefined}>{body}</div>

      <StudentDrawer
        classroomId={classroomId}
        open={Boolean(selectedStudentId && drawerData)}
        isPhone={isPhone}
        data={drawerData}
        addingNote={addingNote}
        onAddNote={onAddNote}
        onClose={() => onSelectStudent(null)}
      />
    </>
  )
}
