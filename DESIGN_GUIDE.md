# DESIGN_GUIDE.md

> **Prime directive:** Never build a generic interface. Default output is forbidden.
> Every screen must look like it was made *on purpose, by someone with taste, for this one project* — never like a template that could belong to any brand.
>
> This file overrides default behavior. When a request involves designing or building any UI — a landing page, a marketing site, a product, a dashboard, a single component — read this first and obey it. When a rule here conflicts with a "fast/easy" instinct, the rule wins unless the user explicitly asks for something quick and disposable.

---

## TL;DR (the whole guide in 12 lines)

1. **Concept before components.** Find one big idea first. Build the system from it. Never assemble a page from remembered parts.
2. **Have a point of view.** Opinionated beats inoffensive. If it could be any other brand's site, it's a failure.
3. **Kill the clichés** in §1. They are the "AI smell." Treat each one as banned by default.
4. **Type is 80% of the personality.** Big, characterful, deliberate. No default system font as a design choice.
5. **One neutral, one accent, used with discipline.** No mystery-meat gradients.
6. **Space is a material.** Use a lot of it, with rhythm — not uniform padding everywhere.
7. **Break the grid on purpose.** Asymmetry, scale contrast, overlap. Centered-everything is a tell.
8. **Motion is choreography**, not decoration. Custom easing, staggered, purposeful, reduced-motion-safe.
9. **Add texture & material.** Grain, depth, real imagery, custom marks. Flat default = forgettable.
10. **Obsess over states & micro-detail.** Hover, focus, empty, loading, transitions. This is where "expensive" lives.
11. **Performance and accessibility are design**, not cleanup. A slow or unusable masterpiece is not a masterpiece.
12. **Coherence over novelty.** Every element must feel like one family. Ship only when it passes the bar in §16.

---

## 1. The anti-pattern blocklist — the "generic AI website smell"

These are the patterns that instantly mark an interface as templated/auto-generated. **Each is banned by default.** Use one only if you can state a specific reason it's right for *this* project — and even then, subvert it.

**Layout tells**
- ❌ Centered hero: big heading + one-line subhead + two buttons (one solid, one outline), all stacked and centered.
- ❌ The "three feature cards in a row," each with a small icon, a 2-word title, and one sentence.
- ❌ Everything trapped in a single ~1200px centered column with uniform padding.
- ❌ Alternating white / light-gray full-width sections down the whole page.
- ❌ Perfectly symmetrical, evenly weighted layouts with no focal point or tension.
- ❌ A logo cloud of grayscale logos labeled "Trusted by."

**Color & surface tells**
- ❌ Indigo/violet/blue SaaS gradient (the "default startup" palette).
- ❌ Purple-to-pink or blue-to-cyan gradients with no conceptual reason.
- ❌ Drop shadows + medium border-radius on every card, identically.
- ❌ Glassmorphism applied because it's easy, not because it means something.

**Type tells**
- ❌ A neutral system/grotesk font (the safe default) used everywhere with no display face.
- ❌ Timid type sizes — nothing ever gets big or small enough to create hierarchy.
- ❌ All headings the same weight; no contrast between display and body.

**Content & craft tells**
- ❌ Emoji used as feature icons.
- ❌ Vague filler copy: "Empower your workflow," "Take it to the next level," "Seamlessly integrate."
- ❌ Generic 3D blobs, abstract gradient meshes, or stock photography of people pointing at laptops.
- ❌ Uniform fade-in-up on every element with the same duration and no stagger.
- ❌ No hover states, no focus states, no empty states, no loading personality.

> **The mirror test:** swap the logo and copy for a competitor's. If the design still works unchanged, it has no identity. Start over.

---

## 2. Process: concept first, components last

Generic happens when you start from components ("I'll add a hero, then features, then a CTA"). Masterpieces start from an idea and let it dictate the parts.

**The order of operations — do not skip steps:**

1. **Interrogate the brief.** What is this *really* about? What's the single feeling or claim it must deliver? Who is it for and what do they already feel? What would be brave here?
2. **Find the one big idea.** A governing concept, metaphor, or tension that everything else serves. Examples of *kinds* of ideas (not to copy): a controlling material (paper, signal, light, concrete), a behavior (everything reacts to the cursor like a physical field), a contrast (order vs. chaos), a constraint (the whole site is one continuous scroll-as-film). One idea, stated in a sentence.
3. **Derive the world (the system).** From the idea, decide: type personality, color logic, spatial logic, motion logic, texture, voice. Write these down as rules before building. This is your design system, and it must be *specific*, not generic tokens.
4. **Define the spine.** What's the narrative/flow? What's the one thing a visitor must feel in the first 3 seconds, and what's the journey after? Sketch the sequence of moments, not a stack of sections.
5. **Build to the system.** Now write markup — but every choice must trace back to the idea. If a piece doesn't serve it, cut it.
6. **Pass the bar (§16) before calling it done.**

> If asked to "just build a landing page" with no brief, **invent a concept and commit to it** rather than defaulting. A committed wrong idea is fixable; a generic non-idea is not.

---

## 3. Non-negotiable rules

1. **No element exists without a reason.** Every section, line, and pixel earns its place or is cut. Decoration that serves nothing is noise.
2. **One idea, expressed everywhere.** Type, color, motion, copy, and imagery must all point at the same concept. Coherence is the difference between "designed" and "assembled."
3. **Contrast creates hierarchy.** Big vs. small, dense vs. empty, loud vs. quiet, fast vs. still. Flatness is the enemy of focus. Make the important thing unmistakably dominant.
4. **Be specific, not safe.** Specific colors, specific type, specific voice. Safe = generic. When choosing between two options, pick the one with more conviction.
5. **Restraint scales the bold move.** One daring element in a calm field reads as confident. Ten daring elements read as chaos. Spend boldness like money.
6. **Detail is the product.** The 1% — easing curves, optical alignment, hover micro-shifts, the loading moment — is what separates premium from competent. Budget time for it explicitly.
7. **Never block the user to impress them.** Spectacle must not cost usability, speed, or access. If the show fights the user, the show loses.

---

## 4. Layout & composition

- **Break the single-column habit.** Use the full canvas. Asymmetry, off-center focal points, intentional whitespace on one side, content that bleeds to an edge.
- **Use a grid, then break it deliberately.** Establish a column grid for order, then let key elements span, overlap, or escape it for tension. Random ≠ broken-on-purpose.
- **Create scale contrast.** Let some elements be enormous and others tiny. A timid mid-size everything is the surest path to generic.
- **Compose with overlap and depth.** Layering elements (type over image, element over element) creates richness flat stacking never will.
- **Give the eye a path.** Design the reading order: where does the eye land first, then go? Use size, color, and space to direct it. Don't leave it to chance.
- **Respect the fold's job, not the fold's myth.** The first screen sets the tone and the one idea; it doesn't have to say everything. Reward the scroll.
- **Edge tension and alignment.** Align to optical edges, not just mathematical ones. Let some things touch the viewport edges; the centered-with-margins reflex is a tell.

---

## 5. Typography

> Type carries most of the personality. Treat it as the primary design decision, not an afterthought.

- **Choose a display face with character** for headlines and a clean, legible face for body — or one superfamily used with dramatic weight/size range. The point is *intent and contrast*, never "the default font because it's there."
- **Pair with contrast, not similarity.** Two faces should clearly differ in role (e.g., an expressive display vs. a neutral workhorse). A mono or a serif for labels/eyebrows adds texture.
- **Build a modular type scale.** Pick a ratio (≈1.2 for dense UI, up to ≈1.333+ for expressive sites) and size everything on it. Then let display sizes jump *beyond* the scale for impact.
- **Go big, and go small.** Hero headlines can be huge (fluid, clamped to the viewport). Micro-labels can be tiny, uppercase, wide-tracked. The range is the personality.
- **Tune the details that separate pro from amateur:**
  - Tight tracking on large display type (large text looks loose at default spacing).
  - Generous line-height for body (~1.4–1.65), tight for display (~1.0–1.1).
  - Measure (line length) ~45–75 characters for body. Never full-bleed paragraphs.
  - Use real typographic characters: curly quotes, en/em dashes, proper ellipses.
- **Make type fluid and responsive** with viewport-aware sizing so it scales smoothly, never breaking awkwardly at one breakpoint.

---

## 6. Color & contrast

- **One dominant neutral, one decisive accent.** Build the world mostly from a sophisticated neutral (a near-black, a warm off-white, a deep tone) and deploy one accent with discipline. Roughly 60% dominant / 30% secondary / 10% accent.
- **Pick the accent with conviction.** An unexpected, specific accent (acid green, signal orange, electric coral) beats safe blue. The accent should feel *owned*.
- **Avoid the default gradients.** If you use a gradient, give it a reason and keep it subtle or conceptual — not the purple-blue startup wash.
- **Commit to dark *or* light as a stance,** not by accident. Each implies a different mood; choose for the concept.
- **Contrast is non-negotiable for text:** meet WCAG AA at minimum (4.5:1 body, 3:1 large text). Beauty that can't be read is decoration, not design.
- **Use color semantically and sparingly.** When everything is colorful, nothing stands out. Let the accent mark *action and importance*; let neutrals carry the rest.
- **Mind surfaces, not just hues.** The relationship between background, surface, and line tones creates depth. Avoid slapping identical shadows on everything; use elevation deliberately.

---

## 7. Space & rhythm

- **Whitespace is a feature, not waste.** Generous negative space signals confidence and premium quality. Crowding signals the opposite.
- **Use a spacing scale, then break it for rhythm.** Base everything on a unit (e.g., 4px/8px) for consistency — but vary section spacing intentionally to create pace (a tight cluster, then a long pause).
- **Group by proximity.** Related things sit close; unrelated things get air. Spacing communicates structure faster than lines or boxes do.
- **Vary density on purpose.** A dense, information-rich block followed by a near-empty statement creates the rhythm that makes scrolling feel composed, like a film.
- **Don't fill space because it's there.** An empty region can be the most powerful element on the screen.

---

## 8. Motion & choreography

> Motion should feel *authored* — like it was choreographed — not bolted on. Bad motion is worse than none.

- **Easing is everything.** Never use `linear` or the browser default `ease` for entrances. Use crafted curves — a strong ease-out for things arriving (e.g. `cubic-bezier(0.22, 1, 0.36, 1)`), gentler curves for things leaving. Define a small set of named eases and reuse them.
- **Duration with intent.** UI feedback: ~120–300ms. Content reveals: ~400–800ms. Hero/statement moments can be slower. Snappy where it should feel responsive; cinematic where it should feel grand.
- **Stagger, don't dump.** Reveal related elements in sequence (~40–120ms apart) so motion reads as orchestrated, not simultaneous.
- **Motion must mean something.** Use it to direct attention, show relationships, give feedback, or create continuity between states — not as random flourish.
- **Continuity between states/pages.** Transitions (page changes, modal opens, list reorders) should feel like one space morphing, not hard cuts. Shared-element/curtain/wipe transitions sell craft.
- **The loading moment is part of the show.** A considered entrance/preloader sets tone. A jarring pop-in undoes everything.
- **Tie motion to interaction where it elevates:** scroll-driven reveals, cursor-reactive elements, parallax with restraint. Subtle and purposeful beats flashy and constant.
- **Respect `prefers-reduced-motion` — always.** Provide a calm, functional fallback (instant or minimal fades, no large transforms, no parallax). This is a requirement, not optional.
- **Never let motion block content.** Animations must not delay access to information or trap the user waiting.

---

## 9. Texture, material & imagery

> Flatness is forgettable. Real interfaces of distinction have *material*.

- **Add texture deliberately:** subtle grain/noise, dithering, paper or print artifacts, scanlines, blend modes. A whisper of texture defeats the sterile default look.
- **Create depth and material:** real lighting, shadow logic, layering, glass/metal/paper metaphors used consistently — or a confident flat system that's intentional, not lazy.
- **Earn 3D/WebGL.** Immersive 3D, shaders, or generative visuals are powerful when they serve the concept — and dead weight when decorative. If used, make them performant and reduced-motion/low-power aware.
- **Imagery must be intentional and owned.** Prefer art-directed photography, custom illustration, or generative/programmatic visuals over generic stock and default 3D blobs. If using imagery, treat it (duotone, grain, crop, mask) so it belongs to the world.
- **Custom marks over clip-art.** Icons should share a single style (weight, corner, grid). Never mix random icon styles, and never use emoji as icons in a serious interface.
- **Detail textures sell quality:** considered borders/hairlines, dotted or signal grids, precise dividers, subtle inner/outer light. The eye reads these as "expensive."

---

## 10. Micro-detail & interaction state

> This is where "competent" becomes "premium." Budget real time here.

- **Design every state**, not just the default: hover, active, focus-visible, disabled, loading, empty, error, success. Missing states are the most common tell of unfinished work.
- **Hover should reward.** Micro-shifts, reveals, magnetic pulls, color/again — subtle, fast, and consistent. Every interactive element should acknowledge the pointer.
- **Focus states must be visible and beautiful.** Don't remove focus rings; design them. Keyboard users deserve the same polish.
- **Empty and loading states are content.** A blank table or a spinner is a missed chance for personality and guidance. Make them intentional.
- **Cursor and feedback.** Consider a custom cursor or contextual cursor changes when it fits the concept — but keep it accessible and never confusing.
- **Optical correction over mathematical.** Nudge for what *looks* right: icon alignment, button padding, type baseline. Trust the eye over the spec.
- **Consistency of micro-behavior.** The same interaction should behave the same everywhere. Inconsistent micro-motion reads as broken.

---

## 11. Performance is design

A masterpiece that loads slowly or stutters is not a masterpiece. Treat performance as part of the craft.

- **Protect the first paint.** Code-split heavy/immersive features (3D, large media, animation engines) and load them only when needed. Keep the initial payload lean.
- **Optimize media aggressively.** Modern formats, responsive sizes, lazy-loading below the fold, posters for video. Never ship a multi-MB hero image.
- **Animate cheap properties.** Prefer transform/opacity; avoid animating layout-triggering properties. Keep interactions at 60fps; degrade gracefully on low-power devices.
- **Respect data and battery.** Offer lighter paths for reduced-motion, low-power, and slow connections. Spectacle should scale down, never break.
- **Measure.** A build that looks incredible but fails core performance metrics needs work before it ships.

---

## 12. Accessibility is craft

Accessibility is not a compliance chore; it is part of doing the work well.

- **Semantic structure first.** Real headings in order, landmarks, lists, buttons vs. links used correctly. Screen readers and SEO both depend on it.
- **Keyboard-complete.** Everything operable by pointer must be operable by keyboard, with a visible, designed focus state and a sensible tab order.
- **Contrast and legibility** meet AA at minimum (see §6). Don't rely on color alone to convey meaning.
- **Honor user preferences:** `prefers-reduced-motion`, `prefers-color-scheme`, font-size/zoom. Layouts must survive 200% zoom.
- **Label everything.** Alt text, accessible names for icon buttons, ARIA only where semantics fall short (and correctly).
- **Test with assistive tech in mind.** If you can't tab through it and understand it with motion off, it isn't done.

---

## 13. Responsive & fluid

- **Design fluid, not just breakpoint-by-breakpoint.** Use fluid type and spacing so the design feels intentional at *every* width, not only at three sizes.
- **Mobile is a redesign, not a squeeze.** Rethink hierarchy, navigation, and motion for small screens; don't just stack the desktop layout. The bold idea must survive — and often gets *simpler* and stronger.
- **Touch ergonomics.** Adequate hit targets (~44px), thumb-reachable actions, no hover-only critical interactions.
- **Test the extremes.** Very large screens (don't let content float lost in the center), very small, landscape, and dynamic content lengths. Nothing should break or look accidental.

---

## 14. Functional UIs — dashboards, SaaS, admin, tools

> Same soul, different discipline. Professional interfaces still must not be generic — but here, **clarity and efficiency are the aesthetic.** Spectacle is reduced; craft is not.

- **The concept becomes a system, not a show.** The "one idea" expresses through a precise, consistent design language: spacing rhythm, type scale, a restrained palette, a clear elevation model. Personality lives in the details (the accent, the typography, the micro-interactions), not in big animations.
- **Information hierarchy is the whole job.** The most important data must be instantly findable. Use size, weight, color, and space to rank — ruthlessly. Don't give every metric equal visual weight.
- **Maximize the data-to-ink ratio.** Strip chrome, borders, and decoration that don't aid comprehension. But "minimal" must still be *designed*, not bland — refined neutrals, a deliberate accent, perfect alignment.
- **Density done right.** Professional users want information density, not cute oversized cards. Tighten spacing intentionally while keeping scannability — alignment and consistent rhythm make density readable.
- **Calm, not loud.** Motion is fast and functional (state feedback, transitions), never showy. Color is mostly neutral; the accent marks action, status, and focus. Reserve red/green/amber strictly for semantic status.
- **States are even more critical here.** Empty states (with guidance), loading skeletons, error recovery, dense-table interactions, and bulk actions must all be designed. This is where pro tools live or die.
- **Consistency is trust.** Reusable components, identical patterns for identical actions, predictable layout. In tools, surprise is a bug.
- **Still: never generic.** A "clean dashboard" can absolutely have a point of view — through typography, a signature accent, considered iconography, and micro-interaction polish. Refusing to be bland is the rule even at low volume.

---

## 15. Copy & content — words are design

Great visuals with generic copy still read as generic. Treat words as part of the craft.

- **Have a voice** that matches the concept — confident, specific, human. Cut corporate filler ("empower," "seamless," "next level," "solutions").
- **Be concrete.** Say the real thing. Specific claims, real numbers, actual outcomes beat vague aspiration.
- **Headlines do work.** A headline should make a point or a promise, not just label a section.
- **Microcopy matters.** Button labels, empty states, errors, tooltips — write them with the same voice. "Nothing here yet — add your first project" beats "No data."
- **Never ship lorem ipsum** into anything resembling final work. Placeholder copy hides design problems and reads as unfinished.

---

## 16. The masterpiece bar — definition of done

Before declaring any UI finished, it must pass **all** of these. If any fails, it isn't done.

**Identity**
- [ ] There is one clear concept, and I can state it in a sentence.
- [ ] It passes the mirror test (§1): swapping the logo/copy would break the identity.
- [ ] Zero items from the §1 blocklist are present without a deliberate, defensible reason.

**Craft**
- [ ] Typography has real character and a clear hierarchy with contrast (§5).
- [ ] Color is a disciplined system: dominant neutral + owned accent, AA contrast (§6).
- [ ] Layout uses scale contrast and intentional composition — not a centered single column (§4).
- [ ] Whitespace is generous and rhythmic (§7).
- [ ] There is texture/material/depth — it isn't flatly default (§9).

**Motion & detail**
- [ ] Motion is choreographed with custom easing and stagger, and means something (§8).
- [ ] Every interactive element has hover + visible focus states; empty/loading/error states exist (§10).
- [ ] Transitions between states/pages feel continuous, not jarring (§8).

**Foundation**
- [ ] `prefers-reduced-motion` has a proper fallback (§8, §12).
- [ ] Keyboard-complete, semantic, AA-contrast, survives 200% zoom (§12).
- [ ] Initial load is lean; heavy features are deferred; animations are smooth (§11).
- [ ] Fully responsive and intentional at every width, mobile redesigned not squeezed (§13).

**Content**
- [ ] Copy is specific and in-voice; no filler, no lorem ipsum (§15).

**The final question**
- [ ] *Would I be proud to submit this to an awards gallery / show it as my best work?* If the honest answer is no, keep going.

---

## How to use this file with an AI agent

- Place it at the project root (alongside or referenced by your main instructions file) so it's always in context for UI work.
- Tell the agent: *"Follow DESIGN_GUIDE.md. Do not build anything generic. Start from a concept (§2), and before you call any UI 'done,' verify it against the bar in §16."*
- When reviewing agent output, point to the specific rule it violated (e.g., "this is the centered-hero cliché from §1 — redo per §4").
- For quick/throwaway tasks, the user can explicitly opt out. Absent that, **assume masterpiece intent.**
