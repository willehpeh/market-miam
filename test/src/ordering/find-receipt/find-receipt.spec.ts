import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { FindReceipt, FindReceiptHandler, OrderBooks, OrderNotPaidError, UnknownOrderError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCancelled, orderExpired, orderNotPlaced, orderPlaced, paymentCapturedByHand, paymentTaken, orderCapturedByHand, orderRefusedForSoldOutDish } from '../order-events';

describe('Find Receipt', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const givenPaid = (placed: DomainEvent): void => given(placed, orderAccepted(), paymentTaken());

  const findReceipt = (orderId = 'order-id') =>
    new FindReceiptHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new FindReceipt('vendor-id', 'market-id', '2026-11-21', orderId),
    );

  it('answers the order’s lines with their TTC totals, its number and the time it was placed', async () => {
    givenPaid(orderPlaced({ number: 3, placedAt: '2026-11-21T11:42:00.000Z' }));

    expect(await findReceipt()).toMatchObject({
      number: 3,
      placedAt: '2026-11-21T11:42:00.000Z',
      lines: [
        { name: 'Dish', quantity: 2, unitPrice: 1250, total: 2500 },
        { name: 'Another dish', variant: 'Small', quantity: 1, unitPrice: 900, total: 900 },
      ],
      total: 3400,
    });
  });

  it('gives the VAT once per rate, on that rate’s TTC total, HT the difference', async () => {
    givenPaid(orderPlaced({
      lines: [
        { dishId: 'dish-a', name: 'A', quantity: 1, unitPrice: 100, vatBasisPoints: 550 },
        { dishId: 'dish-b', name: 'B', quantity: 1, unitPrice: 100, vatBasisPoints: 550 },
        { dishId: 'dish-c', name: 'C', quantity: 1, unitPrice: 100, vatBasisPoints: 550 },
        { dishId: 'dish-d', name: 'D', quantity: 1, unitPrice: 900, vatBasisPoints: 1000 },
      ],
    }));

    expect(await findReceipt()).toMatchObject({
      vat: {
        kind: 'by-rate',
        rates: [
          { vatBasisPoints: 550, ttc: 300, vat: 16, ht: 284 },
          { vatBasisPoints: 1000, ttc: 900, vat: 82, ht: 818 },
        ],
      },
    });
  });

  it('rounds a rate’s VAT to the nearest cent, half a cent up', async () => {
    givenPaid(orderPlaced({ lines: [{ dishId: 'dish-a', name: 'A', quantity: 1, unitPrice: 903, vatBasisPoints: 2000 }] }));

    expect(await findReceipt()).toMatchObject({
      vat: { kind: 'by-rate', rates: [{ vatBasisPoints: 2000, ttc: 903, vat: 151, ht: 752 }] },
    });
  });

  it('answers a receipt without VAT, carrying the art. 293 B mention, for an order whose lines carry no rate', async () => {
    givenPaid(orderPlaced());

    expect(await findReceipt()).toMatchObject({ vat: { kind: 'not-applicable', article: '293 B du CGI' } });
  });

  it('refuses an order the book didn’t place', async () => {
    given(orderNotPlaced());

    await expect(findReceipt()).rejects.toThrow(UnknownOrderError);
  });

  it.each([
    ['awaiting the vendor’s answer', [orderPlaced()]],
    ['accepted, its payment not yet taken', [orderPlaced(), orderAccepted()]],
    ['refused', [orderPlaced(), orderRefusedForSoldOutDish()]],
    ['cancelled', [orderPlaced(), orderCancelled()]],
    ['expired', [orderPlaced(), orderExpired()]],
    ['whose payment was captured by hand', [orderPlaced(), paymentCapturedByHand(), orderCapturedByHand()]],
  ])('refuses the receipt of an order %s', async (_, history) => {
    given(...history);

    await expect(findReceipt()).rejects.toThrow(OrderNotPaidError);
  });
});
