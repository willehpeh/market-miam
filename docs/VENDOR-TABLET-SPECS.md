# The vendor app on a tablet: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Next*).

Decisions, 2026-12-22:

1. **For the stall during service**: a tablet in landscape on the counter, on the live screen. The other screens only
   get a width cap. Rejected: every screen redesigned for a tablet; a cap everywhere and nothing more.
2. **Three columns when wide: Nouvelles, À remettre, Plats**, the tabs gone; Remises stays folded under À remettre,
   the count of new orders on the Nouvelles heading. Rejected: orders and dishes in two columns; two columns of
   orders with the dishes left a tab.
3. **A viewport port decides** (`Viewport.isWide()`, `matchMedia` at 1024 px, a fake for specs). A tablet in portrait
   keeps the tabs. Rejected: CSS alone, which no spec sees and which leaves hidden tabs' roles behind; a second
   line at 768 px for two columns.
4. **The order's sheet and the code keypad are centred dialogs when wide.** A keypad always in view, docked beside
   the columns, is for a later grill, once a vendor has used the columns.
5. **The live screen is capped at 1280 px when wide, every other screen at 640 px.** The app's bar and footer stay.

Specs, the live screen when wide:

- No tablist; three regions named Nouvelles, À remettre and Plats, each with its orders or dishes.
- A column with no order still shows, with its heading and a quiet status.
- With no order at all, both order columns are empty and the dishes are still there.
- A dish is marked sold out from the Plats column.
- A stall taking no online orders shows its dishes alone.
- "Modifier le menu" follows the dishes within the Plats region.
- Narrowing brings the tablist back on the tab that was open; widening shows the columns again.

`WebViewport` has no spec, jsdom having no `matchMedia`: checked in a browser. On screenshots at 1024×768, 1180×820
and 390: the grid, the two dialogs, the other screens' cap.
