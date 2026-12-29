import { StoredEvent } from './stored-event';

export class EventMetadata {
  static of(event: StoredEvent): EventMetadata {
    return new EventMetadata(event.metadata);
  }

  constructor(private readonly values: Record<string, unknown> | undefined) {}

  text(key: string): string | undefined {
    const value = this.values?.[key];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }
}
