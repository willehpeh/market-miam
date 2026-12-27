import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { ExpireUnansweredOrders } from '@market-miam/ordering';
import { Cadence } from '../cadence';
import { Sweep } from '../sweep';
import { Sweeps } from '../sweeps';

export const UNANSWERED_ORDERS_SWEEP_TICKS = 'UNANSWERED_ORDERS_SWEEP_TICKS';

const NAME = 'UnansweredOrdersSweep';
const MINUTE_MS = 60 * 1000;

const EVERY_MINUTE = Cadence.every(MINUTE_MS);

export const UnansweredOrdersSweep: Provider[] = [
  { provide: UNANSWERED_ORDERS_SWEEP_TICKS, useFactory: () => EVERY_MINUTE.ticks() },
  {
    provide: Symbol(NAME),
    useFactory: (sweeps: Sweeps, commands: CommandGateway, ticks: Observable<unknown>) =>
      sweeps.register(new Sweep(NAME, EVERY_MINUTE, ticks, async () => {
        const leftUnexpired = await commands.execute(new ExpireUnansweredOrders());
        return leftUnexpired.map(({ orderId, failure }) => ({ subject: orderId, failure }));
      })),
    inject: [Sweeps, CommandGateway, UNANSWERED_ORDERS_SWEEP_TICKS],
  },
];
