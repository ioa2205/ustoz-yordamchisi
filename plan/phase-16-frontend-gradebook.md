# Phase 16 — Frontend Gradebook, Classrooms, Students, Interventions

> Token cost: **large** (~70–100k). Most complex set of grids in the app.

## Prerequisites
- Phases completed: 0–15.

## Context for fresh session

Backend gradebook APIs (Phase 8) are complete. Risk scoring runs as a job. The legacy `Gradebook.tsx` was the single largest file (~170 KB). The rebuild splits it into composed feature pages with proper data-grid components.

## Goal
- A classroom workspace at `/classrooms/:id` with tabs: Overview, Roster, Syllabus, Assignments, Gradebook, Attendance, Interventions, Notes.
- The gradebook is a virtualized data grid with keyboard navigation, bulk paste, and optimistic edits.
- Risk scores surface visually; interventions can be suggested, started, completed.
- Attendance UI is a fast roster tap.
- Student profile pages aggregate grades, attendance, notes, interventions, risk.

## Deliverables (checklist)

### Classroom workspace
- [ ] [`(app)/classrooms/page.tsx`](../frontend/src/app/(app)/classrooms/page.tsx) — list with create modal (name, subject, gradeLevel, academicYear).
- [ ] [`(app)/classrooms/[id]/layout.tsx`](../frontend/src/app/(app)/classrooms/[id]/layout.tsx) — tab bar persisting across child routes; data prefetched.
- [ ] [`(app)/classrooms/[id]/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/page.tsx) — overview: KPIs (student count, avg grade, attendance rate, # at-risk), recent activity feed, upcoming assignments.
- [ ] [`(app)/classrooms/[id]/roster/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/roster/page.tsx) — student list with enroll/drop actions; bulk-add via paste (one name per line) or CSV upload.
- [ ] [`(app)/classrooms/[id]/syllabus/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/syllabus/page.tsx) — drag-and-drop tree (`dnd-kit`); units → topics; reorder calls reorder endpoints.
- [ ] [`(app)/classrooms/[id]/assignments/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/assignments/page.tsx) — table with create dialog, publish toggle, filter by type/topic.

### Gradebook grid
- [ ] [`(app)/classrooms/[id]/gradebook/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/gradebook/page.tsx) — students × assignments grid via `@tanstack/react-table` + `@tanstack/react-virtual` (virtualized rows). Features:
  - Cell click → inline editor; arrow keys to navigate; tab/enter to commit; esc to cancel.
  - Per-cell optimistic update + per-cell error overlay.
  - Bulk paste from a spreadsheet (parses tab-separated rows).
  - Column headers show assignment title + type badge + maxScore; column menu has "Sort by score", "Hide", "Insert assignment before/after".
  - Row totals (weighted average using `GradeCategory.weight`).
  - Color heatmap on scores (configurable thresholds in classroom settings).
- [ ] "Reason on edit" modal when changing an existing grade: user picks a `GradeChangeLog.reason` enum (LATE_SUBMISSION, REGRADE_REQUEST, ERROR_CORRECTION, EXTRA_CREDIT, MAKEUP_WORK, OTHER) and adds a free-text note.

### Attendance
- [ ] [`(app)/classrooms/[id]/attendance/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/attendance/page.tsx) — date picker at top; below it a roster with quick toggle (present/absent/late/excused). One tap = optimistic update.
- [ ] Calendar heat-map: per-classroom monthly view colored by attendance rate.

### Interventions
- [ ] [`(app)/classrooms/[id]/interventions/page.tsx`](../frontend/src/app/(app)/classrooms/[id]/interventions/page.tsx) — list view grouped by status: Suggested → In Progress → Completed → Dismissed.
- [ ] "Suggest interventions" CTA per at-risk student: enqueues AI job; results populate the Suggested column.
- [ ] Drag/drop between columns updates status; PATCH on drop.
- [ ] Filter by risk level, type, time window.

### Student profile
- [ ] [`(app)/students/[id]/page.tsx`](../frontend/src/app/(app)/students/[id]/page.tsx) — header (avatar, name, contact, parent contact, classrooms), tabs: Grades, Attendance, Notes, Communication, Interventions, Standards (mastery).
- [ ] Per-tab: paginated tables with edit-in-place where applicable.
- [ ] "Send parent message" action: enqueues AI `parent-message` job; opens a draft for the teacher to edit and send (via email — Phase 11 channel).

### Risk score UI
- [ ] Badge component (`packages/ui/src/components/RiskBadge.tsx`) — color + level + tooltip with the sub-scores.
- [ ] Live updates: subscribed via socket; when a `risk-change` event arrives for a student in view, the badge animates the change.

### Tests
- [ ] [`frontend/test/gradebook/edit.spec.ts`](../frontend/test/gradebook/edit.spec.ts) — keyboard navigation; commit + cancel; reason modal on update.
- [ ] [`frontend/test/gradebook/paste.spec.ts`](../frontend/test/gradebook/paste.spec.ts) — paste a 5×5 tab-separated block; bulk POST fires.
- [ ] [`frontend/test/attendance/toggle.spec.ts`](../frontend/test/attendance/toggle.spec.ts) — optimistic toggle + revert on server error.
- [ ] [`frontend/test/interventions/dragdrop.spec.ts`](../frontend/test/interventions/dragdrop.spec.ts) — drag a card between columns; PATCH issued.

## Implementation guidance

- **Virtualized grids**: don't try to render 500 rows × 30 columns without virtualization. `@tanstack/react-virtual` for rows; columns are usually few enough.
- **Bulk paste**: implement at the grid level with a paste handler on the document when the grid is focused; parse with `\t` and `\n`; route to `POST /grades/bulk`.
- **Keyboard discoverability**: render a `?` cheatsheet (shadcn `Dialog`) triggered by Shift+`?`.
- **dnd-kit** for syllabus: enable keyboard sensors for accessibility.
- **Local row state during edits**: the optimistic cache update happens in the mutation's `onMutate`; on success it's a no-op; on error it rolls back and shows a toast. Use TanStack's optimistic patterns; do not maintain a parallel state.
- **Performance budget**: gradebook with 30 students × 20 assignments should render < 100 ms on a mid-range laptop. Profile with the React Profiler before shipping.

## Success criteria (verification commands)

```bash
pnpm dev

# Manual flows:
# 1. Create classroom → enroll 5 students → create 3 assignments → enter grades via keyboard.
# 2. Edit an existing grade → reason modal → save → GradeChangeLog row appears (verify via backend).
# 3. Paste a 3×2 grades block from a spreadsheet.
# 4. Take attendance for today; flip a few statuses.
# 5. Trigger risk recompute; observe risk badges update.
# 6. Drag an intervention from Suggested → In Progress.

# Tests
pnpm --filter frontend test
```

## Anti-goals (do NOT do in this phase)

- Do not build a Google-Sheets level formula engine. Weighted averages are computed server-side.
- Do not build parent portal access. v2.
- Do not build classroom analytics dashboards beyond the overview KPIs. Reporting is its own scope later.

## Handoff to next phase
Gradebook + classrooms + students + interventions complete. Phase 17 wires the real-time ClassScribe + LiveClassMode UI.
