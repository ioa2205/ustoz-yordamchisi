import { type APIRequestContext } from '@playwright/test'
import { API_URL } from './auth'

/** Thin authenticated POST/GET helpers against the backend REST API. */
function authHeaders(token: string) {
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' }
}

export async function apiPost<T = unknown>(
  request: APIRequestContext,
  token: string,
  path: string,
  data: unknown,
): Promise<T> {
  const res = await request.post(`${API_URL}${path}`, { headers: authHeaders(token), data })
  if (!res.ok()) throw new Error(`POST ${path} -> ${res.status()}: ${await res.text()}`)
  return (await res.json()) as T
}

export async function apiGet<T = unknown>(
  request: APIRequestContext,
  token: string,
  path: string,
): Promise<T> {
  const res = await request.get(`${API_URL}${path}`, { headers: authHeaders(token) })
  if (!res.ok()) throw new Error(`GET ${path} -> ${res.status()}: ${await res.text()}`)
  return (await res.json()) as T
}

export interface SeededClassroom {
  classroomId: string
  studentIds: string[]
  studentNames: string[]
}

/**
 * Creates a classroom and N students via the API, returning their ids. Used to
 * put the gradebook/attendance UIs into a non-empty state deterministically.
 */
export async function seedClassroomWithStudents(
  request: APIRequestContext,
  token: string,
  opts: { name?: string; subject?: string; students?: string[] } = {},
): Promise<SeededClassroom> {
  const name = opts.name ?? `PW Class ${Date.now()}`
  const subject = opts.subject ?? 'Mathematics'
  const classroom = await apiPost<{ id: string }>(request, token, '/classrooms', {
    name,
    subject,
    gradeLevel: '9',
  })
  const names = opts.students ?? ['Ali Valiyev', 'Madina Karimova', 'Bobur Rustamov']
  const studentIds: string[] = []
  for (const fullName of names) {
    const s = await apiPost<{ id: string }>(request, token, '/students', {
      fullName,
      classroomId: classroom.id,
    })
    studentIds.push(s.id)
  }
  return { classroomId: classroom.id, studentIds, studentNames: names }
}

export interface SeededLesson {
  id: string
  title: string
  objective: string
  material: string
}

/**
 * Creates a lesson with content via the working manual `POST /lessons` endpoint
 * (the AI `POST /lessons/generate` pipeline is broken in this stack — see
 * generate-lesson-plan.spec for the deviation note). Gives the editor real
 * content to render and refine.
 */
export async function createLesson(
  request: APIRequestContext,
  token: string,
  opts: { title?: string } = {},
): Promise<SeededLesson> {
  const title = opts.title ?? `PW Lesson ${Date.now()}`
  const objective = 'Understand numerator and denominator'
  const material = 'Fraction tiles'
  const lesson = await apiPost<{ id: string; title: string }>(request, token, '/lessons', {
    title,
    subject: 'Mathematics',
    gradeLevel: '5',
    language: 'en',
    durationMinutes: 45,
    objectives: [objective, 'Add like fractions'],
    materials: [material, 'Whiteboard'],
    homework: 'Workbook page 12',
  })
  return { id: lesson.id, title, objective, material }
}

export async function createAssignment(
  request: APIRequestContext,
  token: string,
  classroomId: string,
  opts: { title?: string; maxScore?: number } = {},
): Promise<{ id: string; title: string }> {
  return apiPost(request, token, `/classrooms/${classroomId}/assignments`, {
    title: opts.title ?? 'Quiz 1',
    type: 'QUIZ',
    maxScore: opts.maxScore ?? 100,
    isPublished: true,
  })
}
