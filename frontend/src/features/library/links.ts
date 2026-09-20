/**
 * Where a library row opens. The library is a merged view over four tables;
 * each item lives on its own type's page, not under `/library`.
 */
export function libraryItemHref(type: string, id: string): string | null {
  switch (type) {
    case 'LESSON_PLAN':
      return `/lessons/${id}`
    case 'RESOURCE':
      return `/resources/${id}`
    case 'PRESENTATION':
      return `/presentations/${id}`
    case 'QUIZ':
      return `/quizzes/${id}`
    default:
      return null
  }
}
