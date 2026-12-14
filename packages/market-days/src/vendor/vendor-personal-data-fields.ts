import { DomainEvent, EventOfType, KeyScopes } from '@market-miam/event-sourcing';
import { CalendarEvent } from '../calendar/events';
import { CatalogueEvent } from '../catalogue/events';
import { MarketDayEvent } from '../market-day';
import { StorefrontEvent } from '../storefront/events';
import { VendorEvent } from './events';

type MarketDaysEvent = VendorEvent | StorefrontEvent | CatalogueEvent | CalendarEvent | MarketDayEvent;

type PersonalDataFieldsOf<E extends DomainEvent> = {
  [K in E['type']]: (keyof EventOfType<E, K>['payload'] & string)[];
};

/** The registry of which event payload fields hold PII, encrypted at rest and
 * crypto-shredded on erasure.
 */
export const vendorPersonalDataFields: PersonalDataFieldsOf<MarketDaysEvent> = {
  VendorInvited: ['email'],
  VendorRegistered: ['email'],
  VendorErased: [],
  VendorAccountOpened: [],
  VendorSubdomainAssigned: ['subdomain'],
  VendorAccountClosed: [],
  VendorLegalIdentityProvided: [
    'siret', 'siren', 'vatNumber', 'legalName', 'street', 'codePostal', 'town', 'contactEmail', 'phone', 'vatRegime',
    'mediatorName', 'mediatorUrl', 'legalForm', 'shareCapital', 'registryCity', 'legalRepresentative',
  ],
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
  OnlineOrdersPaused: [],
  OnlineOrdersResumed: [],
};

/** Event types encrypted under their own per-vendor key. The legal identity outlives the
 * vendor's erasure by five years, so erasure must not reach its key (ADR 0056).
 */
export const vendorKeyScopes: KeyScopes = {
  VendorLegalIdentityProvided: 'legal',
};
