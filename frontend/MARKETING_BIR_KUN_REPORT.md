# Bir kun marketing implementation

Implemented the whole marketing surface from `design-concepts/home-bir-kun/IMPLEMENTATION_PLAN.md` on branch `feat/marketing-bir-kun`. The work was initially kept uncommitted as requested; the user subsequently authorized committing and pushing it. No pull requests or deployments were made. The pre-existing changes and untracked files in `design-concepts/` were left alone.

## October 4 polish

- Removed outlines from sheets, cards, form fields, notices and secondary controls. Form fields use a soft fill; keyboard focus remains visible.
- Retired About from navigation and the sitemap; `/about` permanently redirects to `/product`. Useful curriculum, teacher-control and school-data points remain on Product and Schools.
- Rewrote the active marketing copy independently in English, Uzbek and Russian. Removed location taglines and the empty popularity claim. Prices, plan limits and legal clauses retain their meaning; legal introductions are shorter.
- Replaced the icon with a navy U and amber dot, plus ICO, Apple touch and 192/512px app icons. Icon URLs are versioned to refresh cached favicons.
- Typecheck, locale-key validation and the existing 17 marketing tests passed. Targeted desktop/mobile previews of Pricing, Contact and Home showed no box borders or horizontal overflow. The About redirect, favicon and manifest worked, with no browser errors. Screenshots are in `screenshots/marketing/polish/`. The full original audit below was not repeated.

## Original implementation: files by phase

Paths below are relative to `frontend/`.

| Phase | Files and outcome |
| --- | --- |
| 0 — baseline | Read the plan and prototype. Typecheck, lint and i18n passed. Marketing tests: 2 files, 13 tests passed. |
| 1 — shell and system | `src/app/(marketing)/layout.tsx`; `src/styles/marketing-day.css`; `src/components/site/{SiteHeader,SiteFooter,primitives,sections}.tsx`; `src/components/site/day/{sky-shader,sky-driver}.ts`; `src/components/site/day/{DaySky,HeroVeil,DayClock,DayRail,LangSwitch,kit}.tsx`; `messages/{uz,ru,en}/site.json`. Added locally scoped fonts, the prototype shader, the layout-owned sky loop, flat fallback tints, clock, progress rail, header, drawer, footer and shared page/section/sheet components. |
| 2 — home | `src/app/(marketing)/page.tsx`; `src/components/site/day/{sheets-home,DecisionChips}.tsx`. Ported the morning note, comparison, continuity thread, register, native decision radios, handwritten draft and closing. |
| 3 — product | `src/app/(marketing)/product/page.tsx`; `src/components/site/day/sheets-product.tsx`. All eight sections and the three product anchors. |
| 4 — schools | `src/app/(marketing)/for-schools/page.tsx`; `src/components/site/day/sheets-schools.tsx`. School week, library with numeric dates, roles, pilot thread and assurances. |
| 5 — pricing | `src/app/(marketing)/pricing/page.tsx`. Three plans in one sheet, featured teacher plan, assurances and the existing FAQ component. Long school prices use a smaller display size to fit Russian phone layouts. |
| 6 — about | `src/app/(marketing)/about/page.tsx`. Preserved the photograph, priority/sizes and Wikimedia licence attribution. |
| 7 — contact and legal | `src/app/(marketing)/contact/page.tsx`; `src/components/site/{ContactForm,LegalPage}.tsx`. Contact form changes are wrapper class names only. Privacy and Terms share the new opening and reading sheet; their route files and all legal text remain unchanged. |
| 8 — cleanup and checks | Removed `src/styles/marketing-aside.css`, `src/components/site/{approved-mocks,mocks}.tsx`, `public/marketing/sky-field-v1.png`. Updated `public/marketing/ASSET_NOTES.md`; retained v2 for account screens. Updated `scripts/{shot-marketing,axe-marketing}.mjs`; added `scripts/check-marketing-day.mjs`, `test/marketing/day.spec.ts` and this report. |

## Original implementation: verification

| Check | Result |
| --- | --- |
| `pnpm --filter frontend typecheck` | Passed. |
| `pnpm --filter frontend lint` | Passed: `No ESLint warnings or errors`. Next's lint command emits its existing deprecation notice. |
| `pnpm --filter frontend i18n:check` | Passed: `all locale keys are present`. |
| `pnpm --filter frontend exec vitest run test/marketing` | Passed: 3 files, 17 tests. The four added tests cover interpolation, clock rounding, rail indexing and boundary cases. |
| Copy comparison against HEAD | Every pre-existing value is identical except the prescribed `mock.dashboard.date` correction, in all three languages. Pricing, units, features, legal and metadata copy are unchanged. No existing keys were removed. |
| Protected files | No diff in `site.css`, `account.css`, `controls.tsx`, Reveal, FAQ, PageTransition, navigation, marketing SEO or redirects. Contact validation/submission logic unchanged. |
| Removed-file importer search | No remaining imports or references to the removed stylesheet, mock components or v1 sky asset. |
| `git diff --check` | Passed. Git reports its ordinary LF-to-CRLF notices. |
| `pnpm --filter frontend build` | Passed for the final source. The first build emitted dependency/Edge Runtime and Sentry configuration warnings in unchanged auth/runtime code; the final cached build compiled successfully. |
| `node scripts/shot-marketing.mjs` | Passed: 48 screenshots (8 routes × 3 languages × 2 sizes); no horizontal overflow in 96 route/language/width checks at 360/390/414/768. |
| `node scripts/check-marketing-day.mjs` | Passed: every section clock and 22:00 footer in 48 route/language/size combinations; 222 section captures. No runtime exceptions. Keyboard, language switching, anchors, FAQ, contact states, fallback rendering, theme isolation and account navigation checks passed. |
| Animation lifecycle | Reduced motion draws only on events; normal motion resumes drawing; a simulated `visibilitychange` pauses/resumes WebGL drawing. |
| `node scripts/axe-marketing.mjs` | Passed: `Total violations: 0; failed routes: 0`, across 48 scans (8 routes × 3 languages × live/fallback modes). Canvas contrast is reviewed visually, as described below. |
| Final fallback verification | Passed after the header corrections: all eight no-JavaScript/no-WebGL routes, header colours/backdrops, form hydration guard and the interaction/motion/account checks. |

The screenshot scripts cover all eight routes in `uz`, `ru` and `en` at 1440 and 390 pixels, and overflow at 360/390/414/768. The extra runtime script captures each section at its real scroll position: a full-page screenshot can show a fixed sky only at the initial viewport. It also checks no-JavaScript/no-WebGL fallbacks, reduced motion, persistent canvas navigation, clocks, keyboard controls, language switching, anchors, FAQ and contact states.

The production vertex and fragment shader strings were compared with the prototype and are identical (normalising file line endings only).

Generated screenshots are local, gitignored files under `screenshots/marketing/` and `screenshots/marketing/day/`.

The local production preview is running at `http://localhost:3000`. To restart it later, run `pnpm --filter frontend start`; for further edits use `pnpm --filter frontend dev` instead. The detailed accessibility output is `screenshots/marketing/axe-all.json`.

## Departures and verification limits

- The plan asks for a commit per phase. The user's initial instruction held all commits until implementation and verification were complete; the completed redesign is being committed together following the user's approval.
- Browser verification moved from the dev server to a local production preview after repeated dev requests took 40–60 seconds. No site was deployed.
- The screenshot harness defaults to DPR 1 and a 60-second screenshot timeout. Its earlier DPR 2 captures exhausted resources on the 8 GB machine. Layout widths remain exactly those required by the plan. Both scripts now fail their exit status on violations or failed routes.
- Contact's short final section made its 20:20 stop unreachable and placed its centre after the pinned footer centre on a tall desktop viewport. Its direct-contact section now has a minimum height of one viewport, preserving the specified sampling geometry and timetable.
- Before JavaScript is ready, the header has a day/night backdrop so it stays readable on Contact's night opening. Once ready it uses the prototype's transparent/frosted treatment. The shell's base fallback colour follows its opening section. In no-WebGL mode, daytime navigation uses full ink because the prototype's muted ink measured 4:1 on the flat midday blue, below the 4.5:1 threshold.
- axe treated the fixed canvas as the shell's base colour, producing false contrast failures for offscreen night sections. The harness checks all structural WCAG rules with WebGL, then all rules including contrast with the actual no-WebGL section tints. Decorative `aria-hidden` mock content is excluded; the interactive decision group remains included. Actual canvas contrast requires visual review against the plan's tone rule and is not claimed as automatically measurable.
- Contact success/error tests intercept the API and use a fictional address. They verify the existing request payload and UI states without sending a real message; backend delivery is not tested.
- No pre-change screenshot of `/login` was available from phase 0. Protected account files and v2 assets remain unchanged; a historical pixel comparison cannot be claimed. The runtime check additionally compares account colours, fonts and backgrounds before and after client navigation through marketing.
