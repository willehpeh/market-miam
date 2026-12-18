import { FakeOrderFacade } from './fake.order.facade';
import { OrderPageObject, storefrontNamed } from './order-page.page-object';

const ORDER_PAGE = { marketId: 'belleville', date: '2026-06-23', orderId: 'order-1' };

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
});
