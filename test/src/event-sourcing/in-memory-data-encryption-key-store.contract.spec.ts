import { dataKeysContract } from './data-encryption-key-store.contract';
import { InMemoryDataEncryptionKeyStore } from '@market-miam/event-sourcing';

dataKeysContract('InMemoryDataEncryptionKeyStore', () => new InMemoryDataEncryptionKeyStore());
