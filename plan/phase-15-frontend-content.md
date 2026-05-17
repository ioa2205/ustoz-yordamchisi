# Phase 15 — Frontend Lesson / Resource / Presentation / Library Pages

> Token cost: **large** (~70–100k). Several rich editors.

## Prerequisites
- Phases completed: 0–14.

## Context for fresh session

Backend content APIs are done (Phase 7). The data layer / hooks are wired (Phase 13). Job status follows the `useJob` hook. Dashboard surfaces these features via the command palette and quick actions.

This phase builds the actual feature pages where teachers spend most of their time: drafting lessons with AI, generating worksheets, building slide decks, browsing the library.

## Goal
For each of `lessons`, `resources`, `presentations`, `quizzes`:
- A list page (`/lessons`, `/resources`, etc.) with infinite scroll, filter, search, favorite toggle.
- A creator flow that enqueues AI generation, streams progress via `useJob`, opens the editor when done.
- An editor page (`/lessons/:id`) that allows editing the structured content with optimistic updates.
- An "export" action where appropriate (PDF for lessons/resources, PPTX for presentations).

Library page unifies all four.

## Deliverables (checklist)

### Lessons feature
- [ ] [`(app)/lessons/page.tsx`](../frontend/src/app/(app)/lessons/page.tsx) — list view. Filters: subject, grade level, language, tag. Search box (`?q=`). Each card shows title, subject, grade, updatedAt, favorite toggle, ⋮ menu (duplicate, delete).
- [ ] [`(app)/lessons/new/page.tsx`](../frontend/src/app/(app)/lessons/new/page.tsx) — wizard:
  - Step 1: subject + grade + topic + language + duration.
  - Step 2 (optional): link to a classroom + syllabus topic; pick context (previous lesson, standards).
  - Step 3: submit → enqueues `lessons/generate` → opens a streaming card showing progress and a tokens-arriving live preview.
  - On completion, redirect to `/lessons/:id`.
- [ ] [`(app)/lessons/[id]/page.tsx`](../frontend/src/app/(app)/lessons/[id]/page.tsx) — editor. Sections: title, objectives, materials, activities (rich block list), homework, board plan (text + generated image). Each section editable in place (Tiptap or `react-aria` based custom editor — pick Tiptap for speed). PATCH on blur with optimistic update.
- [ ] "Refine with AI" floating action: opens a panel with an instruction text-area; submit enqueues `lessons/:id/refine` (mode=overwrite); the editor shows a diff preview before accepting.
- [ ] "Visual board" panel: button to generate an image; thumbnail + zoom modal.
- [ ] "Export" menu: PDF (backend renders via Puppeteer in `export` queue — add this in Phase 15 backend extension), Word/Docx (server-side via `docx` lib).

### Resources feature
- [ ] [`(app)/resources/`](../frontend/src/app/(app)/resources/) — analogous to lessons. Resource kinds: worksheet, exercises, reading, study guide. Editor is simpler (single body + tags + answer key).

### Presentations feature
- [ ] [`(app)/presentations/`](../frontend/src/app/(app)/presentations/) — list + create wizard.
- [ ] [`(app)/presentations/[id]/page.tsx`](../frontend/src/app/(app)/presentations/[id]/page.tsx) — slide deck editor. Layout: slide thumbnails left rail, slide editor center, properties panel right. Editor supports per-slide title, body text, image (R2 URL from AI), background theme. The legacy issue ([tasks/todo.md](../tasks/todo.md)) — thumbnails sized to 16:9 aspect ratio via `aspect-ratio: 16/9` — fix here.
- [ ] Theme picker: applies CSS variables to the slide preview. Pre-built themes per architecture §16 (8 colors mapped).
- [ ] Export to PPTX: enqueues an `export` job; backend renders via `pptxgenjs`; FE downloads when ready (via `useJob` → signed URL).

### Quizzes feature
- [ ] [`(app)/quizzes/`](../frontend/src/app/(app)/quizzes/) — list + generate + editor. The editor is a question list (question, type, options, correct answer, points). Add "Scan paper quiz" button: opens a camera/upload modal, uploads to R2, enqueues `quizzes/:id/scan` (the AI service grades).

### Library page
- [ ] [`(app)/library/page.tsx`](../frontend/src/app/(app)/library/page.tsx) — unified `GET /library`. Tab strip for types. Same filters. "Favorites only" toggle. Card grid with type badge. Click → routes to the appropriate feature's editor.

### Syllabus integration
- [ ] When creating a lesson with `classroomId`, the wizard surfaces a syllabus-topic selector pulled from `GET /classrooms/:id/syllabus`. The chosen topic becomes the AI prompt's classroom context.

### Backend extension: PDF export
- [ ] [`backend/src/modules/exports/exports.module.ts`](../backend/src/modules/exports/exports.module.ts), `pdf.processor.ts`. Uses Playwright in headless mode (already a frontend dep; install in backend for this) to render an export template Next.js page and capture PDF. Alternative: `@sparticuz/chromium-min` + `puppeteer-core` for smaller Docker image.
- [ ] Export jobs upload result to R2 under `private/exports/<userId>/<jobId>/`. Result returned via signed URL on job completion.

### Tests
- [ ] [`frontend/test/lessons/create.e2e.ts`](../frontend/test/lessons/create.e2e.ts) — Playwright: wizard → enqueue → progress visible → editor opens.
- [ ] [`frontend/test/lessons/refine.spec.ts`](../frontend/test/lessons/refine.spec.ts) — refine panel → diff preview → accept → optimistic update.
- [ ] [`frontend/test/presentations/export.e2e.ts`](../frontend/test/presentations/export.e2e.ts) — export PPTX flow.
- [ ] [`frontend/test/library/filter.spec.ts`](../frontend/test/library/filter.spec.ts) — filter + favorites + cross-type navigation.

## Implementation guidance

- **Tiptap editor**: pin the version. Don't add too many extensions; start with `StarterKit` + `Image` + `Placeholder`.
- **Optimistic patches**: every PATCH is optimistic. Roll back on error and show the toast with the API's `error.message`.
- **Streaming preview**: while a job is `active`, the FE renders a token-by-token preview from socket `progress` events that carry partial JSON. The editor opens only on `completed`. This is the legacy "lesson appears as it's generated" experience.
- **Quiz scan UX**: the file size limit is enforced server-side (Phase 11). Show a client-side check (~20 MB) for snappy feedback.
- **Theme variables for presentations** live inside an iframe to isolate from the app's theme. Otherwise the slide editor inherits the app's accent color.

## Success criteria (verification commands)

```bash
pnpm dev

# Manual flows:
# 1. New lesson wizard → real lesson generated, editor opens.
# 2. Refine lesson → diff preview → accept → state updates without flicker.
# 3. New resource → editor → export PDF → download.
# 4. New presentation → editor → export PPTX → download.
# 5. New quiz → editor → "Scan paper" with a sample image → AI grades → results in editor.
# 6. Library page shows all four types; filter + favorites work.

# Tests
pnpm --filter frontend test
pnpm --filter backend test
```

## Anti-goals (do NOT do in this phase)

- Do not build collaborative editing. Roadmap.
- Do not build version history. Roadmap.
- Do not build print-from-browser. Server-side PDF export is the path.

## Handoff to next phase
Content creation flows complete end-to-end. Phase 16 builds the gradebook + classroom + students + interventions UI.
