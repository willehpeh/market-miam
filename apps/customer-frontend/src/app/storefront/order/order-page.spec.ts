import { screen } from '@testing-library/angular';
import { FakeOrderFacade } from './fake.order.facade';
import { OrderPageObject, storefrontNamed } from './order-page.page-object';

const ORDER_PAGE = { marketId: 'belleville', date: '2026-06-23', orderId: 'order-1' };

const LINES = [
  { name: 'Bœuf bourguignon', quantity: 2, total: 2600 },
  { name: 'Pizza', variant: 'Pepperoni', quantity: 1, total: 1200 },
];

describe('OrderPage', () => {
  const open = (order = new FakeOrderFacade()): Promise<OrderPageObject> =>
    OrderPageObject.render({ address: ORDER_PAGE, order, storefront: storefrontNamed('Chez Marie') });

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

  it('shows the code in three pairs once paid', async () => {
    await open(new FakeOrderFacade().holding({ state: 'paid', code: '123456', lines: LINES, total: 3800 }));

    expect(screen.getByText('12 34 56')).toBeInTheDocument();
  });

  it.each([
    ['awaiting an answer', { state: 'awaiting-answer', lines: LINES, total: 3800 }],
    ['paid', { state: 'paid', code: '123456', lines: LINES, total: 3800 }],
    ['refunded', { state: 'refunded', lines: LINES, total: 3800 }],
  ] as const)('lists the lines and total of an order %s', async (_, held) => {
    const page = await open(new FakeOrderFacade().holding(held));

    const [bourguignon, pizza] = page.lines();
    expect(bourguignon).toHaveTextContent(/2.*Bœuf bourguignon.*26,00 €/);
    expect(pizza).toHaveTextContent(/1.*Pizza.*Pepperoni.*12,00 €/);
    expect(screen.getByText('38,00 €')).toBeInTheDocument();
  });

  it('lists nothing for an order not placed', async () => {
    const page = await open(new FakeOrderFacade().holding({ state: 'not-placed', reason: 'sold-out' }));

    expect(page.hasLines()).toBe(false);
  });
});
