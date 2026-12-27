import { Provider } from '@nestjs/common';
import { CommandGateway } from '@market-miam/event-sourcing';
import { ExpireUnansweredOrders } from '@market-miam/ordering';
import { Cadence } from '../sweeps/cadence';
import { Sweeps } from '../sweeps/sweeps';

const NAME = 'UnansweredOrdersSweep';

export const UnansweredOrdersSweep: Provider = {
  provide: Symbol(NAME),
  useFactory: (sweeps: Sweeps, commands: CommandGateway) =>
    sweeps.register(NAME, Cadence.everyMinute(), async () => {
      const notExpired = await commands.execute(new ExpireUnansweredOrders());
      return notExpired.map(({ order: { vendorId, marketId, date, orderId }, failure }) => ({
        subject: [vendorId, marketId, date, orderId].join('/'),
        cause: failure,
      }));
    }),
  inject: [Sweeps, CommandGateway],
};
