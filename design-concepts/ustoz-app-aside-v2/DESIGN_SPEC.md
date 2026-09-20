# Ustoz-Yordamchisi authenticated app — v2

## Navigation decision

The sidebar is reduced to four destinations:

1. **Bugun** — overview, calendar, and tasks.
2. **Darslar** — lesson plans, materials, presentations, and tests.
3. **Sinflar** — classes, students, assignments, attendance, grades, and support.
4. **ClassScribe** — the live teaching workflow.

This integrates **Dars rejalari + Materiallar** under Darslar and **Sinflar + Baholar** under Sinflar. Those concepts still exist as clear tabs and routes; they no longer compete as top-level destinations. The result is easier to scan and scales better on mobile.

The expanded desktop sidebar is 196px. Canvas-heavy builders and live ClassScribe use a 72px focus-mode rail. Mobile exposes Bugun, Darslar, Sinflar, and Yana; Yana contains ClassScribe, Yordam, and Sozlamalar.

## Visual direction

- Ink `#090B0C`, white `#FFFFFF`, muted `#68727A`, rules `#E5E8EA`.
- Sky blue `#2FAFF2` and pale blue `#EAF7FD` express action, selection, and progress.
- Saffron `#FFAA24` is reserved for attention; green and red are limited to real statuses.
- Plus Jakarta Sans-like display hierarchy, Onest-like UI text, mono times and numeric data.
- One-pixel rules, 6–8px control radii, almost no panel shadows.
- No sky photography inside the authenticated app. The marketing and account flows establish that signature; the working product stays focused.
- No purple gradients, glass, glow, floating card grids, decorative blobs, fake device frames, or constant animation.

## Screen set

1. `01-dashboard.png` — today overview and next lesson.
2. `02-darslar-hub.png` — integrated creation hub.
3. `03-lesson-planner.png` — lesson-plan editor.
4. `04-classes.png` — class ledger.
5. `05-class-overview.png` — class home and next lesson.
6. `06-calendar.png` — weekly calendar inside Bugun.
7. `07-gradebook.png` — grade entry inside Sinflar.
8. `08-student-support.png` — evidence-led support planning.
9. `09-classscribe-live.png` — live teaching recorder in focus mode.
10. `10-resource-builder.png` — worksheet builder in focus mode.
11. `11-presentation-builder.png` — slide editor in focus mode.
12. `12-quiz-builder.png` — test editor in focus mode.
13. `13-materials-library.png` — integrated Darslar library.
14. `14-student-profile.png` — student evidence and next step.
15. `15-attendance.png` — attendance entry inside Sinflar.
16. `16-navigation-system.png` — desktop, focus-mode, and mobile navigation reference.

## Shared generation prompt

All screens used the built-in image generator with the approved marketing dashboard, the v2 account flow, and the corresponding v1 feature screen as references:

> Implementation-grade 16:9 desktop product UI for Ustoz-Yordamchisi. Preserve the real workflow and data while rebuilding it with the v2 editorial system: white canvas, strong black typography, compact Onest-like UI copy, one-pixel rules, sky-blue actions, pale-blue selections, restrained status colors, 6–8px radii, and almost no shadows. Use the simplified Bugun / Darslar / Sinflar / ClassScribe navigation. Avoid dark sidebars, purple gradients, glassmorphism, glow, floating card grids, decorative icon tiles, 3D, blobs, sky photography, generic AI-dashboard styling, unreadable text, and Aside branding.

## Implementation guidance

- Keep the sidebar and top bar stable while feature content changes.
- Use subnavigation for local destinations; do not restore removed top-level items.
- Collapse the sidebar only for builders and live focus mode.
- Use blue for action or selection, not decoration.
- Keep data in tables and ledgers where comparison matters.
- Preserve visible focus, keyboard navigation, 44px targets, and responsive recomposition.
- Treat these PNGs as design references; implement with real components and accessible controls.
