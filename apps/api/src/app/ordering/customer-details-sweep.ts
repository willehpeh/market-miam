import { Provider } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseCustomerDetails } from '@market-miam/ordering';
import { Sweep } from '../sweep';

export const CUSTOMER_DETAILS_SWEEP_TICKS = 'CUSTOMER_DETAILS_SWEEP_TICKS';

const NAME = 'CustomerDetailsSweep';
const HOUR_MS = 60 * 60 * 1000;

export const CustomerDetailsSweep: Provider[] = [
  { provide: CUSTOMER_DETAILS_SWEEP_TICKS, useFactory: () => timer(0, HOUR_MS) },
  {
    provide: Symbol(NAME),
    useFactory: (commands: CommandGateway, ticks: Observable<unknown>) =>
      new Sweep(NAME, ticks, async () => {
        await commands.execute(new EraseCustomerDetails());
        return [];
      }),
    inject: [CommandGateway, CUSTOMER_DETAILS_SWEEP_TICKS],
  },
];
