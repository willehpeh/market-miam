import { InMemoryUnansweredOrders } from '@market-miam/ordering';
import { unansweredOrdersContract } from './unanswered-orders.contract';

unansweredOrdersContract('InMemoryUnansweredOrders', () => new InMemoryUnansweredOrders());
