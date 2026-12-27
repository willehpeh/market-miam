import { EventHandler, StoredEvent } from '@market-miam/event-sourcing';

export class FakeEventHandler implements EventHandler {
  private readonly events: StoredEvent[] = [];
  private readonly failingStreams = new Set<string>();

  constructor(private readonly types: string[]) {}

  eventTypes(): string[] {
    return this.types;
  }

  failOn(streamId: string): void {
    this.failingStreams.add(streamId);
  }

  recover(): void {
    this.failingStreams.clear();
  }

  handle(event: StoredEvent): Promise<void> {
    if (this.failingStreams.has(event.streamId)) {
      return Promise.reject(new Error(`The handler failed on ${event.streamId}`));
    }
    this.events.push(event);
    return Promise.resolve();
  }

  reset(): Promise<void> {
    this.events.length = 0;
    return Promise.resolve();
  }

  handled(): StoredEvent[] {
    return [...this.events];
  }
}
