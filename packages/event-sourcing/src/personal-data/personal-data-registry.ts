import { DomainEvent } from '../event-store/domain-event';
import { StoredEvent } from '../event-store/stored-event';
import { EncryptedEvent } from './encrypted-event';
import { Envelope } from './envelope';

export type PersonalDataFields = Record<string, string[]>;

export type PersonalDataFieldsOf<E extends DomainEvent> = {
  [K in E['type']]: (keyof Extract<E, { type: K }>['payload'] & string)[];
};

export class PersonalDataRegistry {
  constructor(private readonly fields: PersonalDataFields) {}

  presentIn(event: DomainEvent): string[] {
    return this.fieldsOf(event).filter((field) => event.payload[field] != null);
  }

  encryptedIn(event: StoredEvent): EncryptedEvent {
    const envelopes = new Map<string, Envelope>();
    for (const field of this.fieldsOf(event)) {
      const envelope = Envelope.in(event.payload[field]);
      if (envelope) {
        envelopes.set(field, envelope);
      }
    }
    return new EncryptedEvent(event, envelopes);
  }

  private fieldsOf(event: DomainEvent): string[] {
    return this.fields[event.type] ?? [];
  }
}
