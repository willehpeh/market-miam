import { Clock } from '@market-miam/common';
import { PersonalDataEncryption } from '@market-miam/event-sourcing';
import { MarketDayKeys, MarketDayKeyStore, orderPersonalDataFields } from '@market-miam/ordering';
import { ClockModule } from '../clock.module';
import { PersonalDataLayer } from '../event-sourcing/event-sourcing.module';

export const orderPersonalData: PersonalDataLayer = {
  imports: [ClockModule],
  inject: [MarketDayKeyStore, Clock],
  useFactory: (keys: MarketDayKeyStore, clock: Clock) => new PersonalDataEncryption(orderPersonalDataFields, new MarketDayKeys(keys, clock)),
};
