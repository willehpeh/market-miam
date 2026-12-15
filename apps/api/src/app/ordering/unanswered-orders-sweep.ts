import { Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { ExpireUnansweredOrders } from '@market-miam/ordering';
import { Sweep } from '../sweep';

export const UNANSWERED_ORDERS_SWEEP_TICKS = 'UNANSWERED_ORDERS_SWEEP_TICKS';

const MINUTE_MS = 60 * 1000;

export const minutelyUnansweredOrdersSweep = { provide: UNANSWERED_ORDERS_SWEEP_TICKS, useFactory: () => timer(0, MINUTE_MS) };

@Injectable()
export class UnansweredOrdersSweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly sweep: Sweep;

  constructor(commands: CommandGateway, @Inject(UNANSWERED_ORDERS_SWEEP_TICKS) ticks: Observable<unknown>) {
    this.sweep = new Sweep(UnansweredOrdersSweep.name, ticks, () => commands.execute(new ExpireUnansweredOrders()));
  }

  onApplicationBootstrap(): void {
    this.sweep.start();
  }

  onApplicationShutdown(): void {
    this.sweep.stop();
  }
}
