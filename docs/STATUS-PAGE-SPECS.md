# The storefront's status page, slice (a): specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. Slice (a) is the
return address and the status page; (b) the customer's cancel; (c) sold-out variants and the paused basket.
Wireframes: [`design/storefront-status-wireframes.html`](design/storefront-status-wireframes.html), agreed 2026-12-18.

## Decisions (2026-12-18)

- Item 3 in three slices, each landing on its own. Rejected: one item, one large diff.
- Lo-fi wireframes before any markup. Rejected: building straight on the design system; a mock-up in the canvas.
- The page stays although the emails will tell the customer too: Checkout returns somewhere, the emails link to it, it
  is the shorter road to the code, and the cancel and the order refused after midnight have no other place. Rejected:
  emails only.
- Nine frames, by what happened to the order and the customer's money: sending (404 still asked), waiting for the
  vendor, accepted, the code, handed over (with or without the code), not collected (the code kept until midnight,
  a late hand-over still collecting it), cancelled with nothing charged, refunded (with `disputed`), not found.
- Frame 7's reason line, by what the customer can do: they cancelled; the vendor couldn't take it (`refused`,
  `expired`, `withdrawn`, `released`, `refused-by-closing`); a dish sold out; ordering is closed (`not-placed` for any
  other reason). Rejected: no reason; one line per state.
- The page asks on load, every 30 seconds while the order answers 404, `awaiting-answer` or `accepted`, and on
  returning to the foreground; it stops once paid or closed, and gives a 404 up after 2 minutes. Rejected: every 5
  seconds; asking while paid; server-sent events.
- The code shown in three pairs with the order's lines and total, wherever the book keeps them; none for an order not
  placed. Rejected: the code alone; the market and time too.
- A failed request (network, 500) keeps the frame shown and is asked again 30 seconds later, silently. Rejected: an
  alert; frame 9.
- The page rendered in the browser, as `/panier` is: per customer, not indexed, polling.

## Specs

Use cases, `test/src/ordering`:

1. `start-checkout`: sends a customer whose card is held to their own order's page,
   `/commande/:marketId/:date/:orderId`.
2. `find-order-for-customer`: answers an order awaiting an answer with its lines and total.
3. `find-order-for-customer`: keeps the lines and total in every other branch: accepted, paid with its code,
   collected, closed.

API:

4. `customer-order.spec`: "answers an order's state, 200" checks the lines and total too; shown red by breaking.

Storefront, feature spec (the facade down to `HttpTestingController`):

5. Asks for the order at the page's address and holds its answer.
6. Asks again every 30 seconds while the order answers 404, awaiting an answer, or accepted.
7. Stops asking once paid or closed.
8. Gives a 404 up after 2 minutes, answering not found.
9. Asks again when the page returns to the foreground, whatever the state.
10. Stops asking once the page is left.
11. Keeps what it holds after a failed request, and asks again 30 seconds later.

Storefront, view model:

12. Each state maps to its frame, frame 7's four reasons and `disputed` in frame 8 included.

Storefront, page spec (a fake facade, by role):

13. Shows the code in three pairs once paid. Before it, two rows the specs above implied: the page follows the order
    its address names, and leaves it once left.
14. Lists the order's lines and total wherever the order has them, none for an order not placed.
15. Leads back to the storefront from frames 7 and 9.
16. Routes: `/commande/:marketId/:date/:orderId` opens the page, bound to its inputs; `app.routes.server.spec.ts`
    pins it rendered in the browser, where its polling can't keep a server render from settling.

Built 2026-12-18, every spec green; waiting on the owner to land.

Each frame's words checked by hand against the wireframes, a screenshot of each.
