import { Global, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client, Pool } from 'pg';
import {
  Checkpoints,
  DatabaseUnreachableError,
  Outages,
  DataEncryptionKeyStore,
  FailedEvents,
  PostgresCheckpoint,
  PostgresFailedEvents,
  PostgresCheckpoints,
  PostgresDataEncryptionKeyStore,
  PostgresEventStore,
  PostgresNotifications,
  PostgresUnitOfWork,
  UnitOfWork,
} from '@market-miam/event-sourcing';
import {
  CatalogueViews,
  CatalogueViewStore,
  MarketDayViews,
  MarketDayViewStore,
  MarketPricesViews,
  MarketPricesViewStore,
  MarketScheduleViews,
  MarketScheduleViewStore,
  PostgresCatalogueViews,
  PostgresMarketDayViews,
  PostgresMarketPricesViews,
  PostgresMarketScheduleViews,
  PostgresVendorStorefrontViews,
  VendorStorefrontViews,
  VendorStorefrontViewStore,
} from '@market-miam/market-days';
import {
  PostgresSubdomainRegistry,
  PostgresVendorLegalIdentityViews,
  SubdomainRegistry,
  VendorLegalIdentityViews,
  VendorLegalIdentityViewStore,
} from '@market-miam/vendors';
import {
  MarketDayKeyStore,
  MerchantViews,
  MerchantViewStore,
  OrderListViews,
  OrderListViewStore,
  PostgresMarketDayKeyStore,
  PostgresMerchantViews,
  PostgresOrderListViews,
  PostgresUnansweredOrders,
  PostgresUncollectedOrders,
  PostgresOperatorAlarms,
  OperatorAlarms,
  OperatorAlarmsStore,
  UnansweredOrders,
  UnansweredOrdersStore,
  UncollectedOrders,
  UncollectedOrdersStore,
} from '@market-miam/ordering';
import { PERSISTED_EVENTS } from '../event-sourcing/event-sourcing.module';
import { CHECKPOINT_FACTORY } from '../event-sourcing/subscriptions';
import { PollSchedule } from '../event-sourcing/poll-schedule';
import { TracingPostgresNotifications } from '../event-sourcing/tracing/postgres-notifications';
import { masterKeyring } from '../event-sourcing/master-keyring';
import { Migrations } from '../database/migrations';

const pool = {
  provide: Pool,
  useFactory: (config: ConfigService) => {
    const connections = new Pool({
      connectionString: config.getOrThrow<string>('DATABASE_CONNECTION_STRING'),
      // ponytail: explicit, sized under the DB connection cap. Steady state per api
      // instance ≈ max + 1 (the dedicated LISTEN client); migrate-on-boot adds one
      // transiently. 10 is safe for a handful of instances on basic-256mb (~97 conns);
      // set DATABASE_POOL_MAX to retune per plan / instance count without a code deploy.
      // Nested acquisition: a processor's command appends on the transaction's own
      // client, but a data-key mint inside that transaction still takes a second
      // (PostgresDataEncryptionKeyStore is deliberately pool-bound) — keep max ≥ 2.
      max: Number(config.get<string>('DATABASE_POOL_MAX')) || 10,
      // Keep connections alive rather than raising idleTimeoutMillis above the poll
      // interval: the timeout fix would silently re-break the day the interval changes.
      // Four, as many as an uncached storefront read uses at once: opening one costs
      // 100 to 500 ms on basic-256mb's 0.1 CPU.
      // pg-pool only arms its idle-eviction timer while the pool is above min, so this
      // pins four connections; burst extras still evict on the 10s default.
      // It is an eviction floor, not a warm-up — the first bursts after boot fill it.
      min: 4,
      // Long-idle connections get dropped by the network without pg noticing until the
      // next query fails. TCP keepalive surfaces the death instead.
      keepAlive: true,
      // Client-side, so a hung query throws rather than never settling and taking the
      // subscription silently with it; a server-side statement_timeout would not, its
      // abort rides the same dead socket (ADR 0050). 10s is ~10x the slowest poll
      // observed — a ceiling loadFrom's 100-row batching holds as the log grows.
      query_timeout: 10_000,
      // Acquisition only, so it complements the above rather than replacing it; kept
      // under it so the two cannot stack into one long stall.
      connectionTimeoutMillis: 5_000,
      idle_in_transaction_session_timeout: 60_000,
    });
    connections.on('error', ({ message }) => new Logger('Postgres').error(`Unused connection lost: ${message}`));
    return connections;
  },
  inject: [ConfigService],
};

// LISTEN/NOTIFY pokes (their own dedicated pg client) drive the poll schedule.
const notifications = [
  {
    provide: PostgresNotifications,
    useFactory: (config: ConfigService) =>
      new PostgresNotifications(
        () => new Client({ connectionString: config.getOrThrow<string>('DATABASE_CONNECTION_STRING') }),
      ),
    inject: [ConfigService],
  },
  {
    provide: TracingPostgresNotifications,
    useFactory: (inner: PostgresNotifications) => new TracingPostgresNotifications(inner),
    inject: [PostgresNotifications],
  },
  { provide: Checkpoints, useFactory: (uow: PostgresUnitOfWork) => new PostgresCheckpoints(uow), inject: [PostgresUnitOfWork] },
  {
    provide: PollSchedule,
    useFactory: (traced: TracingPostgresNotifications, checkpoints: Checkpoints) =>
      PollSchedule.pokedWithTicks(traced.notifications(), checkpoints),
    inject: [TracingPostgresNotifications, Checkpoints],
  },
];

const views = [
  {
    provide: PostgresVendorStorefrontViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresVendorStorefrontViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: VendorStorefrontViews, useExisting: PostgresVendorStorefrontViews },
  { provide: VendorStorefrontViewStore, useExisting: PostgresVendorStorefrontViews },
  {
    provide: PostgresVendorLegalIdentityViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresVendorLegalIdentityViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: VendorLegalIdentityViews, useExisting: PostgresVendorLegalIdentityViews },
  { provide: VendorLegalIdentityViewStore, useExisting: PostgresVendorLegalIdentityViews },
  {
    provide: PostgresCatalogueViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresCatalogueViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: CatalogueViews, useExisting: PostgresCatalogueViews },
  { provide: CatalogueViewStore, useExisting: PostgresCatalogueViews },
  {
    provide: PostgresMarketScheduleViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresMarketScheduleViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: MarketScheduleViews, useExisting: PostgresMarketScheduleViews },
  { provide: MarketScheduleViewStore, useExisting: PostgresMarketScheduleViews },
  {
    provide: PostgresMarketDayViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresMarketDayViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: MarketDayViews, useExisting: PostgresMarketDayViews },
  { provide: MarketDayViewStore, useExisting: PostgresMarketDayViews },
  {
    provide: PostgresMarketPricesViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresMarketPricesViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: MarketPricesViews, useExisting: PostgresMarketPricesViews },
  { provide: MarketPricesViewStore, useExisting: PostgresMarketPricesViews },
  {
    provide: PostgresSubdomainRegistry,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresSubdomainRegistry(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: SubdomainRegistry, useExisting: PostgresSubdomainRegistry },
  {
    provide: PostgresMerchantViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresMerchantViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: MerchantViews, useExisting: PostgresMerchantViews },
  { provide: MerchantViewStore, useExisting: PostgresMerchantViews },
  {
    provide: PostgresOrderListViews,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresOrderListViews(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: OrderListViews, useExisting: PostgresOrderListViews },
  { provide: OrderListViewStore, useExisting: PostgresOrderListViews },
  {
    provide: PostgresUnansweredOrders,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresUnansweredOrders(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: UnansweredOrders, useExisting: PostgresUnansweredOrders },
  { provide: UnansweredOrdersStore, useExisting: PostgresUnansweredOrders },
  {
    provide: PostgresUncollectedOrders,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresUncollectedOrders(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: UncollectedOrders, useExisting: PostgresUncollectedOrders },
  { provide: UncollectedOrdersStore, useExisting: PostgresUncollectedOrders },
  {
    provide: PostgresOperatorAlarms,
    useFactory: (uow: PostgresUnitOfWork) => new PostgresOperatorAlarms(uow),
    inject: [PostgresUnitOfWork],
  },
  { provide: OperatorAlarms, useExisting: PostgresOperatorAlarms },
  { provide: OperatorAlarmsStore, useExisting: PostgresOperatorAlarms },
];


// Every adapter the postgres profile plugs in, plus the Pool they share and the
// migrations that must run before any of them query. Global so the composition root
// is the only place that names a profile: everything downstream asks for the port
// (EventStore, CatalogueViews, ...) and stays unaware of which module answered.
@Global()
@Module({
  providers: [
    pool,
    {
      // The unit of work makes appends dispatched inside a subscription's transaction
      // join it (W2): a processor's command appends commit atomically with its
      // checkpoint. HTTP-path appends see no ambient transaction and are unchanged.
      provide: PERSISTED_EVENTS,
      useFactory: (p: Pool, uow: PostgresUnitOfWork) => new PostgresEventStore(p, uow),
      inject: [Pool, PostgresUnitOfWork],
    },
    {
      provide: DataEncryptionKeyStore,
      useFactory: (p: Pool, config: ConfigService) => new PostgresDataEncryptionKeyStore(p, masterKeyring(config)),
      inject: [Pool, ConfigService],
    },
    {
      provide: MarketDayKeyStore,
      useFactory: (uow: PostgresUnitOfWork, config: ConfigService) => new PostgresMarketDayKeyStore(uow, masterKeyring(config)),
      inject: [PostgresUnitOfWork, ConfigService],
    },
    { provide: PostgresUnitOfWork, useFactory: (p: Pool) => new PostgresUnitOfWork(p), inject: [Pool] },
    { provide: UnitOfWork, useExisting: PostgresUnitOfWork },
    {
      provide: CHECKPOINT_FACTORY,
      useFactory: (uow: PostgresUnitOfWork) => (name: string) => new PostgresCheckpoint(uow, name),
      inject: [PostgresUnitOfWork],
    },
    { provide: FailedEvents, useFactory: (uow: PostgresUnitOfWork) => new PostgresFailedEvents(uow), inject: [PostgresUnitOfWork] },
    ...notifications,
    ...views,
    Migrations,
  ],
  exports: [
    PERSISTED_EVENTS,
    DataEncryptionKeyStore,
    MarketDayKeyStore,
    UnitOfWork,
    PollSchedule,
    CHECKPOINT_FACTORY,
    FailedEvents,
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
    OperatorAlarms,
    OperatorAlarmsStore,
  ],
})
export class PostgresPersistenceModule implements OnApplicationShutdown {
  constructor(
    private readonly pool: Pool,
    outages: Outages,
  ) {
    outages.add(DatabaseUnreachableError);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
