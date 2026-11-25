import { describe, expect, it } from 'vitest'
import { createLessonPlanRequestSchema } from '@app/zod-schemas/ai'
import {
  createPresentationManualSchema,
  createQuizManualSchema,
  createResourceManualSchema,
  RESOURCE_KINDS,
} from '@app/zod-schemas/library'
import {
  buildBlankDoc,
  buildGenerateRequest,
  extractGeneratedLessonId,
  HANDOUT_KINDS,
  normalizeGrade,
  parseCreateSearchParams,
  validate,
  type CreateForm,
} from '@/surfaces/create/create-request'

function baseForm(overrides: Partial<CreateForm> = {}): CreateForm {
  return {
    kind: 'lesson',
    classroomId: null,
    eventId: null,
    fromId: null,
    topic: 'Quadratic equations',
    subject: 'Algebra',
    grade: '9',
    language: 'uz',
    durationMinutes: 45,
    notes: '',
    handoutKind: 'WORKSHEET',
    ...overrides,
  }
}

describe('create-request — validate', () => {
  it('always requires topic', () => {
    expect(validate(baseForm({ topic: '   ', classroomId: 'c1' }))).toEqual({ topic: 'required' })
  })

  it('requires subject and grade when there is no class', () => {
    expect(
      validate(baseForm({ classroomId: null, topic: '', subject: '  ', grade: '' })),
    ).toEqual({
      topic: 'required',
      subject: 'required',
      grade: 'required',
    })
  })

  it('allows empty subject and grade when a class is selected', () => {
    expect(validate(baseForm({ classroomId: 'cls-1', subject: '', grade: '' }))).toEqual({})
  })

  it('passes when topic, subject and grade are filled without a class', () => {
    expect(validate(baseForm())).toEqual({})
  })
})

describe('create-request — buildGenerateRequest', () => {
  it('parses with createLessonPlanRequestSchema without class, event or notes', () => {
    const req = buildGenerateRequest(baseForm({ notes: '   ', classroomId: null, eventId: null }))
    const parsed = createLessonPlanRequestSchema.parse(req)
    expect(parsed).toEqual({
      language: 'uz',
      input: {
        subject: 'Algebra',
        gradeLevel: '9',
        topic: 'Quadratic equations',
        durationMinutes: 45,
      },
    })
    expect('classroomId' in req).toBe(false)
    expect('calendarEventId' in req).toBe(false)
    expect('notes' in req.input).toBe(false)
  })

  it('parses with createLessonPlanRequestSchema with class, event and notes', () => {
    const req = buildGenerateRequest(
      baseForm({
        classroomId: 'cls-9a',
        eventId: 'evt-1',
        notes: ' Include group practice ',
        durationMinutes: 60,
        language: 'ru',
      }),
    )
    const parsed = createLessonPlanRequestSchema.parse(req)
    expect(parsed).toEqual({
      language: 'ru',
      classroomId: 'cls-9a',
      calendarEventId: 'evt-1',
      input: {
        subject: 'Algebra',
        gradeLevel: '9',
        topic: 'Quadratic equations',
        durationMinutes: 60,
        notes: 'Include group practice',
      },
    })
  })
})

describe('create-request — buildBlankDoc', () => {
  it('builds a slides body that parses with createPresentationManualSchema', () => {
    const res = buildBlankDoc(baseForm({ kind: 'slides', grade: '' }))
    expect(res.kind).toBe('slides')
    if (res.kind !== 'slides') throw new Error('Expected slides')
    const parsed = createPresentationManualSchema.parse(res.body)
    expect(parsed).toEqual({
      title: 'Quadratic equations',
      subject: 'Algebra',
      gradeLevel: null,
      language: 'uz',
      slides: [],
      tags: [],
    })
  })

  it('builds a quiz body that parses with createQuizManualSchema', () => {
    const res = buildBlankDoc(baseForm({ kind: 'quiz', grade: '7', language: 'en' }))
    expect(res.kind).toBe('quiz')
    if (res.kind !== 'quiz') throw new Error('Expected quiz')
    const parsed = createQuizManualSchema.parse(res.body)
    expect(parsed).toEqual({
      title: 'Quadratic equations',
      subject: 'Algebra',
      gradeLevel: '7',
      language: 'en',
      questions: [],
      tags: [],
    })
  })

  it('builds a handout body for every resource kind that parses with createResourceManualSchema', () => {
    expect(HANDOUT_KINDS).toEqual(RESOURCE_KINDS)
    for (const handoutKind of RESOURCE_KINDS) {
      const res = buildBlankDoc(baseForm({ kind: 'handout', handoutKind, grade: '8' }))
      expect(res.kind).toBe('handout')
      if (res.kind !== 'handout') throw new Error('Expected handout')
      const parsed = createResourceManualSchema.parse(res.body)
      expect(parsed).toEqual({
        title: 'Quadratic equations',
        subject: 'Algebra',
        gradeLevel: '8',
        language: 'uz',
        content: { kind: handoutKind, body: '' },
        tags: [],
      })
    }
  })
})

describe('create-request — helpers', () => {
  it('parses search params and ignores invalid kind values', () => {
    expect(
      parseCreateSearchParams({
        kind: 'quiz',
        classroomId: 'c1',
        event: 'e1',
        from: 'l1',
        topic: 'Fractions',
        subject: 'Math',
        grade: '5',
      }),
    ).toEqual({
      kind: 'quiz',
      classroomId: 'c1',
      eventId: 'e1',
      fromId: 'l1',
      topic: 'Fractions',
      subject: 'Math',
      grade: '5',
    })

    expect(parseCreateSearchParams({ kind: 'unknown' })).toEqual({})
  })

  it('normalizes classroom grade strings', () => {
    expect(normalizeGrade('9-A')).toBe('9')
    expect(normalizeGrade('Grade 11')).toBe('11')
    expect(normalizeGrade('')).toBe('')
  })

  it('extracts lesson id from job results and returns null for stubs', () => {
    expect(extractGeneratedLessonId({ lessonPlanId: 'lp-123' })).toBe('lp-123')
    expect(extractGeneratedLessonId({ id: 'lp-456' })).toBe('lp-456')
    expect(extractGeneratedLessonId({ queuedOnly: true })).toBeNull()
  })
})
