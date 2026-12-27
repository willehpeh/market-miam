import { Inject, Injectable } from '@nestjs/common';
import { EventMetadata, Events, FailedEvent, FailedEvents, FailureCause, UnitOfWork } from '@market-miam/event-sourcing';
import { VENDOR_ID_METADATA_KEY } from '@market-miam/shared-kernel';
import { PERSISTED_EVENTS } from './persisted-events';
import { Subscriptions } from './subscriptions';

export interface ListedEventSetAside extends FailedEvent {
  readonly eventType: string;
  readonly vendorId?: string;
}

export type RunAgain = 'handled' | 'failed';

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

  async runAgain(processor: string, position: number): Promise<RunAgain> {
    const [event] = await this.events.loadFrom(position - 1, 1);
    try {
      await this.unitOfWork.transaction(async () => {
        await this.subscriptions.handleAgain(processor, event);
        await this.failedEvents.remove(processor, position);
      });
      return 'handled';
    } catch (failure) {
      await this.triedAgain(processor, position, FailureCause.of(failure));
      return 'failed';
    }
  }

  dismiss(processor: string, position: number): Promise<void> {
    return this.failedEvents.remove(processor, position);
  }

  private async triedAgain(processor: string, position: number, { type, code }: FailureCause): Promise<void> {
    const listed = (await this.failedEvents.all()).filter((entry) => entry.processor === processor && entry.position === position);
    await this.unitOfWork.transaction(async () => {
      for (const entry of listed) {
        await this.failedEvents.remove(processor, position);
        await this.failedEvents.add({ ...entry, tries: entry.tries + 1, error: { type, code } });
      }
    });
  }

  private async withItsEvent(entry: FailedEvent): Promise<ListedEventSetAside> {
    const [event] = await this.log.loadFrom(entry.position - 1, 1);
    return { ...entry, eventType: event.type, vendorId: new EventMetadata(event.metadata).text(VENDOR_ID_METADATA_KEY) };
  }
}
