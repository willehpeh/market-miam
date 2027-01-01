# New look: tokens, fonts and logo

Temporary: deleted when the item lands. The first of two items; layout is the second, ranked once the first real
screens have been compared. Mock-ups and the screenshots of the real pages under each token set:
[canvas](https://claude.ai/artifact/13986yoAfYewj8Yztvb4hi).

## Decisions (2027-01-01)

1. **No theme switch.** The new look replaces the current one. Rejected: a table of app and theme switched from the
   admin app, to compare looks in production; the canvas already compares them, and one row would repaint every
   published storefront at once.
2. **Tokens first, layout after.** Tokens alone bring the vendor app most of the way; on the storefront they change
   little, and everything else is layout. Layout is then decided screen by screen, each real screen captured with the
   tokens in and set beside a proposal drawn on its real markup, the vendor's live screen first. Rejected: deciding
   every layout change now, from mock-ups drawn on older wireframes; keeping two layouts behind a theme.
3. **Two palettes.** The vendor app takes *stand*: leaf green for yes, solid yellow for waiting, tomato red for stop,
   ink for navigation. The customer app stays terracotta, its colours as today, with the success green `#4a6b3a` for
   state and terracotta for action. Rejected: terracotta in both (Accepter too close to red); green in both (repaints
   every storefront).
4. **Typefaces.** Bricolage Grotesque for headings, Hanken Grotesk stays for body, Space Mono leaves the customer and
   vendor apps. Rejected: DM Sans for body (barely visible for a second family); keeping the mono labels.
5. **The accent themes and the density mode are deleted.** No app sets either. Per-vendor accents, if asked for, are
   designed then.
6. **The green logo in the vendor app only**, and its favicon. The storefront, the website, the emails and the wordmark
   stay terracotta; the website is its own item afterwards.

Three defaults agreed with the list: the theme is named `stand` (rejected: `vendor`, `etal`); Space Mono's files stay
for the admin app and the website, which still use them; buttons and inputs stop sharing a radius.

## Slices

Each is seen: the storefront before and after with `tools/storefront-checks/shots.mjs`, the vendor screens by the
throwaway spec of `CLAUDE.md`.

1. Two palettes in `tokens.css`: the default, terracotta, and `[data-theme="stand"]`. The accent themes and the
   density mode go. One test, in `tools/`: the contrast of each pair of text and background the design uses, per
   palette, at 4.5:1 or more; white on terracotta has no margin.
2. The vendor app sets `data-theme="stand"` in `index.html`.
3. Radii: cards at 18 px, buttons as pills, fields at 12 px, the button and the field each with its own token.
4. Bricolage Grotesque self-hosted, `latin` and `latin-ext`, with its licence file, checked when fetched; headings in
   both apps.
5. `.kicker`, `.field-label` and `.count-badge` in the sans; the direct `font-mono` uses of the two apps replaced.
6. The green mark in the vendor app's assets and header; its favicon regenerated.
7. The design showcase and the design system's README in step.

## The stand palette

| Token | Value |
|---|---|
| brand, brand-deep, brand-soft | `#1f7a4d`, `#124a2c`, `#d5ead9` |
| canvas, surface, surface-sunk | `#f4f7f2`, `#ffffff`, `#f4f7f2` |
| ink, ink-soft, muted, placeholder | `#14201a`, `#4b5a50`, `#4b5a50`, `#5d6c62` |
| line, line-strong | `#dfe6dc`, `#cfd8cb` |
| success, success-soft | `#14532f`, `#d5ead9` |
| warn, warn-soft | `#7a5a00`, `#ffd84d` |
| danger, danger-soft | `#b32712`, `#fbe0db` |

As the contrast test left them: success and danger darkened from the values drawn on the canvas. The terracotta
palette changed too (decided 2027-01-01): brand `#c0562f` to `#af4e2b`, warn `#a06a16` to `#926014`, three of its
pairs having read under 4.5:1.
