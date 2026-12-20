import { randomInt } from 'node:crypto';
import { Module } from '@nestjs/common';
import { timer } from 'rxjs';
import { ConfigService } from '@nestjs/config';
import { Clock } from '@market-miam/common';
import { CommandGateway, EventStore, QueryGateway } from '@market-miam/event-sourcing';
import {
  AcceptOrderHandler,
  FindOnlineOrdersPauseAtStorefrontHandler,
  FindOnlineOrdersPauseHandler,
  PauseOnlineOrdersHandler,
  ResumeOnlineOrdersHandler,
  EndUncollectedOrdersHandler,
  EnterCodeHandler,
  HandOverWithoutCodeHandler,
  CancelOrderHandler,
  CanTakePaymentsHandler,
  CapturesPayments,
  ContinueOnboardingHandler,
  ChecksPaymentAccounts,
  CollectionCodes,
  OpenPaymentDashboardHandler,
  CustomerDetailsErasures,
  CreatesPaymentAccounts,
  CustomerEmails,
  EmailsCustomers,
  ObservePaymentAccountHandler,
  DetectPaymentAccountUpdateHandler,
  EraseCustomerDetailsHandler,
  ExpireUnansweredOrdersHandler,
  FindOrderForCustomerHandler,
  FindPaymentAccountHandler,
  FindTodaysOrdersHandler,
  FailPaymentAccountRegistrationHandler,
  Merchants,
  MerchantViewProjection,
  MerchantViewStore,
  OnlineOrdersPauses,
  OrderBooks,
  OrderListProjection,
  OrderListViewStore,
  PaymentAccountNotices,
  PaymentAccountRequests,
  PaymentAccounts,
  Payments,
  PlaceOrderHandler,
  PublishedStorefronts,
  RecordDayClosedByHandHandler,
  RecordDayReopenedHandler,
  RecordHoldReleasedHandler,
  RecordPaymentRefundedHandler,
  RefundsForfeitedOrders,
  RefundsPaymentsCapturedByHand,
  RefuseOrderHandler,
  RegistrationFailures,
  ReleasesHolds,
  RecordPaymentTakenHandler,
  RecordDisputeWonHandler,
  RecordDisputeLostHandler,
  RecordPaymentDisputedHandler,
  RecordRefundFailedHandler,
  StartCheckoutHandler,
  StartPaymentAccountRegistrationHandler,
  Stalls,
  StorefrontAddresses,
  TradingDays,
  UnansweredOrders,
  UnansweredOrdersProjection,
  UnansweredOrdersStore,
  UncollectedOrdersProjection,
  UncollectedOrdersStore,
  VendorAppAddresses,
  WithdrawsHeldOrders,
} from '@market-miam/ordering';
import { ForwardsMarketDayClosures } from '@market-miam/market-days-to-ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { ClockModule } from '../clock.module';
import { ConflictRetries } from '../event-sourcing/conflict-retries';
import { RetryBackoff } from '../event-sourcing/retry-backoff';
import { MarketDaysPaymentAccountRequests } from './market-days-payment-account-requests';
import { MarketDaysPublishedStorefronts } from './market-days-published-storefronts';
import { MarketDaysStalls } from './market-days-stalls';
import { MarketDaysTradingDays } from './market-days-trading-days';
import { PaymentAccountController } from './payment-account.controller';
import { CheckoutAttempts } from './checkout-attempts';
import { CheckoutController } from './checkout.controller';
import { CustomerOrderAttempts } from './customer-order-attempts';
import { CodeEntryAttempts } from './code-entry-attempts';
import { CustomerOrderController } from './customer-order.controller';
import { CustomerDetailsSweep } from './customer-details-sweep';
import { OrdersController } from './orders.controller';
import { RandomCollectionCodes } from './random-collection-codes';
import { UnansweredOrdersSweep } from './unanswered-orders-sweep';
import { UncollectedOrdersSweep } from './uncollected-orders-sweep';
import { StorefrontOrderingController } from './storefront-ordering.controller';
import { PublishableKey } from './stripe/publishable-key';
import { EventDestinationId } from './stripe/event-destination-id';
import { EventDestinations } from './stripe/event-destinations';
import { SigningSecret } from './stripe/signing-secret';
import { StripeEventDestination } from './stripe/stripe-event-destination';
import { STRIPE_EVENT_DESTINATIONS } from './stripe/stripe-signature.guard';
import { StripeWebhooksController } from './stripe/stripe-webhooks.controller';
import { SubscribesToPaymentEvents } from './stripe/subscribes-to-payment-events';

@Module({
  imports: [ClockModule],
  controllers: [PaymentAccountController, StripeWebhooksController, CheckoutController, CustomerOrderController, StorefrontOrderingController, OrdersController],
  providers: [
    ConflictRetries,
    { provide: Merchants, useFactory: (events: VendorScopedEvents) => new Merchants(events), inject: [VendorScopedEvents] },
    {
      provide: STRIPE_EVENT_DESTINATIONS,
      useFactory: (config: ConfigService, clock: Clock) => {
        const destination = (secret: string) => new StripeEventDestination(new SigningSecret(secret), clock);
        return {
          accounts: destination(config.getOrThrow<string>('STRIPE_ACCOUNTS_WEBHOOK_SECRET')),
          payments: destination(config.getOrThrow<string>('STRIPE_PAYMENTS_WEBHOOK_SECRET')),
        };
      },
      inject: [ConfigService, Clock],
    },
    { provide: CheckoutAttempts, useFactory: (clock: Clock) => new CheckoutAttempts(clock), inject: [Clock] },
    { provide: CustomerOrderAttempts, useFactory: (clock: Clock) => new CustomerOrderAttempts(clock), inject: [Clock] },
    { provide: CodeEntryAttempts, useFactory: (clock: Clock) => new CodeEntryAttempts(clock), inject: [Clock] },
    { provide: OrderBooks, useFactory: (events: VendorScopedEvents) => new OrderBooks(events), inject: [VendorScopedEvents] },
    { provide: OnlineOrdersPauses, useFactory: (events: VendorScopedEvents) => new OnlineOrdersPauses(events), inject: [VendorScopedEvents] },
    { provide: PaymentAccountNotices, useFactory: (store: EventStore) => new PaymentAccountNotices(store), inject: [EventStore] },
    { provide: PublishedStorefronts, useClass: MarketDaysPublishedStorefronts },
    {
      provide: StorefrontAddresses,
      useFactory: (config: ConfigService) => new StorefrontAddresses(config.getOrThrow<string>('STOREFRONT_ADDRESS_PATTERN')),
      inject: [ConfigService],
    },
    {
      provide: PublishableKey,
      useFactory: (config: ConfigService) => new PublishableKey(config.getOrThrow<string>('STRIPE_PUBLISHABLE_KEY')),
      inject: [ConfigService],
    },
    {
      provide: VendorAppAddresses,
      useFactory: (config: ConfigService) => new VendorAppAddresses(config.getOrThrow<string>('VENDOR_APP_URL')),
      inject: [ConfigService],
    },
    { provide: TradingDays, useClass: MarketDaysTradingDays },
    { provide: Stalls, useClass: MarketDaysStalls },
    {
      provide: EmailsCustomers,
      useFactory: (emails: CustomerEmails, stalls: Stalls, addresses: StorefrontAddresses, orderBooks: OrderBooks) =>
        new EmailsCustomers(emails, stalls, addresses, orderBooks),
      inject: [CustomerEmails, Stalls, StorefrontAddresses, OrderBooks],
    },
    {
      provide: PaymentAccountRequests,
      useFactory: (queries: QueryGateway, addresses: StorefrontAddresses, accounts: PaymentAccounts, commands: CommandGateway, clock: Clock) =>
        new MarketDaysPaymentAccountRequests(queries, addresses, accounts, new RegistrationFailures(commands, clock)),
      inject: [QueryGateway, StorefrontAddresses, PaymentAccounts, CommandGateway, Clock],
    },
    {
      provide: CreatesPaymentAccounts,
      useFactory: (accountRequests: PaymentAccountRequests) => new CreatesPaymentAccounts(accountRequests),
      inject: [PaymentAccountRequests],
    },
    {
      provide: ChecksPaymentAccounts,
      useFactory: (accounts: PaymentAccounts, commands: CommandGateway, clock: Clock) =>
        new ChecksPaymentAccounts(accounts, commands, clock),
      inject: [PaymentAccounts, CommandGateway, Clock],
    },
    StartPaymentAccountRegistrationHandler,
    FailPaymentAccountRegistrationHandler,
    ObservePaymentAccountHandler,
    DetectPaymentAccountUpdateHandler,
    {
      provide: MerchantViewProjection,
      useFactory: (store: MerchantViewStore) => new MerchantViewProjection(store),
      inject: [MerchantViewStore],
    },
    {
      provide: OrderListProjection,
      useFactory: (store: OrderListViewStore) => new OrderListProjection(store),
      inject: [OrderListViewStore],
    },
    {
      provide: UnansweredOrdersProjection,
      useFactory: (store: UnansweredOrdersStore) => new UnansweredOrdersProjection(store),
      inject: [UnansweredOrdersStore],
    },
    {
      provide: UncollectedOrdersProjection,
      useFactory: (store: UncollectedOrdersStore) => new UncollectedOrdersProjection(store),
      inject: [UncollectedOrdersStore],
    },
    PlaceOrderHandler,
    PauseOnlineOrdersHandler,
    ResumeOnlineOrdersHandler,
    FindOnlineOrdersPauseHandler,
    FindOnlineOrdersPauseAtStorefrontHandler,
    AcceptOrderHandler,
    RefuseOrderHandler,
    EnterCodeHandler,
    HandOverWithoutCodeHandler,
    CancelOrderHandler,
    ExpireUnansweredOrdersHandler,
    ...UnansweredOrdersSweep,
    EndUncollectedOrdersHandler,
    ...UncollectedOrdersSweep,
    { provide: CapturesPayments, useFactory: (payments: Payments) => new CapturesPayments(payments), inject: [Payments] },
    { provide: ReleasesHolds, useFactory: (payments: Payments) => new ReleasesHolds(payments), inject: [Payments] },
    {
      provide: RefundsPaymentsCapturedByHand,
      useFactory: (payments: Payments) => new RefundsPaymentsCapturedByHand(payments),
      inject: [Payments],
    },
    { provide: RefundsForfeitedOrders, useFactory: (payments: Payments) => new RefundsForfeitedOrders(payments), inject: [Payments] },
    { provide: ForwardsMarketDayClosures, useFactory: (commands: CommandGateway) => new ForwardsMarketDayClosures(commands), inject: [CommandGateway] },
    {
      provide: WithdrawsHeldOrders,
      useFactory: (unanswered: UnansweredOrders, orderBooks: OrderBooks) => new WithdrawsHeldOrders(unanswered, orderBooks),
      inject: [UnansweredOrders, OrderBooks],
    },
    {
      provide: SubscribesToPaymentEvents,
      useFactory: (destinations: EventDestinations, config: ConfigService) =>
        new SubscribesToPaymentEvents(
          destinations,
          new EventDestinationId(config.getOrThrow<string>('STRIPE_PAYMENTS_EVENT_DESTINATION')),
          (failures) => timer(new RetryBackoff().after(failures)),
        ),
      inject: [EventDestinations, ConfigService],
    },
    { provide: CollectionCodes, useValue: new RandomCollectionCodes(randomInt) },
    RecordDayClosedByHandHandler,
    RecordDayReopenedHandler,
    RecordHoldReleasedHandler,
    RecordPaymentRefundedHandler,
    RecordPaymentTakenHandler,
    RecordDisputeWonHandler,
    RecordDisputeLostHandler,
    RecordPaymentDisputedHandler,
    RecordRefundFailedHandler,
    StartCheckoutHandler,
    CanTakePaymentsHandler,
    ContinueOnboardingHandler,
    OpenPaymentDashboardHandler,
    FindTodaysOrdersHandler,
    FindOrderForCustomerHandler,
    FindPaymentAccountHandler,
    { provide: CustomerDetailsErasures, useFactory: (store: EventStore) => new CustomerDetailsErasures(store), inject: [EventStore] },
    EraseCustomerDetailsHandler,
    ...CustomerDetailsSweep,
  ],
})
export class OrderingModule {}
