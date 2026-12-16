import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { assignSubdomainFor, publishStorefrontFor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { legalIdentity } from '../testing/legal-identity';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';

export const TUESDAY = '2026-06-23';

export const bourguignon = {
  itemId: 'item-1',
  name: 'Bœuf bourguignon',
  description: 'Mijoté maison',
  price: 1300,
  imageReference: 'v1/vendors/acme-bakery/dishes/item-1',
  allergens: [],
};

export const pizza = {
  itemId: 'item-2',
  name: 'Pizza',
  description: 'Au feu de bois',
  imageReference: 'v1/vendors/acme-bakery/dishes/item-2',
  allergens: ['gluten', 'milk'],
  variants: [
    { name: 'Margherita', description: '', price: 900 },
    { name: 'Pepperoni', description: 'épicée', price: 1200 },
  ],
};

export const tuesdays = {
  scheduleId: 'schedule-1',
  startDate: TUESDAY,
  market: {
    id: 'market-1',
    name: 'Marché de Belleville',
    streetAddress: 'Boulevard de Belleville',
    codePostal: '75011',
    town: 'Paris',
    pitch: 'B12',
  },
  days: [{ day: 'TUE', startTime: '07:00', endTime: '14:30' }],
  frequency: { weeks: 1 },
};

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

  async planTuesday(): Promise<void> {
    await this.vendor.addItem(bourguignon).expect(201);
    await this.vendor.addItem(pizza).expect(201);
    await this.vendor.registerSchedule(tuesdays).expect(201);
    await this.vendor.setMenu('market-1', TUESDAY, [bourguignon.itemId, pizza.itemId]).expect(200);
    await this.drain();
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

  async payAnOrder(): Promise<{ accountId: string; code: string }> {
    const accountId = await this.holdAnOrder();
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
