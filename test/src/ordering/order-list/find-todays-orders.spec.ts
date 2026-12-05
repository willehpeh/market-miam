import { FindTodaysOrders, FindTodaysOrdersHandler, InMemoryOrderListViews, ListedOrder } from '@market-miam/ordering';
import { clockAt } from '../../clock-at';

const TODAY = '2026-11-21';

const listedOrder = (number: number): ListedOrder => ({
  number,
  lines: [{ dishId: 'dish-id', name: 'Dish', quantity: 1, unitPrice: 1250 }],
  receivedAt: `${TODAY}T09:00:00.000Z`,
  status: 'awaiting-answer',
});

describe('FindTodaysOrders', () => {
  let views: InMemoryOrderListViews;
  let handler: FindTodaysOrdersHandler;

  beforeEach(() => {
    views = new InMemoryOrderListViews();
    handler = new FindTodaysOrdersHandler(views, clockAt(TODAY));
  });

  it('answers the orders the vendor received today at the market', async () => {
    await views.add('vendor-id', 'market-id', '2026-11-20', listedOrder(1));
    await views.add('vendor-id', 'market-id', TODAY, listedOrder(2));

    expect(await handler.execute(new FindTodaysOrders('vendor-id', 'market-id'))).toEqual([listedOrder(2)]);
  });
});
