import { OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Exception, SpanStatusCode, trace } from '@opentelemetry/api';
import { defer, Observable, retry, Subscription } from 'rxjs';
import { EventDestinationId } from './event-destination-id';
import { EventDestinations } from './event-destinations';
import { PAYMENT_EVENT_TYPES } from './payment-event-types';

const tracer = trace.getTracer('subscribes-to-payment-events');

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
      .pipe(
        retry({
          delay: (error, failures) => {
            this.failed(error);
            return this.retryDelay(failures);
          },
        }),
      )
      .subscribe();
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  private failed(error: unknown): void {
    const span = tracer.startSpan('payment events not set', {
      attributes: { 'event_destination.id': this.destination.value(), 'exception.slug': 'payment-events-not-set' },
    });
    span.recordException(error as Exception);
    span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();
  }
}
