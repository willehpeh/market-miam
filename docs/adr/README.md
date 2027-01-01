# Architecture Decision Records

Ordered chronologically by when each decision entered the codebase.
An ADR records a decision that is hard to reverse or crosses contexts, with
its reasons, and is written when the code that embodies it lands. Names and
shapes (routes, classes, commands, streams) come out of the specs, not the
ADR. Product choices live in the plan or backlog item that owns them.
Product-level decisions live in `docs/MARKET_MIAM.md`; deliberately
deferred decisions in the root `NEXT_BEHAVIOURS.md` (see ADR 0017;
detailed rationale in `docs/archive/DEFERRED.md`).

| #                                                                       | Title                                                                      | Date       |
|-------------------------------------------------------------------------|----------------------------------------------------------------------------|------------|
| [0001](0001-nx-polyglot-monorepo.md)                                    | Nx polyglot monorepo with scoped package boundaries                        | 2026-05-01 |
| [0002](0002-event-sourcing-cqrs.md)                                     | Event Sourcing + CQRS as the persistence model                             | 2026-05-01 |
| [0003](0003-subdomain-multi-tenancy.md)                                 | Subdomain-based multi-tenancy                                              | 2026-05-01 |
| [0004](0004-single-bounded-context.md)                                  | Single bounded context for market operations                               | 2026-05-01 |
| [0005](0005-single-events-table.md)                                     | Single events table with stream and global positions                       | 2026-05-01 |
| [0006](0006-outside-in-tdd-with-fakes.md)                               | Outside-in TDD with fakes at boundaries                                    | 2026-05-02 |
| [0007](0007-value-object-constructor-validation.md)                     | Value objects validated in constructors                                    | 2026-05-02 |
| [0008](0008-no-getters-setters.md)                                      | No getters or setters — behavior-exposing methods only                     | 2026-05-02 |
| [0009](0009-one-event-per-command-vendor-scoped-streams.md)             | One event per command; vendor-scoped stream per aggregate                  | 2026-05-02 |
| [0010](0010-repositories-over-event-store.md)                           | Repositories over the event store                                          | 2026-05-09 |
| [0011](0011-nestjs-api-with-cqrs-command-bus.md)                        | NestJS API with the @nestjs/cqrs command bus                               | 2026-05-17 |
| [0012](0012-ci-github-actions-nx-affected.md)                           | CI on GitHub Actions running nx affected                                   | 2026-05-17 |
| [0013](0013-clock-abstraction.md)                                       | Clock abstraction for time-dependent domain logic                          | 2026-05-23 |
| [0014](0014-event-payload-and-metadata-design.md)                       | Self-describing payloads; vendorId in metadata                             | 2026-05-23 |
| [0015](0015-polling-subscriptions-event-handler.md)                     | Polling subscriptions; Projection and Processor behind EventHandler        | 2026-06-03 |
| [0016](0016-read-model-interface-segregation.md)                        | Read models split into write and read surfaces                             | 2026-06-06 |
| [0017](0017-deferred-decisions-register.md)                             | A register for deferred decisions                                          | 2026-06-06 |
| [0018](0018-separate-apps-per-audience.md)                              | Separate frontend apps per audience                                        | 2026-06-07 |
| [0019](0019-ssr-customer-frontend-only.md)                              | SSR for the customer frontend only                                         | 2026-06-08 |
| [0020](0020-rename-repertoire-to-catalogue.md)                          | Rename "Repertoire" to "Catalogue"                                         | 2026-06-08 |
| [0021](0021-delegate-authentication-to-auth0.md)                        | Delegate authentication to Auth0                                           | 2026-06-08 |
| [0022](0022-frontend-auth-ports-and-facades.md)                         | Frontend auth behind ports, NgRx bridge, component facades                 | 2026-06-09 |
| [0023](0023-tailwind-css.md)                                            | Tailwind CSS for frontend styling                                          | 2026-06-10 |
| [0024](0024-vendor-identity-and-registration.md)                        | Vendor identity: minted UUID, idempotent registration, no PII in events    | 2026-06-10 |
| [0025](0025-crypto-shredding-for-pii-erasure.md)                        | Crypto-shredding for GDPR erasure of PII                                   | 2026-06-10 |
| [0026](0026-event-based-observability-with-opentelemetry.md)            | Event-based observability with OpenTelemetry                               | 2026-06-21 |
| [0027](0027-market-day-in-vendor-local-time.md)                         | Market day is the vendor's local calendar date                             | 2026-06-29 |
| [0028](0028-serialized-appends-global-ordering.md)                      | Gap-free global ordering via serialized appends                            | 2026-07-03 |
| [0029](0029-postgres-persistence-adapters.md)                           | Postgres persistence adapters: raw pg, no ORM, migrate-on-boot             | 2026-07-05 |
| [0030](0030-listen-notify-poke-poller.md)                               | LISTEN/NOTIFY to poke the poller                                           | 2026-07-05 |
| [0031](0031-storefront-publication-readiness-domain-service.md)         | Storefront publication: readiness as a cross-aggregate domain service      | 2026-07-16 |
| [0032](0032-subdomain-assignment-is-a-publication-requirement.md)       | An assigned subdomain is a storefront publication requirement              | 2026-07-19 |
| [0033](0033-dish-variants.md)                                           | Dish variants: a dish is flat or variant, never both                       | 2026-07-24 |
| [0034](0034-atomic-appends-verified-commit.md)                          | Appends are one atomic statement; COMMIT tags are verified                 | 2026-07-31 |
| [0035](0035-appends-join-the-ambient-unit-of-work.md)                   | Appends join the ambient unit of work                                      | 2026-07-31 |
| [0036](0036-checkpoint-advances-are-compare-and-set.md)                 | Checkpoint advances are compare-and-set; the checkpoint is a fencing token | 2026-08-01 |
| [0037](0037-nested-transactions-join-the-ambient-unit-of-work.md)       | A nested transaction() joins the ambient unit of work                      | 2026-08-01 |
| [0038](0038-in-memory-store-single-log.md)                              | The in-memory store keeps one log; "appended" is a view, not storage       | 2026-08-01 |
| [0039](0039-shredding-reads-degrade-writes-stay-strict.md)              | Shredding reads degrade to the sentinel; writes stay strict                | 2026-08-01 |
| [0040](0040-master-keyring-lazy-rewrap.md)                              | Master keys form a versioned keyring; rows re-wrap lazily on read          | 2026-08-01 |
| [0041](0041-aad-v2-binds-stream-position.md)                            | enc:v2 — the AAD binds the event's stream position                         | 2026-08-01 |
| [0042](0042-listen-lifecycle-single-use-connection-object.md)           | LISTEN lifecycle: single-use adapter, reified connection, boot rejects     | 2026-08-01 |
| [0043](0043-description-optional-for-publication.md)                    | A description is no longer a publication requirement                       | 2026-08-02 |
| [0044](0044-otel-in-the-package-seams-only-where-composition-varies.md) | OTel is the package's opinion; seams only where composition varies         | 2026-08-02 |
| [0045](0045-domain-errors-to-http-via-shared-global-filters.md)         | Domain errors reach HTTP through one shared filter list                    | 2026-08-10 |
| [0046](0046-request-shape-gated-by-zod-at-the-transport-edge.md)        | Request shape gated by zod at the transport edge                           | 2026-08-10 |
| [0047](0047-market-day-menu-set-whole.md)                               | A market day's menu is set whole — one command, one event                  | 2026-08-10 |
| [0048](0048-billing-bounded-context-shared-event-log.md)                | Billing is a second bounded context on the shared event log                | 2026-08-11 |
| [0049](0049-market-day-opens-by-the-clock-closes-by-hand.md)            | A market day opens by the clock, closes by hand                            | 2026-08-12 |
| [0050](0050-client-side-timeouts-hung-poll-throws.md)                   | Client-side timeouts: a hung poll throws instead of vanishing              | 2026-08-13 |
| [0051](0051-market-day-constituted-with-its-markets-hours.md)           | A market day is constituted with its market's hours                        | 2026-08-19 |
| [0052](0052-dish-prices-vary-by-market.md)                              | Dish prices vary by market, not by day                                     | 2026-08-21 |
| [0053](0053-carte-prices-are-the-vendors-choice.md)                     | The carte's prices are the vendor's choice, shown by default               | 2026-08-28 |
| [0054](0054-vendor-legal-identity-for-storefront-mentions-legales.md)   | Vendor legal identity: the storefront's mentions légales                   | 2026-09-03 |
| [0055](0055-vendor-qr-code-made-in-the-vendor-app.md)                   | The vendor's QR code is made in the vendor app                             | 2026-09-11 |
| [0056](0056-legal-identity-outlives-erasure.md)                         | The vendor's legal identity outlives erasure, under its own key            | 2026-09-23 |
| [0057](0057-shreddable-fields-held-as-recorded.md)                      | Shreddable fields are held as recorded, not re-validated                   | 2026-10-04 |
| [0058](0058-erasure-is-an-event-carried-out-by-a-processor.md)          | Erasure is an event, carried out by a processor                            | 2026-10-05 |
| [0059](0059-operator-routes-in-the-api-behind-their-own-audience.md)    | Operator routes live in the api, behind their own Auth0 audience           | 2026-11-01 |
| [0060](0060-vendors-join-by-invitation.md)                              | Vendors join by invitation, and the api mints their vendorId               | 2026-11-02 |
| [0061](0061-admin-app-layers-like-the-vendor-app.md)                    | The admin app layers like the vendor app                                   | 2026-11-13 |
| [0062](0062-smart-component-specs-drive-a-page-object.md)               | Smart-component specs drive the screen through a page object               | 2026-11-14 |
| [0063](0063-vendor-account-opening-and-closing-are-events.md)           | Opening and closing a vendor's account are events on their stream          | 2026-11-14 |
| [0064](0064-api-specs-call-the-api-through-an-api-object.md)            | Specs reach the api through objects                                        | 2026-11-14 |
| [0065](0065-an-operator-assigns-a-subdomain-claimed-and-recorded-together.md) | An operator assigns a vendor's subdomain once, claimed and recorded in one transaction | 2026-11-14 |
| [0066](0066-ordering-is-a-context-asking-market-days-through-published-queries.md) | Ordering is a context on the shared log, asking Market Days through published queries | 2026-11-15 |
| [0067](0067-stripe-notices-accounts-through-a-processor-payments-direct.md) | Stripe's notices: accounts through one processor, payments direct, the first event the gate | 2026-11-15 |
| [0068](0068-one-payment-account-per-vendor-connected-after-publication.md) | One payment account per vendor, connected after publication, created once | 2026-11-15 |
| [0069](0069-stripe-adapter-raw-http-one-contract-nightly-sandbox.md) | The Stripe adapter: raw HTTP, one contract, the sandbox nightly | 2026-11-15 |
| [0070](0070-module-boundaries-by-where-a-project-runs-and-what-it-is.md) | Module boundaries are enforced by two tags: where a project runs and what it is | 2026-11-15 |
| [0071](0071-the-storefront-layers-like-the-other-apps.md) | The storefront layers like the other apps: NgRx behind facades, its live refresh an effect | 2026-11-29 |
| [0072](0072-the-markets-time-comes-from-one-instant-read-in-paris.md) | The market's date and time come from one instant, read in Paris | 2026-11-30 |
| [0073](0073-a-market-days-customer-details-live-under-its-key-until-midnight.md) | A market day's customer details live under its own key until midnight, Paris time | 2026-12-08 |
| [0074](0074-a-lines-vat-rate-is-held-in-basis-points.md) | A line's VAT rate is held in basis points | 2026-12-08 |
| [0075](0075-a-vendors-vat-rates-live-on-their-catalogue.md) | A vendor's VAT rates live on their catalogue | 2026-12-09 |
| [0076](0076-the-api-sets-its-stripe-destinations-events-at-boot.md) | The api sets its Stripe destination's events at boot | 2026-12-15 |
| [0077](0077-a-sweep-is-a-provider-pair-its-token-a-symbol.md) | A sweep is a pair of providers, its token a Symbol | 2026-12-16 |
| [0078](0078-customer-emails-go-through-brevo-once-per-key.md) | Customer emails go through Brevo, once per email by its idempotency key | 2026-12-19 |
| [0079](0079-a-child-entity-of-an-aggregate-holds-its-events-the-root-raises-them.md) | A child entity of an aggregate decides and holds its events; the root raises them | 2026-12-20 |
| [0080](0080-vendors-is-a-context-contexts-publish-a-language-the-api-asks.md) | Vendors is a context; a context publishes a language, and the api does the asking | 2026-12-20 |
| [0081](0081-a-days-menu-records-the-variants-it-leaves-off.md) | A day's menu records the variants it leaves off | 2026-12-23 |
| [0082](0082-a-processor-sets-a-failing-event-aside-an-outage-waits.md) | A processor sets a failing event aside; an outage waits | 2026-12-27 |
| [0083](0083-a-sweep-isolates-each-order-and-is-judged-on-the-health-route.md) | A sweep isolates each order and is judged on the health route | 2026-12-27 |
| [0084](0084-a-processors-calls-run-outside-any-transaction-its-commands-commit-with-its-checkpoint.md) | A processor's calls run outside any transaction; its commands commit with its checkpoint | 2026-12-28 |
| [0085](0085-a-dish-sold-out-is-the-only-refusal-read-from-market-days-events.md) | A dish sold out is the only refusal, read from Market Days' events | 2026-12-31 |
| [0086](0086-at-sigterm-work-in-flight-finishes-within-25-seconds.md) | At SIGTERM, work in flight finishes, within 25 seconds | 2027-01-01 |
