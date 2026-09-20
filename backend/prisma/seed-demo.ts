/**
 * Demo-data seed — makes a local stack feel like a real teacher's account.
 *
 * Run via `pnpm --filter backend run db:seed:demo` after `db:seed` and
 * `db:seed:e2e`. Idempotent: every row is keyed by a deterministic id so a
 * re-run updates in place rather than duplicating.
 *
 * Seeds, for `teacher@ustoz.test`:
 *  - school membership + completed onboarding (so the app doesn't gate on it)
 *  - 3 classrooms with a syllabus, grade categories, and rosters
 *  - assignments + grades (deliberately patchy, so the gradebook has gaps)
 *  - attendance across the last three school weeks
 *  - a stocked library (lesson plans, quizzes, resources, presentations)
 *  - a month of calendar events
 */

import { PrismaClient, type Prisma } from '@prisma/client'

const prisma = new PrismaClient()

const TEACHER_EMAIL = 'teacher@ustoz.test'
const SCHOOL_ID = 'demo_school_default'

// Deterministic clock so re-runs land on the same dates.
const NOW = new Date()
const startOfToday = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate())

function daysFromToday(n: number): Date {
  const d = new Date(startOfToday)
  d.setDate(d.getDate() + n)
  return d
}

function at(day: number, hour: number, minute = 0): Date {
  const d = daysFromToday(day)
  d.setHours(hour, minute, 0, 0)
  return d
}

/** Deterministic pseudo-random in [0,1) — keeps re-runs stable. */
function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

// ─── Roster ────────────────────────────────────────────────────────────────

const FIRST = [
  'Nodira', 'Jasur', 'Malika', 'Sardor', 'Zilola', 'Bekzod', 'Dilnoza', 'Otabek',
  'Kamola', 'Javohir', 'Sevara', 'Rustam', 'Gulnora', 'Aziz', 'Madina', 'Temur',
  'Nilufar', 'Shohrux', 'Feruza', 'Doniyor', 'Zarina', 'Umid', 'Laylo', 'Bobur',
]
const LAST = [
  'Karimova', 'Toshmatov', 'Yusupova', 'Rahimov', 'Ergasheva', 'Nazarov',
  'Qodirova', 'Sultonov', 'Ismoilova', 'Abdullayev', 'Xolmatova', 'Sobirov',
]

type ClassroomSpec = {
  key: string
  name: string
  subject: string
  gradeLevel: string
  studentCount: number
}

const CLASSROOMS: ClassroomSpec[] = [
  { key: 'math7a', name: 'Matematika 7-A', subject: 'Matematika', gradeLevel: '7', studentCount: 22 },
  { key: 'phys8b', name: 'Fizika 8-B', subject: 'Fizika', gradeLevel: '8', studentCount: 18 },
  { key: 'eng9a', name: 'Ingliz tili 9-A', subject: 'Ingliz tili', gradeLevel: '9', studentCount: 16 },
]

async function main(): Promise<void> {
  const teacher = await prisma.user.findUnique({
    where: { email: TEACHER_EMAIL },
    select: { id: true },
  })
  if (!teacher) {
    throw new Error(`${TEACHER_EMAIL} not found — run \`pnpm run db:seed:e2e\` first.`)
  }
  const teacherId = teacher.id

  console.log('Seeding demo data…')

  // ── 1. Put the teacher in the demo school and clear the onboarding gate ──
  await prisma.user.update({
    where: { id: teacherId },
    data: { schoolId: SCHOOL_ID },
  })
  await prisma.profile.update({
    where: { userId: teacherId },
    data: {
      fullName: 'Nodira Karimova',
      subject: 'Matematika',
      schoolName: 'Demo School',
      experienceYears: 8,
      bio: 'Matematika va fizika o‘qituvchisi. 7–9-sinflar.',
      onboardingCompletedAt: new Date(),
    },
  })
  await prisma.userPreferences.upsert({
    where: { userId: teacherId },
    update: {},
    create: { userId: teacherId, classScribeConsent: true, classScribeConsentAt: new Date() },
  })

  // Superadmin should also skip onboarding so /admin is reachable immediately.
  const superadmin = await prisma.user.findUnique({
    where: { email: 'superadmin@ustoz.test' },
    select: { id: true },
  })
  if (superadmin) {
    await prisma.profile.updateMany({
      where: { userId: superadmin.id, onboardingCompletedAt: null },
      data: { onboardingCompletedAt: new Date() },
    })
  }

  // ── 2. Classrooms, students, enrolments ────────────────────────────────
  let studentSeed = 0
  const stats = { students: 0, assignments: 0, grades: 0, attendance: 0, events: 0 }

  for (const [ci, spec] of CLASSROOMS.entries()) {
    const classroomId = `demo_class_${spec.key}`
    await prisma.classroom.upsert({
      where: { id: classroomId },
      update: { name: spec.name, subject: spec.subject, schoolId: SCHOOL_ID },
      create: {
        id: classroomId,
        schoolId: SCHOOL_ID,
        teacherId,
        name: spec.name,
        subject: spec.subject,
        gradeLevel: spec.gradeLevel,
        academicYear: '2025/2026',
        schedule: {
          days: ci === 0 ? ['MON', 'WED', 'FRI'] : ci === 1 ? ['TUE', 'THU'] : ['MON', 'THU'],
          startTime: ci === 0 ? '08:30' : ci === 1 ? '10:15' : '13:00',
          endTime: ci === 0 ? '09:15' : ci === 1 ? '11:00' : '13:45',
        } as Prisma.InputJsonValue,
        isActive: true,
      },
    })

    // Syllabus: 3 units × 3 topics.
    const topicIds: string[] = []
    for (let u = 0; u < 3; u++) {
      const unitId = `demo_unit_${spec.key}_${u}`
      await prisma.syllabusUnit.upsert({
        where: { id: unitId },
        update: {},
        create: {
          id: unitId,
          schoolId: SCHOOL_ID,
          classroomId,
          title: `${u + 1}-bo‘lim: ${spec.subject} asoslari ${u + 1}`,
          description: 'Bo‘lim maqsadlari va kutilayotgan natijalar.',
          order: u,
        },
      })
      for (let t = 0; t < 3; t++) {
        const topicId = `demo_topic_${spec.key}_${u}_${t}`
        await prisma.syllabusTopic.upsert({
          where: { id: topicId },
          update: {},
          create: {
            id: topicId,
            schoolId: SCHOOL_ID,
            unitId,
            title: `Mavzu ${u + 1}.${t + 1}`,
            description: 'Darsning qisqacha tavsifi.',
            order: t,
          },
        })
        topicIds.push(topicId)
      }
    }

    // Grade categories.
    const categories = [
      { key: 'hw', name: 'Uy vazifasi', weight: 1, color: '#2B57E0' },
      { key: 'quiz', name: 'Nazorat ishi', weight: 2, color: '#F59E0B' },
      { key: 'test', name: 'Yakuniy test', weight: 3, color: '#DC2626' },
    ]
    const categoryIds: Record<string, string> = {}
    for (const c of categories) {
      const id = `demo_cat_${spec.key}_${c.key}`
      await prisma.gradeCategory.upsert({
        where: { id },
        update: {},
        create: {
          id,
          schoolId: SCHOOL_ID,
          classroomId,
          name: c.name,
          weight: c.weight,
          dropLowest: c.key === 'hw' ? 1 : 0,
          color: c.color,
        },
      })
      categoryIds[c.key] = id
    }

    // Students + enrolments.
    const studentIds: string[] = []
    for (let s = 0; s < spec.studentCount; s++) {
      studentSeed++
      const studentId = `demo_student_${spec.key}_${s}`
      const fullName = `${FIRST[(studentSeed * 7) % FIRST.length]} ${LAST[(studentSeed * 5) % LAST.length]}`
      await prisma.student.upsert({
        where: { id: studentId },
        update: { schoolId: SCHOOL_ID },
        create: {
          id: studentId,
          schoolId: SCHOOL_ID,
          createdById: teacherId,
          fullName,
          parentEmail: `parent${studentSeed}@example.uz`,
          parentPhoneE164: `+9989${String(10000000 + studentSeed * 7919).slice(0, 8)}`,
          isActive: true,
        },
      })
      await prisma.enrollment.upsert({
        where: { classroomId_studentId: { classroomId, studentId } },
        update: {},
        create: { schoolId: SCHOOL_ID, classroomId, studentId, status: 'ACTIVE' },
      })
      studentIds.push(studentId)
      stats.students++
    }

    // Assignments — a mix of past (graded) and upcoming (ungraded).
    const assignmentSpecs = [
      { key: 'a1', title: 'Uy vazifasi №1', type: 'HOMEWORK' as const, cat: 'hw', due: -18, max: 20 },
      { key: 'a2', title: 'Nazorat ishi №1', type: 'QUIZ' as const, cat: 'quiz', due: -11, max: 50 },
      { key: 'a3', title: 'Uy vazifasi №2', type: 'HOMEWORK' as const, cat: 'hw', due: -6, max: 20 },
      { key: 'a4', title: 'Amaliy mashg‘ulot', type: 'CLASSWORK' as const, cat: 'hw', due: -2, max: 30 },
      { key: 'a5', title: 'Yakuniy test', type: 'TEST' as const, cat: 'test', due: 5, max: 100 },
      { key: 'a6', title: 'Loyiha ishi', type: 'PROJECT' as const, cat: 'test', due: 12, max: 100 },
    ]

    for (const [ai, a] of assignmentSpecs.entries()) {
      const assignmentId = `demo_assign_${spec.key}_${a.key}`
      const dueAt = at(a.due, 23, 59)
      await prisma.assignment.upsert({
        where: { id: assignmentId },
        update: { schoolId: SCHOOL_ID },
        create: {
          id: assignmentId,
          schoolId: SCHOOL_ID,
          classroomId,
          topicId: topicIds[ai % topicIds.length] ?? null,
          categoryId: categoryIds[a.cat] ?? null,
          title: a.title,
          description: 'Topshiriq shartlari va baholash mezonlari.',
          type: a.type,
          maxScore: a.max,
          assignedAt: at(a.due - 7, 9),
          dueAt,
          isPublished: true,
        },
      })
      stats.assignments++

      // Grade only what's already due.
      if (a.due >= 0) continue

      for (const [si, studentId] of studentIds.entries()) {
        const r = rand(studentSeed + si * 31 + ai * 97)
        // ~8% of past work is left ungraded, so the gradebook shows real gaps.
        if (r > 0.92) continue
        const ability = 0.55 + rand(si * 17 + 3) * 0.42
        const noise = (rand(si * 13 + ai * 7) - 0.5) * 0.18
        const pct = Math.max(0.25, Math.min(1, ability + noise))
        const score = Math.round(a.max * pct)
        await prisma.grade.upsert({
          where: { studentId_assignmentId: { studentId, assignmentId } },
          update: { score },
          create: {
            schoolId: SCHOOL_ID,
            studentId,
            assignmentId,
            score,
            feedback: pct > 0.9 ? 'Ajoyib ish!' : pct < 0.5 ? 'Mavzuni takrorlash kerak.' : null,
          },
        })
        stats.grades++
      }
    }

    // Attendance — last 15 weekdays.
    for (let d = -21; d <= 0; d++) {
      const date = daysFromToday(d)
      const dow = date.getDay()
      if (dow === 0 || dow === 6) continue
      for (const [si, studentId] of studentIds.entries()) {
        const r = rand(si * 41 + d * 13 + ci * 7)
        const status = r > 0.94 ? 'ABSENT' : r > 0.89 ? 'LATE' : r > 0.87 ? 'EXCUSED' : 'PRESENT'
        await prisma.attendanceRecord.upsert({
          where: { classroomId_studentId_date: { classroomId, studentId, date } },
          update: {},
          create: {
            schoolId: SCHOOL_ID,
            classroomId,
            studentId,
            date,
            status,
            note: status === 'EXCUSED' ? 'Shifokor ma’lumotnomasi.' : null,
          },
        })
        stats.attendance++
      }
    }
  }

  // ── 3. Library ──────────────────────────────────────────────────────────
  const lessonPlans = [
    { key: 'lp1', title: 'Kasrlar bilan amallar', subject: 'Matematika', grade: '7' },
    { key: 'lp2', title: 'Nyutonning birinchi qonuni', subject: 'Fizika', grade: '8' },
    { key: 'lp3', title: 'Present Perfect: kirish', subject: 'Ingliz tili', grade: '9' },
    { key: 'lp4', title: 'Chiziqli tenglamalar', subject: 'Matematika', grade: '7' },
  ]
  for (const [i, lp] of lessonPlans.entries()) {
    await prisma.lessonPlan.upsert({
      where: { id: `demo_lp_${lp.key}` },
      update: { schoolId: SCHOOL_ID },
      create: {
        id: `demo_lp_${lp.key}`,
        schoolId: SCHOOL_ID,
        ownerId: teacherId,
        title: lp.title,
        subject: lp.subject,
        gradeLevel: lp.grade,
        durationMinutes: 45,
        language: 'UZ',
        objectives: [
          'O‘quvchilar mavzuning asosiy tushunchalarini tushuntira oladi.',
          'Mustaqil ravishda kamida 5 ta masalani yecha oladi.',
        ],
        materials: ['Doska va markerlar', 'Tarqatma materiallar', 'Proyektor'],
        activities: [
          { title: 'Kirish va takrorlash', durationMinutes: 7, description: 'Oldingi dars savollari.', interaction: 'discussion' },
          { title: 'Yangi mavzu bayoni', durationMinutes: 18, description: 'Nazariya va misollar.', interaction: 'lecture' },
          { title: 'Guruhli mashq', durationMinutes: 15, description: 'Kichik guruhlarda masalalar.', interaction: 'group' },
          { title: 'Yakunlash', durationMinutes: 5, description: 'Xulosa va uy vazifasi.', interaction: 'discussion' },
        ] as unknown as Prisma.InputJsonValue,
        homework: 'Darslikdan 12–18-masalalar.',
        boardPlan: 'Chap tomon: ta’riflar. O‘ng tomon: yechilgan misollar.',
        tags: ['demo', lp.subject.toLowerCase()],
        promptVersion: 'demo-seed',
        modelUsed: 'seed',
        createdAt: at(-20 + i * 3, 10),
      },
    })
  }

  const quizzes = [
    { key: 'q1', title: 'Kasrlar — nazorat savollari', subject: 'Matematika', grade: '7' },
    { key: 'q2', title: 'Mexanika: tezkor test', subject: 'Fizika', grade: '8' },
    { key: 'q3', title: 'Vocabulary check: Unit 3', subject: 'Ingliz tili', grade: '9' },
  ]
  for (const [i, q] of quizzes.entries()) {
    await prisma.quiz.upsert({
      where: { id: `demo_quiz_${q.key}` },
      update: { schoolId: SCHOOL_ID },
      create: {
        id: `demo_quiz_${q.key}`,
        schoolId: SCHOOL_ID,
        ownerId: teacherId,
        title: q.title,
        subject: q.subject,
        gradeLevel: q.grade,
        language: 'UZ',
        questions: [
          {
            prompt: '2/3 + 1/6 ifodaning qiymati nechaga teng?',
            type: 'MULTIPLE_CHOICE',
            choices: ['5/6', '3/9', '1/2', '7/6'],
            answer: '5/6',
            points: 2,
            rationale: 'Umumiy maxraj — 6.',
          },
          {
            prompt: 'Kasrni qisqartirish uning qiymatini o‘zgartiradi.',
            type: 'TRUE_FALSE',
            answer: false,
            points: 1,
            rationale: 'Qisqartirish qiymatni saqlaydi.',
          },
          {
            prompt: 'Aralash sonni noto‘g‘ri kasrga aylantiring: 2 1/4.',
            type: 'SHORT_ANSWER',
            answer: '9/4',
            points: 2,
          },
        ] as unknown as Prisma.InputJsonValue,
        tags: ['demo', 'test'],
        promptVersion: 'demo-seed',
        modelUsed: 'seed',
        createdAt: at(-15 + i * 4, 11),
      },
    })
  }

  const resources = [
    { key: 'r1', title: 'Kasrlar bo‘yicha mashqlar to‘plami', kind: 'WORKSHEET' as const, subject: 'Matematika' },
    { key: 'r2', title: 'Fizika: takrorlash uchun qo‘llanma', kind: 'STUDY_GUIDE' as const, subject: 'Fizika' },
    { key: 'r3', title: 'Reading passage: A Day at School', kind: 'READING' as const, subject: 'Ingliz tili' },
  ]
  for (const [i, r] of resources.entries()) {
    await prisma.resource.upsert({
      where: { id: `demo_res_${r.key}` },
      update: { schoolId: SCHOOL_ID },
      create: {
        id: `demo_res_${r.key}`,
        schoolId: SCHOOL_ID,
        ownerId: teacherId,
        title: r.title,
        subject: r.subject,
        gradeLevel: '7',
        language: 'UZ',
        content: {
          kind: r.kind,
          body: 'Ushbu material darsda va mustaqil ish uchun ishlatiladi.',
          sections: [
            { title: 'Oson daraja', body: '1–8-topshiriqlar.' },
            { title: 'O‘rta daraja', body: '9–16-topshiriqlar.' },
            { title: 'Murakkab daraja', body: '17–20-topshiriqlar.' },
          ],
        } as unknown as Prisma.InputJsonValue,
        tags: ['demo', 'tarqatma'],
        promptVersion: 'demo-seed',
        modelUsed: 'seed',
        createdAt: at(-12 + i * 3, 12),
      },
    })
  }

  const presentations = [
    { key: 'p1', title: 'Kasrlar: vizual tushuntirish', subject: 'Matematika' },
    { key: 'p2', title: 'Nyuton qonunlari — slaydlar', subject: 'Fizika' },
  ]
  for (const [i, p] of presentations.entries()) {
    await prisma.presentation.upsert({
      where: { id: `demo_pres_${p.key}` },
      update: { schoolId: SCHOOL_ID },
      create: {
        id: `demo_pres_${p.key}`,
        schoolId: SCHOOL_ID,
        ownerId: teacherId,
        title: p.title,
        subject: p.subject,
        gradeLevel: '7',
        language: 'UZ',
        slides: [
          { title: p.title, bullets: ['Dars maqsadi', 'Kutilayotgan natija'], notes: 'Kirish — 2 daqiqa.' },
          { title: 'Asosiy tushuncha', bullets: ['Ta’rif', 'Misol', 'Qoida'], notes: 'Doskada yozib tushuntiring.' },
          { title: 'Mashq', bullets: ['Juftlikda ishlash', '3 ta misol'], notes: 'Guruhlarga bo‘ling.' },
          { title: 'Xulosa', bullets: ['Savol-javob', 'Uy vazifasi'], notes: null },
        ] as unknown as Prisma.InputJsonValue,
        tags: ['demo', 'slayd'],
        promptVersion: 'demo-seed',
        modelUsed: 'seed',
        createdAt: at(-9 + i * 2, 14),
      },
    })
  }

  // A few favourites so the library filter has something to show.
  for (const fav of [
    { itemId: 'demo_lp_lp1', itemType: 'LESSON_PLAN' as const },
    { itemId: 'demo_quiz_q2', itemType: 'QUIZ' as const },
    { itemId: 'demo_res_r1', itemType: 'RESOURCE' as const },
  ]) {
    await prisma.libraryFavorite.upsert({
      where: { userId_itemId: { userId: teacherId, itemId: fav.itemId } },
      update: {},
      create: { schoolId: SCHOOL_ID, userId: teacherId, itemId: fav.itemId, itemType: fav.itemType },
    })
  }

  // ── 4. Calendar ─────────────────────────────────────────────────────────
  const calCategories = [
    { key: 'lessons', name: 'Darslar', color: '#2B57E0' },
    { key: 'meetings', name: 'Yig‘ilishlar', color: '#059669' },
    { key: 'personal', name: 'Shaxsiy', color: '#D97706' },
  ]
  const calCatIds: Record<string, string> = {}
  for (const c of calCategories) {
    const id = `demo_calcat_${c.key}`
    await prisma.calendarCategory.upsert({
      where: { id },
      update: {},
      create: { id, schoolId: SCHOOL_ID, ownerId: teacherId, name: c.name, color: c.color },
    })
    calCatIds[c.key] = id
  }

  const eventSpecs: Array<{ day: number; hour: number; title: string; type: 'LESSON' | 'MEETING' | 'PERSONAL' | 'OTHER'; cat: string; mins: number; location?: string }> = [
    { day: -7, hour: 8, title: 'Matematika 7-A — Kasrlar', type: 'LESSON', cat: 'lessons', mins: 45, location: '204-xona' },
    { day: -5, hour: 10, title: 'Fizika 8-B — Mexanika', type: 'LESSON', cat: 'lessons', mins: 45, location: '111-xona' },
    { day: -3, hour: 15, title: 'Metodik kengash', type: 'MEETING', cat: 'meetings', mins: 60, location: 'O‘qituvchilar xonasi' },
    { day: -1, hour: 13, title: 'Ingliz tili 9-A — Unit 3', type: 'LESSON', cat: 'lessons', mins: 45, location: '302-xona' },
    { day: 0, hour: 8, title: 'Matematika 7-A — Chiziqli tenglamalar', type: 'LESSON', cat: 'lessons', mins: 45, location: '204-xona' },
    { day: 0, hour: 10, title: 'Fizika 8-B — Amaliy mashg‘ulot', type: 'LESSON', cat: 'lessons', mins: 45, location: '111-xona' },
    { day: 0, hour: 16, title: 'Ota-onalar bilan uchrashuv', type: 'MEETING', cat: 'meetings', mins: 90, location: 'Aktzal' },
    { day: 1, hour: 13, title: 'Ingliz tili 9-A — Speaking', type: 'LESSON', cat: 'lessons', mins: 45, location: '302-xona' },
    { day: 2, hour: 8, title: 'Matematika 7-A — Masalalar yechish', type: 'LESSON', cat: 'lessons', mins: 45, location: '204-xona' },
    { day: 3, hour: 11, title: 'Malaka oshirish seminari', type: 'OTHER', cat: 'meetings', mins: 120, location: 'Onlayn' },
    { day: 4, hour: 9, title: 'Fizika 8-B — Laboratoriya', type: 'LESSON', cat: 'lessons', mins: 45, location: 'Lab-2' },
    { day: 5, hour: 8, title: 'Yakuniy test — Matematika 7-A', type: 'LESSON', cat: 'lessons', mins: 45, location: '204-xona' },
    { day: 6, hour: 18, title: 'Shaxsiy: sport zali', type: 'PERSONAL', cat: 'personal', mins: 60 },
    { day: 8, hour: 10, title: 'Fizika 8-B — Takrorlash', type: 'LESSON', cat: 'lessons', mins: 45, location: '111-xona' },
    { day: 10, hour: 14, title: 'Pedagogik kengash', type: 'MEETING', cat: 'meetings', mins: 75, location: 'Aktzal' },
  ]
  for (const [i, e] of eventSpecs.entries()) {
    const startsAt = at(e.day, e.hour)
    const endsAt = new Date(startsAt.getTime() + e.mins * 60_000)
    await prisma.calendarEvent.upsert({
      where: { id: `demo_event_${i}` },
      update: { startsAt, endsAt },
      create: {
        id: `demo_event_${i}`,
        schoolId: SCHOOL_ID,
        ownerId: teacherId,
        categoryId: calCatIds[e.cat] ?? null,
        title: e.title,
        description: e.type === 'LESSON' ? 'Dars rejasi kutubxonada saqlangan.' : null,
        location: e.location ?? null,
        type: e.type,
        startsAt,
        endsAt,
      },
    })
    stats.events++
  }

  console.log(
    `Demo seed done: ${CLASSROOMS.length} classrooms, ${stats.students} students, ` +
      `${stats.assignments} assignments, ${stats.grades} grades, ${stats.attendance} attendance rows, ` +
      `${lessonPlans.length + quizzes.length + resources.length + presentations.length} library items, ` +
      `${stats.events} calendar events.`,
  )
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
