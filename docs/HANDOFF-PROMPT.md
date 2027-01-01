Build three backlog items of `willehpeh/market-miam`, in this order, on branch `claude/peaceful-turing-pm3baa`:

1. a refused capture (`docs/REFUSED-CAPTURE-SPECS.md`, Linear REA-96)
2. Connect Stripe after a reload (`docs/CONNECT-STRIPE-RELOAD-SPECS.md`, REA-35)
3. a clean stop at SIGTERM (`docs/CLEAN-STOP-SPECS.md`, REA-47)

Read first, in full: `CLAUDE.md`, above all *Working with the owner in agent sessions*; the three specs files; `NEXT_BEHAVIOURS.md`, section *Important*, items 1 to 3; the memory notes the index lists. Every decision and wording in the specs files was agreed with the owner on 2027-01-01: do not reopen them. Anything they did not foresee goes back to the owner, one question at a time, with options, costs and a recommendation.

## Where it stands

- Item 1: spec 1's red is committed and pushed, `test/src/ordering/record-capture-refused/record-capture-refused.spec.ts`. The owner has not answered it. The specs file's *Where the build stands* lists three choices in that red for the owner to confirm. Start by showing the red again, its code and failing output, with those three choices, and wait.
- Items 2 and 3: grilled and specified, nothing built.
- Item 3 has one open point: whether `maxShutdownDelaySeconds: 30` goes into `render.yaml`. Ask before building it.

## How to work

- Strict red, green, refactor, one cycle at a time. Show each red, the test's code and its failing output, and wait for the owner before going green, unless they ask for several cycles at once.
- Be brief. No first-person pronouns in replies, commits or documents.
- Use-case tests in the `test` project first; the api spec last, as wiring. A red fails only its new test; a type it needs is declared in the spec file until the green.
- Typecheck and lint the touched projects before each commit; every suite on each green.
- Frontend specs find messages by role, never by wording. Wordings are checked by eye: screenshot each changed screen at 390 px, before and after, and show the owner.
- After an item's last spec: a wide refactor sweep for naming and object design, removing comments and helpers.
- Keep `NEXT_BEHAVIOURS.md` and Linear in step as each item moves.

## Setting up a cloud session

Node 24, then `npm ci`; the throwaway Postgres for container specs and scenarios. Both are in `CLAUDE.md`.

## Not verified, to check while building

- Item 1: the Stripe codes that end the order, against Stripe's docs; what the Stripe adapter's release does when the reservation is already gone; the fake's `CaptureRefusedError` with no code. The sandbox cannot refuse a capture, so the fake carries the case and the sandbox contracts cannot prove it.
- Item 3: the customer-details sweep's two steps with no transaction seen around them; the outside services' timeouts against the 25 seconds. Render's 60-second wait and 30-second kill were read in Render's docs on 2027-01-01.
- The facts about the code in the three specs files came from read-only passes; nothing was run.

## Limits

- Push to the branch only. Nothing goes to `main`, which deploys to production, until the owner says so; landing follows `CLAUDE.md`, *Pushing to `main` deploys*.
- No pull request unless asked.
- The server-side *ready* state is on hold until the owner has talked to the lawyer and the accountant: leave it alone.
- Delete this file with the last of the three specs files.
