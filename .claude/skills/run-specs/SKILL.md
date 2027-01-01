---
name: run-specs
description: Build every remaining spec of the current backlog item in one unattended run, strict red,
  green, refactor, then a wide refactor sweep, and notify the owner. Use when the owner types /run-specs,
  or says "run through the specs", "run through all specs", "build it the same way as before", or
  otherwise asks for several cycles at once on an item whose specs file is agreed.
---

# Run through the specs

The owner has agreed an item's specs and wants them all built without reviewing each red. This replaces
the usual "show each red and wait" of CLAUDE.md for this run only; every other rule there still holds.

## The run

1. Read the item's `docs/<ITEM>-SPECS.md` and build from the first spec not yet green, in order.
2. One cycle at a time, strictly: write the red, run it and see it fail on its assertion, then the least
   code that turns it green. A pin is shown red by breaking the code it pins, then restoring it. No code
   a test has not asked for.
3. Typecheck and lint the touched projects before each commit; every suite on each green. Commit each
   green to the branch with a short message.
4. After the last spec, a wider refactor sweep over everything the item touched: naming and object
   design first, looking above all for a comment or a helper function that a better name or a better
   object would make unnecessary. Say what the sweep changed, or that it found nothing.
5. Screens that changed are seen: screenshots at 390 px, before and after, sent to the owner.
6. Run CI's steps on the affected projects, with the container specs, the scenarios and the sandbox
   contracts when they are affected.
7. Update the specs file's *Where the build stands*, the backlog item and its Linear issue. Push to the
   branch. Nothing goes to `main` without the owner's word.

## When to stop and ask

Stop, notify, and put one question with options, costs and a recommendation when the specs or decisions
did not foresee something: a design choice that changes a port or a contract, a wording not yet agreed,
a Stripe fact that cannot be checked. A small choice inside the agreed design is made, built, and listed
in the final report for the owner to question.

## Notifying

Notify the owner when input is needed and when the run is finished, on the channel the memory notes
name. Keep the message generic: which item, that it is on the branch, that points are waiting in the
session. No personal details, and the channel's address stays out of the repository.

## The final report

Brief: what the item now does; the choices made while building; what was not verified; what waits for
the owner. End with the one question that matters, usually whether to land it.
