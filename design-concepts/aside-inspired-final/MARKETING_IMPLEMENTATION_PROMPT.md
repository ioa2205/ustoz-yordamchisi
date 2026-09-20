# Ustoz-Yordamchisi marketing implementation prompt

You are working in the `ustoz-yordamchisi` repository. Rebuild the public marketing site to match the approved visual direction in [`REFERENCE_IMAGES.md`](./REFERENCE_IMAGES.md). Implement the result; do not merely describe it.

## Goal and boundaries

- Make the marketing pages polished, responsive, accessible, fast, and visually consistent.
- The public brand name is exactly **Ustoz-Yordamchisi**.
- Work only on marketing routes, shared marketing components, copy, metadata, and required marketing assets. Do not redesign authentication, onboarding, or the authenticated application yet.
- Preserve unrelated work in this already-active repository. Inspect before editing and do not overwrite changes blindly.
- Treat the reference comps as art direction, not pixel-perfect specifications. Correct obsolete dates, generated-text mistakes, impossible data, accessibility problems, and conflicts with the real product.

## Start with an audit

Read the current marketing routes, shared layout/styles, translations, SEO utilities, and actual product features. Verify every claim against the repository. Keep the existing English, Uzbek, and Russian localization architecture and maintain translation parity. Do not invent customers, usage figures, testimonials, integrations, security promises, or features.

## Required pages

Implement:

- Home `/`
- Product: use `/product` as the canonical destination if practical; preserve `/features` and `/how-it-works` with safe redirects or compatibility routes
- For Schools `/for-schools`
- Pricing `/pricing`
- About `/about`
- Contact `/contact`
- Privacy `/privacy`
- Terms `/terms`

Use one shared header, footer, responsive navigation, button system, section primitives, product-preview components, and SEO pattern.

## Visual system

- Colors: ink `#090B0C`, white `#FFFFFF`, muted text `#727A80`, rule `#E5E8EA`, sky `#2FAFF2`, pale blue `#EAF7FD`, saffron `#FFAA24` only for meaningful attention.
- Typography: use the repository's `next/font` setup. Prefer **Plus Jakarta Sans** at 400–600 for Latin display text, **Manrope** at matching weights for Cyrillic display fallback, **Onest** for body/UI, and **JetBrains Mono** only for times, prices, and small data. Add required font weights; do not use an unlicensed commercial font.
- Use large normal-weight grotesk headlines, tight leading, thin structural rules, near-white surfaces, restrained radii, and generous section spacing. Product previews should be almost flat: one-pixel borders, minimal or no shadow.
- Use the sky/cloud field as a signature moment, not on every section. No purple gradients, glassmorphism, glowing dark sections, decorative icon-card grids, fake device frames, or constant animation.
- Desktop should feel spacious and editorial; mobile must be deliberately recomposed, not scaled down. Respect reduced motion and maintain strong keyboard/focus behavior.

## Content direction

The central idea is: generic AI knows the topic; Ustoz-Yordamchisi knows the teacher's class, students, lessons, and results. Write short, concrete copy around continuity, teacher judgment, and saved preparation time. Avoid generic AI/SaaS language.

- Home stays short: thesis, contextual difference, one continuity proof, one results proof, trust, CTA.
- Product carries the detail: before class, during class, after class, and what carries into the next lesson. Product UI shown on marketing pages must reflect real navigation and capabilities; use `02-dashboard-approved.png` as the accuracy reference.
- For Schools focuses on shared materials, roles, visibility without extra reporting, data ownership, exports, pricing, and a pilot path.
- Pricing uses the editorial ledger from the approved comp. Verify current plan limits and prices before implementing them; never silently change commercial facts.
- About may use one Tashkent image and no fake team photography. Keep the principles candid.
- Contact should be a quiet split layout with direct contact details and the existing working form; include validation, success/error states, and response expectations.
- Privacy and Terms should be excellent long-form reading pages: clear title/date, 720–780px text measure, useful heading hierarchy, optional compact table of contents, and no decorative hero treatment.

## Images

Use imagery only when it improves meaning. Prefer an authentic, licensed Tashkent photograph for About; do not present an AI-generated classroom or teacher as documentary evidence. If a required asset is missing, try image generation first. If that is unavailable, find an appropriately licensed online source, save it locally under `frontend/public/marketing`, record attribution/licence where required, and never hotlink. If neither route is viable, stop and ask the user for the asset.

## Verification and finish

Implement reusable production code rather than screenshot backgrounds. Preserve semantic HTML and existing working behavior. Run the relevant i18n, marketing, accessibility, type-check, and build checks. Capture desktop and mobile screenshots for every route and compare them with the approved references. Fix overflow, awkward wrapping, inconsistent rhythm, low contrast, layout shifts, and mismatched navigation before finishing. Report changed files, verification results, any deliberate differences from the comps, and any asset still needed from the user.
