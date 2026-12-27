import { EventHandler, StoredEvent } from '@market-miam/event-sourcing';

export class FakeEventHandler implements EventHandler {
  private readonly events: StoredEvent[] = [];
  private readonly failures = new Map<string, Error>();

  constructor(private readonly types: string[]) {}

  eventTypes(): string[] {
    return this.types;
  }

  failOn(streamId: string, failure = new Error(`The handler failed on ${streamId}`)): void {
    this.failures.set(streamId, failure);
  }

  recover(): void {
    this.failures.clear();
  }

  handle(event: StoredEvent): Promise<void> {
    const failure = this.failures.get(event.streamId);
    if (failure) {
      return Promise.reject(failure);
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
