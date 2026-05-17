# Lessons Learned

<!-- Claude Code updates this file after corrections to avoid repeating mistakes. -->
<!-- Each lesson should include: what went wrong, the correct approach, and a rule to follow. -->

## Patterns & Rules

### Animation library decision (Phase 6.6, 2026-04-15)

- **GSAP** (2 files): `src/components/OnboardingFlow.tsx`, `src/components/landing/MasterpieceCursor.tsx`. Both live behind lazy-loaded routes (onboarding + landing).
- **Framer Motion** (26 files): admin dashboard (`src/components/admin/**`, `src/pages/AdminDashboard.tsx`) and landing/marketing pages (`src/components/landing/**`, `src/components/marketing/**`). Also lazy-loaded.
- **Rule:** Do NOT rewrite animations to consolidate libraries. Both libraries are code-split out of the main dashboard bundle, so the bundle-size concern raised in issue #30 is already mitigated by the existing route-level lazy loading. New animation code should reuse whichever library already exists in the route's chunk — GSAP for onboarding/landing, Framer Motion for admin/marketing. The authenticated dashboard itself (`Gradebook`, `LessonCopilot`, etc.) uses neither and must stay that way.
