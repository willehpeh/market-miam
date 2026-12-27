import { Provider } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { ExpireUnansweredOrders } from '@market-miam/ordering';
import { Sweep } from '../sweep';

export const UNANSWERED_ORDERS_SWEEP_TICKS = 'UNANSWERED_ORDERS_SWEEP_TICKS';

const NAME = 'UnansweredOrdersSweep';
const MINUTE_MS = 60 * 1000;

export const UnansweredOrdersSweep: Provider[] = [
  { provide: UNANSWERED_ORDERS_SWEEP_TICKS, useFactory: () => timer(0, MINUTE_MS) },
  {
    provide: Symbol(NAME),
    useFactory: (commands: CommandGateway, ticks: Observable<unknown>) =>
      new Sweep(NAME, ticks, async () => {
        await commands.execute(new ExpireUnansweredOrders());
        return [];
      }),
    inject: [CommandGateway, UNANSWERED_ORDERS_SWEEP_TICKS],
  },
];
