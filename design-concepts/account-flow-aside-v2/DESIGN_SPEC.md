# Ustoz-Yordamchisi account flow — v2

## Direction

The flow uses the same editorial system as the approved marketing pages: large black grotesk headings, compact product UI, one-pixel rules, bright natural blue, restrained radii, and deliberate empty space. The layouts are asymmetric and grid-led so each screen feels composed rather than emitted from a reusable centered-card template.

The generated screens are implementation references at 1672 × 941. Rebuild them with real components, text, focus states, validation, and responsive behavior rather than using the PNGs as page backgrounds.

## Sky decision

The sky is a signature and a pacing device, not a universal background.

- `01-sign-in.png`: immersive sky on the left establishes the brand world.
- `02-create-account.png`: immersive sky moves to the right so the second entry screen feels related without becoming a mirror.
- `03-phone-verification.png`: no sky photo; a thin blue progress rule carries the identity.
- `04-password-recovery.png`: one small sky crop provides reassurance without overwhelming the task.
- `05-onboarding-welcome.png`: pale-blue editorial field and step number; no sky photo.
- `06-onboarding-about-you.png`: no sky photo; blue is reserved for selection and progress.
- `07-onboarding-first-class.png`: no sky photo; a pale-blue context ledger supports the form.
- `08-onboarding-students.png`: no sky photo; the blue active textarea and progress state are enough.
- `09-onboarding-ready.png`: the full-height sky returns on the right to close the sequence.

This creates a clear rhythm: arrival, focused work, completion.

## Visual system

- Ink: `#090B0C`
- White: `#FFFFFF`
- Muted text: `#68727A`
- Rules: `#E5E8EA`
- Sky: `#2FAFF2`
- Pale sky: `#EAF7FD`
- Saffron: `#FFAA24`, used only for meaningful attention
- Display type: Plus Jakarta Sans, 400–600
- UI/body type: Onest, 400–600
- Mono: JetBrains Mono for codes, timers, indexes, and step numbers
- Field and button radius: 8px target, 10px maximum
- Shadows: none for panels; only native focus/interaction affordances in implementation

## Flow structure

Authentication screens use different asymmetric compositions but share typography, control proportions, spacing, and action hierarchy. Onboarding uses a fixed progress rail and a main task stage. The rail must remain visually stable between steps so only the task area appears to advance.

1. Sign in — immersive brand entry with email/phone tabs.
2. Create account — reverse composition, minimal account fields, one small password hint.
3. Verify phone — progress-first utility screen with six OTP cells.
4. Recover access — sparse email recovery with a small sky fragment.
5. Welcome — explains why setup exists and introduces the four-step rail.
6. About you — subject and experience selection without icons or cards.
7. First class — compact form plus a context ledger.
8. Students — paste/import/manual modes with a live roster ledger.
9. Ready — summary ledger, primary next action, and the returning sky.

## Generation prompt system

All screens were generated as high-fidelity `ui-mockup` assets with the approved marketing home and product dashboard as visual references, plus the corresponding v1 account screen as a content reference. The shared constraints were:

> Production-ready 16:9 desktop UI for Ustoz-Yordamchisi. Human-designed editorial composition; strong black typography; white canvas; precise one-pixel rules; restrained bright blue; generous but useful negative space; realistic controls; 8–10px radii; almost no shadows. Preserve exact interface copy. Avoid generic AI styling, gradients, purple, glassmorphism, glow, blobs, 3D icons, floating cards, excessive rounding, fake device frames, duplicated controls, gibberish text, and Aside branding.

Each screen then added its exact copy, layout, state, and sky treatment documented above. Targeted edit prompts corrected the sign-in wordmark to `Ustoz-Yordamchisi` and the first-class context heading to `This becomes the home for` while preserving the remaining composition.

## Implementation notes

- Keep authentication form widths between 520px and 720px at the reference desktop size.
- Keep interactive targets at least 44px high.
- Treat blue text as links only when it performs an action.
- Add visible focus rings that do not shift layout.
- On mobile, move the onboarding rail into a compact horizontal step indicator and place sky fields above or below the task, never behind form text.
- Preserve the v2 content hierarchy if individual controls need to change for product accuracy.
