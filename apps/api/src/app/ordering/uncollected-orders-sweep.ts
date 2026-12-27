import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EndUncollectedOrders } from '@market-miam/ordering';
import { Cadence } from '../cadence';
import { Sweep } from '../sweep';

export const UNCOLLECTED_ORDERS_SWEEP_TICKS = 'UNCOLLECTED_ORDERS_SWEEP_TICKS';

const NAME = 'UncollectedOrdersSweep';
const MINUTE_MS = 60 * 1000;

const EVERY_MINUTE_BETWEEN_THE_EXPIRIES = Cadence.every(MINUTE_MS).startingAfter(MINUTE_MS / 2);

export const UncollectedOrdersSweep: Provider[] = [
  { provide: UNCOLLECTED_ORDERS_SWEEP_TICKS, useFactory: () => EVERY_MINUTE_BETWEEN_THE_EXPIRIES.ticks() },
  {
    provide: Symbol(NAME),
    useFactory: (commands: CommandGateway, ticks: Observable<unknown>) =>
      new Sweep(NAME, EVERY_MINUTE_BETWEEN_THE_EXPIRIES, ticks, async () => {
        await commands.execute(new EndUncollectedOrders());
        return [];
      }),
    inject: [CommandGateway, UNCOLLECTED_ORDERS_SWEEP_TICKS],
  },
];
