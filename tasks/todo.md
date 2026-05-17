# Presentation Builder v3 — Gamma-Quality Overhaul

## Problem Analysis

From user screenshot and feedback:
1. **Thumbnail panel broken**: Each thumbnail ~450px tall due to `paddingBottom: 312.5%` CSS bug → massive gaps, poor scrolling
2. **Images not loading**: Pollinations API may need model parameter update
3. **Theme not visually distinct**: Themes look similar — gradient title + basic text. Need stronger visual differentiation
4. **Visual quality too basic**: Slides look like "Word documents" not Gamma.app. No card-based design, no visual hierarchy
5. **Auto theme missing**: User wants AI to choose the best theme for the topic

## Plan

### Phase 1: Fix Critical Bugs

- [ ] **A. Fix thumbnail scaling** (`SlideThumbnail.tsx`)
  - Replace broken `height:0; paddingBottom:312%` with proper `aspect-ratio:16/9` + `position:absolute` inner
  - Each thumbnail should be ~85px tall (not ~450px)

- [ ] **B. Fix image loading** (`SlideRenderer.tsx`)
  - Update Pollinations URL: add `&model=flux` for better quality
  - Add deterministic `&seed=` based on prompt hash for consistency

- [ ] **C. Force user-selected theme** (`PresentationBuilder.tsx`)
  - After API response, override `result.theme` with user's selected theme from `PRESENTATION_THEMES`
  - Backend returns a theme dict that may not match frontend's full theme (missing `googleFonts`, `decorationStyle`, etc.)

### Phase 2: Visual Design Overhaul (Gamma Quality)

The core change: make slides look like **designed cards**, not formatted text.

- [ ] **A. List items → styled cards** (`SlideRenderer.tsx`)
  - Current: plain bullets with colored dot
  - New: each item is a card row with numbered circle + left accent border + subtle background
  - This single change transforms 60%+ of all slides visually

- [ ] **B. Better type hierarchy** (`SlideRenderer.tsx`)
  - Accent underlines: wider (60px), rounded pill shape instead of thin bar
  - Paragraph text: better line-height, larger size

- [ ] **C. Enhanced TitleSlide** (`SlideRenderer.tsx`)
  - Add large decorative circles/shapes in corners
  - Add subtle radial gradient overlay for depth
  - Larger title, better subtitle spacing

- [ ] **D. Enhanced SectionHeader** (`SlideRenderer.tsx`)
  - Add slide number/section indicator
  - Larger accent bar, better visual weight

- [ ] **E. Better KeyFact/BigNumber cards** (`SlideRenderer.tsx`)
  - Larger cards with gradient background, bolder values
  - BigNumber: more dramatic ring decoration

- [ ] **F. Decorations on content slides** (`SlideRenderer.tsx`)
  - Add subtle corner accents to content slides (not just special slides)

- [ ] **G. Improved table/comparison styling** (`SlideRenderer.tsx`)
  - Better header styling, card wrapper, more contrast

### Phase 3: Auto Theme Feature

- [ ] **A. Add "Auto" option to theme picker** (`PresentationBuilder.tsx`)
  - First option in grid with rainbow/gradient swatch
  - When selected, `selectedThemeId = null` → backend auto-selects
  - Label: "Auto (AI picks)"

- [ ] **B. Enhanced auto-selection** (`themes.ts`)
  - Add topic keyword matching (e.g., "space" → midnight-dark, "animals" → forest-green)

### Phase 4: Layout & UX Polish + Verify

- [ ] **A. Compact thumbnail panel** — tighter spacing
- [ ] **B. Build verification** — TypeScript + `npm run build`

## Files Modified
- `components/presentation/SlideThumbnail.tsx` — thumbnail height fix
- `components/presentation/SlideRenderer.tsx` — visual overhaul (major)
- `components/PresentationBuilder.tsx` — auto theme, theme enforcement, compact layout
- `components/presentation/themes.ts` — enhanced auto-selection
