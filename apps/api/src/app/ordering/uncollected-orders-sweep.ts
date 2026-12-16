import { Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EndUncollectedOrders } from '@market-miam/ordering';
import { Sweep } from '../sweep';

export const UNCOLLECTED_ORDERS_SWEEP_TICKS = 'UNCOLLECTED_ORDERS_SWEEP_TICKS';

const MINUTE_MS = 60 * 1000;
const STAGGERED_FROM_THE_EXPIRIES_MS = MINUTE_MS / 2;

export const minutelyUncollectedOrdersSweep = {
  provide: UNCOLLECTED_ORDERS_SWEEP_TICKS,
  useFactory: () => timer(STAGGERED_FROM_THE_EXPIRIES_MS, MINUTE_MS),
};

@Injectable()
export class UncollectedOrdersSweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly sweep: Sweep;

  constructor(commands: CommandGateway, @Inject(UNCOLLECTED_ORDERS_SWEEP_TICKS) ticks: Observable<unknown>) {
    this.sweep = new Sweep(UncollectedOrdersSweep.name, ticks, () => commands.execute(new EndUncollectedOrders()));
  }

  onApplicationBootstrap(): void {
    this.sweep.start();
  }

  onApplicationShutdown(): void {
    this.sweep.stop();
  }
}
