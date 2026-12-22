import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { assignSubdomainFor, publishStorefrontFor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { legalIdentity } from '../testing/legal-identity';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { PlannedTuesday, TUESDAY } from '../testing/planned-tuesday';

export const lines = [
  { dishId: 'item-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
  { dishId: 'item-2', variantId: 'Pepperoni', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
];

export const acceptedTermsOfSale = '3e7a9c1f5b2d8e4a6c0f1b3d5e7a9c2f4b6d8e0a1c3f5b7d9e2a4c6f8b0d1e3a';

export const customerEmail = 'customer@example.test';

const registration = { registrationId: 'registration-1', accountToken: 'accttok_test_1' };

export class TuesdayAtBelleville {
  constructor(
    private readonly app: INestApplication,
    private readonly vendor: VendorApi,
    private readonly paymentAccounts: InMemoryPaymentAccounts,
    private readonly payments: InMemoryPayments,
  ) {}

  async openForOrders({ cardPayments = 'active' } = {}): Promise<string> {
    await this.vendor.register().expect(201);
    await this.vendor.provideLegalIdentity(legalIdentity('franchise')).expect(200);
    await publishStorefrontFor(this.app, 'acme-bakery');
    await assignSubdomainFor(this.app, 'acme-bakery', 'acme');
    await this.drain();
    await this.vendor.startPaymentAccountRegistration(registration).expect(202);
    await this.drain();
    const accountId = InMemoryPaymentAccounts.accountIdFor(registration.registrationId);
    if (cardPayments === 'active') {
      this.paymentAccounts.completeOnboarding(accountId);
    }
    await new StripeEvents(this.app).accountUpdated('evt_test_1', accountId).expect(200);
    await this.drain();
    return accountId;
  }

  planTuesday(): Promise<void> {
    return new PlannedTuesday(this.app, this.vendor).plan();
  }

  async holdAnOrder({ customerName }: { customerName?: string } = {}): Promise<string> {
    const accountId = await this.openForOrders();
    await this.planTuesday();
    this.payments.complete('cs_test_1', {
      vendorId: 'acme-bakery',
      order: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_1', acceptedTermsOfSale, customerEmail, customerName },
    });
    return accountId;
  }

  holdASecondOrder(): void {
    this.payments.complete('cs_test_2', {
      vendorId: 'acme-bakery',
      order: { orderId: 'order-2', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_2', acceptedTermsOfSale, customerEmail },
    });
  }

  async payAnOrder(order: { customerName?: string } = {}): Promise<{ accountId: string; code: string }> {
    const accountId = await this.holdAnOrder(order);
    await new StripeEvents(this.app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await this.drain();
    await this.vendor.acceptOrder('market-1', 'order-1').expect(204);
    await this.drain();
    await new StripeEvents(this.app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(200);
    const [taken] = await new EventLog(this.app).ofType('PaymentTaken');
    return { accountId, code: String(taken.payload['code']) };
  }

  private drain(): Promise<void> {
    return this.app.get(Subscriptions).drain();
  }
}
