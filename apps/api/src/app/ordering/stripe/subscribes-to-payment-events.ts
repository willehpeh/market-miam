import { OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { defer, Observable, Subscription } from 'rxjs';
import { EventDestinationId, EventDestinations } from './event-destinations';
import { PAYMENT_EVENT_TYPES } from './payment-event-types';

type RetryDelay = (failures: number) => Observable<unknown>;

export class SubscribesToPaymentEvents implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription?: Subscription;

  constructor(
    private readonly destinations: EventDestinations,
    private readonly destination: EventDestinationId,
    _retryDelay: RetryDelay,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = defer(() => this.destinations.setEvents(this.destination, [...PAYMENT_EVENT_TYPES])).subscribe();
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }
}
