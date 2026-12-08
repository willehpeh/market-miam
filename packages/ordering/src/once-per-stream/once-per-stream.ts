import { DomainEvent, EventStore } from '@market-miam/event-sourcing';

export class OncePerStream {
  constructor(private readonly store: EventStore) {}

  async record(streamId: string, event: DomainEvent): Promise<void> {
    await this.store.append(streamId, [event], 0).catch(async (error: unknown) => {
      if (await this.isRecorded(streamId)) {
        return;
      }
      throw error;
    });
  }

  private async isRecorded(streamId: string): Promise<boolean> {
    return (await this.store.load(streamId)).length > 0;
  }
}
