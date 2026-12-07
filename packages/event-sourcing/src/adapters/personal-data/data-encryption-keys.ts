import { DomainEvent } from '../../domain/domain-event';
import { StoredEvent } from '../../domain/stored-event';
import { DataKey } from './data-key';
import { DecryptionKey } from './decryption-key';

export interface DataEncryptionKeys {
  toEncrypt(event: DomainEvent, metadata?: Record<string, unknown>): Promise<DataKey>;
  toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]>;
}
