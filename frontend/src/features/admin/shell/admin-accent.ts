/**
 * Admin theme scope (plan.md §10 — Daylight). The operator console reads slightly
 * cooler and more utilitarian than the teacher app: a cool blue-gray canvas and
 * an **indigo** structural accent instead of the warm cobalt/coral. The actual
 * token overrides live in the `.admin-scope` CSS class
 * (packages/ui/src/styles/tokens.css), declared for both light and dark so the
 * whole admin subtree inherits the cool identity with no per-component overrides.
 *
 * Applying it as a class (rather than the previous inline-style object) is what
 * lets the override be theme-aware — an inline style can't carry separate
 * light/dark values. Red is no longer the area-wide accent; it is reserved for
 * genuinely destructive confirmations (`--destructive`: suspend, delete, kill
 * switch) where the visual friction is intentional.
 */
export const ADMIN_SCOPE_CLASS = 'admin-scope'
