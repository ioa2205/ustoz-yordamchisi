'use client'

import { Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@app/ui'

export interface ContentFiltersValue {
  q: string
  subject: string
  gradeLevel: string
  language?: string
  kind?: string
}

export interface ContentFiltersProps {
  value: ContentFiltersValue
  onChange: (next: ContentFiltersValue) => void
  /** Whether to show the language filter (lessons only). */
  showLanguage?: boolean
  /** Whether to show the resource-kind filter (resources only). */
  showKind?: boolean
}

const SUBJECT_SUGGESTIONS = [
  'Mathematics',
  'Algebra',
  'Geometry',
  'Biology',
  'Chemistry',
  'Physics',
  'History',
  'Geography',
  'English',
  'Russian',
  'Uzbek',
  'Computer Science',
] as const

const GRADE_SUGGESTIONS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'] as const

const KIND_OPTIONS = [
  { value: 'WORKSHEET', key: 'kindWORKSHEET' },
  { value: 'EXERCISES', key: 'kindEXERCISES' },
  { value: 'READING', key: 'kindREADING' },
  { value: 'STUDY_GUIDE', key: 'kindSTUDY_GUIDE' },
] as const

const ANY = '__any__'

export function ContentFilters({
  value,
  onChange,
  showLanguage = false,
  showKind = false,
}: ContentFiltersProps) {
  const tc = useTranslations('content.common')
  const tr = useTranslations('content.resources')

  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
          placeholder={tc('searchPlaceholder')}
          className="pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
          aria-label={tc('searchPlaceholder')}
        />
        {value.q ? (
          <button
            type="button"
            onClick={() => onChange({ ...value, q: '' })}
            aria-label={tc('filtersClear')}
            className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>

      <Select
        value={value.subject || ANY}
        onValueChange={(v) => onChange({ ...value, subject: v === ANY ? '' : v })}
      >
        <SelectTrigger className="min-w-[10rem]" aria-label={tc('subjectFilter')}>
          <SelectValue placeholder={tc('subjectFilter')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{tc('allValue')}</SelectItem>
          {SUBJECT_SUGGESTIONS.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={value.gradeLevel || ANY}
        onValueChange={(v) => onChange({ ...value, gradeLevel: v === ANY ? '' : v })}
      >
        <SelectTrigger className="min-w-[7rem]" aria-label={tc('gradeFilter')}>
          <SelectValue placeholder={tc('gradeFilter')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{tc('allValue')}</SelectItem>
          {GRADE_SUGGESTIONS.map((g) => (
            <SelectItem key={g} value={g}>
              {g}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {showLanguage ? (
        <Select
          value={value.language || ANY}
          onValueChange={(v) =>
            onChange({ ...value, language: v === ANY ? '' : v })
          }
        >
          <SelectTrigger className="min-w-[8rem]" aria-label={tc('languageFilter')}>
            <SelectValue placeholder={tc('languageFilter')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{tc('allValue')}</SelectItem>
            <SelectItem value="en">{tc('languageEnglish')}</SelectItem>
            <SelectItem value="ru">{tc('languageRussian')}</SelectItem>
            <SelectItem value="uz">{tc('languageUzbek')}</SelectItem>
          </SelectContent>
        </Select>
      ) : null}

      {showKind ? (
        <Select
          value={value.kind || ANY}
          onValueChange={(v) => onChange({ ...value, kind: v === ANY ? '' : v })}
        >
          <SelectTrigger className="min-w-[8rem]" aria-label={tc('kindFilter')}>
            <SelectValue placeholder={tc('kindFilter')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{tc('allValue')}</SelectItem>
            {KIND_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {tr(opt.key)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </div>
  )
}
