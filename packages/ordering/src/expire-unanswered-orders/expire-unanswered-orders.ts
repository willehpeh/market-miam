import { Command } from '@nestjs/cqrs';
import { OrderNotExpired } from './order-not-expired';

export class ExpireUnansweredOrders extends Command<OrderNotExpired[]> {}
