# The pause of online orders moves to Ordering: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 1, points here; deleted when the item lands. Today the pause is
Market Days': `OnlineOrdersPaused` and `OnlineOrdersResumed` on the market day's stream, read through
`FindLiveMarketDay`, `market_day_views` and the customer storefront's view. Production holds no pause event and no
Ordering event (the owner, 2026-12-19), so nothing recorded has to stay readable.

## Decisions (2026-12-19)

- The pause is Ordering's fact: its only meaning is whether an order may be placed. Market Days loses the two events,
  their commands and every read of them. Rejected: leaving it in Market Days, a rule of Ordering's kept there and
  repeated in `Stand`.
- It lives on a stream of its own per vendor's market day, in a small aggregate holding only paused or not. A pause
  shares no invariant with orders: it touches none already placed. Rejected: the order book's stream, which orders
  the pause strictly against placements, at the cost of `StartCheckout` loading the book on every attempt, the
  vendor's tap contending with customers and webhooks, and a larger `OrderBook`.
- An order held just as the pause lands can slip through, as a dish sold out a moment before can (ADR 0066): the
  vendor answers every order.
- The screens read the pause from Ordering, by folding the day's stream on each call, as `FindOrderForCustomer` reads
  the book. The question is one stream's by its key, and nothing asks for pauses as a set. Rejected: a projection and
  a table, the house style, for the parts it costs; the pause carried on the order list's view, unverified that the
  live screen shares its poll.
- Each frontend combines the two contexts (ADR 0066): the storefront through `GET public/storefront/:subdomain/ordering`,
  the vendor's live screen through a read of its own. Rejected: an api controller adding Ordering's pause to Market
  Days' answer.
- Ordering's events carry the vendor in metadata only (ADR 0014), the pause's from the start; the order and merchant
  events follow in item 2. The payload: the market, the date, the instant of the pause and, when timed, the instant it
  ends. Rejected: the vendor in the payload, as Ordering's events have it today.
- The names `OnlineOrdersPaused` and `OnlineOrdersResumed` are kept. The command's three refusals are kept, asked of
  `TradingDays`: a day that is not today, one whose market has ended, one closed by hand.
- The read answers the pause's end as an instant; each frontend shows it in Paris time. Today the api answers `11:30`.
- The api and the two frontends deploy separately and no compatibility step is planned: the live client does not use
  the pause yet.
- Whether the vendor can take orders at all (`takesOrders`, from the legal identity and the VAT rates) stays in
  `FindLiveMarketDay`: it moves when the legal identity has a context of its own (*Held for a trigger*).

## Decided while building (2026-12-19)

- The aggregate is `OnlineOrdersPause`, its repository `OnlineOrdersPauses`, its stream
  `ordering-online-orders-pause/{vendor}/{market}/{date}`, in `packages/ordering/src/online-orders-pause`. Rejected:
  `OrderTaking`, which names nothing a vendor says; `OnlineOrdering`, stuttering in Ordering; `OrderIntake`, a new
  word; `OrderWindow`, read as a time window.
- `PauseOnlineOrders` takes its length as a value, a `PauseLength` (`endFrom(start)`), chosen where the command is
  built: `PauseForMinutes` or `PauseUntilResumed`. Rejected: an optional number of minutes; `TimedPause` and
  `PauseHeldUntilResumed`, kept for a pause in force, which the read may need.
- An invalid length is refused by `PauseForMinutes`'s constructor with `InvalidPauseLengthError` (ADR 0007), so its
  specs build the value rather than run the command. One row, one red: no minutes, below zero, a fraction of one.
- The handler takes the repository and a `Clock`, as `AcceptOrderHandler` does.
- A red whose test needs a class that doesn't exist declares it in the spec, a stand-in failing on the assertion;
  where an existing signature would have to widen, a refactor under a green bar comes first.

- The day pauses the orders (2026-12-19, reshaped 2026-12-20): the handler sends `pause(orders, pausedAt, length)` to
  the trading day, through the `PausableDay` interface, and knows no reasons; the day refuses or sends `orders.pause(pausedAt, length)`,
  through `PausableOrders` in `order/`, where `PauseLength` now lives. Rejected: a guard, `refusePause()`, sent
  before the handler began the pause itself. `ScheduledTradingDay` throws `MarketDayNotTodayError`,
  `MarketDayClosedError` or `MarketDayEndedError`, in that order; `NoTradingDay`, a day the calendar does not hold, throws the first. `Stand` says whether its day is today, filled by the
  api's `MarketDaysTradingDays` from the phase (`future` and `past` are another day). Rejected: the handler reading
  today from the `Clock`, two answers to one question around midnight; no refusals in Ordering, a stray request could
  leave a future day paused from its first minute.
- The refused lengths are one table in the spec, a row per red.
- A resume with no pause in force records nothing, and the day refuses no resume (2026-12-19): lifting a pause is
  harmless on any day. A timed pause holds while the instant is before its end, so a resume at the end itself records
  nothing. The aggregate holds a `PauseState` (`holdsAt(instant)`): `NoPause`, `PauseHeldUntilResumed` or `TimedPause`,
  chosen where the event is applied.
- The read, `FindOnlineOrdersPause`, answers a data union (2026-12-19): `{ kind: 'timed', until }`, an instant,
  `{ kind: 'until-resumed' }` or `{ kind: 'none' }`; each `PauseState` answers its own view. Rejected:
  `{ until? } | undefined`, Market Days' shape, where `{}` meaning "paused with no end" is a trap. The screens change
  either way: Market Days' `until` is a local time, Ordering's an instant.
- The handler loads the pause and hands its answer to the day (2026-12-19, renamed 2026-12-20):
  `day.withOrdersPaused(pause.holdsAt(instant))` answers a trading day paused when the pause holds, so
  `availabilityOf` keeps the whole order of refusals, and `quote` and `OrderBook.place` do not change. Rejected: an
  interface `Pause` in `order/` that the aggregate implemented, a twin of `PauseState`; two messages to the day
  with the pause between them, which writes the order out again in `OrderBook` for Place Order.
- Left as they are (2026-12-20): the order of the day's three refusals of a pause is not pinned by a row, no vendor
  or spec of behaviour seeing it; the public storefront resolves its subdomain once per context, each query taking
  what the outside knows.
- Cross-aggregate, known and accepted: Start Checkout and Place Order decide from a read of the pause's stream that
  the order book's version check does not cover. A pause landing between the read and the append is missed, and the
  order is placed; the vendor can refuse it.
- Place Order asks the pause at the command's `placedAt`, the payment notice's own instant (2026-12-19): the handler
  has no `Clock`, and a retried notice decides the same way each time.
- The routes follow Ordering's own, on today (2026-12-19, by convention, not grilled): `POST orders/today/:marketId/pause`
  with `{ minutes? }`, `POST orders/today/:marketId/resume`, `GET orders/today/:marketId/pause`. The route chooses
  `PauseForMinutes` or `PauseUntilResumed`. A refusal answers 400 through the global `DomainErrorFilter`.
- The storefront's own route carries the pause, its controller combining the two reads (2026-12-20, replacing the
  frontend combining and `…/ordering?market=`): `GET public/storefront/:subdomain` asks Market Days for the storefront
  and Ordering, through `FindOnlineOrdersPauseForCustomer`, for the pause of each market dated today, which then
  carries `pause` in Ordering's shape, `{ kind: 'none' }` included. ADR 0066 allows it: "the frontend combines them, or
  an api controller at most". One request, the pause in the server-rendered page, the storefront still asking Ordering
  once per page view. The controller, its spec and `PublicStorefrontModule` live in `apps/api/src/app/public-storefront/`, which
  belongs to neither context: the api's lint keeps `market-days/` off Ordering and `ordering/` to a named list of
  Market Days' queries, and neither rule was loosened. Rejected: the frontend asking Ordering on every refresh; a
  projection, which changes the read's cost and not the second request.
- The union keeps its `kind`, `none` included (2026-12-20), though today's market then says "not paused" by name
  where other days carry no pause at all.
- The storefront reads the pause's end in Paris time (`Intl.DateTimeFormat`, `Europe/Paris`) into the `resumesAt` its
  pages already showed; its facade and pages did not change.
- The vendor app holds the pause in its `orders/` feature (2026-12-20, replacing a first cut that joined it onto the
  day's view at the http edge): `OrdersFacade` answers `onlineOrdersPause(marketId)` in Ordering's shape and takes
  `pauseOnlineOrders` and `resumeOnlineOrders`; `orders.contract.ts` holds the fake to the store for the read. The
  pause is read once today's day has loaded, which covers screen open, the tab's return and a phase change, by an
  effect in a third folder, `live-stand/`, that knows both features; and again after each command, with no optimistic
  patch; a failed read holds no pause; a failed command raises the error notice.
  The fake records the commands. `live-stand/` is the vendor app's home for one stand on one day as the vendor runs it:
  a composition that owns no facts. It holds the live screen, its route, the pause's read above and the poll of
  markets open for orders with its selector; `market-days/` and `orders/` no longer import each other. Rejected: a feature of its own; a
  slice left in `market-days/`; reading with the 5-second poll; the pause inside today's orders' answer.

## Where building stands

Specs 1 to 9, the deletion from Market Days and the refactor sweep: built. Migration 0039 drops the view's two pause
columns. CI's steps on the affected projects, the container specs, `nx scenario api` and the storefront's
server-render check passed on 2026-12-20, with `main` not ahead of the branch. Next, landing on the owner's word.

Left: `tools/test-map/timings.json` names deleted and moved specs. At landing, ADR 0067's amendment of 2026-12-14 and
the plan's pause row say the pause lives in Market Days.

Reds that edit existing tests: spec 4 re-seeds Start Checkout's rows; specs 7 to 9 change existing api and page
specs; the deletion has no red, its specs deleted and `pause` leaving the remaining ones' answers with the code.

## Specs

Ordering, `test/src/ordering`:

1. Pause Online Orders, carried over from Market Days' specs: pauses for the minutes given, recording the instant the
   pause ends; pauses until resumed when given no minutes; pauses a day whose market has not yet opened; replaces an earlier pause,
   timed or until resumed, with the new one; refuses a pause of no minutes, below zero or holding a fraction of one;
   refuses a day that is not today, one whose market has ended, one closed by hand.
2. Resume Online Orders: resumes a paused day; records nothing for a day never paused, one resumed already, one
   whose timed pause has run out.
3. The pause's read: answers a pause until an instant, and one until resumed; answers no pause on a day never paused,
   after a resume, and once a timed pause has run out.
4. Start Checkout: its three `paused` rows, seeded from the pause's own stream rather than the trading day's fake,
   pinning the order of refusals: taking no orders wins over paused, paused over sold out.
5. Place Order: an order is not placed, reason `paused`, when the vendor paused while the customer paid. A new row;
   the spec had none.

The api, `apps/api/src/app/ordering`, last:

6. The pause and resume routes under Ordering, and the vendor's read of the day's pause.
7. `GET public/storefront/:subdomain` answers today's markets with Ordering's pause; the use case behind it answers
   today's pause at a storefront's market.

The frontends:

8. The storefront reads Ordering's shape of the pause on its market: until an instant, read in Paris; until resumed;
   none.
9. The vendor app's orders hold the pause of each market: none before it loads; what its read answered, timed or
   until resumed; each market's apart; none when the read fails. Over http: read once today's day has loaded, again when its
   phase turns over, not for another day; a pause's minutes posted, then read again; no minutes for a pause until resumed; a resumption posted, then read
   again; a failed command says so in the error notice. The live screen's pause rows seed the orders' fake.

Then deleted from Market Days: the two events, their commands and specs, `Pause` and `PauseDuration`, the pause in
`MarketDay`, `Stand`, `LiveMarketDay` and both views, `paused` in `ScheduledTradingDay`, and the
`market_day_views.paused` column by a new migration.
