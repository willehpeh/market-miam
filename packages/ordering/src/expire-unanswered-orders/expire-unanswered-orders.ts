import { Command } from '@nestjs/cqrs';

export class ExpireUnansweredOrders extends Command<void> {}
