# A missing view answered as an `Option`

Temporary: the specs and decisions of backlog items 12 and 14 (*Important*), deleted when they land.

## Decisions (2026-12-31)

- A view that is not there is an expected answer, so its query answers it rather than throwing. A broken rule is
  still a thrown refusal, turned into its status by a `@Catch` filter.
- The query answers an `Option` of its view, a `Some` or a `None`, in `common`. It has `orElse`, and `map` since the
  legal identity's two other readers needed it: the stall's reply-to reads one field, the vendor's order email is
  sent only when there is an identity.
- `Option.of` chooses the kind for a value that may be `undefined`.
- The public storefront's port, `Storefronts`, answers an `Option` too, though it is an api port and not a query: its
  spec is the cache's, in the api.
- The controller unwraps the `Option` into its 404, with no check of its own.
- `CancelOrder` still throws `UnknownOrderError`: a command refused. A lookup at a subdomain with no storefront still
  throws its own refusal inside `FindOrderForCustomer`.
- ADR 0045 is amended when this lands.

## Rejected

- A thrown refusal and a `@Catch` filter for a missing view: an error span for an expected answer.
- A `Result` everywhere, or Effect: refusals are thrown from inside aggregates, and a throw rolls the transaction back.
- An interceptor turning every empty answer into a 404: the rule hidden away from its route.
- A Null Object view: it would be sent as an empty view with a 200.
- `Lookup` with `Found` and `Missing`: the owner chose the familiar name, and may extend it.

## Specs

`FindOrderForCustomer` (item 14):

1. `test`: of two orders at a stall, the one its webhook has not placed yet is answered as not yet known, not thrown.
2. `test`: the order that was placed is answered with its view. A pin.
3. `common`: a `None` answers what `orElse` is given; a `Some` answers its own value and never calls it.
4. api: the customer's order route still answers 404 for an order not yet placed. A pin, shown red by breaking it.

The four controllers (item 12), `public-storefront`, `storefront`, `market-day`, `legal-identity`, each:

5. `test`: the query answers a `None` for a view that does not exist, beside a vendor or stall whose view does.
6. api: the route still answers 404. A pin.

At the end:

7. A refactor sweep, then ADR 0045 amended, items 12 and 14 deleted and the rest renumbered.
