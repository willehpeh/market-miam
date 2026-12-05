import { FindTodaysOrders, FindTodaysOrdersHandler, InMemoryOrderListViews } from '@market-miam/ordering';
import { clockAt } from '../../clock-at';
import { listedOrder, vendorMarketDay } from './test-data';

const TODAY = '2026-11-21';

describe('FindTodaysOrders', () => {
  let views: InMemoryOrderListViews;
  let handler: FindTodaysOrdersHandler;

  beforeEach(() => {
    views = new InMemoryOrderListViews();
    handler = new FindTodaysOrdersHandler(views, clockAt(TODAY));
  });

  it('answers the orders the vendor received today at the market', async () => {
    await views.add(vendorMarketDay('vendor-id', 'market-id', '2026-11-20'), listedOrder(1));
    await views.add(vendorMarketDay('vendor-id', 'market-id', TODAY), listedOrder(2));

    expect(await handler.execute(new FindTodaysOrders('vendor-id', 'market-id'))).toEqual([listedOrder(2)]);
  });
});
