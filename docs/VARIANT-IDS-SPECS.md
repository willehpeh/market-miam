# The forms minting each variant's ID: specs

Temporary: the slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then the
code and its specs hold it, and this file goes.

The api is built (ADR 0033, amendments of 2026-12-14 and 2026-12-16): adding and revising a dish take an optional
`variants[].id`, a variant sent without one taking its name; a revision changing only a variant's ID is recorded, so
a variant deleted and added back is a new one. The catalogue's listing gives every variant its ID. The vendor app's
forms hold a variant as a name, a price and a description, and send no ID: a rename makes a new variant, losing its
sold-out mark and breaking a basket line that names the old ID.

Market prices name a variant by its name (ADR 0052): a rename drops every market's price for it, read leniently as
the catalogue price, with nothing said.

## Decisions

Decided 2026-12-18:

1. **A variant's ID is minted when its row is created**, `crypto.randomUUID()` as a dish's `itemId`: a blank row
   from *Ajouter un format* and the two a dish starts with; a variant already listed keeps its ID. The ID goes with
   the row: renamed, moved, it keeps it; deleted, it goes. A save retried after a timeout sends the same IDs.
   Rejected: minting at save for rows without one, a retry recorded twice replacing new variants and their marks.
2. **A renamed variant priced at a market is confirmed at save, in a sheet**, so no market price is lost silently.
   Rejected: market prices named by variant ID in the api, for now; a line under the renamed row, under the keyboard
   on a phone; both.
3. **The sheet's words**:

   > **Ces tarifs ne s'appliqueront plus**
   > Vous avez renommé des formats qui ont leur propre prix sur certains marchés. Une fois enregistrés, ils y seront
   > vendus au prix de la carte :
   > • *Petite boîte* (avant *6 pièces*) : Marché du centre, Marché des Halles
   > Pour leur redonner un prix à part, passez par les *Tarifs* de chaque marché.
   >
   > [Annuler] [Enregistrer quand même]

   A line per renamed format a market prices, naming its markets. *Annuler* goes back to the form as typed.

Defaults, not grilled: a rename is a row keeping its ID with its name, trimmed, changed; a variant deleted, or a dish
turned to one price, asks nothing, the vendor's own choice; an existing dish's form reads the market prices and the
markets' names, and saves without the sheet when the market prices could not be read; a new dish has none to lose;
the sheet a modal bottom sheet, as *Remis sans code*'s.

## Specs

The dish form's page spec (`catalogue/add-item.spec.ts`):

1. a new dish sends each of its variants with an ID of its own
2. editing a dish sends back each variant's ID as the listing gave it, and a row added gets a new one
3. a renamed variant keeps its ID
4. a moved row keeps its ID
5. a row deleted and added again under the same name gets a new ID
6. the rows typed before switching to one price and back keep their IDs
7. saving with a renamed variant a market prices opens the sheet, sending nothing yet
8. the sheet lists each such variant with its old name and the markets that priced it
9. *Enregistrer quand même* sends the revision
10. *Annuler* closes the sheet, sending nothing, the form as typed
11. no sheet for a renamed variant no market prices, nor for a deleted variant that had one

The catalogue feature spec, the store down to `HttpTestingController`:

12. adding and revising a dish send each variant's ID
13. after a revision, the catalogue held keeps each variant's ID until it is read again

Then the screen by hand, screenshots before and after.
