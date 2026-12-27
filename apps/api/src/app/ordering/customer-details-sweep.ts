import { Provider } from '@nestjs/common';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseCustomerDetails } from '@market-miam/ordering';
import { Cadence } from '../sweeps/cadence';
import { Sweeps } from '../sweeps/sweeps';

const NAME = 'CustomerDetailsSweep';

export const CustomerDetailsSweep: Provider = {
  provide: Symbol(NAME),
  useFactory: (sweeps: Sweeps, commands: CommandGateway) =>
    sweeps.register(NAME, Cadence.hourly(), async () => {
      await commands.execute(new EraseCustomerDetails());
      return [];
    }),
  inject: [Sweeps, CommandGateway],
};
