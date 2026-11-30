# OO smell audit

> **Archived 2026-08-02** — the open item (#11) is tracked as one line in the root `NEXT_BEHAVIOURS.md`; this file keeps the per-item locations and fixes. #1–3, #5–8, #10 and #12 are fixed, and #4 and #9 are struck.

Source: fan-out review (9 regions, one finder each) + per-finding adversarial verify. 22 raised → **12 confirmed**; 10 rejected as intentional (VO `value()`, deliberate constructor work, ponytail shortcuts, single-interface ports). `md-readmodels` and `customer-frontend` clean.

Ranked by severity. #1 (the `Pricing` VO), #2 (`ItemId.equals`), #3 (`Market.from`, `Schedule.from`),
#5 (the ADR 0035 refactor), #6 (`withSpan`), #7 (`Weekday`), #8 (`OpeningHours`) and #10 (`Instant`'s `value`) have since been fixed; the rest are open (verified against
the code 2026-11-29).

## Themes

- **Duplicated knowledge that should be one object** — #1, #3, #6, #7 (and the tracing/append-transaction boilerplate).
- **Decisions leaking out of the object that owns the state** — #2, #4, #9.

## High

### 1. Price-XOR-variants logic scattered across `Catalogue` — **Fixed**
`packages/market-days/src/catalogue/catalogue.ts`

The "priced XOR variants" concept — invariant, event serialization, rehydration — was spread across ~4 spots: `assertPricedXorVariants`, both event-build ternaries, both `apply()` ternaries, and the paired `price?`/`variants?` params on **both** `Catalogue` and `Item`.

**Fixed as suggested:** the `Pricing` value object (`catalogue/item/pricing.ts`) holds price XOR variants, validates the invariant in its constructor, and `Catalogue.apply`/`Item.revise` take it directly (`Pricing.from(event.payload)`).

## Medium

| # | Location | Smell | Issue | Fix |
|---|---|---|---|---|
| 2 | `catalogue/item/item.ts:44` | identity by field-poking | `hasId` compares raw `value()`, bypassing the VO's own equality | **Fixed** (2026-11-29): `return this._itemId.equals(itemId);` |
| 3 | `amend-market-schedule/amend-market-schedule.handler.ts:26` | duplicated construction | `marketFrom`/`scheduleFrom` byte-identical to `register-market-schedule.handler.ts:29-48`; the two Command classes also duplicate `MarketDetails` + every field | **Fixed** (2026-11-29): `Market.from(details)` / `Schedule.from(details)` static factories, the commands sharing `MarketScheduleParams` and holding a market and a schedule; share the `MarketDetails` type. Named `from` on 2026-11-29, not `fromPrimitives` or `fromSnapshot`: a command carries what the vendor asks for, its frequency maybe missing, so `Recurrence.fromSnapshot` becomes `Recurrence.from` to match |
| 4 | `storefront/storefront.ts` | feature-envy | readiness predicates (`hasTitle`/`hasCoverPhoto` since ADR 0043 dropped description) exist only so `StorefrontPublication` can branch on internal state; `publish()` raises `StorefrontPublished` with no readiness invariant of its own, so a direct call bypasses the check | **Struck** (2026-11-30): `StorefrontPublication` is a domain service, the right owner of a rule across the storefront, catalogue, calendar, vendor and subdomain; what it asks are facts each aggregate owns, and answering "what I lack for publication" would spread publication's vocabulary, the reason keys the vendor app reads, into aggregates with no business publishing. `Storefront.publish()` checking nothing itself is left closed by convention: only the service calls it |
| 5 | `event-sourcing/src/adapters/postgres/append-transaction.ts:6` | temporal coupling | 5 public methods must be called in one exact order; the ordering leaks into `PostgresEventStore` | **Fixed** (ADR 0035): now `SerializedAppend.execute(events, expected, metadata)`, run through `PostgresUnitOfWork.inTransaction(fn)` — lifecycle owned by the UoW, protocol owned by the append |
| 6 | `apps/api/src/app/event-sourcing/tracing/command-gateway.ts:16` | duplicated conditional | identical span try/catch/finally (`exception.slug` + `recordException` + `setStatus(ERROR)` + `span.end`) copy-pasted across 6 methods in 5 files (`command-gateway.ts:16`, `query-gateway.ts:13`, `event-handler.ts:15`, `subscription.ts:20`, `event-store.ts:22` & `:44`) | **Fixed**: `withSpan(span, slug, work)` in `tracing/with-span.ts`; call sites keep `startActiveSpan` + attributes. `event-store load` failures are now recorded too (`event-store-load-failed`) — they previously ended the span silently |
| 7 | `apps/vendor-frontend/src/app/markets/markets-list.ts:7` | duplicated domain knowledge | weekday code→label table (order + French label) encoded in two components; can silently drift | **Fixed** (2026-11-29) as a `Weekday` object rather than a shared const: a code and a name, answering its initial and abbreviation; `Weekday.all()` is the week in order, which the list, the form and the long dates read. A code naming no weekday is dropped, not shown as itself |

## Low

| # | Location | Smell | Issue | Fix |
|---|---|---|---|---|
| 8 | `calendar/schedule/schedule-day.ts:18` | redundant state | `_startTime` held twice (also inside `_window`'s `TimeRange`); `value()` needs a 3-way branch; the `window.start == _startTime` invariant is implicit | **Fixed** (2026-11-29), further than suggested: `TimeRange` became `OpeningHours`, an interface with three kinds chosen once by `OpeningHours.from` (`NoHours`, `OpensAt`, `OpenBetween`), built on `LocalTime`, so a malformed time is now refused at registration; the market day's `MarketHours` folded into it, `Calendar.hoursFor` answering the hours. `ScheduleDay` holds its hours and a `Weekday`, now in `common` and shared by the server and both apps, which retired `isValidDay`, which answered true for an invalid day |
| 9 | `event-sourcing/src/adapters/polling.subscription.ts:30` | feature-envy (tell-don't-ask) | subscription pulls `eventTypes()` to decide dispatch; the guard only exists because `handle()` throws on an unmapped type | **Struck** (2026-11-30): the filter does a job the audit did not see. A handled event opens its own root trace span, and every subscription reads every event in the log, so calling `handle()` for every event would make a span for each one a subscription skips; asking `eventTypes()` first keeps the traces quiet. Seventeen handlers implement it, `EventHandlers.handle` relies on it, and it stays |
| 10 | `common/src/instant.ts:7` | misplaced concept | generic point-in-time VO names its field/param `_registeredAt`, baking one caller's use (vendor registration) into a shared-common VO | **Fixed** (2026-11-29): renamed `registeredAt`/`_registeredAt` → `value`/`_value` |
| 11 | `common/src/phone-number.ts:5` | anemic value object | unlike every sibling VO (`Email`, `Url`, `LocalDate`, …) enforces no invariant — trims and silently accepts `''`/garbage | throw `EmptyValueError` when empty after trim (add a shape check if a phone format is defined) |
| 12 | `apps/api/src/app/market-days/storefront.controller.ts:66` | misplaced knowledge | Cloudinary public-ID layout + `v{version}/{publicId}` reference format hand-built in the request handlers; two encodings of one scheme split across the controller and `SignedUploads` | **Fixed** (2026-11-30) by two objects rather than `SignedUploads`, which keeps one job, signing: `VendorPhotos(vendorId)` answers where a vendor's cover and dish photos live, and `ImageReference.uploaded(version, publicId)`, in common, writes Cloudinary's reference once for the api and the vendor app. Found on the way: the dish photo routes stored any reference a client sent, so they now refuse with `ForeignPhotoError` anything but the vendor's own upload of that dish |
