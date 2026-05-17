# Phase 12 — Frontend Foundation (Next.js shell, design system, i18n)

> Token cost: **large** (~70–100k). Lots of UI boilerplate; pace yourself.

## Prerequisites
- Phases completed: 0–11 (backend complete).
- Required env vars: from prior phases plus all `NEXT_PUBLIC_*`, `AUTH_*`.

## Context for fresh session

The backend is feature-complete. The frontend, from Phase 4, has a minimal Next.js app that can log in and render `/dashboard`. Architecture reference: §9 (frontend data layer). Legacy reference: [`src/components/Layout.tsx`](../src/components/Layout.tsx) for the sidebar/theme/nav inspiration — read for design taste, do not port directly.

This phase ships the *design system foundation* and the *application shell*: shadcn/ui installed and wrapped, design tokens for color/typography/spacing, a sidebar+main layout, the navigation route map, i18n via next-intl, error boundaries at three levels, dark mode + accent color picker. No feature pages yet beyond the auth screens and a polished `/dashboard` placeholder.

## Goal
A fully styled, accessible application shell. Authenticated users land on `/dashboard` and see a real sidebar, header, locale switcher, theme toggle, accent color picker, and skeleton states. Unauthenticated users land on a polished `/login`. All UI primitives come from `@app/ui` (the shadcn wrapper package). Three locales (`en`, `ru`, `uz`) work, with strings loaded from JSON.

## Deliverables (checklist)

### Design system in `@app/ui`
- [ ] Install shadcn (Tailwind 4 preset) into `packages/ui/`. CLI: `pnpm dlx shadcn@latest init` inside `packages/ui/`. Generate components: `button`, `input`, `label`, `card`, `dialog`, `popover`, `dropdown-menu`, `tabs`, `select`, `tooltip`, `toast` (Sonner), `badge`, `avatar`, `separator`, `sheet`, `skeleton`, `progress`, `command`, `form`, `textarea`, `radio-group`, `checkbox`, `switch`, `scroll-area`.
- [ ] Re-export every component from `packages/ui/src/index.ts` under PascalCase names.
- [ ] [`packages/ui/src/lib/cn.ts`](../packages/ui/src/lib/cn.ts) — `clsx + tailwind-merge` helper (already in Phase 0; verify).
- [ ] [`packages/ui/src/styles/tokens.css`](../packages/ui/src/styles/tokens.css) — Tailwind 4 `@theme` block:
  - Color tokens: `--color-background`, `--color-foreground`, `--color-primary-*`, `--color-secondary-*`, `--color-accent-*` (parameterized by user accent color), `--color-muted-*`, `--color-destructive-*`, semantic colors.
  - Spacing scale extends defaults (4px base, +`--spacing-page-x: 1.5rem` etc.).
  - Typography: `--font-sans`, `--font-mono`. Use `next/font` to load Inter + JetBrains Mono in `frontend/src/app/layout.tsx`.
  - Radii, shadows, motion (durations + easings).
- [ ] [`packages/ui/src/components/`](../packages/ui/src/components/) — composed wrappers above shadcn primitives where we need brand variance:
  - `AppButton` (size + intent + iconStart/iconEnd props on top of `Button`).
  - `FormField` (label + control + error + helper text composition, integrated with react-hook-form).
  - `EmptyState`, `ErrorState`, `LoadingState`.
  - `DataTable` (TanStack Table on top of shadcn `Table`; column defs typed).
  - `PageHeader`, `PageContainer`.

### Frontend app shell
- [ ] [`frontend/src/app/layout.tsx`](../frontend/src/app/layout.tsx) — root layout: locale detection (`getLocale()` from next-intl), HTML lang, fonts via `next/font`, `<Providers>`, `<Toaster />`. The actual sidebar/header live under `(app)` layout.
- [ ] [`frontend/src/app/(app)/layout.tsx`](../frontend/src/app/(app)/layout.tsx) — server component. Calls `auth()`; if no session, `redirect('/login')`. Renders `<AppShell>`.
- [ ] [`frontend/src/components/app-shell/AppShell.tsx`](../frontend/src/components/app-shell/AppShell.tsx) — client component. Composition:
  - `<Sidebar>` (collapsible, responsive: drawer on mobile via shadcn `Sheet`).
  - `<TopBar>` (search, notifications bell, user menu, locale switcher, theme toggle).
  - `<main>` with breadcrumb + page content slot.
- [ ] [`frontend/src/components/app-shell/Sidebar.tsx`](../frontend/src/components/app-shell/Sidebar.tsx) — nav links. Items defined in `frontend/src/config/navigation.ts` with `key`, `href`, `icon`, `featureFlag?`. The current active route uses `usePathname()`. Sections: Workspace (Dashboard, Library, Calendar, Community), Teaching (Lesson Copilot, Resources, Presentations, Assessments, ClassScribe), Students (Classrooms, Gradebook, Interventions), Settings.
- [ ] [`frontend/src/components/app-shell/UserMenu.tsx`](../frontend/src/components/app-shell/UserMenu.tsx) — avatar dropdown: profile, settings, billing (disabled), logout.

### Theme + accent color
- [ ] [`frontend/src/stores/ui-store.ts`](../frontend/src/stores/ui-store.ts) — Zustand store: `theme` (light/dark/system), `accent` (one of 8 colors), `sidebarCollapsed`, `commandPaletteOpen`. Persisted to `localStorage` AND mirrored to backend `/users/me/preferences` on change (debounced 500 ms).
- [ ] [`frontend/src/components/theme/ThemeProvider.tsx`](../frontend/src/components/theme/ThemeProvider.tsx) — listens to UI store, sets `class="dark"` on `<html>` and injects accent CSS variables.
- [ ] Accent colors: blue, emerald, amber, rose, violet, cyan, indigo, slate. Each maps to `--color-accent-50..900` overrides.

### i18n
- [ ] Install `next-intl`. Configure for App Router.
- [ ] [`frontend/messages/`](../frontend/messages/) — three JSON files. Initial keys: `common.*` (save, cancel, loading, error, retry, etc.), `auth.*`, `nav.*`, `dashboard.*`, `settings.*`. Migrate **all keys from `src/utils/i18n.ts`** in the legacy repo so feature pages already have strings; structure them into a per-feature file: `messages/<locale>/nav.json`, `messages/<locale>/lesson.json`, etc., loaded with the namespace API.
- [ ] [`frontend/src/i18n.ts`](../frontend/src/i18n.ts) — next-intl request config: locale negotiation via `Accept-Language` header on first hit, persisted to a cookie afterwards.
- [ ] Locale switcher updates the cookie and reloads the route.
- [ ] **CI guard**: a script `pnpm --filter frontend run i18n:check` ensures every key present in `en` exists in `ru` and `uz`. Stale translations are warnings, missing translations errors.

### Auth UI proper
- [ ] Polish [`(auth)/login/page.tsx`](../frontend/src/app/(auth)/login/page.tsx) — branded layout, email/password form using react-hook-form + zod, "Continue with Google" button, "Forgot password" link, "Create account" link.
- [ ] [`(auth)/register/page.tsx`](../frontend/src/app/(auth)/register/page.tsx) — same shell; full name + email + password (with strength indicator using the `passwordRule` Zod schema's checks).
- [ ] [`(auth)/forgot-password/page.tsx`](../frontend/src/app/(auth)/forgot-password/page.tsx) and `(auth)/reset-password/page.tsx`.
- [ ] [`(auth)/auth/callback/page.tsx`](../frontend/src/app/(auth)/auth/callback/page.tsx) — handles Google OAuth return.

### Error boundaries
- [ ] Root boundary: [`frontend/src/app/error.tsx`](../frontend/src/app/error.tsx) (App Router convention) + [`global-error.tsx`](../frontend/src/app/global-error.tsx) for catastrophic failures.
- [ ] Section boundary per route group: `(app)/dashboard/error.tsx`, `(app)/gradebook/error.tsx`, etc. Each renders the `<ErrorState>` from `@app/ui` with a "Reference: <requestId>" and a "Reload" button.
- [ ] Feature boundary (client component) wrapping each lazy-loaded feature, in Phase 15+.

### Settings page
- [ ] [`(app)/settings/profile/page.tsx`](../frontend/src/app/(app)/settings/profile/page.tsx) — full name, avatar (upload via Phase 11 R2 signed URL), bio, school, subject, experience years.
- [ ] [`(app)/settings/appearance/page.tsx`](../frontend/src/app/(app)/settings/appearance/page.tsx) — locale, theme, accent.
- [ ] [`(app)/settings/integrations/page.tsx`](../frontend/src/app/(app)/settings/integrations/page.tsx) — list Google Calendar / Emaktab; connect/disconnect buttons (Phase 15+).
- [ ] [`(app)/settings/notifications/page.tsx`](../frontend/src/app/(app)/settings/notifications/page.tsx) — per-channel/per-topic preferences.
- [ ] [`(app)/settings/security/page.tsx`](../frontend/src/app/(app)/settings/security/page.tsx) — change password, sessions list, "Log out everywhere".

### Dashboard placeholder
- [ ] [`(app)/dashboard/page.tsx`](../frontend/src/app/(app)/dashboard/page.tsx) — three skeleton cards: "Today's classes" (placeholder), "Recent library" (placeholder), "Quick actions" (links to lesson copilot etc.). Real data wired in Phase 14.

### Storybook (optional but recommended)
- [ ] [`packages/ui/.storybook/`](../packages/ui/.storybook/) — Storybook 8 setup; one story per primitive. Hosted as a static site in Phase 22 CI for design review.

## Implementation guidance

- **Tailwind 4 CSS-first config**: `@theme` lives in CSS, not in JS. The preset exports a CSS file you `@import` from `globals.css`.
- **shadcn copy-out**: components are copied into `packages/ui`, not added as a runtime dep. This is intentional — we own the source. When shadcn updates, we cherry-pick.
- **Avoid wrapping shadcn primitives unless we need brand variance.** The `AppButton` wrapper exists because the Button has a non-trivial icon spacing rule; the `Input` does not need a wrapper.
- **Accessibility**: every interactive element has a label. The locale switcher is a `Select` with `aria-label="Change language"`. Sidebar collapse has `aria-expanded`. Skipping these in v1 means a painful retrofit.
- **Hydration discipline**: theme state from `localStorage` is read on the client. To avoid flash-of-unstyled-content, set `<html class="dark">` server-side from the cookie set by the theme toggle. The cookie value is the user's last theme; the Zustand store reconciles with it on mount.
- **next-intl** with App Router has had a few breaking minor changes. Pin to a known stable version; check its release notes before upgrading.
- **Sidebar nav state**: don't bind to the URL via `useState`; use `usePathname()`. The active class is derived, never stored.
- **Don't over-design the dashboard**. Phase 14 owns the real layout; this phase ships a styled placeholder.

## Success criteria (verification commands)

```bash
pnpm --filter frontend dev &
pnpm --filter backend dev &
sleep 5

# Open in browser, manual checks:
# 1. http://localhost:3000 → marketing placeholder.
# 2. /login → branded form, sign in with t@example.com / GoodPass!2345 → /dashboard.
# 3. Theme toggle (light/dark) survives reload.
# 4. Locale switcher works for en/ru/uz; nav strings change accordingly.
# 5. Sidebar collapse works, breakpoint responsive.
# 6. Avatar upload completes via signed URL.
# 7. /settings/security shows your sessions list; logout-everywhere kicks you out.

# i18n CI guard
pnpm --filter frontend run i18n:check

# Type + lint
pnpm typecheck
pnpm lint

# Lighthouse (manual) on / and /dashboard — accessibility ≥ 95.
```

## Anti-goals (do NOT do in this phase)

- Do not build any feature page beyond settings + dashboard placeholder. Phases 14+.
- Do not wire the OpenAPI client. Phase 13.
- Do not implement command palette. Phase 14.
- Do not implement marketing pages. Phase 18.
- Do not configure analytics (PostHog/etc.). Roadmap.

## Trade-offs

- **shadcn vs. Material/Mantine**: shadcn wins on customization; you trade a click-to-install for owning the source. We accept the maintenance.
- **Zustand + Auth.js session**: Auth.js owns the auth slice; Zustand owns the UI slice. Two stores feels like duplication; the boundary is "server state goes through React Query/Auth.js, UI state goes through Zustand."

## Handoff to next phase

After this phase:
- The application shell is styled and accessible.
- Settings work end-to-end (profile, appearance, notifications, security).
- i18n works.
- The error boundary system is in place.

Phase 13 picks up here and replaces all hand-written API calls with an OpenAPI-generated typed client; sets up the TanStack Query patterns used by every feature page; introduces the toast/error pipeline.
