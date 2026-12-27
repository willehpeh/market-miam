import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EndUncollectedOrders, VendorMarketDay } from '@market-miam/ordering';
import { Cadence } from '../cadence';
import { Sweep } from '../sweep';
import { Sweeps } from '../sweeps';

export const UNCOLLECTED_ORDERS_SWEEP_TICKS = 'UNCOLLECTED_ORDERS_SWEEP_TICKS';

const NAME = 'UncollectedOrdersSweep';
const MINUTE_MS = 60 * 1000;

const EVERY_MINUTE_BETWEEN_THE_EXPIRIES = Cadence.every(MINUTE_MS).startingAfter(MINUTE_MS / 2);

export const UncollectedOrdersSweep: Provider[] = [
  { provide: UNCOLLECTED_ORDERS_SWEEP_TICKS, useFactory: () => EVERY_MINUTE_BETWEEN_THE_EXPIRIES.ticks() },
  {
    provide: Symbol(NAME),
    useFactory: (sweeps: Sweeps, commands: CommandGateway, ticks: Observable<unknown>) =>
      sweeps.register(new Sweep(NAME, EVERY_MINUTE_BETWEEN_THE_EXPIRIES, ticks, async () => {
        const leftUnended = await commands.execute(new EndUncollectedOrders());
        return leftUnended.map(({ day, failure }) => ({ subject: VendorMarketDay.from(day).id(), failure }));
      })),
    inject: [Sweeps, CommandGateway, UNCOLLECTED_ORDERS_SWEEP_TICKS],
  },
];
