# Phase 18 — Marketing Pages (SSG)

> Token cost: **medium** (~40–60k).

## Prerequisites
- Phases completed: 0–17.

## Context for fresh session

Legacy marketing pages live in [pages/marketing/](../pages/marketing/) (5 pages, GSAP + Framer Motion). The rebuild rewrites them as Next.js 15 SSG routes for proper SEO, instant FCP, and a single animation library (Framer Motion). Architecture reference: §1 (route groups), §17 (what we are not building — keep this lean).

## Goal
- `/`, `/features`, `/pricing`, `/about`, `/contact` are SSG (or ISR for `/blog/*` if we add it later).
- Lighthouse scores: Performance ≥ 95, Accessibility ≥ 95, SEO ≥ 95.
- All copy translated for en/ru/uz.
- The Contact form posts to the existing `/api/v1/contact` endpoint.
- Marketing pages do not share the app shell; they have their own marketing layout (header + footer + minimal nav).

## Deliverables (checklist)

### Marketing layout
- [ ] [`(marketing)/layout.tsx`](../frontend/src/app/(marketing)/layout.tsx) — different shell from `(app)`. Header (logo, nav: Features/Pricing/About/Contact, "Log in", "Sign up" CTAs), footer (links, language switcher, social).
- [ ] [`frontend/src/components/marketing/`](../frontend/src/components/marketing/) — `MarketingHeader`, `MarketingFooter`, `Hero`, `FeatureGrid`, `Testimonials`, `PricingTable`, `CtaBlock`, `LogoCloud`. Each is a server component unless animation requires client.

### Pages
- [ ] [`(marketing)/page.tsx`](../frontend/src/app/(marketing)/page.tsx) — home:
  - Hero with headline + sub + CTAs.
  - Logo cloud (placeholder schools).
  - Feature grid (3-up): Lesson Copilot, Gradebook, ClassScribe.
  - Stats section (count of lessons generated, students helped — placeholder figures fed by a JSON file).
  - Testimonials carousel.
  - Pricing teaser → /pricing.
  - Final CTA.
- [ ] [`(marketing)/features/page.tsx`](../frontend/src/app/(marketing)/features/page.tsx) — long-form feature explainers with screenshots (images stored locally in `public/`).
- [ ] [`(marketing)/pricing/page.tsx`](../frontend/src/app/(marketing)/pricing/page.tsx) — three tiers (Free, Pro, School). Note: payment is not implemented (architecture §17); the "Start free" CTA registers; the "Contact us" CTA opens a sales modal. Don't promise features we don't ship.
- [ ] [`(marketing)/about/page.tsx`](../frontend/src/app/(marketing)/about/page.tsx) — short mission, team (placeholder), values.
- [ ] [`(marketing)/contact/page.tsx`](../frontend/src/app/(marketing)/contact/page.tsx) — form: name, email, subject, message, locale-aware. Submits via `useMutation` to `POST /api/v1/contact`. Hcaptcha or Turnstile (free) prevents spam — Turnstile because Cloudflare-aligned with R2.

### SEO + metadata
- [ ] Every page exports `generateMetadata` with title, description, og image, canonical URL.
- [ ] [`frontend/src/app/sitemap.ts`](../frontend/src/app/sitemap.ts) — dynamic sitemap.
- [ ] [`frontend/src/app/robots.ts`](../frontend/src/app/robots.ts) — robots.txt.
- [ ] [`frontend/src/app/manifest.ts`](../frontend/src/app/manifest.ts) — PWA manifest (icon, theme color); no service worker for v1.
- [ ] OG images generated via `next/og` per-page.

### Performance
- [ ] All images via `next/image` with appropriate `sizes`. SVGs inlined.
- [ ] Fonts via `next/font/google` with `display: 'swap'`.
- [ ] One animation library: Framer Motion. No GSAP. Use `useReducedMotion` to respect user preferences.
- [ ] Marketing CSS is independent of the app CSS chunk; if both share Tailwind preset that's fine.

### i18n for marketing
- [ ] `messages/<locale>/marketing.json` — all hero, feature, pricing, contact strings.
- [ ] Locale switcher in the marketing header.

### Backend contact form
- [ ] [`backend/src/modules/contact/contact.module.ts`](../backend/src/modules/contact/contact.module.ts) — already exists in legacy; reproduce:
  - `POST /api/v1/contact` — body `{ name, email, subject?, message }` + Turnstile token in header `cf-turnstile-token`. Verifies token server-side. Persists `ContactMessage`. Enqueues `EmailJob` to a sales inbox.
  - Admin endpoints `GET /api/v1/admin/contact-messages`, `PATCH /:id/read` (Phase 14 admin extends).

### Analytics
- [ ] Plausible (privacy-respecting; free tier OK for marketing). Add the snippet only on marketing pages. **Do not** add analytics to the authenticated app in v1.

### Tests
- [ ] [`frontend/test/marketing/seo.spec.ts`](../frontend/test/marketing/seo.spec.ts) — assert each page has metadata, robots, canonical, og image.
- [ ] [`frontend/test/marketing/contact.e2e.ts`](../frontend/test/marketing/contact.e2e.ts) — fill form → submit → success state.
- [ ] [`frontend/test/marketing/i18n.spec.ts`](../frontend/test/marketing/i18n.spec.ts) — switch locales, assert strings change.

## Implementation guidance

- **Don't reuse legacy marketing components**. The component graph is heavy with GSAP and unused props. Rewrite with simpler primitives; keep Framer Motion.
- **Image weights**: target ≤ 200 KB per hero image. Use WebP/AVIF.
- **CSP**: marketing CSP allows the Plausible domain; nothing else. Phase 21 finalizes.
- **Don't over-animate**. The legacy "masterpiece cursor" + lottie chains hurt LCP. Use one or two tasteful Framer Motion fade-ins per section.

## Success criteria (verification commands)

```bash
pnpm --filter frontend build
pnpm --filter frontend start &
sleep 3

# Lighthouse
npx lighthouse http://localhost:3000/ --only-categories=performance,accessibility,seo --output=json --output-path=/tmp/lh.json --chrome-flags="--headless"
jq '.categories | to_entries | map({key, score})' /tmp/lh.json
# Expected: all ≥ 0.95.

# All pages render
for p in / /features /pricing /about /contact; do
  curl -s -o /dev/null -w "%{http_code} %{url_effective}\n" "http://localhost:3000$p"
done

# Tests
pnpm --filter frontend test
```

## Anti-goals (do NOT do in this phase)

- Do not implement a blog. Roadmap; if added later, ISR.
- Do not implement Stripe pricing tables. Payments are out of v1.
- Do not implement careers / press / partners pages. Add later.

## Handoff to next phase
The product is feature-complete on FE and BE. Phases 19–24 cover testing depth, observability, security hardening, CI/CD, data migration, and cutover.
