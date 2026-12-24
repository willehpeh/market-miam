import { DomainEvent, EventStore } from '@market-miam/event-sourcing';

export class OncePerStream {
  constructor(private readonly store: EventStore) {}

  async record(streamId: string, event: DomainEvent): Promise<void> {
    if (await this.isRecorded(streamId)) {
      return;
    }
    await this.store.append(streamId, [event], 0);
  }

  private async isRecorded(streamId: string): Promise<boolean> {
    return (await this.store.load(streamId)).length > 0;
  }
}
