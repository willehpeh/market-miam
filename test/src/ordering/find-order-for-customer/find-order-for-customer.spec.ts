import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { FindOrderForCustomer, FindOrderForCustomerHandler, InMemoryPublishedStorefronts, OrderBooks, StorefrontNotPublishedError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { captureRefused, orderLeftUnpaid, dayClosedByHand, holdReleased, orderAccepted, orderBookStream, orderCancelled, orderCapturedByHand, orderCollected, orderCollectedWithoutCode, orderDisputed, orderExpired, orderForfeitedByVendor, orderNotCollected, orderNotPlaced, orderPlaced, orderRefundedInFull, orderRefusedByClosing, orderRefusedForSoldOutDish, orderReleased, orderWithdrawn, paymentCapturedByHand, paymentDisputed, paymentRefunded, paymentTaken } from '../order-events';

const TODAY = '2026-11-21';
const LINES = [
  { dishId: 'bourguignon-id', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
  { dishId: 'pizza-id', variantId: 'pepperoni-id', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
];
const CONTENTS = {
  lines: [
    { name: 'Bœuf bourguignon', quantity: 2, total: 2600 },
    { name: 'Pizza', variant: 'Pepperoni', quantity: 1, total: 1200 },
  ],
  total: 3800,
};

describe('Find Order For Customer', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const lookUpAt = (now: string, subdomain = 'acme-bakery') =>
    new FindOrderForCustomerHandler(storefronts, new OrderBooks(new VendorScopedEvents(store)), clockAt(TODAY, now))
      .execute(new FindOrderForCustomer(subdomain, 'market-id', TODAY, 'order-id'));

  const findAt = async (now: string, subdomain?: string) =>
    (await lookUpAt(now, subdomain)).orElse(() => expect.fail('the order is not yet known'));

  const find = () => findAt(`${TODAY}T11:45:00.000Z`);

  const findOr = async (alternative: string) => (await lookUpAt(`${TODAY}T11:45:00.000Z`)).orElse(() => alternative);

  it('answers an order awaiting an answer', async () => {
    given(orderPlaced());

    expect(await find()).toMatchObject({ state: 'awaiting-answer' });
  });

  it('answers an order awaiting an answer with its deadline and the minutes left, rounded up', async () => {
    given(orderPlaced({ answerBy: `${TODAY}T11:52:00.000Z` }));

    expect(await findAt(`${TODAY}T11:45:30.000Z`)).toMatchObject({ answerBy: `${TODAY}T11:52:00.000Z`, minutesToAnswer: 7 });
  });

  it('answers an order awaiting an answer with its lines, each priced in total, and its total', async () => {
    given(orderPlaced({ lines: LINES }));

    expect(await find()).toMatchObject(CONTENTS);
  });

  it.each([
    ['accepted', [orderAccepted()]],
    ['paid, with its code', [orderAccepted(), paymentTaken()]],
    ['collected', [orderAccepted(), paymentTaken(), orderCollected()]],
    ['not collected', [orderAccepted(), paymentTaken(), orderNotCollected()]],
    ['refused', [orderRefusedForSoldOutDish()]],
    ['refunded', [orderAccepted(), paymentTaken(), paymentRefunded(), orderRefundedInFull()]],
  ])('keeps the lines and total of an order %s', async (_, history) => {
    given(orderPlaced({ lines: LINES }), ...history);

    expect(await find()).toMatchObject(CONTENTS);
  });

  it('answers an order accepted, its payment not yet taken', async () => {
    given(orderPlaced(), orderAccepted());

    expect(await find()).toMatchObject({ state: 'accepted' });
  });

  it('answers an order paid, with its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken({ code: '123456' }));

    expect(await find()).toMatchObject({ state: 'paid', code: '123456' });
  });

  it('answers a no-show, with its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken({ code: '123456' }), orderNotCollected());

    expect(await find()).toMatchObject({ state: 'not-collected', code: '123456' });
  });

  it.each([
    ['collected', orderCollected()],
    ['collected-without-code', orderCollectedWithoutCode()],
  ])('answers an order %s, and no code', async (state, collection) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), collection);

    const answer = await find();
    expect(answer).toMatchObject({ state });
    expect(answer).not.toHaveProperty('code');
  });

  it.each([
    ['refused', [orderPlaced(), orderRefusedForSoldOutDish()]],
    ['cancelled', [orderPlaced(), orderCancelled()]],
    ['expired', [orderPlaced(), orderExpired()]],
    ['withdrawn', [orderPlaced(), orderWithdrawn()]],
    ['released', [orderPlaced(), holdReleased(), orderReleased()]],
    ['unpaid', [orderPlaced(), orderAccepted(), captureRefused(), orderLeftUnpaid()]],
    ['captured-by-hand', [orderPlaced(), paymentCapturedByHand(), orderCapturedByHand()]],
    ['refused-by-closing', [orderPlaced(), dayClosedByHand(), orderRefusedByClosing()]],
    ['forfeited', [orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor()]],
    ['refunded', [orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded(), orderRefundedInFull()]],
    ['disputed', [orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed(), orderDisputed()]],
  ])('answers an order ended as %s, and no code', async (state, history) => {
    given(...history);

    const answer = await find();
    expect(answer).toMatchObject({ state });
    expect(answer).not.toHaveProperty('code');
  });

  it.each([
    ['dish', orderRefusedForSoldOutDish(), { name: 'Dish' }],
    [
      'format',
      orderRefusedForSoldOutDish({ soldOut: { dishId: 'another-dish-id', variantId: 'small-id', name: 'Another dish', variant: 'Small' } }),
      { name: 'Another dish', variant: 'Small' },
    ],
  ])('answers an order refused for a sold-out %s as refused, naming what ran out', async (_, refusal, soldOut) => {
    given(orderPlaced(), refusal);

    const answer = await find();

    expect(answer).toMatchObject({ state: 'refused' });
    expect(answer).toHaveProperty('soldOut', soldOut);
  });

  it('answers an order past its deadline as expired, before the sweep records it', async () => {
    given(orderPlaced({ answerBy: `${TODAY}T11:52:00.000Z` }));

    expect(await findAt(`${TODAY}T11:53:00.000Z`)).toMatchObject({ state: 'expired' });
  });

  it('answers an order not placed, with its reason', async () => {
    given(orderNotPlaced({ reason: 'sold-out' }));

    await expect(find()).resolves.toEqual({ state: 'not-placed', reason: 'sold-out' });
  });

  it('answers no code from midnight, Paris time, as the day’s key is shredded', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderNotCollected());

    const answer = await findAt(`${TODAY}T23:00:00.000Z`);
    expect(answer).toMatchObject({ state: 'not-collected' });
    expect(answer).not.toHaveProperty('code');
  });

  it('answers an order its webhook has not placed yet as not yet known, beside one that was placed', async () => {
    given(orderPlaced({ orderId: 'another-order-id' }));

    await expect(findOr('not yet known')).resolves.toBe('not yet known');
  });

  it('refuses a storefront not published', async () => {
    given(orderPlaced());

    await expect(findAt(`${TODAY}T11:45:00.000Z`, 'nobody')).rejects.toThrow(StorefrontNotPublishedError);
  });
});
