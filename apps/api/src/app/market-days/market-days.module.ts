import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CommandGateway, DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Clock } from '@market-miam/common';
import {
  AddItemToCatalogueHandler,
  AmendMarketScheduleHandler,
  CancelMarketScheduleHandler,
  Calendars,
  DeclareAbsenceHandler,
  Catalogues,
  CatalogueViewProjection,
  CatalogueViewStore,
  ChangeItemPhotoHandler,
  EditStorefrontInformationHandler,
  FindCustomerStorefrontHandler,
  HideCartePricesHandler,
  FindVendorCatalogueHandler,
  FindVendorStorefrontHandler,
  FindMarketPricesHandler,
  FindVendorSchedulesHandler,
  FindMarketDayHandler,
  FindLiveMarketDayHandler,
  FindStallHandler,
  FindSellingRecordHandler,
  FindUnratedMarketDaysHandler,
  FindUpcomingMarketDaysHandler,
  MarketDayViewProjection,
  MarketDayViewStore,
  MarketPricesViewProjection,
  MarketPricesViewStore,
  MarketScheduleViewProjection,
  MarketScheduleViewStore,
  CloseMarketDayHandler,
  MarkItemAsAvailableHandler,
  MarkItemAsSoldOutHandler,
  MarkVariantAsAvailableHandler,
  MarkVariantAsSoldOutHandler,
  RecordBilanHandler,
  ReopenMarketDayHandler,
  MarketDays,
  OpenStorefrontHandler,
  PublishStorefrontHandler,
  StorefrontPublication,
  SetMarketDayMenuHandler,
  SetMarketPricesHandler,
  SetVatRatesHandler,
  RegisterMarketScheduleHandler,
  ReorderItemsHandler,
  RetireItemHandler,
  ReviseItemHandler,
  SetStorefrontCoverPhotoHandler,
  ShowCartePricesHandler,
  OpensStorefronts,
  HasPublishedStorefrontHandler,
  Storefronts,
  VendorLegalIdentities,
  VendorSubdomains,
  VendorStorefrontViewProjection,
  VendorStorefrontViewStore,
} from '@market-miam/market-days';
import {
  EraseVendorHandler,
  AssignSubdomainHandler,
  ErasesVendors,
  FindLegalNoticeHandler,
  FindVendorAtSubdomainHandler,
  FindVendorLegalIdentityHandler,
  FindSubdomainOfVendorHandler,
  ProvideVendorLegalIdentityHandler,
  SubdomainRegistry,
  RegisterVendorHandler,
  OpensVendorAccounts,
  ClosesVendorAccounts,
  InviteVendorHandler,
  RecordVendorAccountOpenedHandler,
  RecordVendorAccountClosedHandler,
  VendorAccounts,
  FindVatRegimeOfVendorHandler,
  HasCompleteLegalIdentityHandler,
  Vendors,
  VendorLegalIdentityViewProjection,
  VendorLegalIdentityViewStore,
} from '@market-miam/vendors';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { ClockModule } from '../clock.module';
import { SignedUploads, signedUploadsFor } from '../signed-uploads';
import { VendorsController } from './vendors.controller';
import { StorefrontController } from './storefront.controller';
import { LegalIdentityController } from './legal-identity.controller';
import { CatalogueController } from './catalogue.controller';
import { MarketDayController } from './market-day.controller';
import { MarketScheduleController } from './market-schedule.controller';
import { MarketPricesController } from './market-prices.controller';
import { SellingRecordController } from './selling-record.controller';
import { ShredSweep } from './shred-sweep';
import { VendorsLegalIdentities } from './vendors-legal-identities';
import { VendorsSubdomains } from './vendors-subdomains';
const signedUploads = [
  { provide: SignedUploads, useFactory: signedUploadsFor, inject: [ConfigService, Clock] },
];

const repositories = [
  { provide: Vendors, useFactory: (events: VendorScopedEvents) => new Vendors(events), inject: [VendorScopedEvents] },
  {
    provide: VendorLegalIdentities,
    useClass: VendorsLegalIdentities,
  },
  { provide: VendorSubdomains, useClass: VendorsSubdomains },
  { provide: Catalogues, useFactory: (events: VendorScopedEvents) => new Catalogues(events), inject: [VendorScopedEvents] },
  { provide: Calendars, useFactory: (events: VendorScopedEvents) => new Calendars(events), inject: [VendorScopedEvents] },
  { provide: Storefronts, useFactory: (events: VendorScopedEvents) => new Storefronts(events), inject: [VendorScopedEvents] },
  {
    provide: MarketDays,
    useFactory: (events: VendorScopedEvents, appClock: Clock, calendars: Calendars) =>
      new MarketDays(events, appClock, calendars),
    inject: [VendorScopedEvents, Clock, Calendars],
  },
];

// The view stores themselves are the profile's business (app/persistence/); these
// only need whichever *ViewStore answered.
const projections = [
  {
    provide: VendorStorefrontViewProjection,
    useFactory: (store: VendorStorefrontViewStore) => new VendorStorefrontViewProjection(store),
    inject: [VendorStorefrontViewStore],
  },
  {
    provide: VendorLegalIdentityViewProjection,
    useFactory: (store: VendorLegalIdentityViewStore) => new VendorLegalIdentityViewProjection(store),
    inject: [VendorLegalIdentityViewStore],
  },
  {
    provide: CatalogueViewProjection,
    useFactory: (store: CatalogueViewStore) => new CatalogueViewProjection(store),
    inject: [CatalogueViewStore],
  },
  {
    provide: MarketScheduleViewProjection,
    useFactory: (store: MarketScheduleViewStore) => new MarketScheduleViewProjection(store),
    inject: [MarketScheduleViewStore],
  },
  {
    provide: MarketDayViewProjection,
    useFactory: (store: MarketDayViewStore) => new MarketDayViewProjection(store),
    inject: [MarketDayViewStore],
  },
  {
    provide: MarketPricesViewProjection,
    useFactory: (store: MarketPricesViewStore) => new MarketPricesViewProjection(store),
    inject: [MarketPricesViewStore],
  },
];

const processors = [
  {
    provide: OpensStorefronts,
    useFactory: (gateway: CommandGateway) => new OpensStorefronts(gateway),
    inject: [CommandGateway],
  },
  {
    provide: ErasesVendors,
    useFactory: (keys: DataEncryptionKeyStore, subdomains: SubdomainRegistry) => new ErasesVendors(keys, subdomains),
    inject: [DataEncryptionKeyStore, SubdomainRegistry],
  },
  {
    provide: OpensVendorAccounts,
    useFactory: (vendors: Vendors, accounts: VendorAccounts, gateway: CommandGateway, appClock: Clock) =>
      new OpensVendorAccounts(vendors, accounts, gateway, appClock),
    inject: [Vendors, VendorAccounts, CommandGateway, Clock],
  },
  {
    provide: ClosesVendorAccounts,
    useFactory: (accounts: VendorAccounts, gateway: CommandGateway, appClock: Clock) =>
      new ClosesVendorAccounts(accounts, gateway, appClock),
    inject: [VendorAccounts, CommandGateway, Clock],
  },
];

const commandHandlers = [
  InviteVendorHandler,
  RegisterVendorHandler,
  ProvideVendorLegalIdentityHandler,
  EraseVendorHandler,
  AssignSubdomainHandler,
  RecordVendorAccountOpenedHandler,
  RecordVendorAccountClosedHandler,
  AddItemToCatalogueHandler,
  ChangeItemPhotoHandler,
  ReorderItemsHandler,
  RetireItemHandler,
  ReviseItemHandler,
  SetVatRatesHandler,
  RegisterMarketScheduleHandler,
  AmendMarketScheduleHandler,
  CancelMarketScheduleHandler,
  DeclareAbsenceHandler,
  SetMarketDayMenuHandler,
  SetMarketPricesHandler,
  CloseMarketDayHandler,
  MarkItemAsAvailableHandler,
  MarkItemAsSoldOutHandler,
  MarkVariantAsAvailableHandler,
  MarkVariantAsSoldOutHandler,
  RecordBilanHandler,
  ReopenMarketDayHandler,
  EditStorefrontInformationHandler,
  HideCartePricesHandler,
  ShowCartePricesHandler,
  SetStorefrontCoverPhotoHandler,
  OpenStorefrontHandler,
  PublishStorefrontHandler,
];

const domainServices = [StorefrontPublication];

const queryHandlers = [FindCustomerStorefrontHandler, FindVendorStorefrontHandler, FindVendorCatalogueHandler, FindVendorLegalIdentityHandler, FindVendorSchedulesHandler, FindUpcomingMarketDaysHandler, FindUnratedMarketDaysHandler, FindMarketDayHandler, FindLiveMarketDayHandler, FindStallHandler, FindSubdomainOfVendorHandler, FindVendorAtSubdomainHandler, FindLegalNoticeHandler, HasCompleteLegalIdentityHandler, FindVatRegimeOfVendorHandler, FindMarketPricesHandler, FindSellingRecordHandler, HasPublishedStorefrontHandler];

// VendorScopedEvents / CommandGateway / QueryGateway come from the global
// EventSourcingModule; the view stores from the global persistence module the
// composition root picked. Nothing here knows which profile is running.
@Module({
  imports: [ClockModule],
  controllers: [VendorsController, StorefrontController, LegalIdentityController, CatalogueController, MarketScheduleController, MarketDayController, MarketPricesController, SellingRecordController],
  providers: [
    ...signedUploads,
    ...repositories,
    ...projections,
    ...processors,
    ...domainServices,
    ...commandHandlers,
    ...queryHandlers,
    ...ShredSweep,
  ],
})
export class MarketDaysModule {}
