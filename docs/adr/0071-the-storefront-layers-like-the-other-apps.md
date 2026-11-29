# 0071. The storefront layers like the other apps: NgRx behind facades, its live refresh an effect

Date: 2026-11-29 · Status: Accepted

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
store-backed facade reads it from `StorefrontHost` and asks for nothing when the host names no
vendor.

Where the storefront departs from the other apps, and why:

- **The live refresh is an effect, acting only in the browser.** The other apps keep timers in
  components, but no component sits above the storefront's pages, and a timer on the server would
  hold the render open. The effect listens on the server too and does nothing there: `createEffect`
  marks the observable it is given, so returning RxJS's shared `EMPTY` on the server marked one
  constant on the first render and failed every render after it.
- **The store keeps the api's answer; the facade exposes the view model.** `view` already names
  what the pages render, so the stored answer is `storefront` and `selectView` builds the view
  model from it.
- **Each page asks the facade for the storefront as it arrives**, as the vendor app's pages do, and
  the facade asks once however many pages ask.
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
- The routes lose the parent route that only provided the old service.
- Each feature takes more code than a service with `httpResource`: actions, a reducer, effects, a
  facade and its fake.

## Rejected

| Option | Why not |
|---|---|
| Keep signals and `httpResource` | Fine for one read; the basket's shared state and its command's outcomes would be built by hand, which ADR 0061 rejected for the admin app |
| NgRx only for the ordering features | Two state models in one app, the basket's store reaching into a service for the menu, its prices and whether the day is live |
| NgRx SignalStore | A second state model in the repo (ADR 0061) |
| The live refresh in a component | No component sits above the pages; each page would run its own |
