import { LessonWizard } from '@/features/lessons/LessonWizard'
import { PresentationWizard } from '@/features/presentations/PresentationWizard'
import { QuizWizard } from '@/features/quizzes/QuizWizard'
import { ResourceWizard } from '@/features/resources/ResourceWizard'

export const dynamic = 'force-dynamic'

type Param = string | string[] | undefined
type Props = {
  searchParams: Promise<{
    kind?: Param
    topic?: Param
    subject?: Param
    classroomId?: Param
    grade?: Param
  }>
}

const first = (value: Param) => (Array.isArray(value) ? value[0] : value)

/**
 * The four creation wizards behind `?kind=` until P12 builds one Create page.
 * Links may prefill the form: "Prepare the lesson" on Today passes the
 * lesson's topic and class so the teacher starts from what is on the calendar.
 */
export default async function CreatePage({ searchParams }: Props) {
  const params = await searchParams
  const clip = (value: Param) => {
    const v = first(value)
    return v ? v.slice(0, 200) : undefined
  }
  const initial = {
    topic: clip(params.topic),
    subject: clip(params.subject),
    grade: clip(params.grade),
  }
  switch (first(params.kind)) {
    case 'slides':
      return <PresentationWizard initial={initial} />
    case 'quiz':
      return <QuizWizard initial={initial} />
    case 'handout':
      return <ResourceWizard initial={initial} />
    default:
      return <LessonWizard initial={{ ...initial, classroomId: clip(params.classroomId) }} />
  }
}