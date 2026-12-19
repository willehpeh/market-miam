# The storefront's status page, slice (c2), the paused basket: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. *Check out* already
refuses a paused basket (`checkout.spec`), which the basket shows as its generic refusal.

## Decisions (2026-12-19)

- Item 3's slice (c) in two, each landing on its own: (c2) the paused basket first, then (c1) sold-out variants.
- The basket says the pause as soon as it opens, *Commander* disabled until it ends; *Check out*'s refusal still shows
  it when the pause began after the page's last refresh. Rejected: only once *Commander* is refused, a tap for
  nothing; a banner on the storefront too, a second surface for a pause of 10 to 20 minutes, until the pilot shows
  customers giving up at the basket.
- *Commander* back at the storefront's next refresh, up to a minute late. Rejected: at the time itself, by the phone's
  clock, a ticking clock for less than a minute.
- The storefront's answer carries the pause as it holds at the time asked, `pauseOf(view).viewAt(time)`, so a timed
  pause whose time has passed is gone without the vendor resuming.

## Specs

Market Days use case, `test/src/market-days`, find customer storefront:

1. The live market answers its pause until a time.
2. The live market answers a pause until resumed, no time.
3. No pause once a timed pause's time has passed.

API:

4. The public storefront's answer carries the live market's pause.

Storefront, ordering feature spec:

5. Holds the live market's pause from the storefront's answer, with its time or none.
6. Takes orders again once a refreshed answer carries no pause.
7. A *Check out* refused as `paused` reloads the storefront, as other refusals do: a pin.

Storefront, basket page spec:

8. While paused, *Commander* is disabled, described by a note saying until when.
9. A pause with no time, described the same, without a time.
10. *Commander* pressed while paused checks nothing out.
11. Once *Check out* was refused as `paused`, the pause's note rather than the generic refusal.

Markup: the note above *Commander*, screenshots before and after, the words checked by hand.

Built 2026-12-19, every spec green; waiting on the owner to land.
