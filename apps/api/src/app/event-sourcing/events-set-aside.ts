import { Inject, Injectable } from '@nestjs/common';
import { EventMetadata, Events, FailedEvent, FailedEvents } from '@market-miam/event-sourcing';
import { VENDOR_ID_METADATA_KEY } from '@market-miam/shared-kernel';
import { PERSISTED_EVENTS } from './persisted-events';

export interface ListedEventSetAside extends FailedEvent {
  readonly eventType: string;
  readonly vendorId?: string;
}

@Injectable()
export class EventsSetAside {
  constructor(
    private readonly failedEvents: FailedEvents,
    @Inject(PERSISTED_EVENTS) private readonly log: Events,
  ) {}

  async listed(): Promise<ListedEventSetAside[]> {
    return Promise.all((await this.failedEvents.all()).map((entry) => this.withItsEvent(entry)));
  }

  private async withItsEvent(entry: FailedEvent): Promise<ListedEventSetAside> {
    const [event] = await this.log.loadFrom(entry.position - 1, 1);
    return { ...entry, eventType: event.type, vendorId: new EventMetadata(event.metadata).text(VENDOR_ID_METADATA_KEY) };
  }
}
