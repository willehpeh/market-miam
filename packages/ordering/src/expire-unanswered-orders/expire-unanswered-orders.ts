import { Command } from '@nestjs/cqrs';
import { OrderLeftUnexpired } from './order-left-unexpired';

export class ExpireUnansweredOrders extends Command<OrderLeftUnexpired[]> {}
