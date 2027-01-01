import { screen } from '@testing-library/angular';
import { MarketViewModel } from '../storefront-view-model';
import { FakeOrderFacade } from './fake.order.facade';
import { OrderPageObject, storefrontNamed } from './order-page.page-object';

const ORDER_PAGE = { marketId: 'belleville', date: '2026-06-23', orderId: 'order-1' };

const LINES = [
  { name: 'Bœuf bourguignon', quantity: 2, total: 2600 },
  { name: 'Pizza', variant: 'Pepperoni', quantity: 1, total: 1200 },
];

const AWAITING_ANSWER = { state: 'awaiting-answer', answerBy: '2026-06-23T10:52:00.000Z', minutesToAnswer: 7, lines: LINES, total: 3800 } as const;

const PAID = { state: 'paid', code: '123456', lines: LINES, total: 3800 } as const;

const BELLEVILLE_TODAY: MarketViewModel = {
  marketId: 'belleville', date: '2026-06-23', weekday: 'MAR', day: '23', month: 'JUIN', marketName: 'Marché de Belleville', hours: '8h – 13h',
  address: 'Paris', cancelled: false, inProgress: true, place: 'Marché de Belleville, Paris', town: 'Paris', fullDate: 'mardi 23 juin',
  opensToday: false, closesAt: '13h', items: [],
};

describe('OrderPage', () => {
  const open = (order = new FakeOrderFacade(), markets: MarketViewModel[] = []): Promise<OrderPageObject> =>
    OrderPageObject.render({ address: ORDER_PAGE, order, storefront: storefrontNamed('Chez Marie', markets) });

  it('follows the order its address names', async () => {
    const order = new FakeOrderFacade();

    await open(order);

    expect(order.followedAt()).toEqual([ORDER_PAGE]);
  });

  it('leaves the order once the page is left', async () => {
    const order = new FakeOrderFacade();
    const page = await open(order);

    page.leave();

    expect(order.timesLeft()).toBe(1);
  });

  it('marks the first of its steps as the current one while the order is on its way', async () => {
    const page = await open(new FakeOrderFacade().with({ state: 'not-yet-known' }));

    expect(page.currentStep()).toBe(1);
  });

  it.each([
    ['awaiting its answer, the second current', AWAITING_ANSWER, 3, 2],
    ['accepted, none current', { state: 'accepted', lines: LINES, total: 3800 }, 3, 0],
    ['paid, the third current', { state: 'paid', code: '123456', lines: LINES, total: 3800 }, 3, 3],
    ['collected, none current', { state: 'collected', lines: LINES, total: 3800 }, 3, 0],
  ] as const)('shows the three steps of an order %s', async (_, followed, steps, current) => {
    const page = await open(new FakeOrderFacade().with(followed));

    expect([page.steps().length, page.currentStep()]).toEqual([steps, current]);
  });

  it('shows no steps once the order broke off', async () => {
    const page = await open(new FakeOrderFacade().with({ state: 'expired', lines: LINES, total: 3800 }));

    expect(page.steps()).toEqual([]);
  });

  it('names the dish and the format that ran out, for an order refused as sold out', async () => {
    const page = await open(new FakeOrderFacade().with({ state: 'refused', soldOut: { name: 'Pizza', variant: 'Pepperoni' }, lines: LINES, total: 3800 }));

    expect(page.ranOut()).toHaveTextContent(/Pizza.*Pepperoni/);
  });

  it('counts down to the vendor’s deadline, described by what happens to the card meanwhile', async () => {
    await open(new FakeOrderFacade().with(AWAITING_ANSWER));

    const timers = screen.queryAllByRole('timer');
    expect(timers).toHaveLength(1);
    expect(timers[0]).toHaveTextContent(/12h52/);
    expect(timers[0]).toHaveTextContent(/7/);
    expect(timers[0]).toHaveAccessibleDescription();
  });

  it('shows the code in three pairs once paid', async () => {
    await open(new FakeOrderFacade().with({ state: 'paid', code: '123456', lines: LINES, total: 3800 }));

    expect(screen.getByText('12 34 56')).toBeInTheDocument();
  });

  it('describes the code by where to show it and until when, from the storefront’s day', async () => {
    await open(new FakeOrderFacade().with(PAID), [BELLEVILLE_TODAY]);

    expect(screen.getByText('12 34 56')).toHaveAccessibleDescription(/Belleville.*13h/);
  });

  it('shows the code alone when the storefront has no such day', async () => {
    await open(new FakeOrderFacade().with(PAID), [{ ...BELLEVILLE_TODAY, date: '2026-06-30' }]);

    expect(screen.getByText('12 34 56')).not.toHaveAccessibleDescription();
  });

  it.each([
    ['awaiting an answer', AWAITING_ANSWER],
    ['paid', { state: 'paid', code: '123456', lines: LINES, total: 3800 }],
    ['refunded', { state: 'refunded', lines: LINES, total: 3800 }],
  ] as const)('lists the lines and total of an order %s', async (_, followed) => {
    const page = await open(new FakeOrderFacade().with(followed));

    const [bourguignon, pizza] = page.lines();
    expect(bourguignon).toHaveTextContent(/2.*Bœuf bourguignon.*26,00 €/);
    expect(pizza).toHaveTextContent(/1.*Pizza.*Pepperoni.*12,00 €/);
    expect(screen.getByText('38,00 €')).toBeInTheDocument();
  });

  it.each([
    ['the vendor could not take', { state: 'expired', lines: LINES, total: 3800 }],
    ['refused for a dish sold out', { state: 'refused', soldOut: { name: 'Pizza' }, lines: LINES, total: 3800 }],
    ['not collected', { state: 'not-collected', lines: LINES, total: 3800 }],
    ['the bank refused to pay', { state: 'unpaid', lines: LINES, total: 3800 }],
  ] as const)('describes the heading of an order %s by what happened to the money', async (_, followed) => {
    await open(new FakeOrderFacade().with(followed));

    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleDescription();
  });

  it('lists nothing for an order not placed', async () => {
    const page = await open(new FakeOrderFacade().with({ state: 'not-placed', reason: 'sold-out' }));

    expect(page.hasLines()).toBe(false);
  });

  it.each([
    ['cancelled by the customer', { state: 'cancelled', lines: LINES, total: 3800 }],
    ['the vendor could not take', { state: 'expired', lines: LINES, total: 3800 }],
    ['refused for a dish sold out', { state: 'refused', soldOut: { name: 'Pizza' }, lines: LINES, total: 3800 }],
    ['not placed for a dish sold out', { state: 'not-placed', reason: 'sold-out' }],
    ['not placed while ordering is closed', { state: 'not-placed', reason: 'closed' }],
    ['the bank refused to pay', { state: 'unpaid', lines: LINES, total: 3800 }],
    ['not found', { state: 'not-found' }],
  ] as const)('leads back to the storefront from the page of an order %s, besides its header', async (_, followed) => {
    const page = await open(new FakeOrderFacade().with(followed));

    expect(page.waysBackToTheStorefront()).toBe(2);
  });

  it('leads back to the storefront only from its header while the order goes on', async () => {
    const page = await open(new FakeOrderFacade().with({ state: 'paid', code: '123456', lines: LINES, total: 3800 }));

    expect(page.waysBackToTheStorefront()).toBe(1);
  });

  it.each([
    ['awaits the vendor’s answer', AWAITING_ANSWER, true],
    ['is not known yet', { state: 'not-yet-known' }, false],
    ['is accepted', { state: 'accepted', lines: LINES, total: 3800 }, false],
    ['is paid', { state: 'paid', code: '123456', lines: LINES, total: 3800 }, false],
  ] as const)('offers the cancel only while the order awaits the vendor’s answer: an order that %s', async (_, followed, offered) => {
    const page = await open(new FakeOrderFacade().with(followed));

    expect(page.offersTheCancel()).toBe(offered);
  });

  it.each([
    ['while the answer is awaited', AWAITING_ANSWER, 1],
    ['no more once the order is paid', PAID, 0],
  ] as const)('leads to the explanation of ordering %s', async (_, followed, ways) => {
    const page = await open(new FakeOrderFacade().with(followed));

    expect(page.waysToTheExplanation()).toBe(ways);
  });

  it('offers the cancel after the order’s lines', async () => {
    const page = await open(new FakeOrderFacade().with(AWAITING_ANSWER));

    expect(page.offersTheCancelAfterTheLines()).toBe(true);
  });

  it('asks to confirm the cancel at the first tap, cancelling nothing', async () => {
    const order = new FakeOrderFacade().with(AWAITING_ANSWER);
    const page = await open(order);

    page.startCancelling();

    expect(page.asksToConfirmTheCancel()).toBe(true);
    expect(order.timesCancelled()).toBe(0);
  });

  it('cancels once the cancel is confirmed', async () => {
    const order = new FakeOrderFacade().with(AWAITING_ANSWER);
    const page = await open(order);

    page.startCancelling().confirmTheCancel();

    expect(order.timesCancelled()).toBe(1);
  });

  it('brings the cancel back to its first tap once the customer keeps the order, cancelling nothing', async () => {
    const order = new FakeOrderFacade().with(AWAITING_ANSWER);
    const page = await open(order);

    page.startCancelling().keepTheOrder();

    expect(page.offersTheCancel()).toBe(true);
    expect(page.asksToConfirmTheCancel()).toBe(false);
    expect(order.timesCancelled()).toBe(0);
  });

  it('disables the confirm while the cancel is on its way', async () => {
    const page = await open(new FakeOrderFacade().with(AWAITING_ANSWER).cancelIs('sending'));

    page.startCancelling();

    expect(page.confirmButton()).toBeDisabled();
  });

  it('alerts that the cancel came too late, over the order’s new frame', async () => {
    await open(new FakeOrderFacade().with({ state: 'accepted', lines: LINES, total: 3800 }).cancelIs('too-late'));

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('alerts that the cancel was not sent, and offers its first tap again', async () => {
    const order = new FakeOrderFacade().with(AWAITING_ANSWER);
    const page = await open(order);
    page.startCancelling().confirmTheCancel();

    order.cancelIs('sending');
    page.detectChanges();
    order.cancelIs('not-sent');
    page.detectChanges();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(page.offersTheCancel()).toBe(true);
    expect(page.asksToConfirmTheCancel()).toBe(false);
  });
});
