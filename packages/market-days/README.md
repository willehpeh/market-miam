# market-days

The Market Days context (ADR 0004): a vendor's storefront, catalogue and market
schedules, and each market day as it is traded. Event-sourced aggregates with the commands,
events, projections, processors and queries that drive them.

## What's here

- **Aggregates** — four write models, each rehydrated from its event stream:
  - `Storefront` — the vendor's public storefront: information, cover photo, publication,
    and whether the carte shows prices.
  - `Calendar` — the vendor's markets: recurring schedules, absences, and prices per market.
  - `Catalogue` — the vendor's items (`ItemName`, `ItemDescription`, `Price` or `Variants`,
    `Allergens`), in the vendor's order.
  - `MarketDay` — one day at one market: its menu, which dishes are sold out, whether it was
    closed by hand, and its bilan.
- **Commands** — one module per command (`Command` + `CommandHandler`), each raising a single
  event (ADR 0009); multi-stream effects go through processors, not handlers. By aggregate:
  - Storefront: `open-storefront`, `edit-storefront-information`, `set-storefront-cover-photo`,
    `publish-storefront`, `show-carte-prices`, `hide-carte-prices`
  - Calendar: `register-market-schedule`, `amend-market-schedule`, `cancel-market-schedule`,
    `declare-absence`, `set-market-prices`
  - Catalogue: `add-item-to-catalogue`, `revise-item`, `change-item-photo`, `retire-item`,
    `reorder-items`, `set-vat-rates`
  - MarketDay: `set-market-day-menu`, `mark-item-as-sold-out`, `mark-item-as-available`,
    `close-market-day`, `reopen-market-day`, `record-bilan`
- **Processors** — `OpensStorefronts`: on `VendorRegistered`, an event Vendors publishes
  (`vendors-published-language`, ADR 0080), dispatches `OpenStorefront`.
- **Read models** — projections, each with an in-memory store and a Postgres one (over
  `event-sourcing`'s `Queryable`): `catalogue-view`, `vendor-storefront-view`,
  `market-schedule-view`, `market-prices-view`,
  `market-day-view`.
- **Queries** — `find-*` handlers on the read side: the vendor's catalogue, storefront,
  schedules, market prices and selling record; a market day, the upcoming and the
  unrated ones; and `find-customer-storefront`, the public storefront a customer sees.
- **Repositories** — per-aggregate loaders/savers (`Storefronts`, `Calendars`,
  `Catalogues`, `MarketDays`) over `VendorScopedEvents`: streams are scoped to a vendor.
- **Ports** — `VendorLegalIdentities` and `VendorSubdomains`: what publishing a storefront and
  setting VAT rates ask of the Vendors context, answered by the api from Vendors' queries.

Builds on `event-sourcing`, `shared-kernel`, `common` and `vendors-published-language`. Framework-agnostic apart from the
CQRS command/query wiring, which types over `@nestjs/cqrs`.

## Testing

No specs of its own — a `typecheck`-only Nx project. Its behaviour is covered socially from
the top-level `test` project, under `test/src/market-days/` (use-case, projection and
processor specs, port contracts, and Postgres container specs). See that project's README.

```sh
npx nx test test              # the suite that exercises this package
npx nx test:container test    # its Postgres read models against a real database
npx nx typecheck market-days
```

A write-side spec builds its commands through `test/src/market-days/market-day-harness.ts`, on a clock fixed at 11:00
in Paris on `TODAY`, and states its Given with the builders in `market-day-events.ts`, typed against the domain's
events; a dish in the catalogue comes from `test/src/seed-catalogue.ts`. A view store is held to its in-memory fake by
a contract (`*.contract.ts`), run in memory by `in-memory-*.contract.spec.ts` and on Postgres by
`postgres/*.container.spec.ts`. A new event's builder joins `market-day-events.ts` once the event exists, in a
preparation commit before the first red that seeds it.
