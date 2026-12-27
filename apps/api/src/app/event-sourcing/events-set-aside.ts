import { Inject, Injectable } from '@nestjs/common';
import { Attributes, trace } from '@opentelemetry/api';
import { EventMetadata, Events, FailedEvent, FailedEvents, FailureCause, UnitOfWork } from '@market-miam/event-sourcing';
import { VENDOR_ID_METADATA_KEY } from '@market-miam/shared-kernel';
import { EventNotSetAsideError } from './event-not-set-aside.error';
import { PERSISTED_EVENTS } from './persisted-events';
import { Subscriptions } from './subscriptions';

export interface ListedEventSetAside extends FailedEvent {
  readonly eventType: string;
  readonly vendorId?: string;
}

export type RunAgain = 'handled' | 'failed';

const tracer = trace.getTracer('events-set-aside');

@Injectable()
export class EventsSetAside {
  constructor(
    private readonly failedEvents: FailedEvents,
    @Inject(PERSISTED_EVENTS) private readonly log: Events,
    private readonly events: Events,
    private readonly subscriptions: Subscriptions,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async listed(): Promise<ListedEventSetAside[]> {
    return Promise.all((await this.failedEvents.all()).map((entry) => this.withItsEvent(entry)));
  }

  async runAgain(processor: string, position: number, operatorId: string): Promise<RunAgain> {
    const outcome = await this.ranAgain(processor, position);
    this.record('event set aside run again', { ...about(processor, position, operatorId), 'run.outcome': outcome });
    return outcome;
  }

  async dismiss(processor: string, position: number, operatorId: string): Promise<void> {
    await this.entryFor(processor, position);
    await this.failedEvents.remove(processor, position);
    this.record('event set aside dismissed', about(processor, position, operatorId));
  }

  private async ranAgain(processor: string, position: number): Promise<RunAgain> {
    const entry = await this.entryFor(processor, position);
    const [event] = await this.events.loadFrom(position - 1, 1);
    try {
      await this.unitOfWork.transaction(async () => {
        await this.subscriptions.handleAgain(processor, event);
        await this.failedEvents.remove(processor, position);
      });
      return 'handled';
    } catch (failure) {
      await this.keep(entry, FailureCause.of(failure));
      return 'failed';
    }
  }

  private record(name: string, attributes: Attributes): void {
    tracer.startSpan(name, { attributes }).end();
  }

  private async entryFor(processor: string, position: number): Promise<FailedEvent> {
    const entry = (await this.failedEvents.all()).find((listed) => listed.processor === processor && listed.position === position);
    if (!entry) {
      throw new EventNotSetAsideError(processor, position);
    }
    return entry;
  }

  private keep(entry: FailedEvent, { type, code }: FailureCause): Promise<void> {
    return this.unitOfWork.transaction(async () => {
      await this.failedEvents.remove(entry.processor, entry.position);
      await this.failedEvents.add({ ...entry, tries: entry.tries + 1, error: { type, code } });
    });
  }

  private async withItsEvent(entry: FailedEvent): Promise<ListedEventSetAside> {
    const [event] = await this.log.loadFrom(entry.position - 1, 1);
    return { ...entry, eventType: event.type, vendorId: new EventMetadata(event.metadata).text(VENDOR_ID_METADATA_KEY) };
  }
}

function about(processor: string, position: number, operatorId: string): Attributes {
  return { 'processor.name': processor, 'event.position': position, 'operator.id': operatorId };
}
