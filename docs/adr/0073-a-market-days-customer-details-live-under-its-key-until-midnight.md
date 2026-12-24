# 0073. A market day's customer details live under its own key until midnight, Paris time

Date: 2026-12-08 · Status: Accepted

Builds on ADRs 0025, 0039, 0041 and 0056.

## Context

An order holds its customer's email and, if they gave one, their name. The vendor needs both
until the day's end-of-market emails have gone, and no longer (plan, *5, the day's key*). The
vendor's own key can't hold them: it lives as long as the vendor. Each market day needs a key of
its own, erased at midnight, Paris time, at the end of the market's date.

## Decision

- **Ordering's events pass through a second `ShreddingEventStore`**, layered over the vendor's.
  `EventSourcingModule.forRoot` takes a list of `PersonalDataLayer`s; `orderPersonalData` encrypts
  `OrderPlaced`'s `customerName` and `customerEmail` under `MarketDayKeys`. Every read, the
  projections' included, decrypts through both layers, and a read holding nothing encrypted asks
  for no keys.
- **Day keys live in `market_day_keys`**, each holding its market's date, wrapped under the
  `MasterKeyring`. They are deleted by date, with no tombstone: `EraseCustomerDetails` deletes the
  keys of every day before today in Paris, so a late or missed run erases nothing early.
  `MarketDayKeys` refuses (`MarketDayOverError`) to encrypt for a day before today.
- **The day key store joins the unit of work**: a day's key commits with the order that minted it.
  The vendor key store stays pool-bound, its key shared by every stream of the vendor's and its
  shred unable to see a mint not yet committed.
- **The sweep runs hourly from boot** (`CustomerDetailsSweep`), so details go within an hour of
  midnight and a restart skips no night.
- **The erasure is an event of no vendor**: `CustomerDetailsErased { through }`, once per date, on
  `ordering-customer-details-erasure/<date>`, recorded after the deletion, in a transaction of its own:
  when the record fails, the next hourly run deletes nothing more and records it.
  `OncePerStream` records it at position 0, only when the stream is still empty. Projections clear
  their copies when they project it: the order list clears every name through its date.

## Consequences

- Erasure is the key's deletion, and every read-model copy follows from one event; a rebuild
  replays both and brings no name back.
- One event per night, whatever the number of vendors, and a vendor's day stream doesn't record
  its own erasure.
- A market ending after midnight would keep its key until the midnight after it ends: held until
  Market Days accepts one.
- Production gets the layer and the Postgres store when Ordering joins `AppModule`, checked then
  by a row through the production app.
