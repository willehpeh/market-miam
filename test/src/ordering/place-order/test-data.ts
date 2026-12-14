import { CompletedPage, PlaceOrder } from '@market-miam/ordering';
import { TestDetectPaymentAccountUpdate } from '../detect-payment-account-update/test-data';

const RECEIVED_AT = '2026-11-21T11:42:00.000Z';

export class TestPlaceOrder {
  static valid(): PlaceOrder {
    return new PlaceOrder('cs_test_1', TestDetectPaymentAccountUpdate.valid().accountId, RECEIVED_AT);
  }

  static with(overrides: Partial<PlaceOrder>): PlaceOrder {
    const defaults = this.valid();
    return new PlaceOrder(
      overrides.checkoutId ?? defaults.checkoutId,
      overrides.accountId ?? defaults.accountId,
      overrides.receivedAt ?? defaults.receivedAt,
    );
  }
}

export class TestCompletedCheckout {
  static valid(): CompletedPage {
    return {
      vendorId: 'vendor-id',
      order: {
        orderId: 'order-id',
        marketId: 'market-id',
        date: '2026-11-21',
        lines: [
          { dishId: 'dish-id', name: 'Dish', quantity: 2, unitPrice: 1250 },
          { dishId: 'another-dish-id', variantId: 'small-id', name: 'Another dish', variant: 'Small', quantity: 1, unitPrice: 900 },
        ],
        paymentId: 'pi_test_1',
        acceptedTermsOfSale: '9a1f3c5e7b2d4f6a8c0e1b3d5f7a9c2e4b6d8f0a1c3e5b7d9f2a4c6e8b0d1f3a',
        customerEmail: 'customer@example.test',
      },
    };
  }

  static with(overrides: Partial<CompletedPage['order']>): CompletedPage {
    const defaults = this.valid();
    return { ...defaults, order: { ...defaults.order, ...overrides } };
  }
}
