# design-system

The brand, in three files, consumed by every app that has a face.

| File | What it is | Who imports it |
|------|------------|----------------|
| `tokens.css` | brand values as `--mm-*` custom properties | everyone — Tailwind apps via `theme.css`, the Astro site directly |
| `theme.css` | maps the tokens into Tailwind v4's `@theme` so utilities generate, plus a base layer and a few component shortcuts | `vendor-frontend`, `customer-frontend` |
| `fonts.css` | `@font-face` for the three typefaces, self-hosted | every app that renders text in them |

All of it is rendered, from this source, by [`apps/design-showcase`](../../apps/design-showcase/README.md).

## Palettes

`tokens.css` holds two. The default, under `:root`, is the customer app's terracotta, which the
website shares. `[data-theme="stand"]` is the vendor app's, on a slightly cold grey: green is the next action and
nothing else, yellow waits, red stops; the app sets the attribute in its `index.html`. A palette
names two colours where it had one: `brand`, for accents (labels, quantities, edges, switches), and
`action`, for the filled button of a screen's next step. Terracotta gives both the same value; in
stand the brand is ink and only the action is green. `tools/design-system/contrast.test.mjs`
holds each palette's text to 4.5:1 on every background it is set on: a new pairing of text and
background joins its list.

## Buttons, in four weights

In the vendor app a control's weight says how much it asks for attention, and no hue is spent on it but the first:

| Weight | For | How |
|---|---|---|
| Green, filled | the screen's next action, one a screen | a plain `<button>`, or `.btn-link` on a link |
| Ink, filled | an action that must be found without being next (*Saisir un code*, *Reprendre* a pause) | `.neutral` |
| Ink outline | a real alternative (*Changer l'ordre*, the next market's menu, *Rouvrir le stand*) | `.btn-link-alt`, on a link or a button |
| Grey outline | a minor action or a way out (*Fermer*, *Plat épuisé*) | `.quiet` |

The grey outline read as disabled on a phone where it stood alone as a card's only button: it needs a stronger
neighbour. No accent colour was added for the second weight (decided 2027-01-02): a fourth hue competes with green,
yellow and red on the live screen, and terracotta sits too close to the danger red to be a control.

## Fonts

`fonts/` holds the three typefaces as `woff2`. They are **self-hosted, not linked from
Google**: a `<link>` to `fonts.googleapis.com` sends every visitor's IP to a third party
before the page has asked for anything, which LG München 2022 found unlawful — and a
storefront is a page the *vendor* publishes and answers for.

| Family | Files | Notes |
|--------|-------|-------|
| Hanken Grotesk | `hanken-grotesk-{latin,latin-ext}.woff2` | Variable, `wght 100 900` — one file per subset covers every weight |
| Bricolage Grotesque | `bricolage-grotesque-{latin,latin-ext}.woff2` | Headings. Variable, `wght 700 800` and its optical size; the weights below 700 are not fetched, so lighter text set inside a heading names `font-sans` |
| Space Mono | `space-mono-{400,700}-{latin,latin-ext}.woff2` | Static; only the two weights the design uses. The admin app and the website only: the customer and vendor apps no longer use it |

All three are under the SIL Open Font License 1.1, not the AGPL. `fonts/hanken-grotesk-OFL.txt`,
`fonts/bricolage-grotesque-OFL.txt` and `fonts/space-mono-OFL.txt` travel with the files, wherever
they are copied.

Import `fonts.css` and the files come with it — the `url()`s are relative to that
stylesheet and the bundler rewrites them, emitting hashed copies into the app's own
output (`media/` for the Angular apps, `_astro/` for the site). Nothing to copy by hand,
nothing to keep in a `public/` directory.

**One trap.** In an Astro `<style>` block, a `url()` inside an `@import`ed sheet is *not*
rebased — the build warns `didn't resolve at build time` and leaves `./fonts/…` to be
looked for next to the page. So the site imports `fonts.css` from component frontmatter
instead, where Vite's normal CSS pipeline handles it. `tokens.css` has no `url()` and is
unaffected, which is why it can stay an `@import`.

Cyrillic and Vietnamese subsets are deliberately skipped. `→` (U+2192, used by the site's
`.next li::before`) is outside both kept subsets and renders in the fallback monospace —
that was already true when the fonts came from Google.

### Refreshing them

Fetched from Google Fonts v12 (Hanken) / v10 (Bricolage) / v17 (Space Mono). Request the CSS with a browser
`User-Agent` — without one Google serves legacy `ttf` instead of `woff2` — then download
the URLs for the `latin` and `latin-ext` subsets only:

```sh
curl -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36" \
  "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@100..900&family=Bricolage+Grotesque:opsz,wght@12..96,700..800&family=Space+Mono:wght@400;700&display=swap"
```

The `unicode-range` values in `fonts.css` are Google's own, copied from that response.
Keep them in step with the files.

## Icons

Font Awesome Free 7, as an npm dependency — `@fortawesome/fontawesome-free`. It used to
arrive from `kit.fontawesome.com`, which is the same third-party-IP problem the fonts had
and the same reason it had to go: a storefront visitor should not be announced to anyone
to see an icon.

It is not imported from here, because it is a package rather than a file: each Angular app
names the two stylesheets in its `project.json` `styles` array, ahead of its own
`styles.css`.

```json
"styles": [
  "node_modules/@fortawesome/fontawesome-free/css/fontawesome.css",
  "node_modules/@fortawesome/fontawesome-free/css/solid.css",
  "apps/<app>/src/styles.css"
]
```

**Solid only.** Every icon in the repo is `<i class="fa-solid fa-…">`; `all.css` would add
the brands and regular faces and their webfonts for nothing. Adding a `fa-brands` icon
means adding `brands.css` beside these two — the build then emits that webfont as well.

`admin-frontend` is deliberately not wired: it uses no icons.

The CSS carries all ~2000 icon definitions whether or not a page uses them (about 84 kB
raw, ~19 kB over the wire, and the build cannot tree-shake class names out of templates).
That is the accepted cost of the CDN going away. If it ever stops being acceptable, the
lever is `@fortawesome/angular-fontawesome`, which imports icons one by one — at the price
of rewriting every `<i>` as an `<fa-icon>`.
