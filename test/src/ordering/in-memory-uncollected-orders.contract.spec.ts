import { InMemoryUncollectedOrders } from '@market-miam/ordering';
import { uncollectedOrdersContract } from './uncollected-orders.contract';

uncollectedOrdersContract('InMemoryUncollectedOrders', () => new InMemoryUncollectedOrders());
