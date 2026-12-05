import { InMemoryOrderListViews } from '@market-miam/ordering';
import { orderListViewsContract } from './order-list-views.contract';

orderListViewsContract('InMemoryOrderListViews', () => new InMemoryOrderListViews());
