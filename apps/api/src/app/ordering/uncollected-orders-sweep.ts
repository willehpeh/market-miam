import { Provider } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EndUncollectedOrders } from '@market-miam/ordering';
import { Sweep } from '../sweep';

export const UNCOLLECTED_ORDERS_SWEEP_TICKS = 'UNCOLLECTED_ORDERS_SWEEP_TICKS';

const NAME = 'UncollectedOrdersSweep';
const MINUTE_MS = 60 * 1000;
const STAGGERED_FROM_THE_EXPIRIES_MS = MINUTE_MS / 2;

export const UncollectedOrdersSweep: Provider[] = [
  { provide: UNCOLLECTED_ORDERS_SWEEP_TICKS, useFactory: () => timer(STAGGERED_FROM_THE_EXPIRIES_MS, MINUTE_MS) },
  {
    provide: Symbol(NAME),
    useFactory: (commands: CommandGateway, ticks: Observable<unknown>) =>
      new Sweep(NAME, ticks, async () => {
        await commands.execute(new EndUncollectedOrders());
        return [];
      }),
    inject: [CommandGateway, UNCOLLECTED_ORDERS_SWEEP_TICKS],
  },
];
