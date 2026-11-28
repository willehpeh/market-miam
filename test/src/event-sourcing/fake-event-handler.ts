import { EventHandler, StoredEvent } from '@market-miam/event-sourcing';

export class FakeEventHandler implements EventHandler {
  private readonly events: StoredEvent[] = [];

  constructor(private readonly types: string[]) {}

  eventTypes(): string[] {
    return this.types;
  }

  handle(event: StoredEvent): Promise<void> {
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
