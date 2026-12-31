# 0085. A dish sold out is the only refusal, read from Market Days' events

Date: 2026-12-31 · Status: Accepted

Builds on ADR 0067 (the day's order book) and ADR 0078 (customer emails); amends ADR 0066, which had Ordering ask
Market Days through published queries only.

## Context

A vendor could refuse any order with one tap, no reason given. Refusing a sale to a consumer needs a legitimate reason
(Code de la consommation, L121-11), and the Commission des clauses abusives holds illicit, and unfair once in the
contract, a clause letting the seller refuse an order "for any reason" (recommendation 07-02, 4°). The CGV's article 5
said the sale is concluded when the vendor accepts, which reads as a free choice. No lawyer has read any of this: the
brief asks (`docs/ordering-board/avocat.html`, A6). No refusal was in production's log.

## Decision

- **A dish sold out is the only way a vendor refuses an order.** It is the reason most readily accepted, it applies
  to every customer alike, and the CGV name it. A vendor who wants no more orders pauses them or closes the day.
- **Marking a dish, or a format, sold out refuses every unanswered order that contains it**, as
  `OrderRefusedForSoldOutDish`, which names what ran out. An order accepted, paid or otherwise closed is left alone.
  With one portion left and two orders waiting, the vendor accepts one, then marks the dish.
- **Ordering reads Market Days' `ItemMarkedAsSoldOut` and `VariantMarkedAsSoldOut`**, now in the published language,
  through the processor `forwards-sold-out-dishes`, as it reads the day's closing. It starts from the first event:
  a mark refuses only an order still awaiting its answer and placed before it.
- **Each of the two events records `soldOutAt`, the instant of the mark on the api's clock.** Ordering compares it
  with the order's placing: an order placed after the mark is spared, one placed at that very instant is refused. A
  mark stored before the field existed is read at its date and minute in Paris.
- **The vendor ticks what ran out on the order's own lines.** « Plat épuisé » sits beside *Accepter*; the lines become
  boxes, and « Marquer comme épuisé(s) » marks each ticked dish, saying how many waiting orders that refuses. A line
  ordered in a format marks that format only. The *Plats épuisés* panel says the same count.
- **The customer is told which dish**, by email and on the tracking page. An expiry is told as the stand not having
  been able to answer in time.
- **The CGV give a closed list**: article 5 sends to article 6, which allows a refusal for a dish sold out or a stand
  closed before accepting, and says of an expiry that the vendor, busy at the stall, could not answer.
- **Nothing in the api checks that a dish really ran out.** The refusal exists only as the effect of the mark, which
  takes the dish off sale for everyone.

## Rejected

- « Stand fermé » and « Trop de commandes » as reasons chosen on one order: selective while the storefront stays
  open. A free text: the "any reason" the recommendation warns against.
- A reason as a label on a per-order refusal: the storefront could contradict it a moment later.
- A refusal per order that also marks the dish: two customers with the same dish could get different answers.
- A delay before a sold-out dish comes back: it punishes a restock and a mis-tap. The log holds both moments and is
  the evidence; an alarm to the operator is held for the pilot.
- A pause refusing the orders already waiting: held for the pilot. They are accepted or they expire.
- The stored event's timestamp as the mark's instant, built first: it is the database's clock, so the market-day
  scenario, on a clock of its own, refused nothing, and in production two clocks would have ordered an order and a
  mark. The minute in the event alone: an order and a mark in the same minute could not be put in order.
- *Refuser* opening a list of the order's dishes, built first: one dish at a time, and it read as a refusal already
  decided.
- An extra step, the customer paying only once the vendor has confirmed: customers lost at the second visit, and the
  hold-then-capture flow rebuilt.

## Consequences

- `RefuseOrder`, `OrderRefused`, the route `POST orders/today/:marketId/:orderId/refuse` and the vendor app's delayed
  refuse are gone; nothing is versioned, no such event having been recorded.
- The vendor's list carries each line's dish and format. An order listed before this landed has neither, and its
  lines cannot be ticked.
- A vendor can mark a dish sold out to lose one order and bring it back at once. Every customer loses the dish
  meanwhile, and the log shows it.
- A swamped vendor has no refusal: the orders waiting are accepted, or expire after their fifteen minutes.
