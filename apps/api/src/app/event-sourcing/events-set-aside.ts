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
    @Inject(PERSISTED_EVENTS) private readonly eventsAsStored: Events,
    private readonly eventsDecrypted: Events,
    private readonly subscriptions: Subscriptions,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async listed(): Promise<ListedEventSetAside[]> {
    return Promise.all((await this.failedEvents.all()).map((entry) => this.withItsEvent(entry)));
  }

  async runAgain(processor: string, position: number, operatorId: string): Promise<RunAgain> {
    const entry = await this.entryFor(processor, position);
    const outcome = await this.handledAgain(entry);
    this.trace('event set aside run again', entry, operatorId, { 'run.outcome': outcome });
    return outcome;
  }

  async dismiss(processor: string, position: number, operatorId: string): Promise<void> {
    const entry = await this.entryFor(processor, position);
    await this.failedEvents.remove(processor, position);
    this.trace('event set aside dismissed', entry, operatorId);
  }

  private async handledAgain(entry: FailedEvent): Promise<RunAgain> {
    const { processor, position } = entry;
    const [event] = await this.eventsDecrypted.loadFrom(position - 1, 1);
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

  private trace(name: string, { processor, position }: FailedEvent, operatorId: string, also: Attributes = {}): void {
    tracer.startSpan(name, { attributes: { 'processor.name': processor, 'event.position': position, 'operator.id': operatorId, ...also } }).end();
  }

  private async withItsEvent(entry: FailedEvent): Promise<ListedEventSetAside> {
    const [event] = await this.eventsAsStored.loadFrom(entry.position - 1, 1);
    return { ...entry, eventType: event.type, vendorId: new EventMetadata(event.metadata).text(VENDOR_ID_METADATA_KEY) };
  }
}
