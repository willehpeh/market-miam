import { Command } from '@nestjs/cqrs';

export class EndUncollectedOrders extends Command<void> {}
