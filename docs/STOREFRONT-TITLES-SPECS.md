# The storefront's page titles

Temporary: the specs and decisions of backlog item 7 (*Important*), deleted when it lands.

## Decisions (2027-01-01)

- every page of a stall has a title of its own, the page first, then the stall: the tab, the history and the search
  result then tell the pages apart. Today all eight carry the stall's name alone
- the card a shared link shows keeps the stall's name on every page
- the `noindex` mark comes off when a visitor moves from a page kept out of search to an indexed one without a
  reload; today it is only ever added
- a stall not yet open keeps its name alone, and an address with no stall the default
- dropped from the item, not held: structured data, a sitemap and a `robots.txt`. Two pages a stall, each linking
  to the other, are found without a sitemap; a missing `robots.txt` allows everything; a stall has market days, not
  the fixed address and hours structured data expects

## Wordings (agreed 2027-01-01), for a stall named *Chez Marie*

- home: *Chez Marie · Market Miam*
- carte: *La carte · Chez Marie*
- basket: *Votre panier · Chez Marie*
- an order: *Votre commande · Chez Marie*
- how it works: *Comment ça marche · Chez Marie*
- mentions légales: *Mentions légales · Chez Marie*
- CGV: *Conditions générales de vente · Chez Marie*
- privacy: *Confidentialité · Chez Marie*

## Specs

Customer app only:

1. Every page of an open stall has a title of its own, naming the stall: eight pages, eight different titles.
2. The shared card's title stays the stall's name on every page.
3. A page kept out of search marks itself `noindex`; moving from it to an indexed page, without a reload, takes the
   mark off.
4. A pin: a stall not yet open keeps its name alone as title, and an address with no stall keeps the default.
5. Not held by a unit spec: the server-rendered page carries its title. Checked on the built server, by fetching the
   home page and the carte and reading their `<title>`.

Spec 1 asserts that the titles differ and name the stall, never their words, which are checked by eye. Each route
carries its title beside its `indexed` flag.

## Where the build stands

The specs are built on the branch; nothing is on `main`. Lint, typecheck, tests and build passed on the affected
projects, with the storefront's SSR check, on 2027-01-01. How it was built, for the owner to question:

- each route carries its title in its `data`, beside `indexed`; the home page carries none and gets the stall's name
  followed by *Market Miam*
- the page's title and the card's title are now two values on the card, where one fed both
- seen on the built server: the home page, the carte and the four legal and help pages are served with their own
  `<title>`; the basket and an order's page are rendered in the browser by design, so the server serves them the
  default title and no `noindex`, and both are set once the page runs. That was so before this item
- an existing spec asserted the carte's exact title; it now asserts only that the title names the stall

At the end: a refactor sweep; this file and the item deleted.
