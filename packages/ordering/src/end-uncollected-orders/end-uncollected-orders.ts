import { Command } from '@nestjs/cqrs';
import { DayLeftUnended } from './day-left-unended';

export class EndUncollectedOrders extends Command<DayLeftUnended[]> {}
