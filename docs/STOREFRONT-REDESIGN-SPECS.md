# The storefront's redesign: specs

Temporary: deleted when its last item lands (`NEXT_BEHAVIOURS.md`, *Next*). Four items in this order, decided
2026-12-22, each grilled, built and landed on its own: A, the dish sheet; B, the home as a menu list; D, the order's
follow-up; C, the basket as a sheet. B, D and C are grilled when their turn comes.

## Item A, the dish sheet

Grilled 2026-12-22. The complaint: the photo took half the sheet, and *Ajouter au panier* sat below the fold, more
than a screen down on a dish with formats.

### Decisions

1. **The sheet's actions are pinned to its foot and hold the dish's whole action**: the quantity and *Ajouter* for a
   new line; the quantity and *Dans votre panier* for a dish already taken; the sold-out line; nothing when the stall
   takes no orders. Rejected: only the button pinned, its price then changed by a control out of sight; pinned only
   when the content overflows, the button's place changing from dish to dish.
2. **The photo is an edge-to-edge banner, 3:2 capped at a third of the sheet; a dish without a photo shows nothing in
   its place.** Rejected: shorter still on a dish with formats, two rules for one image; 4:3 uncropped, the text
   still starting below the fold.
3. **A description over 140 characters folds to three lines behind *Lire la suite***, opening in place and staying
   open until the sheet closes. Rejected: shown whole, the formats then pushed out of view; measured in lines, exact
   but unseen by the specs; formats before the description.
4. **On a dish with formats, the actions ask to choose a format until one is picked.** Rejected: the first format on
   sale preselected, a hurried customer ordering the wrong one; no actions until one is picked, the foot popping in.
5. **The sheet is as tall as its content, up to 90% of the screen**; on desktop a centred dialog as before, with the
   same pinned actions. Rejected: always 90%, a short dish over an empty area; 80% as before.
6. **The sheet gets a close button**, top right; the drag, the tap outside and Escape stay.
7. **Names**: `appSheetActions` (`SheetActions`), the template a sheet's actions are given in; `ReadMore`
   (`app-read-more`), a component in `core/`, its limit `LONGEST_SHOWN_WHOLE`. Rejected: a directive for the fold,
   its button then rewritten by every host.

### Specs

`ReadMore`:

A1. A text of 140 characters or fewer shows whole, with no control.
A2. A longer text shows folded, with *Lire la suite*.
A3. Pressing it shows the whole text and removes the button.
A4. A new text starts folded again.

`BottomSheet`:

A5. A sheet shows its actions under its body when given some, none otherwise.
A6. The close button closes the sheet.

The dish sheet, through the storefront page:

A7. A dish with formats, none chosen: the actions ask to choose a format, with no quantity and no add button.
A8. Once a format is chosen, the quantity and the add button take the prompt's place.
A9. The quantity, the add button, *Dans votre panier* and the sold-out line each sit in the sheet's actions.
A10. A long description is folded on the sheet, whole after *Lire la suite*.
A11. A stall not taking orders shows a sheet with no actions.

In a real browser, in `tools/storefront-checks/ssr-check.mjs`:

A12. On a dish with formats, at a phone's size, the actions are inside the visible screen when the sheet opens, and
     the add button is once a format is chosen.

By screenshots, before and after: the banner, nothing where a dish has no photo, the formats as cards, the height
following the content, the close button on a light and a dark photo, the desktop dialog.
