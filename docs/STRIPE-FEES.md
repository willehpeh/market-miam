# Stripe's fees on Market Miam's Connect setup

Read on 2026-12-29 from Stripe's French pricing pages, for a business in France, in euros. Prices change: read the
pages again before quoting a figure to a vendor. The setup they apply to is in `docs/ORDERING-PLAN.md`, *Connect
setup*: direct charges, Stripe collecting its fees from the vendor's account and covering losses.

## Who pays

- **The vendor pays every Stripe fee**, taken by Stripe from their own account.
- **Market Miam pays Stripe nothing**: "Stripe collects fees directly from your connected account. We don't charge
  any Connect fees to it or to your platform." The other Connect model, the platform setting its vendors' prices,
  would cost Market Miam 2 € per active account a month and 0.25 % + 0.10 € per payout, with the processing fees too.

## Card payments

| Card | Fee per payment |
|---|---|
| Standard, European Economic Area | 1.5 % + 0.25 € |
| Premium, European Economic Area | 2.8 % + 0.25 € |
| British | 2.5 % + 0.25 € |
| International | 3.15 % + 0.25 € |
| Any, when a currency is converted | 2 % more |

On a 12 € order paid with a standard European card: 0.43 €.

## Refunds, disputes and the rest

| What | Fee |
|---|---|
| A refund | None to issue it; the payment's own fee is not returned |
| A dispute received | 20 € |
| A dispute answered by hand | 20 € more |
| 3D Secure | Included with payments |
| Fraud screening | Radar Lite included on standard pricing; fuller Radar from 0.05 € per screened payment, or from 10 € a month |
| Payouts on the standard schedule | Free |
| Instant payouts | 1 % of their amount, 0.50 € at least |

## Not settled

- **A dispute won.** The French pricing page says both dispute fees are returned when the vendor wins. Stripe's
  English documentation says the fee for a dispute received is "generally nonrefundable", only the fee for answering
  being returned on a win, and that Cartes Bancaires payments pay no received fee. Unresolved: ask Stripe.
- **A hold released without capture.** No page read says whether a fee is charged for a card authorised and then
  released, expired or cancelled, nor whether the fee is taken at the hold or at the capture. It matters here: every
  request refused, expired or cancelled releases a hold. The sandbox bills no fees, so only Stripe can answer.
- **A payment refused or failed.** No fee is stated.

## Sources

- `stripe.com/fr/pricing`, `stripe.com/fr/payments/pricing`, `stripe.com/fr/connect/pricing`,
  `stripe.com/fr/radar/pricing`
- `docs.stripe.com/connect/direct-charges-fee-payer-behavior`, `docs.stripe.com/disputes/how-disputes-work`,
  `docs.stripe.com/payments/place-a-hold-on-a-payment-method`

Two of Stripe's support pages, on dispute fees and on uncaptured authorisations, answered 404.
