import { Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseCustomerDetails } from '@market-miam/ordering';
import { Sweep } from '../sweep';

export const CUSTOMER_DETAILS_SWEEP_TICKS = 'CUSTOMER_DETAILS_SWEEP_TICKS';

const HOUR_MS = 60 * 60 * 1000;

export const hourlyCustomerDetailsSweep = { provide: CUSTOMER_DETAILS_SWEEP_TICKS, useFactory: () => timer(0, HOUR_MS) };

@Injectable()
export class CustomerDetailsSweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly sweep: Sweep;

  constructor(commands: CommandGateway, @Inject(CUSTOMER_DETAILS_SWEEP_TICKS) ticks: Observable<unknown>) {
    this.sweep = new Sweep(CustomerDetailsSweep.name, ticks, () => commands.execute(new EraseCustomerDetails()));
  }

  onApplicationBootstrap(): void {
    this.sweep.start();
  }

  onApplicationShutdown(): void {
    this.sweep.stop();
  }
}
