import { EmptyValueError } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, InMemoryTradingDays, Merchants, OnlineOrdersPauses, OrderBooks, PlaceOrderHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { accountDisabled, accountEnabled, merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';
import { orderPlaced, orderNotPlaced, orderBookStream } from '../order-events';
import { pausedUntilResumed, pauseStream } from '../pause-events';
import { TestCompletedCheckout, TestPlaceOrder } from './test-data';

const SMALL = { id: 'small-id', name: 'Small', unitPrice: 900 };
const LARGE = { id: 'large-id', name: 'Large', unitPrice: 1400 };

describe('Place Order', () => {
  let store: InMemoryEventStore;
  let tradingDays: InMemoryTradingDays;
  let payments: InMemoryPayments;
  let handler: PlaceOrderHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    tradingDays = new InMemoryTradingDays();
    tradingDays.offer('dish-id', 'Dish', 1250);
    tradingDays.offerVariants('another-dish-id', 'Another dish', [SMALL, LARGE]);
    store.seedWith(merchantStream(), [registrationStarted(), registrationConfirmed(), accountEnabled()], { vendorId: 'vendor-id' });
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
    const events = new VendorScopedEvents(store);
    handler = new PlaceOrderHandler(payments, new OrderBooks(events), tradingDays, new OnlineOrdersPauses(events), new Merchants(events));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('places the day’s first order, once Stripe holds its card', async () => {
    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced() })]);
  });

  it('records that the vendor must answer within 15 minutes of the hold', async () => {
    await handler.execute(TestPlaceOrder.with({ placedAt: '2026-11-21T11:42:00.000Z' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderPlaced({ answerBy: '2026-11-21T11:57:00.000Z' }),
      }),
    ]);
  });

  it('has the vendor answer by the market’s end time when it comes sooner', async () => {
    tradingDays.endAt('2026-11-21T11:47:00.000Z');

    await handler.execute(TestPlaceOrder.with({ placedAt: '2026-11-21T11:42:00.000Z' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ answerBy: '2026-11-21T11:47:00.000Z' }) }),
    ]);
  });

  it('keeps the terms of sale the customer accepted with the order', async () => {
    const accepted = '5f0c6d1e3b2a4978e6c5d4b3a29180f7e6d5c4b3a2918f7e6d5c4b3a29180f7e';
    payments.complete('cs_test_1', TestCompletedCheckout.with({ acceptedTermsOfSale: accepted }));

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ acceptedTermsOfSale: accepted }) }),
    ]);
  });

  it('keeps the customer’s name with the order', async () => {
    payments.complete('cs_test_1', TestCompletedCheckout.with({ customerName: 'Marie' }));

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ customerName: 'Marie' }) }),
    ]);
  });

  it('keeps each line’s VAT rate with the order', async () => {
    const lines = [{ dishId: 'dish-id', name: 'Dish', quantity: 2, unitPrice: 1250, vatBasisPoints: 550 }];
    payments.complete('cs_test_1', TestCompletedCheckout.with({ lines }));

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ lines }) })]);
  });

  it('keeps the customer’s email with the order', async () => {
    payments.complete('cs_test_1', TestCompletedCheckout.with({ customerEmail: 'marie@example.test' }));

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ customerEmail: 'marie@example.test' }) }),
    ]);
  });

  it('refuses a hold naming no checkout, recording nothing', async () => {
    await expect(handler.execute(TestPlaceOrder.with({ checkoutId: '' }))).rejects.toThrow(EmptyValueError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a paid page naming no order, recording nothing', async () => {
    payments.complete('cs_test_1', TestCompletedCheckout.with({ orderId: '' }));

    await expect(handler.execute(TestPlaceOrder.valid())).rejects.toThrow(EmptyValueError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a paid page naming no payment, recording nothing', async () => {
    payments.complete('cs_test_1', TestCompletedCheckout.with({ paymentId: '' }));

    await expect(handler.execute(TestPlaceOrder.valid())).rejects.toThrow(EmptyValueError);

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when Stripe holds the card on an account other than the vendor’s current one', async () => {
    await handler.execute(TestPlaceOrder.with({ accountId: 'acct_left_over' }));

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when Stripe sends the same hold again', async () => {
    given(orderPlaced());

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([]);
  });

  it('places an order after the day’s first, numbered next', async () => {
    given(orderPlaced({ orderId: 'earlier-order-id', paymentId: 'pi_test_earlier' }));

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ number: 2 }) }),
    ]);
  });

  it('an order not placed takes no number', async () => {
    given(orderNotPlaced({ orderId: 'refused-order-id', paymentId: 'pi_test_refused' }));

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced({ number: 1 }) }),
    ]);
  });

  it('does not place the whole order when one of its dishes sold out while the customer paid', async () => {
    tradingDays.markSoldOut('another-dish-id');

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced() })]);
  });

  it('does not place the order, as sold out, when the vendor took one of its dishes off the menu while the customer paid', async () => {
    tradingDays.takeOffMenu('another-dish-id');

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced() })]);
  });

  it('does not place an order, as sold out, whose variant sold out on its own while the customer paid', async () => {
    tradingDays.markVariantSoldOut('another-dish-id', 'small-id');

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced() })]);
  });

  it('does not place an order, as sold out, whose variant the dish stopped offering while the customer paid', async () => {
    tradingDays.offerVariants('another-dish-id', 'Another dish', [LARGE]);

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced() })]);
  });

  it('places an order whose variant was renamed while the customer paid', async () => {
    tradingDays.offerVariants('another-dish-id', 'Another dish', [{ ...SMALL, name: 'Petite' }, LARGE]);

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: orderBookStream(), ...orderPlaced() })]);
  });

  it('does not place the order when the vendor closed the day while the customer paid', async () => {
    tradingDays.close();

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ reason: 'closed' }) }),
    ]);
  });

  it('does not place the order, as closed, when the vendor is no longer scheduled at the market that day', async () => {
    tradingDays.unschedule();

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ reason: 'closed' }) }),
    ]);
  });

  it('gives the closed day rather than a sold-out dish as the reason when both apply', async () => {
    tradingDays.markSoldOut('another-dish-id');
    tradingDays.close();

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ reason: 'closed' }) }),
    ]);
  });

  it('does not place the order when the market day ended while the customer paid', async () => {
    tradingDays.end();

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ reason: 'ended' }) }),
    ]);
  });

  it('does not place the order when the vendor paused online orders while the customer paid', async () => {
    store.seedWith(pauseStream(), [pausedUntilResumed()], { vendorId: 'vendor-id' });

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ reason: 'paused' }) }),
    ]);
  });

  it('does not place the order when the vendor’s account stopped taking payments while the customer paid', async () => {
    store.seedWith(merchantStream(), [accountDisabled()], { vendorId: 'vendor-id' });

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ reason: 'not-taking-orders' }) }),
    ]);
  });

  it('keeps the customer’s email with an order not placed during its day', async () => {
    payments.complete('cs_test_1', TestCompletedCheckout.with({ customerEmail: 'marie@example.test' }));
    tradingDays.markSoldOut('another-dish-id');

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotPlaced({ customerEmail: 'marie@example.test' }) }),
    ]);
  });

  it('keeps no email with an order not placed after midnight, Paris time, once its day is over', async () => {
    tradingDays.end();

    await handler.execute(TestPlaceOrder.with({ placedAt: '2026-11-21T23:00:00.000Z' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderNotPlaced({ reason: 'ended', customerEmail: undefined, notPlacedAt: '2026-11-21T23:00:00.000Z' }),
      }),
    ]);
  });

  it('records nothing when Stripe sends a placed order’s hold again after its dish sold out', async () => {
    given(orderPlaced());
    tradingDays.markSoldOut('another-dish-id');

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when Stripe sends the hold of an order not placed again', async () => {
    given(orderNotPlaced());

    await handler.execute(TestPlaceOrder.valid());

    expect(store.newEvents()).toEqual([]);
  });
});
