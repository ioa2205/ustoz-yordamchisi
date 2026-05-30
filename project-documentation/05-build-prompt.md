# Build Prompt — National Teacher Survey Platform

**How to use this file**
Open a fresh Claude Code session in a new empty folder. Paste the entire prompt below as your first message, and attach all four reference files (`01-survey-english.md`, `02-survey-uzbek.md`, `03-survey-russian.md`, `04-architecture-and-analytics.md`) to that message. Claude Code will scaffold the project from scratch.

---

## ============================================================
## START OF PROMPT — copy from here
## ============================================================

You are a senior full-stack engineer building a production-grade, government-quality survey platform for a national teacher research study in Uzbekistan. The results of this study will be presented to the Ministry of Public Education of the Republic of Uzbekistan. Design, code quality, accessibility, and privacy must meet that bar — not "MVP," not "scrappy startup," but the level a serious research institute would publish.

You have access to four reference files attached to this message:

- `01-survey-english.md` — the master survey instrument with all 68 questions, branch logic, and research goals. This is the single authoritative source for question text, options, types, and conditional flow.
- `02-survey-uzbek.md` — the Uzbek-language version (Latin script). Use this verbatim for the Uzbek UI.
- `03-survey-russian.md` — the Russian-language version. Use this verbatim for the Russian UI.
- `04-architecture-and-analytics.md` — the data architecture, variable catalogue, ten cross-analyses, and publishing principles. The admin dashboard you build must surface all ten cross-analyses from this file.

Read all four files in full before writing any code.

---

## 1. What you are building

Two integrated surfaces sharing one backend:

**A. Public Survey Web App**
A trilingual, anonymous, mobile-first survey that 5,000–20,000 Uzbek teachers will complete on their phones over the next 12 months. Most users will be on Android in the 360–414 px viewport range, often on slow mobile data. Conversion (start → complete) and trust are the two metrics that matter.

**B. Admin Research Dashboard**
A password-protected analytics dashboard for the research team. Live response monitoring, the ten cross-analyses from the architecture doc, open-text browsing, and CSV export — all clean enough to demo to a minister without apology.

There is no third surface. No login for teachers. No social features. No marketing pages.

---

## 2. Locked technology decisions

These are settled. Do not deliberate, do not propose alternatives.

- **Framework:** Next.js 15+ with App Router, TypeScript strict mode
- **Database:** PostgreSQL 16 (single database, multiple tables)
- **ORM:** Prisma
- **Styling:** Tailwind CSS v4 + shadcn/ui components, customised to the design system below
- **Forms:** React Hook Form + Zod schemas
- **Charts (admin dashboard):** Recharts
- **Internationalisation:** A typed JSON dictionary loaded per locale; no heavy i18n library needed. Three locales: `uz` (default), `ru`, `en`.
- **Auth (admin only):** Single shared admin password stored as bcrypt hash in `ADMIN_PASSWORD_HASH` env var, verified via a server action that sets a signed httpOnly session cookie. No user accounts table. No NextAuth needed.
- **Deployment target:** Must run on Vercel **and** in a Docker container against a self-hosted Postgres. The team will choose hosting later — your code must support both.
- **Node version:** 20 LTS minimum
- **Package manager:** pnpm

Do not add: Sentry, PostHog, Google Analytics, Meta Pixel, Mixpanel, Plausible, or any third-party tracking — no exceptions. Self-hosted server logs only.

---

## 3. Repository layout

```
/
├── app/                          # Next.js App Router
│   ├── (survey)/                 # Public survey routes
│   │   ├── page.tsx              # Language selection
│   │   ├── start/                # Institution type selection
│   │   ├── s/[section]/          # Section flow
│   │   └── done/                 # Closing screen + optional email
│   ├── admin/                    # Password-protected admin
│   │   ├── login/
│   │   ├── overview/
│   │   ├── cross-tabs/
│   │   ├── open-text/
│   │   ├── responses/[id]/
│   │   └── export/
│   └── api/
│       ├── responses/            # POST partial + POST final
│       └── admin/                # All admin endpoints
├── lib/
│   ├── questions/                # SINGLE SOURCE OF TRUTH
│   │   ├── schema.ts             # Zod types
│   │   ├── tree.ts               # The 68-question tree definition
│   │   ├── branching.ts          # Pure functions: nextQuestion, isVisible
│   │   └── locales/
│   │       ├── uz.json
│   │       ├── ru.json
│   │       └── en.json
│   ├── db/                       # Prisma client + repositories
│   └── privacy/                  # Suppression rules, anonymity guards
├── components/                   # Shared UI
├── prisma/
│   └── schema.prisma
├── scripts/
│   └── seed-pilot.ts             # Seed 100 fake responses for dev
└── public/
    └── fonts/                    # Self-hosted; no Google Fonts CDN
```

---

## 4. The single source of truth — the question tree

You will define every question once, in TypeScript, in `lib/questions/tree.ts`. Translations live in `lib/questions/locales/{uz,ru,en}.json`, keyed by the question/option ID. This file drives:

- the rendered survey UI
- server-side answer validation
- admin dashboard labels
- CSV export column headers and value labels

Every question must include: `id`, `section`, `type` (one of `single_choice | multi_choice | ranking | rating | open_text | yes_no | ui_selection`), `optional` flag, list of options with stable `value` keys, and `conditionalOn` rules referencing other question/option pairs.

The branching engine (`lib/questions/branching.ts`) must be **pure functions** operating on the partial response state. The same engine runs in the browser (to decide what to show next) and on the server (to validate that a submitted set of answers respects the branch rules — reject answers to questions that were never supposed to be shown).

Hand-build this tree from `01-survey-english.md`. Then have a typecheck pass verify every `id` referenced in a `conditionalOn` rule actually exists. Then verify every translation key in the three locale files matches a `tree.ts` ID. Fail the build if any of these are out of sync.

---

## 5. Database schema

One PostgreSQL database. Three tables. No foreign keys between `responses_*` and `emails`.

```prisma
model Respondent {
  responseId         String     @id @default(uuid()) @map("response_id")
  startedAt          DateTime   @default(now())     @map("started_at")
  completedAt        DateTime?                       @map("completed_at")
  language           Locale
  institutionType    InstitutionType?                @map("institution_type")
  region             String?
  durationSeconds    Int?                            @map("duration_seconds")
  source             EntrySource @default(WEB)
  isPilot            Boolean    @default(false)     @map("is_pilot")
  answers            Answer[]

  @@index([institutionType, region])
  @@index([completedAt])
  @@map("respondents")
}

model Answer {
  id                 BigInt     @id @default(autoincrement())
  responseId         String                          @map("response_id")
  questionId         String                          @map("question_id")
  optionValue        String?                         @map("option_value")
  freeText           String?    @db.Text             @map("free_text")
  rankPosition       Int?                            @map("rank_position")
  ratingValue        Int?                            @map("rating_value")
  respondent         Respondent @relation(fields: [responseId], references: [responseId], onDelete: Cascade)

  @@index([questionId])
  @@index([responseId])
  @@map("answers")
}

model EmailSubscription {
  id                 BigInt     @id @default(autoincrement())
  email              String     @unique
  preferredLanguage  Locale                          @map("preferred_language")
  createdAt          DateTime   @default(now())     @map("created_at")

  @@map("emails")
}

enum Locale { uz ru en }
enum InstitutionType { public private presidential specialized learning_center }
enum EntrySource { WEB TELEGRAM }
```

**Critical:** `EmailSubscription` has no foreign key to `Respondent`, and no shared column that could be used to correlate them. Add a check in the API layer that rejects any admin query attempting to join the two tables.

Append-only invariant: never `UPDATE` or `DELETE` from `answers` once a respondent has completed. Save-and-resume uses a server-side partial buffer that only gets persisted to `answers` on final submit.

---

## 6. Survey UX requirements

### 6.1 Flow
1. **Language selection** — full screen, three large buttons, no other UI. Sets locale cookie.
2. **Welcome + privacy promise** — one short screen. The promise from the source files, rendered prominently. "Start" button.
3. **Institution type** — full screen, five large cards, one-line description under each.
4. **Section flow** — sections rendered as defined in source. Show one question per screen on mobile (`< 768 px`), grouped questions per screen on desktop where natural. Progress indicator at top: "Section X of 9" (not percentage — branching makes percentages misleading).
5. **Per-section privacy banner** — at the top of Sections 0, 5, and 8, exactly as defined in source.
6. **Section open question for S7Q7 and both S9 questions** — full-screen mode, generous spacing, no other UI elements. These must feel important.
7. **Closing screen** — thank-you message + optional email field. Email submission is a separate API call (does not block "Done").

### 6.2 Question rendering

- `single_choice` — vertical list of radio buttons styled as full-width tappable cards. Selected state is clear (border + tint).
- `multi_choice` — same as single but with checkboxes. Cap selections where source specifies "up to N" — enforced and shown in UI ("Pick up to 3 — 1 remaining").
- `ranking` — drag on desktop, tap-to-promote on mobile. Show numeric rank badges. Do not require all items ranked; the source asks for top 3 only.
- `rating` (1–5) — five large buttons with labelled endpoints. Min tap target 48 × 48 px.
- `open_text` — textarea with character counter, soft limit enforcement (warn at 90% of limit, hard stop at 100%).
- `yes_no` — two large side-by-side buttons.

### 6.3 Language toggle
Persistent toggle in top bar throughout the survey. Switching language must preserve every answer already given. Implemented via cookie + client-side state hydration.

### 6.4 Save and resume
- Every answered question is buffered to a partial-state server endpoint (debounced, 500 ms) and to `localStorage` as backup.
- A respondent who closes the browser and returns to the same URL within 7 days is offered "Continue where you left off" if a partial state cookie exists.
- The partial buffer is wiped on successful final submission.
- No email or login required for resume; the partial state lives in a signed session cookie + matching server-side `partial_responses` row (this table is NOT in the prod schema above — design it yourself, and delete the row on submission).

### 6.5 Accessibility (non-negotiable)
- WCAG 2.1 AA contrast ratios throughout.
- Full keyboard navigation, including ranking question.
- Focus visible on every interactive element.
- `aria-live` announcements when section changes.
- Screen-reader labels on every input.
- Respect `prefers-reduced-motion`.
- All copy in three languages — including error messages, button labels, aria-labels.

### 6.6 Mobile-first details
- Minimum touch target 44 × 44 px (Apple guideline); prefer 48.
- Fixed bottom action bar on mobile with Back / Next, never floating where it can be missed.
- Avoid modals on mobile; use full-screen sheets.
- Test at 360 × 640 viewport explicitly.

### 6.7 Polish
- 200 ms ease transitions between sections, no aggressive animation.
- Skeleton states, not spinners.
- Inline form errors in calm prose, never red shouting.
- Optional questions clearly labelled in the question text, with a "Skip" affordance.

---

## 7. Admin dashboard requirements

### 7.1 Auth
- One route `/admin/login` accepting a password.
- Password is verified against `ADMIN_PASSWORD_HASH` env var (bcrypt). Use `argon2` if you prefer — pick one and document.
- Rate-limit failed attempts to 5 / 15 min per IP.
- On success, set httpOnly signed session cookie, 12-hour expiry.
- All `/admin/**` routes require this cookie.

### 7.2 Overview page (`/admin/overview`)
Live-updating (polling every 30 s; SSE optional). Sections, in this order:

1. **Headline numbers** — total responses (in-progress vs completed), median completion time, last-24-hour count.
2. **By language** — donut chart.
3. **By institution type** — horizontal bar chart with counts and percentages.
4. **By region** — horizontal bar chart with all 14 viloyats + Tashkent shahri. Cells with N < 30 visibly tagged "Sample too small to publish" but the count is still visible to the admin.
5. **Submissions over time** — daily line chart, last 30 days.
6. **Completion funnel** — language-selection → institution → section 0 → … → done, with conversion at each step.

### 7.3 Cross-tabs page (`/admin/cross-tabs`)
Each of the **ten cross-analyses listed in `04-architecture-and-analytics.md` section 3** renders as its own card with title, the policy question it answers, and a chart (heatmap or stacked bar, your choice per cut). Cells with N < 30 are suppressed and visibly labelled. Admin can switch any cut between "absolute counts" and "% within row."

### 7.4 Open-text browser (`/admin/open-text`)
- Sidebar filter: question (defaults to all open-text questions across the survey), institution type, region, gender, experience band, language.
- Table: one row per response, columns = response_id (anonymous), question_id, answer text, demographics summary.
- Full-text search across answers.
- Pagination (50 per page).
- A "Mark for follow-up coding" toggle that persists to a small `open_text_tags` table — useful for thematic coding workflows.

### 7.5 Individual response viewer (`/admin/responses/[id]`)
Used only for QA, not for analysis. Shows one respondent's full path in question order with their answers. No name, no IP — just `response_id`, demographics, language, source, completed_at.

### 7.6 Export (`/admin/export`)
Three buttons:
1. **Long-format CSV** — one row per answer. Columns: `response_id`, `question_id`, `option_value`, `free_text`, `rank_position`, `rating_value`.
2. **Wide-format CSV** — one row per respondent, one column per question. Multi-select questions become multiple boolean columns. Open-text becomes one column.
3. **Email list CSV** — `email`, `preferred_language`, `created_at`. Generated from the `emails` table alone. **Must show a confirmation dialog** explaining that this file must never be combined with the response files.

Each export filename includes ISO timestamp. Each export logs an `export_audit` row (admin action, timestamp) for accountability.

### 7.7 Privacy guards in admin
- Whenever the admin views or exports data containing free-text combined with demographics, show a non-blocking banner: "Quote attribution discipline — verify these combinations cannot identify a respondent before external publication."
- The "join emails to responses" attempt at the SQL level returns an error, intentionally. There is no admin UI affordance to do it.
- Never display IP, user agent, or session cookie — they should not be stored.

---

## 8. Design system (Minister-presentable bar)

Pick once, apply everywhere.

- **Typography:** One serif display face (e.g. self-hosted Source Serif 4 or similar) for headings; one geometric sans (e.g. Inter, self-hosted) for body. Set up a clean type scale (12 / 14 / 16 / 18 / 22 / 28 / 36 / 48).
- **Colour palette:** Restrained, institutional.
  - Primary: deep teal `#0B5563` (or you may pick a similar dignified shade)
  - Accent: warm sand `#D9C8A9`
  - Surface: `#FAFAF7` (warm off-white) and `#FFFFFF`
  - Ink: `#1A1F23` text, `#5A6066` secondary
  - Success / warning / error: muted, not vivid
  - Verify all combinations clear WCAG AA contrast
- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 px.
- **Radius:** 8 px for buttons and cards, 16 px for sheets. No sharp corners, no extreme roundness.
- **Shadows:** Subtle, layered. Avoid heavy drop shadows.
- **Iconography:** Lucide icons only. Stroke weight 1.5. Used sparingly.
- **Voice in UI:** Calm, respectful, complete sentences. Match the tone of the survey itself.
- **No emoji** anywhere in the UI.
- **No stock illustrations**, no abstract gradients, no "tech startup" visual cues. Think a research institute, a national library, a quality newspaper — not a SaaS dashboard.

The admin dashboard inherits the same system but with denser layouts and chart-friendly neutrals.

---

## 9. Privacy hard rules — enforced in code, not just policy

1. No analytics SDKs of any kind.
2. No third-party fonts from CDN (self-host).
3. No IP address or user-agent storage beyond an in-memory rate-limit window.
4. `emails` table has zero columns that allow correlation with `respondents`.
5. Any admin query that even looks like a join between those tables raises a runtime error in the data layer.
6. Regional cells with N < 30 are masked in the admin UI's "publishable view" toggle.
7. CSV exports do not include any field not in the schema above (no auto-collected metadata).
8. The optional email submission on the closing screen sends to its own endpoint, fired after the response is already submitted. The response_id is never passed to the email endpoint.

---

## 10. Anti-patterns — do not do these

- Do not require login for the survey.
- Do not add a "share on social media" affordance anywhere.
- Do not show progress as a percentage.
- Do not auto-submit on idle.
- Do not validate only client-side. The branching engine must run server-side too.
- Do not store any field labelled "optional" in a way that makes it look required.
- Do not embed external scripts (chat widgets, support widgets, anything).
- Do not show a cookie consent banner — you are not setting tracking cookies. Set only the essential session/locale cookies, document them in a `/privacy` page, done.
- Do not ship a single hardcoded English string. Every visible string flows through the locale dictionary.
- Do not invent question wording. Use the three language files verbatim.

---

## 11. Build order (suggested)

1. Initialise repo: Next.js + TS strict + Tailwind v4 + shadcn/ui + Prisma + Postgres docker-compose.
2. Define `lib/questions/tree.ts` + locale JSONs from the source files. Write a validation script that runs in CI to check tree/locale consistency.
3. Database schema + migrations + seed script with 100 fake responses for dev.
4. Survey UI skeleton: language → institution → first section. Get the visual system right before scaling.
5. Branching engine + remaining sections.
6. Partial state save + resume.
7. Submit pipeline with server-side validation.
8. Admin auth + overview page.
9. Cross-tabs page (all ten cuts).
10. Open-text browser + individual response viewer.
11. CSV exports + audit log.
12. Accessibility pass + mobile QA at 360 px.
13. Lighthouse pass: target Performance ≥ 90, Accessibility ≥ 95, Best Practices = 100, SEO ≥ 90.
14. Privacy verification: open devtools network tab, confirm no third-party requests anywhere.
15. Production Dockerfile + Vercel config + README with deploy instructions.

---

## 12. Definition of done

- [ ] All 68 questions render in all 3 languages, exactly matching the source files.
- [ ] All branching rules in `01-survey-english.md` are enforced both client- and server-side.
- [ ] A teacher can complete the survey end-to-end on a 360 px viewport in under 18 minutes.
- [ ] Submit succeeds and the response is visible in the admin dashboard within 2 seconds.
- [ ] Admin dashboard renders all ten cross-analyses from the architecture doc.
- [ ] Both long-format and wide-format CSV exports work and produce identical respondent counts.
- [ ] Lighthouse scores meet the targets in step 13.
- [ ] Network tab shows zero third-party requests during a full survey completion.
- [ ] Pilot mode flag exists and isolates `is_pilot = true` responses out of all admin metrics by default.
- [ ] README documents: env vars, local dev setup, Vercel deploy, Docker deploy, how to rotate the admin password, how to back up the database.
- [ ] A short `SECURITY.md` documents the privacy guarantees and how each is enforced in code.

---

## 13. What to ask the user before starting

Before generating any code, ask the user to confirm:
1. Preferred deployment target for the first launch (Vercel or self-hosted Docker)?
2. Postgres instance — local Docker for dev, what for production?
3. Domain name and any SSL constraints?
4. Should pilot mode be on by default for the first 100 responses?
5. Any preference between bcrypt and argon2 for admin auth?

If the user defers any of these, default to: Vercel + Vercel Postgres for dev, decide prod later; pilot mode on by default; argon2.

After confirming, begin the build. Show your plan as a short checklist, then execute step by step, reporting concise progress at each milestone.

## ============================================================
## END OF PROMPT — copy up to here
## ============================================================
