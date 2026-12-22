# The keypad's answer to a code: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Now*). Found 2026-12-22: a correct code blanked the
digits and showed one line of plain text above the keys, the quietest of the keypad's answers.

Decisions, 2026-12-22:

1. **A correct code turns the keypad into a confirmation** (`CodeVerdict`): a green panel, the order's number, the
   first name when given, its lines in large type, and one button, "Commande remise". Rejected: the card above the
   keys made louder; the keypad closing by itself; a "Code suivant" button.
2. **The button closes the keypad, nothing more**, and so does any other close: the server has already recorded the
   hand-over when the code was right. Every close empties the keypad. Rejected: the button recording the hand-over,
   the code only checking.
3. **While the code is checked, the digits stay, the keys are disabled and a status says so.** An answer counts
   only once it arrives after this send, so the same code typed twice never shows the earlier answer.
4. **Two more panels**: amber for an order already handed over, to check with the customer; red, not to hand over,
   for one refunded, disputed or refunded at closing, with why. No such code, too many tries and not sent stay on
   the keypad, an alert over the kept digits.
5. **Two tones** through a `CodeSound` port, obeying the order sound's mute: a fast rising A major triad for a
   correct code, a fast falling tritone (A, E flat) for any other answer. Tuned by ear with the owner.
6. **The server's answer gains the first name.**

Specs:

- Server: a correct code answers the order with the customer's first name when one was given, without it
  otherwise; the api's code endpoint carries it.
- Keypad: after the sixth digit the digits stay, the keys are disabled, a status says the code is checked. A correct
  code replaces the keys with a status naming the order and one button, which closes the keypad; reopened, it is
  empty; Escape leaves it empty too. Already handed over: a panel, one button that closes. Refunded, disputed or
  refunded at closing: an alert not to hand over, with why, one button. The retry cases as today, keys live again.
  The same code typed a second time shows the check, not the earlier answer.
- Sound: a correct code plays the bright tone once; any other answer the low one; muted, neither.

On screenshots at 390 and in the wide dialog: the panels' tones and type.
