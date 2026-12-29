import { DomainEvent } from '../event-store/domain-event';
import { StoredEvent } from '../event-store/stored-event';
import { DataKey } from './data-key';
import { DecryptionKey } from './decryption-key';

export interface DataEncryptionKeys {
  toEncrypt(event: DomainEvent, metadata?: Record<string, unknown>): Promise<DataKey>;
  toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]>;
}
