import { PersonalDataFieldsOf } from '@market-miam/event-sourcing';
import { CalendarEvent } from './calendar/events';
import { CatalogueEvent } from './catalogue/events';
import { MarketDayEvent } from './market-day';
import { StorefrontEvent } from './storefront/events';

export const marketDaysPersonalDataFields: PersonalDataFieldsOf<StorefrontEvent | CatalogueEvent | CalendarEvent | MarketDayEvent> = {
  StorefrontInformationEdited: ['name', 'description', 'phone'],
  StorefrontOpened: [],
  StorefrontCoverPhotoSet: [],
  StorefrontPublished: [],
  CartePricesHidden: [],
  CartePricesShown: [],
  ItemAddedToCatalogue: [],
  ItemRetired: [],
  ItemRevised: [],
  ItemPhotoChanged: [],
  ItemsReordered: [],
  VatRatesSet: [],
  MarketScheduleRegistered: [],
  MarketScheduleCancelled: [],
  MarketScheduleAmended: [],
  AbsenceDeclared: [],
  MarketPricesSet: [],
  MarketDayMenuSet: [],
  ItemMarkedAsSoldOut: [],
  VariantMarkedAsSoldOut: [],
  VariantMarkedAsAvailable: [],
  ItemMarkedAsAvailable: [],
  MarketDayBilanRecorded: [],
  MarketDayClosed: [],
  MarketDayReopened: [],
};
