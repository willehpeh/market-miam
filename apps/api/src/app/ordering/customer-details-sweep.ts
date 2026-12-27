import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseCustomerDetails } from '@market-miam/ordering';
import { Cadence } from '../sweeps/cadence';
import { Sweep } from '../sweeps/sweep';
import { Sweeps } from '../sweeps/sweeps';

export const CUSTOMER_DETAILS_SWEEP_TICKS = 'CUSTOMER_DETAILS_SWEEP_TICKS';

const NAME = 'CustomerDetailsSweep';
const HOURLY = Cadence.hourly();

export const CustomerDetailsSweep: Provider[] = [
  { provide: CUSTOMER_DETAILS_SWEEP_TICKS, useFactory: () => HOURLY.ticks() },
  {
    provide: Symbol(NAME),
    useFactory: (sweeps: Sweeps, commands: CommandGateway, ticks: Observable<unknown>) =>
      sweeps.register(new Sweep(NAME, HOURLY, ticks, async () => {
        await commands.execute(new EraseCustomerDetails());
        return [];
      })),
    inject: [Sweeps, CommandGateway, CUSTOMER_DETAILS_SWEEP_TICKS],
  },
];
