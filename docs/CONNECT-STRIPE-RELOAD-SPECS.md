# Connect Stripe after a reload

Temporary: the specs and decisions of backlog item 1 (*Important*), deleted when it lands.

## Decisions (2027-01-01)

- on load, a registration the api says is open resumes the wait, as if the button had just been pressed
- a wait that runs out while the registration is still open says it is taking longer than usual and keeps asking,
  more slowly; no failure is shown while it is open, and every later load resumes
- rejected: saying it is under way with a button to check; a new press taking over the open registration, or an
  old one being replaced, which could leave a second account at Stripe (ADR 0068)

## Specs

Vendor app only:

1. Page spec: a page loaded while the api says a registration is open shows the connection under way, not the button.
2. Feature spec, from the facade to HTTP: loading with an open registration asks the api again until it settles, and
   carries the vendor on to Stripe once it is confirmed.
3. Feature spec: a wait that passes 30 seconds with the registration still open shows no failure and keeps asking,
   every 10 seconds where the first 30 seconds ask every 2.
4. Page spec: while that wait goes on, the page says it is taking longer than usual.
5. A pin: a registration the api says has failed still offers the button.

## Where the build stands

The five specs are built on the branch; nothing is on `main`. How it was built, for the owner to question:

- the Connect Stripe screen alone resumes, through `resumeConnection()` on the facade (owner, 2027-01-01): any other
  screen's load finding an open registration carries the vendor nowhere
- a resumed wait that ends in a failed registration shows the same alert and retry as a connection that failed
- the sentence after 30 seconds, not yet agreed: *Stripe met plus de temps que d’habitude. Gardez cette page
  ouverte.*

The dashboard's *Connecter Stripe* step is unchanged. At the end: a refactor sweep; this file and the item deleted.

Wordings are checked by hand against the mock-ups, never asserted by a spec.
