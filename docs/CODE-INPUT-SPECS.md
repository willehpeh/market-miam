# The code input: specs

Temporary: the first slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
the code and its specs hold it, and this file goes.

The api is built: `POST /api/orders/today/:marketId/enter-code` answers `collected` or `already-collected`, `forfeited`,
`refunded` or `disputed`, each with the order's number and lines, or `unmatched`; past 20 entries a minute, 429.

## Decisions

Decided 2026-12-18:

1. **An on-screen keypad**, as frames 6 and 7 draw it: no tap on a field first, keys as large as the screen allows,
   nothing sliding over the outcome. Rejected: the phone's number pad, a tap more on an iPhone, dialler-sized keys.
2. **Sent as the sixth digit is typed**: a typo answers *unmatched*, its digits kept, and can't hand over another
   order, codes being unique in the day's book. Rejected: a *Valider* key, a tap on every hand-over.
3. **A full-height sheet over the live screen**, a modal `<dialog>`, the list polled beneath it. Rejected: a route of
   its own, the list rebuilt on return; the keypad always on *Commandes*, half the screen all day.
4. **The sheet stays open**, the last order shown above the emptied keypad until the next digit. Rejected: closing by
   itself, reopened for every customer in a queue; a *Suivant* key, a tap for nothing.
5. **What each outcome says**, the state words asserted as *payée* is, the instructions and errors found by role:

   | Outcome | Shown | Digits |
   |---|---|---|
   | collected | **n° 12 · remise**, with its dishes | cleared |
   | already collected | **n° 12 · déjà remise.** Vérifier avec le client. | cleared |
   | refunded | **n° 12 · remboursée.** Ne pas remettre. | cleared |
   | disputed | **n° 12 · paiement contesté par le client.** Ne pas remettre. | cleared |
   | forfeited | **n° 12 · remboursée à la fermeture du stand.** Ne pas remettre. | cleared |
   | unmatched | Aucune commande payée aujourd’hui n’a ce code. Vérifiez-le avec le client. | kept |
   | too many tries | Trop de codes à la suite. Réessayez dans une minute. | kept |
   | no network | Le code n’a pas pu être vérifié. Réessayez. | kept |

   Rejected: one refusal for refunded, disputed and forfeited, the vendor unable to say why.

Defaults, not grilled: one *Effacer* key taking back the last digit; *Saisir un code* always at the foot of
*Commandes*; a collected code reading the list again, the api answering the order's number, not its ID; the digits in
three pairs, *12 34 56*.

## Specs

The live screen's page spec through its page object, the orders fake answering codes:

1. *Commandes* offers *Saisir un code*, opening the keypad's sheet
2. the digits typed show in three pairs
3. *Effacer* takes back the last digit
4. a code collecting an order shows it handed over, its number and dishes, the keypad emptied
5. the next digit starts a new code, the last outcome gone, the sheet open
6. an order already collected says so, its digits cleared
7. one refunded, disputed or forfeited says so, *Ne pas remettre*
8. a code matching nothing says so, its digits kept
9. too many tries say so, the digits kept
10. a code that could not be sent says so, the digits kept
11. closing the sheet returns to the list

The orders contract, the fake and the store:

12. a code entered answers its outcome, with the order
13. a code matching nothing answers so
14. too many tries answer so
15. a send that fails answers unsent

The feature spec, the store down to `HttpTestingController`:

16. a code is posted to `/api/orders/today/:marketId/enter-code`
17. a code collecting an order reads the list again

Then the screen by hand, screenshots before and after, against frames 6 and 7.
