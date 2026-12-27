import { Command } from '@nestjs/cqrs';
import { DayNotEnded } from './day-not-ended';

export class EndUncollectedOrders extends Command<DayNotEnded[]> {}
