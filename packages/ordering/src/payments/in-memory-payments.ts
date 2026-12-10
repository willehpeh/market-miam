import { RequestedOrder } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';
import { Checkout, CompletedCheckout, Payments } from './payments';

type StartedCheckout = Checkout & { accountId: string };

export type CompletedPage = { vendorId: string; order: Omit<RequestedOrder, 'accountId'> };

export class InMemoryPayments implements Payments {
  private readonly completedPages = new Map<string, CompletedPage>();
  private readonly startedCheckouts = new Map<string, StartedCheckout>();

  complete(checkoutId: string, page: CompletedPage): void {
    this.completedPages.set(checkoutId, page);
  }

  async startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<string> {
    const address = `https://checkout.stripe.test/${this.startedCheckouts.size + 1}`;
    this.startedCheckouts.set(address, { ...checkout, accountId: accountId.value() });
    return address;
  }

  checkoutAt(address: string): StartedCheckout | undefined {
    return this.startedCheckouts.get(address);
  }

  async completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    const page = this.completedPages.get(checkoutId.value());
    if (!page) {
      throw new Error(`No completed checkout ${checkoutId.value()}`);
    }
    return { ...page, order: { ...page.order, accountId: accountId.value() } };
  }
}
