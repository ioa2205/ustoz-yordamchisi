import { routes } from '@/lib/routes'
/**
 * Where a library row opens. The library is a merged view over four tables;
 * each item lives on its own type's page, not under `/library`.
 */
export function libraryItemHref(type: string, id: string): string | null {
  switch (type) {
    case 'LESSON_PLAN':
      return routes.doc('lesson', id)
    case 'RESOURCE':
      return routes.doc('handout', id)
    case 'PRESENTATION':
      return routes.doc('slides', id)
    case 'QUIZ':
      return routes.doc('quiz', id)
    default:
      return null
  }
}
