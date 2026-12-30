import { DomainEvent } from '../event-store/domain-event';
import { EventPage } from '../event-store/event-page';
import { Events } from '../event-store/events';
import { EventStore } from '../event-store/event-store';
import { StoredEvent } from '../event-store/stored-event';
import { PersonalDataEncryption } from './personal-data-encryption';

export class ShreddingEventStore implements EventStore, Events {
  constructor(
    private readonly inner: EventStore & Events,
    private readonly encryption: PersonalDataEncryption,
  ) {}

  async append(
    streamId: string,
    events: DomainEvent[],
    expectedStreamPosition: number,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    const encrypted = await this.encryption.encrypted(streamId, events, expectedStreamPosition, metadata);
    return this.inner.append(streamId, encrypted, expectedStreamPosition, metadata);
  }

  async load(streamId: string): Promise<StoredEvent[]> {
    return this.encryption.decrypted(await this.inner.load(streamId));
  }

  async loadFrom(globalPosition: number, limit: number): Promise<StoredEvent[]> {
    return this.encryption.decrypted(await this.inner.loadFrom(globalPosition, limit));
  }

  async at(position: number): Promise<StoredEvent> {
    const [decrypted] = await this.encryption.decrypted([await this.inner.at(position)]);
    return decrypted;
  }

  async page(eventTypes: string[], after: number, limit: number): Promise<EventPage> {
    const page = await this.inner.page(eventTypes, after, limit);
    return new EventPage(await this.encryption.decrypted(page.events), page.readTo);
  }

  head(): Promise<number> {
    return this.inner.head();
  }
}
