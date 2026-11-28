import { EventHandler, Lineage, LineageIds, StoredEvent } from '@market-miam/event-sourcing';

export class ContinuedLineageHandler implements EventHandler {
  constructor(
    private readonly inner: EventHandler,
    private readonly lineage: Lineage,
  ) {}

  eventTypes(): string[] {
    return this.inner.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.lineage.run(LineageIds.carriedBy(event).causedBy(event), async () => this.inner.handle(event));
  }
}
