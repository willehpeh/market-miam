# 0023. Tailwind CSS for frontend styling

Date: 2026-06-10 · Status: Accepted · Amended 2026-10-25 — the tokens and element styles live in `packages/design-system`, and the fonts are Hanken Grotesk and Space Mono, self-hosted · Amended 2027-01-01 — two palettes, a third typeface

## Context

The frontends need a styling approach that stays consistent across multiple
apps without a hand-maintained design system. Options included per-component
SCSS only, a component library (Material), or utility-first CSS.

## Decision

Use Tailwind CSS v4 (via `@tailwindcss/postcss`) across the frontend apps,
with design tokens in `@theme` (fonts: Inter for body, Plus Jakarta Sans for
display) and shared element styles layered in each app's `styles.css`.
Component-scoped SCSS remains available where utilities don't fit.

## Consequences

- Styling vocabulary is shared across apps; the theme block is the single
  place design tokens live.
- No component library lock-in; markup carries more class noise in exchange.
- Per-vendor theming (ADR 0003) will build on theme variables rather than
  per-vendor stylesheets.

## Amendment, 2027-01-01: two palettes, a third typeface

`tokens.css` holds two palettes. The default, under `:root`, is the customer app's terracotta, shared by the website.
`[data-theme="stand"]` is the vendor app's, set once in its `index.html`: green for a screen's next action and
nothing else, yellow for waiting, red for stopping, every accent in ink on a slightly cold grey, so that what to do
next is the one colour at a stand, outdoors. A palette therefore names an `action` colour, the filled button's, apart
from its `brand`, the accents': the first stand palette made the brand green, every accent turned green with the
buttons, and on a phone nothing could be made out. Terracotta gives the two one value. There is no runtime switch: a
table of app and theme switched from the admin app was rejected, since one row would repaint every published
storefront at once. The four accent themes and the density mode, which no app set, are gone; per-vendor accents
(ADR 0003) would be designed against the palettes as they then stand.

Headings are set in Bricolage Grotesque, self-hosted like the others, its weights 700 to 800 only: lighter text set
inside a heading names the sans. Space Mono stays for the admin app and the website; the customer and vendor apps no
longer use it. A button's radius is its own token, a pill, apart from a field's.

`tools/design-system/contrast.test.mjs` holds every pairing of text and background the two palettes use to 4.5:1. It
found three pairs of the first terracotta under that, and the terracotta was deepened from `#c0562f` to `#af4e2b`.
The list of pairings is kept by hand: a new one joins it.
