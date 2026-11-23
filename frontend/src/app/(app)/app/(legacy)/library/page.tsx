import { LessonListView } from '@/features/lessons/LessonListView'
import { LibraryListView } from '@/features/library/LibraryListView'
import { PresentationListView } from '@/features/presentations/PresentationListView'
import { QuizListView } from '@/features/quizzes/QuizListView'
import { ResourceListView } from '@/features/resources/ResourceListView'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ type?: string | string[] }> }

/** One shelf, with the old per-kind lists behind `?type=` until P10 rebuilds it. */
export default async function LibraryPage({ searchParams }: Props) {
  const raw = (await searchParams).type
  switch (Array.isArray(raw) ? raw[0] : raw) {
    case 'lesson':
      return <LessonListView />
    case 'slides':
      return <PresentationListView />
    case 'quiz':
      return <QuizListView />
    case 'handout':
      return <ResourceListView />
    default:
      return <LibraryListView />
  }
}