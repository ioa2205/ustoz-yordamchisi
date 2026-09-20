# Ustoz-Yordamchisi account-flow concept

## Intent

Entering Ustoz-Yordamchisi should feel like opening a calm, already-prepared teaching workspace: one clear action at a time, with the class—not the software—becoming the center of the setup.

## Visual system

- Typeface pairing: Plus Jakarta Sans (display, 400–600) with Onest (body and UI, 400–600); JetBrains Mono only for codes and step numbers.
- Palette: ink `#090B0C`, white `#FFFFFF`, muted `#68727A`, rule `#E5E8EA`, sky `#2FAFF2`, pale sky `#EAF7FD`, saffron `#FFAA24` only for meaningful attention.
- Grid: 12-column desktop grid. Authentication uses an asymmetric 4/8 split; onboarding uses a narrow 3-column progress rail and a 7-column task stage with generous empty space.
- Signature element: one edge-to-edge sky window, cropped differently on each screen, plus a single hairline that carries progress through onboarding.
- Surfaces: flat white fields and panels, one-pixel rules, restrained 10–14px radii, no floating cards, no glass, no device frame, no page shadow.
- Copy: short, specific, and teacher-facing. Public brand is always `Ustoz-Yordamchisi`.

## Flow shown

1. Sign in — email/phone methods and Google.
2. Create account — name, email, and password without a sales checklist.
3. Verify phone — six-digit code with a visible three-step state.
4. Recover access — a compact password-reset request.
5. Welcome — explains why setup exists and starts with the teacher.
6. About you — subject and teaching experience in one composed screen.
7. First class — class name, grade, subject, and school.
8. Add students — paste/import/manual options with a small roster preview.
9. Ready — summarizes what Ustoz-Yordamchisi now knows and offers one primary next action.

## Prompts

Every prompt uses `01-home-approved.png` and `02-dashboard-approved.png` as style references only. Preserve their editorial restraint, sky color, typography hierarchy, flat product UI, and generous white space; do not copy their layouts.

### 01 — Sign in

Flat edge-to-edge 16:9 desktop account screen for Ustoz-Yordamchisi. Asymmetric 4/8 split. Left is a full-height bright natural blue sky and soft white cloud crop, with the small black wordmark `Ustoz-Yordamchisi` at top and the restrained line `Your class is where you left it.` low on the panel. Right is white with a compact top utility row and a narrow form column aligned slightly left of center. Large display heading `Welcome back.` Short line `Pick up where you left off.` Tabs `Email` and `Phone`; fields `Email` and `Password`; black primary button `Sign in`; quiet outlined `Continue with Google`; footer `No account yet? Create one`. Plus Jakarta Sans display, Onest UI, JetBrains Mono only for data. Hairline borders, almost no shadow, restrained radii. No icons except functional ones, no illustration, no mockup frame, no gradient, no glass, no excessive text.

### 02 — Create account

Flat edge-to-edge 16:9 desktop sign-up screen for Ustoz-Yordamchisi, using the same account system. White working area occupies two thirds; a slim sky-and-cloud panel occupies the left third. Wordmark top left. On sky, one large editorial sentence: `Start with one class.` On white: eyebrow `New account`, heading `Create your account`, subline `We’ll shape the workspace around your teaching next.` Fields `Full name`, `Email`, `Password`; one subtle password strength rule; black button `Create account`; outlined `Continue with Google`; footer `Already have an account? Sign in`. Restrained typography, generous white space, flat one-pixel borders, tiny saffron accent only on password guidance. No benefit checklist, no floating cards, no generic SaaS decoration.

### 03 — Phone verification

Flat edge-to-edge 16:9 desktop verification screen in the same Ustoz-Yordamchisi account system. Narrow sky window on the left with wordmark and the sentence `One quick check.` White task area on the right. Small horizontal progress `Number — Verify — Ready`, with Number complete, Verify active in sky blue, Ready quiet gray. Heading `Enter the code.` Body `Sent to +998 90 ••• 12 34.` Six separate square code cells with monospaced digits, a black `Verify and continue` button, quiet links `Send it again` and `Use a different number`. Large negative space, exact alignment, hairline rules, no shield illustration, no glowing security imagery, no unnecessary cards.

### 04 — Recover access

Flat edge-to-edge 16:9 desktop password-recovery screen matching Ustoz-Yordamchisi marketing. Mostly white, with a narrow vertical crop of clear Uzbek sky and clouds at far left. Wordmark at top. Small back link `Back to sign in`. Editorial heading `Let’s get you back in.` Body `Enter the email linked to your account.` One email field, black button `Send reset link`, small support link. A thin blue rule runs from the sky edge to the form heading. Quiet, reassuring, sparse. No lock illustration, no generic security badge, no gradient or page shadow.

### 05 — Onboarding welcome

Flat edge-to-edge 16:9 desktop onboarding screen for Ustoz-Yordamchisi. White page with a narrow left progress rail containing wordmark, title `Set up your workspace`, four steps `You`, `First class`, `Students`, `Ready`, and `About a minute` at the bottom. A vertical hairline with one sky-blue active segment. Main stage is editorial and asymmetrical: eyebrow `Welcome`, very large heading `Let’s make this useful, Madina.`, body `Tell us about one class. Ustoz-Yordamchisi will remember the students, lessons and results from there.` Three quiet inline proof lines, not cards: `Your drafts stay editable`, `You can change this later`, `Your class data stays yours`. Black button `Begin`. One small sky rectangle cropped along the far right edge as the only image. No illustration and no feature grid.

### 06 — About you

Flat edge-to-edge 16:9 desktop onboarding screen in the same system. Left progress rail shows step `You` active. Main white stage asks one composed question: eyebrow `About you`, large heading `What do you teach?` followed by a refined two-column set of plain bordered subject rows: Mathematics selected, Physics, Chemistry, Biology, English, Uzbek language, History, Computer science. Below, one compact segmented line `Teaching experience` with `New`, `1–3 years`, `4–9 years`, `10+ years`, with 4–9 years selected. Black `Continue` button and quiet `Back`. Blue active state, hairline borders, huge breathing room, no colorful icons, no rounded card grid.

### 07 — First class

Flat edge-to-edge 16:9 desktop onboarding screen for Ustoz-Yordamchisi. Left progress rail shows `First class` active. Main stage has eyebrow `Start with one class`, large heading `Which class should we remember first?` A clean editorial form with fields `Class name` containing `9-A`, `Subject` containing `Algebra`, `Grade` containing `9`, and optional `School` containing `School 110, Tashkent`. On the right, a narrow pale-sky context note separated by a vertical rule: `This becomes the home for its lessons, students and results.` Black `Continue` button, quiet `Back`. Flat fields, minimal icons, no form card or floating panel.

### 08 — Add students

Flat edge-to-edge 16:9 desktop onboarding screen for Ustoz-Yordamchisi. Left progress rail shows `Students` active. Main stage heading `Who is in 9-A?` Body `Add the roster now, or bring it later.` Three compact text actions in a single horizontal rule-led row: `Paste a list`, `Import a file`, `Add manually`, with Paste active in blue. Large simple paste area containing four realistic Uzbek student names on separate lines. A slim live roster preview on the right shows `4 students` and the names, separated by a vertical hairline, not a card. Black button `Add 4 students`, secondary text `Skip for now`, quiet Back. One small saffron dot marks a duplicate-name warning. No generic upload illustration, no icon-card grid.

### 09 — Ready

Flat edge-to-edge 16:9 desktop completion screen for Ustoz-Yordamchisi. Left progress rail shows all four steps complete with thin blue marks and `Ready` active. Main stage: small eyebrow `Ready`, large heading `9-A has a place to begin.` Body `Ustoz-Yordamchisi now knows the teacher, the class and the roster. The first draft won’t start from zero.` Beneath, one flat summary ledger with four rule-separated rows: `Teacher — Madina Rahimova`, `Class — 9-A`, `Subject — Algebra`, `Students — 4`. One black primary button `Plan the first lesson`; quiet secondary link `Go to dashboard`. At far right, a tall sky-and-cloud crop aligned to the page edge, containing one small saffron circle as a sunrise-like accent. Calm, conclusive, sparse; no confetti, celebration illustration, glowing effects, or giant checkmark.
