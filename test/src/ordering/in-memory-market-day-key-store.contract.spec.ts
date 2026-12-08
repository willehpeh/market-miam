import { InMemoryMarketDayKeyStore } from '@market-miam/ordering';
import { marketDayKeyStoreContract } from './market-day-key-store.contract';

marketDayKeyStoreContract('InMemoryMarketDayKeyStore', () => new InMemoryMarketDayKeyStore());
