import { Provider } from '@nestjs/common';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EndUncollectedOrders, VendorMarketDay } from '@market-miam/ordering';
import { Cadence } from '../sweeps/cadence';
import { Sweeps } from '../sweeps/sweeps';

const NAME = 'UncollectedOrdersSweep';
const HALF_A_MINUTE_MS = 30 * 1000;
const EVERY_MINUTE_BETWEEN_THE_EXPIRIES = Cadence.everyMinute().startingAfter(HALF_A_MINUTE_MS);

export const UncollectedOrdersSweep: Provider = {
  provide: Symbol(NAME),
  useFactory: (sweeps: Sweeps, commands: CommandGateway) =>
    sweeps.register(NAME, EVERY_MINUTE_BETWEEN_THE_EXPIRIES, async () => {
      const notEnded = await commands.execute(new EndUncollectedOrders());
      return notEnded.map(({ day, failure }) => ({ subject: VendorMarketDay.from(day).id(), cause: failure }));
    }),
  inject: [Sweeps, CommandGateway],
};
