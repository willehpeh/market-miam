# A dish sold out as the only refusal: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Urgent*, *a dish sold out as the only refusal*).
Grilled 2026-12-30. It answers the lawyer's A6 ahead of the lawyer (`docs/ordering-board/avocat.html`).

## Decisions

1. **A dish sold out is the only way a vendor refuses an order.** Refusing a sale to a consumer needs a legitimate
   reason (C. conso. L121-11), and a clause letting the seller refuse for any reason is illicit and unfair
   (Commission des clauses abusives, recommendation 07-02, 4°). A dish that ran out is the reason most readily
   accepted, applies to every customer alike, and is in the CGV's article 6. Rejected: « Stand fermé » and « Trop de
   commandes » as reasons chosen on one order, selective while the storefront stays open; a free text, the "any
   reason" the recommendation warns against; a reason as a label with no effect, which the storefront could
   contradict a moment later.
2. **Marking a dish sold out refuses every unanswered order that contains it.** The refusal is a consequence of a
   fact, not a choice about one customer. With one portion left and two orders waiting, the vendor accepts one, then
   marks the dish. Rejected: a refusal per order that also marks the dish, two customers with the same dish getting
   different answers.
3. **A vendor stops taking orders by pausing or closing**, which apply to everyone. A pause leaves the waiting orders
   to be accepted or to expire. Rejected for now: a pause offering to refuse them, held for the pilot.
4. **A dish that refused orders comes back freely**, for a restock or a mis-tap. The log holds both moments and is the
   evidence. Rejected: a delay before it returns, which punishes both; an alarm to the operator, held for the pilot.
5. **Nothing in the api checks that a dish really ran out.** The refusal only exists as the effect of the sold-out
   mark, so there is nothing separate to check.
6. **The CGV give a closed list and a reason for an expiry.** Article 5, point 4: « Le traiteur répond à votre
   commande dans les 15 minutes, et au plus tard à l'heure de fin du marché. La vente est conclue lorsqu'il l'accepte.
   Il ne peut la refuser que dans les cas prévus à l'article 6. » Article 6, second paragraph: « Le traiteur ne peut
   refuser votre commande que dans deux cas : l'un de ses plats est épuisé, et la commande est alors refusée en
   entier, l'e-mail vous indiquant le plat ; ou le traiteur a fermé son stand avant de l'avoir acceptée. Si le
   traiteur, occupé à son stand, n'a pas pu répondre dans le délai, votre commande expire. Dans tous ces cas,
   l'autorisation sur votre carte est annulée, rien n'est débité, et vous en êtes averti par e-mail. » Rejected: the
   list without a reason for the expiry; waiting for the lawyer, the product and its terms then disagreeing.
7. **The event is `OrderRefusedForSoldOutDish`**, beside `OrderRefusedByClosing`. `OrderRefused`, `RefuseOrder`, its
   route, the facade's `refuse` and a vendor's unsent « refuse » go: no refusal is in production's log (owner,
   2026-12-30), so nothing is versioned.
8. **A processor in Ordering reads Market Days' two sold-out events**, as `ForwardsMarketDayClosures` reads the
   closing. Being new, it reads all of history at its first start (backlog, *Important*, *a checkpoint knowing only a
   number*): spec 7 is what makes that harmless.
9. **Market Days records the instant of a mark in its two sold-out events**, `soldOutAt`, from the api's clock, and
   the processor carries it into Ordering, where spec 7 compares it with the order's placing; an order placed at
   that very instant is refused. A mark stored before the field existed is read at its date and minute in Paris.
   Rejected: the stored event's timestamp, first chosen, which is the database's clock: the market-day scenario,
   on a clock of its own, refused nothing, and in production two clocks would have ordered an order and a mark; the
   minute alone, an order and a mark in the same minute not being put in order.

10. **The vendor selects the dishes that ran out in place, on the order's own lines** (2026-12-31, mock-up
    confirmed). « Plat épuisé » sits beside *Accepter*; it makes each line a box to tick, and gives way with *Accepter*
    to « Marquer comme épuisé(s) », greyed until a dish is chosen, and *Annuler*. With a dish chosen the card says how
    many waiting orders would be refused, this one among them, each counted once. Rejected: *Refuser* opening a list
    of the order's dishes in place of its answers, built first, which took one dish at a time and read as a refusal
    already decided; « Sélectionner » as the label, naming the gesture and not its purpose; *Refuser* kept as the
    label.

## Open

- A listed order placed before this lands has lines without their dish: *Refuser* offers it no dish to name.

## Where it stands

The 21 specs are green on the branch, the scenarios and the container specs included; `build` passes for the api and
both frontends. The pages and the two emails were rendered and looked at on 2026-12-31. A first sweep is done. Not
run: the storefront's SSR check. Left for the sweep: `PlacedOrder` keeps what ran out beside its closure, and its
progress sets the refusal apart by hand.

## Specs

Use cases, in the `test` project:

1. A dish marked sold out refuses an unanswered order that contains it, and leaves another customer's order without
   that dish waiting.
2. The refusal names the dish that ran out.
3. An order already accepted keeps its place when one of its dishes is then marked sold out.
4. A format marked sold out refuses an order with that format, and leaves an order with another format of the same
   dish.
5. A dish marked sold out at one vendor leaves a second vendor's waiting orders alone.
6. A sold-out notice delivered twice refuses the order once.
7. A dish marked sold out before an order was placed does not refuse it.
8. An order refused for a sold-out dish has the hold on its card released.
9. The customer's email for that refusal names the dish.
10. The customer's email for an expiry says the vendor could not answer in time.
11. The customer's order view says the order was refused and which dish ran out.
12. The vendor's list of the day's orders shows the order refused.
13. An order refused for a sold-out dish is no longer watched for its answer time.

Vendor app:

14. « Plat épuisé » on a waiting order makes its lines selectable in place, in place of its answers.
15. Marking the chosen dishes sold out marks each, a format for a line with one, and sends nothing else.
16. With dishes chosen, the card says how many waiting orders would be refused, each counted once.
17. The *Plats épuisés* panel says the same before a dish is marked there.

Storefront:

18. The tracking page of a refused order names the dish.
19. The CGV page shows articles 5 and 6 as reworded.

Api, last:

20. A vendor marks a dish sold out, and the customer's waiting order reads refused with that dish.

Scenarios (`nx scenario api`), asked by the owner on 2026-12-30:

21. A scenario's customers have orders refused for a sold-out dish, among those accepted and expired.
