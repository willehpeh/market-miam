import { Global, Module } from '@nestjs/common';
import { DataEncryptionKeyStore, InMemoryDataEncryptionKeyStore, InMemoryEventStore, UnitOfWork } from '@market-miam/event-sourcing';
import {
  CatalogueViews,
  CatalogueViewStore,
  InMemoryCatalogueViews,
  InMemoryMarketDayViews,
  InMemoryMarketPricesViews,
  InMemoryMarketScheduleViews,
  MarketDayViews,
  MarketDayViewStore,
  InMemoryVendorStorefrontViews,
  MarketPricesViews,
  MarketPricesViewStore,
  MarketScheduleViews,
  MarketScheduleViewStore,
  VendorStorefrontViews,
  VendorStorefrontViewStore,
} from '@market-miam/market-days';
import {
  InMemorySubdomainRegistry,
  InMemoryVendorLegalIdentityViews,
  SubdomainRegistry,
  VendorLegalIdentityViews,
  VendorLegalIdentityViewStore,
} from '@market-miam/vendors';
import {
  InMemoryMarketDayKeyStore,
  InMemoryMerchantViews,
  InMemoryOrderListViews,
  InMemoryUnansweredOrders,
  InMemoryUncollectedOrders,
  MarketDayKeyStore,
  MerchantViews,
  MerchantViewStore,
  OrderListViews,
  OrderListViewStore,
  UnansweredOrders,
  UnansweredOrdersStore,
  UncollectedOrders,
  UncollectedOrdersStore,
} from '@market-miam/ordering';
import { PERSISTED_EVENTS } from '../event-sourcing/event-sourcing.module';
import { PollSchedule } from '../event-sourcing/poll-schedule';

// Every adapter the memory profile plugs in — nothing here survives a restart.
// Global so the composition root is the only place that names a profile: everything
// downstream asks for the port (EventStore, CatalogueViews, ...) and stays unaware
// of which module answered.
@Global()
@Module({
  providers: [
    InMemoryEventStore,
    { provide: PERSISTED_EVENTS, useExisting: InMemoryEventStore },
    { provide: DataEncryptionKeyStore, useClass: InMemoryDataEncryptionKeyStore },
    { provide: MarketDayKeyStore, useClass: InMemoryMarketDayKeyStore },
    { provide: UnitOfWork, useValue: UnitOfWork.none() },
    // Poke the poller on every append (no LISTEN/NOTIFY here) so read-after-write is
    // instant in dev, with a tight 1s backstop. Tests override this with
    // PollSchedule.never() and drain() directly.
    {
      provide: PollSchedule,
      useFactory: (store: InMemoryEventStore) => PollSchedule.pokedWithBackstop(store.notifications(), 1000),
      inject: [InMemoryEventStore],
    },
    // No CHECKPOINT_FACTORY → Subscriptions falls back to its in-memory default.
    InMemoryVendorStorefrontViews,
    { provide: VendorStorefrontViews, useExisting: InMemoryVendorStorefrontViews },
    { provide: VendorStorefrontViewStore, useExisting: InMemoryVendorStorefrontViews },
    InMemoryVendorLegalIdentityViews,
    { provide: VendorLegalIdentityViews, useExisting: InMemoryVendorLegalIdentityViews },
    { provide: VendorLegalIdentityViewStore, useExisting: InMemoryVendorLegalIdentityViews },
    InMemoryCatalogueViews,
    { provide: CatalogueViews, useExisting: InMemoryCatalogueViews },
    { provide: CatalogueViewStore, useExisting: InMemoryCatalogueViews },
    InMemoryMarketScheduleViews,
    { provide: MarketScheduleViews, useExisting: InMemoryMarketScheduleViews },
    { provide: MarketScheduleViewStore, useExisting: InMemoryMarketScheduleViews },
    InMemoryMarketDayViews,
    { provide: MarketDayViews, useExisting: InMemoryMarketDayViews },
    { provide: MarketDayViewStore, useExisting: InMemoryMarketDayViews },
    InMemoryMarketPricesViews,
    { provide: MarketPricesViews, useExisting: InMemoryMarketPricesViews },
    { provide: MarketPricesViewStore, useExisting: InMemoryMarketPricesViews },
    InMemorySubdomainRegistry,
    { provide: SubdomainRegistry, useExisting: InMemorySubdomainRegistry },
    InMemoryMerchantViews,
    { provide: MerchantViews, useExisting: InMemoryMerchantViews },
    { provide: MerchantViewStore, useExisting: InMemoryMerchantViews },
    InMemoryOrderListViews,
    { provide: OrderListViews, useExisting: InMemoryOrderListViews },
    { provide: OrderListViewStore, useExisting: InMemoryOrderListViews },
    InMemoryUnansweredOrders,
    { provide: UnansweredOrders, useExisting: InMemoryUnansweredOrders },
    { provide: UnansweredOrdersStore, useExisting: InMemoryUnansweredOrders },
    InMemoryUncollectedOrders,
    { provide: UncollectedOrders, useExisting: InMemoryUncollectedOrders },
    { provide: UncollectedOrdersStore, useExisting: InMemoryUncollectedOrders },
  ],
  exports: [
    PERSISTED_EVENTS,
    DataEncryptionKeyStore,
    MarketDayKeyStore,
    UnitOfWork,
    PollSchedule,
    VendorStorefrontViews,
    VendorStorefrontViewStore,
    VendorLegalIdentityViews,
    VendorLegalIdentityViewStore,
    CatalogueViews,
    CatalogueViewStore,
    MarketScheduleViews,
    MarketScheduleViewStore,
    MarketDayViews,
    MarketDayViewStore,
    MarketPricesViews,
    MarketPricesViewStore,
    SubdomainRegistry,
    MerchantViews,
    MerchantViewStore,
    OrderListViews,
    OrderListViewStore,
    UnansweredOrders,
    UnansweredOrdersStore,
    UncollectedOrders,
    UncollectedOrdersStore,
  ],
})
export class InMemoryPersistenceModule {}
