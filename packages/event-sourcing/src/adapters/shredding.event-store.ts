import { DomainEvent } from '../domain/domain-event';
import { Events } from '../ports/events';
import { EventStore } from '../ports/event-store';
import { StoredEvent } from '../domain/stored-event';
import { PersonalDataEncryption } from './personal-data/personal-data-encryption';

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

  head(): Promise<number> {
    return this.inner.head();
  }
}
