# 0066. Ordering is a context on the shared log, asking Market Days through published queries

Date: 2026-11-15 · Status: Accepted · Amended 2026-12-31 by [0085](0085-a-dish-sold-out-is-the-only-refusal-read-from-market-days-events.md) — Ordering also reads Market Days' two sold-out events, published, through a processor

Amends ADR 0048 (Ordering named as a further context, with no design until it was real). Builds on
ADRs 0015, 0027, 0030, 0035, 0036, 0051, 0052 and 0058.

## Context

Ordering is decided (`docs/ORDERING-PLAN.md`, and the ordering board since retired into it):
customers order and pay from a live market day's menu, the vendor confirms each order, and the
customer collects with a code.
ADR 0048 placed it as a context of its own, where the vendor is the merchant, with no design until
it was real. It is real now.

Everything Ordering will need from Market Days is a question about now: is the day open, what is
on its menu and at what price, what is sold out, when does it end, was it closed by hand. The
storefront already answers those questions from Market Days' read side, from one derivation of
the day's phase, hours and prices (ADRs 0027, 0051 and 0052).

## Decision

**Ordering is a bounded context on the single events table**, depending on `event-sourcing`,
`shared-kernel` and `common` only (enforced by ADR 0070).

**It asks Market Days through published queries, never its log.** Ordering declares the ports it
needs in its own words, and the api implements them over narrow queries Market Days publishes for
it, built on the same derivations the storefront uses, so the two can never disagree. A named
query is ADR 0048's published contract made concrete: Market Days knows what it has promised not
to break.

**One event crosses: the vendor's erasure**, the one Market Days fact Ordering reacts to rather
than asks about (ADR 0058).

**The dependency points one way.** Ordering asks Market Days; Market Days never asks Ordering.
Where a screen needs both, the frontend combines them, or an api controller at most.

**Reads are eventually consistent, and that is accepted.** A dish sold out a moment before an
order's card is held can slip through. The vendor confirms every order, so a slip ends as a refusal
and an uncharged hold.

**The log is the queue.** Polling subscriptions (ADR 0015), poked by LISTEN/NOTIFY (ADR 0030), with
checkpoints advanced by compare-and-set (ADR 0036), and Stripe's own retries in front of the
webhooks, do what a broker would. A broker would be a second place facts live, kept in step by an
outbox, which is the log again. The question reopens with the first of:

- notice lag that splitting the processor by account does not cure (ADR 0067);
- delayed work that a polled deadline cannot carry, where a queue inside Postgres, whose enqueues
  commit with the append (ADR 0035), comes before a broker;
- per-event dead-lettering, deferred then until the first poison event, and built since (ADR 0082).

## Consequences

- The day's phase, hours and prices are derived once, in Market Days: the storefront and Checkout
  read the same answer.
- Market Days gains queries it promises to keep, each added when an Ordering spec first needs it.
- The vendor's erasure becomes a published event, its shape a promise to Ordering.
- A screen that needs both contexts makes two calls.

## Rejected

| Option | Why not |
|---|---|
| Ordering projects Market Days' events into its own read models | It would redo the phase, local-time and pricing logic, and the first time the copies differ the storefront shows one price and Checkout charges another. It freezes much of Market Days' events as a contract, for runtime independence one deployable on one database doesn't need |
| Ordering loads Market Days' aggregates | Strongly consistent, but it binds Ordering to Market Days' write model |
| Market Days' queries carry Ordering's state | The dependency would point both ways |
| A message broker | A second store of facts and a dual write, for a need the log meets |

## Amendment (2026-11-25): the live day, read from the log

- **Placing an order asks Market Days for the live day, which reads the day's own events.** The
  storefront's projection can lag behind the vendor's last tap, and an order judged against it
  could slip a dish sold out a moment before. `FindLiveMarketDay` folds the day's stream on each
  call, takes its hours from the schedule view and its phase from the same derivation the
  storefront uses, and answers no day when no schedule covers the date.
- **The api's adapters are Ordering's anti-corruption layer.** Ordering's ports speak its own
  words; the adapter beside each one turns Market Days' answer into them, and is the only code
  that sees both. `MarketDaysTradingDays` turns the live day into a trading day: Market Days'
  `over` and `past` phases into ended, and no day into one that refuses every order as closed.

## Amendment (2026-12-13): the storefront's subdomain

`FindSubdomainOf` joins the queries Market Days offers Ordering: the subdomain of a vendor's published storefront,
which `CreatesPaymentAccounts` turns into the account's business URL. The api's lint names every query Ordering may
import (`apps/api/eslint.config.mjs`).


## Amendment (2026-12-14): a close by hand reaches Ordering through a bridge

- **Translations between contexts live in a bridge package, which translates and never decides.**
  `market-days-to-ordering` may depend on both contexts; the api depends on it (ADR 0070). Its processor,
  `ForwardsMarketDayClosures`, follows `MarketDayClosed` and `MarketDayReopened` on the log and sends Ordering
  `RecordDayClosedByHand` and `RecordDayReopened` in Ordering's words: the vendor's market day, the vendor from the
  event's metadata, and the instant of the payload's local `time` on its `date`, read in Paris (ADR 0072). Those two
  events' shapes become a promise to the bridge, as the erasure's is to Ordering.
- **The end is asked, not followed.** Market Days' phase is clock-only and a close by hand doesn't move it, so the
  end's sweep asks `TradingDays` whether each day holding paid orders not collected has ended. The day answers as an
  `EndingDay`, apart from the `TradingDay` an order is placed on; a day no longer scheduled has ended and forfeits.
- **Rejected:** Ordering reading Market Days' events, which makes their shapes Ordering's contract; the api's close
  also commanding Ordering, two writes that aren't atomic; polling the published query for the close; a broker or an
  in-process bus, ADR 0066's triggers not having fired and an in-process bus losing events; a processor in the api,
  tested only through HTTP; integration events published by Market Days, worth it once a second consumer appears or
  `MarketDayClosed` must change shape. `MarketDaysTradingDays` may move into the bridge, as a refactor of its own.

## Amendment (2026-12-20): Vendors is a context, and a published language replaces a bridge

Ordering also asks Vendors, through `FindVatRegimeOfVendor`, `FindSubdomainOfVendor`, `FindVendorAtSubdomain` and
`FindVendorLegalIdentity`; `FindSubdomainOf` and `FindVendorPublishingAt` are gone, the api's adapters asking
Market Days separately whether the storefront is published. A reaction to another context's event now imports it
from that context's published language package (ADR 0080): `ForwardsMarketDayClosures` is now Ordering's, under
the same checkpoint, and the bridge package of the 2026-12-14 amendment is gone. The api's adapters for Ordering's ports ask both contexts, so they are
named `Upstream…` (`UpstreamTradingDays`, `UpstreamStalls`, `UpstreamPublishedStorefronts`,
`UpstreamPaymentAccountRequests`), where earlier text says `MarketDays…`.
