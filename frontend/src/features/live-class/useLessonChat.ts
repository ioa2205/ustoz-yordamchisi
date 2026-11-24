'use client'

import { useMutation } from '@tanstack/react-query'
import type { LessonChatMessage, LessonChatResponseBody } from '@app/types'
import { api, call } from '@/lib/api/client'

export interface LessonChatArgs {
  language?: 'en' | 'ru' | 'uz'
  question: string
  lessonContext?: string
  transcriptContext?: string
  history: LessonChatMessage[]
}

/** "Ask about this lesson" — grounded Q&A over the lesson plan + live transcript. */
export function useLessonChat() {
  return useMutation<LessonChatResponseBody, Error, LessonChatArgs>({
    mutationFn: async (body) => call(api.POST('/ai/lesson-chat', { body })),
  })
}
