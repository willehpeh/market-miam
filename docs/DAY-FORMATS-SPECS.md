# A day's menu choosing a dish's formats: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`). Until now a day's menu is a set of dishes; a format
can only be marked sold out, on the day. The code says "variant", the screens "format".

## Decisions, 2026-12-23

1. **A format left off is not on that day's menu**: customers never see it, and it is not "épuisé". Rejected:
   marking it sold out ahead of the day (says it ran out, and skews the bilan); nothing new.
2. **The menu remembers what is left off**, per dish (`leftOffVariantIds`, dish ID to variant IDs, absent when
   nothing is). Ticking a dish offers all its formats. A format created later joins the days already prepared, as a
   new name or price does. Rejected: remembering what is offered (a new format silently missing from prepared days);
   nothing ticked at the start.
3. **A dish with every format left off comes off the menu**: in the editor, unticking the last format unticks the
   dish, and ticking the dish again ticks all its formats; the command refuses a dish kept with none.
4. **In the editor, formats show under a ticked dish, indented**, one row each with its tick and price; none for an
   unticked or single-format dish. Rejected: a sheet behind a line; always shown.
5. **A dish with one format left on shows that format named** to the customer, its price without "dès", its sheet
   with the format chosen. Rejected: as a plain dish; as a multi-format dish with one option.
6. **Formats follow the menu's rule**: editable until the day is past, orders placed untouched, a basket holding a
   format taken off refused as for a dish taken off.

Following from these: a day's left-off formats are that day's only; a dish is sold out when every format on the
menu is; a left-off format cannot be marked sold out; the live screen's "Plats" lists only the formats on the menu;
the bilan, which judges dishes, is untouched.

## Specs

Market Days, use cases first in the `test` project:
1. A menu set leaving a format off: the vendor's day reads it as left off.
2. The customer's storefront for that day leaves the format out, and the dish's lowest price comes from the formats
   on the menu.
3. A format added to the dish afterwards is on the prepared day.
4. Setting the menu again replaces what was left off; the same menu with the same formats left off records nothing.
5. Refused, each with its error class: a left-off format the dish does not have; formats left off for a dish not on
   the menu; a dish kept with all its formats left off.
6. A dish is sold out when all its formats on the menu are; marking a left-off format sold out is refused.

Ordering:
7. An order for a left-off format is refused, as for a dish off the menu; an order placed before stands.

The api:
8. The menu's request carries the formats left off, and the day's answer gives them back.

Vendor app:
9. The editor shows a ticked dish's formats under it, ticked, each with its price; none for a single-format or
   unticked dish.
10. Unticking one and saving sends it left off; a day read back shows it unticked.
11. Unticking the last format unticks the dish; ticking the dish again ticks all its formats.
12. The dish's price on its row follows the formats still ticked.
13. The live screen's "Plats" lists only the formats on the menu.

Storefront:
14. A dish with one format on shows that format named, its price without "dès", and its sheet with the format chosen.

Looks: the editor before and after at 390 px, and the storefront's one-format dish.
