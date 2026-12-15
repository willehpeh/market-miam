import { OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { defer, Observable, retry, Subscription } from 'rxjs';
import { EventDestinationId, EventDestinations } from './event-destinations';
import { PAYMENT_EVENT_TYPES } from './payment-event-types';

type RetryDelay = (failures: number) => Observable<unknown>;

export class SubscribesToPaymentEvents implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription?: Subscription;

  constructor(
    private readonly destinations: EventDestinations,
    private readonly destination: EventDestinationId,
    private readonly retryDelay: RetryDelay,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = defer(() => this.destinations.setEvents(this.destination, [...PAYMENT_EVENT_TYPES]))
      .pipe(retry({ delay: (_, failures) => this.retryDelay(failures) }))
      .subscribe();
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }
}
