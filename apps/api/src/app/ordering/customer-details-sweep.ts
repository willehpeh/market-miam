import { Inject, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { catchError, EMPTY, exhaustMap, from, Observable, Subject, takeUntil, timer } from 'rxjs';
import { CommandGateway } from '@market-miam/event-sourcing';
import { EraseCustomerDetails } from '@market-miam/ordering';

export const CUSTOMER_DETAILS_SWEEP_TICKS = 'CUSTOMER_DETAILS_SWEEP_TICKS';

const HOUR_MS = 60 * 60 * 1000;

export const hourlyCustomerDetailsSweep = { provide: CUSTOMER_DETAILS_SWEEP_TICKS, useFactory: () => timer(0, HOUR_MS) };

@Injectable()
export class CustomerDetailsSweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly logger = new Logger(CustomerDetailsSweep.name);

  constructor(
    private readonly commands: CommandGateway,
    @Inject(CUSTOMER_DETAILS_SWEEP_TICKS) private readonly ticks: Observable<unknown>,
  ) {}

  onApplicationBootstrap(): void {
    this.ticks
      .pipe(
        exhaustMap(() =>
          from(this.commands.execute(new EraseCustomerDetails())).pipe(
            catchError((error: unknown) => {
              this.logger.error('Customer details sweep failed', error);
              return EMPTY;
            }),
          ),
        ),
        takeUntil(this.stopped),
      )
      .subscribe();
  }

  onApplicationShutdown(): void {
    this.stopped.next();
    this.stopped.complete();
  }
}
