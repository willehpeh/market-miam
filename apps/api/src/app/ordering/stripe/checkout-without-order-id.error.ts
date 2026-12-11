import { CheckoutId } from '@market-miam/ordering';

export class CheckoutWithoutOrderIdError extends Error {
  override readonly name = 'CheckoutWithoutOrderIdError';

  constructor(checkoutId: CheckoutId) {
    super(`Stripe holds a card on ${checkoutId.value()}, a page naming no order, which only a bug in Market Miam makes`);
  }
}
