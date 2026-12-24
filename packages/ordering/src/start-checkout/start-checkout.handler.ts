import { randomUUID } from 'node:crypto';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { Merchants } from '../merchant';
import { MarketId } from '@market-miam/shared-kernel';
import { OnlineOrdersPauses } from '../online-orders-pause';
import { AcceptedTermsOfSale, Basket, CustomerName, OrderId, VendorMarketDay } from '../order';
import { Payments } from '../payments';
import { PublishedStorefronts, StorefrontAddresses, Subdomain } from '../published-storefronts';
import { TradingDays } from '../trading-days';
import { StartCheckout } from './start-checkout';

const CHECKOUT_LIFETIME_IN_MINUTES = 30;

@CommandHandler(StartCheckout)
export class StartCheckoutHandler implements ICommandHandler<StartCheckout> {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly payments: Payments,
    private readonly tradingDays: TradingDays,
    private readonly pauses: OnlineOrdersPauses,
    private readonly merchants: Merchants,
    private readonly clock: Clock,
    private readonly addresses: StorefrontAddresses,
  ) {}

  async execute({ subdomain, marketId, basket: lines, acceptedTermsOfSale, customerName }: StartCheckout): Promise<string> {
    const basket = new Basket(lines);
    const termsOfSale = new AcceptedTermsOfSale(acceptedTermsOfSale);
    const name = new CustomerName(customerName);
    const storefront = new Subdomain(subdomain);
    const vendor = await this.storefronts.vendorPublishingAt(storefront);
    const marketDay = new VendorMarketDay(vendor, new MarketId(marketId), this.clock.todayInParis());
    const [day, pause, merchant] = await Promise.all([
      this.tradingDays.on(marketDay),
      this.pauses.forDay(marketDay),
      this.merchants.forVendor(vendor),
    ]);
    const quote = day.withOrdersPaused(pause.isPausedAt(this.clock.now())).quote(basket);
    const orderId = new OrderId(randomUUID());
    const address = await this.payments.startCheckout(
      merchant.accountTakingPayments(),
      {
        orderId,
        marketDay,
        lines: quote.lines(),
        expiresAt: this.clock.now().plusMinutes(CHECKOUT_LIFETIME_IN_MINUTES),
        acceptedTermsOfSale: termsOfSale,
        customerName: name,
        successAddress: this.addresses.orderPageAt(storefront, marketDay, orderId),
        cancelAddress: this.addresses.basketAt(storefront),
      },
    );
    return address.value();
  }
}
