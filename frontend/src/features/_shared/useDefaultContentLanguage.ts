'use client'

import { useLocale } from 'next-intl'
import type { AiLanguage } from '@app/zod-schemas/ai'

export type ContentLanguage = AiLanguage

/** The language a material is written in; starts at the teacher's interface locale. */
export function useDefaultContentLanguage(): AiLanguage {
  const locale = useLocale()
  return locale === 'ru' || locale === 'en' ? locale : 'uz'
}
