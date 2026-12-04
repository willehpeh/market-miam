# 0071. The storefront layers like the other apps: NgRx behind facades, its live refresh an effect

Date: 2026-11-29 · Status: Accepted · Amended 2026-12-03 — the storefront is asked for once, as the app starts, rather than by each page, a layout above the pages answers for a storefront that isn't published, and one NgRx effect sets the page's head

Extends ADRs 0022 and 0061 to the storefront (`apps/customer-frontend`). Builds on ADR 0019.

## Context

The storefront had one read: the published storefront at the host's subdomain, held by a service
with `httpResource`, re-asked every minute and on the tab becoming visible while the featured
market is live. The vendor and admin apps hold their state in NgRx behind facades; the storefront
did not need to.

The basket changes that. Its state is shared by three pages (the storefront, the carte and the
basket's own page), it starts with a second read (whether the vendor can take payments), and
*Commander* is an async command whose outcomes (a refusal with its reason, a malformed request, a
dropped connection) no component should own: the reasons ADR 0061 brought NgRx into the admin app.
Specs over `httpResource` also had to wait for Angular's resource, which stores a response one
microtask after it arrives.

## Decision

**The storefront takes the other apps' layering** (ADRs 0022, 0061): a port with an HTTP adapter
for each thing it asks the api, NgRx Store and Effects holding the state, and facades exposing
signals and commands, each with a store-backed implementation and a fake. Its features are the
**storefront** (`Storefronts.at(subdomain)`, `StorefrontFacade`) and **Ordering**
(`Ordering.canTakePayments(subdomain)`, `OrderingFacade`). Ports name the address explicitly; the
app reads it from `StorefrontHost` as it starts, and asks for nothing when the host names no
vendor. The storefront's adapter turns the api's answer into the view model the pages render, as
the old service's parse did, so each answer is mapped once and one the storefront cannot read
fails like a failed request, keeping the last view; the store holds the view model.

Where the storefront departs from the other apps, and why:

- **The live refresh is an effect, acting only in the browser.** The other apps keep timers in
  components, but no component sat above the storefront's pages, and the server has no tab to
  keep fresh: it renders the page once and destroys the app. A layout has sat above them since
  2026-12-03; the refresh stays an effect, beside the answers that decide whether it goes on. The effect listens on the server too
  and does nothing there: `createEffect`
  marks the observable it is given, so returning RxJS's shared `EMPTY` on the server marked one
  constant on the first render and failed every render after it.
- **The storefront is asked for once, as the app starts**, by an app initializer in
  `provideStorefront()`, on the server and in the browser alike; the pages only read it. Every page
  shows the one vendor the host names, where each of the vendor app's pages loads a feature of its
  own. Amended 2026-12-03: until then each page asked as it arrived, as the vendor app's pages do,
  and the facade asked once however many pages asked, a line four pages repeated with nothing to
  choose. A failed first ask is no longer asked again by the next page; it shows *Boutique
  introuvable*, which has no link to follow, and a reload asks again.
- **A layout above the pages**, added 2026-12-03. `StorefrontLayout`, the component of the parent
  route, shows *Bientôt en ligne* for a storefront coming soon and *Boutique introuvable* for none,
  and otherwise the page at the address inside the storefront's `<main>`, with the basket link below
  it on every page but the basket's own (Angular's `isActive`). The pages read the published storefront alone (`published`) and keep only their own
  cases, such as the mentions légales without an éditeur. Until then each page repeated the same
  two cases.
- **The page's head follows the store and the router**, decided 2026-12-04. One NgRx effect, which
  dispatches nothing, sets the title, the card, the canonical link and `robots` from the stored
  storefront and the address shown, on every navigation and every answer, the server's render
  included. A route keeps its page out of search engines with `data: { indexed: false }`, as the
  basket's page does; a storefront coming soon is always kept out. It replaced a signal `effect()`
  in the layout and in each page, each page naming its own address: side effects that follow the
  app's state are the store's, beside the state they follow.
- **No store devtools.** It is a public page, read on phones: no weight for a tool nobody uses
  there.
- **Ordering is asked once per page view**, when the storefront first loads live, and never again
  whatever it answers, so a 404 (Ordering not yet in production) or a failure stays a no.

## Consequences

- All three frontends share one convention: a feature is a port, an adapter, state, effects and a
  facade with its fake. Page specs fake the facade; feature specs run the real store, effects and
  adapter against `HttpTestingController`, synchronously, with no waiting.
- The storefront's initial JavaScript grows by 4.7 kB with Brotli (94.2 to 98.9 kB; 341 to
  358 kB raw), within its budgets.
- The server still renders the storefront with its data and hands it to the browser through the
  transfer cache; hydration reports no mismatch and the browser asks for nothing again. Checked
  before and after by rendering against a stub api and loading the page in Chromium.
- The routes lost the parent route that only provided the old service; one came back on 2026-12-03 for
  the layout.
- Each feature takes more code than a service with `httpResource`: actions, a reducer, effects, a
  facade and its fake.

## Rejected

| Option | Why not |
|---|---|
| Keep signals and `httpResource` | Fine for one read; the basket's shared state and its command's outcomes would be built by hand, which ADR 0061 rejected for the admin app |
| NgRx only for the ordering features | Two state models in one app, the basket's store reaching into a service for the menu, its prices and whether the day is live |
| NgRx SignalStore | A second state model in the repo (ADR 0061) |
| The live refresh in a component | No component sat above the pages; each page would have run its own. Since 2026-12-03 the layout does, and the refresh stays beside the answers it follows |
