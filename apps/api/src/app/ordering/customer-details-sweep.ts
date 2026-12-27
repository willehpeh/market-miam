import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseCustomerDetails } from '@market-miam/ordering';
import { Cadence } from '../cadence';
import { Sweep } from '../sweep';
import { Sweeps } from '../sweeps';

export const CUSTOMER_DETAILS_SWEEP_TICKS = 'CUSTOMER_DETAILS_SWEEP_TICKS';

const NAME = 'CustomerDetailsSweep';
const HOUR_MS = 60 * 60 * 1000;

const HOURLY = Cadence.every(HOUR_MS);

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
